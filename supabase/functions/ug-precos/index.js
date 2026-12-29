import {nextNotice} from '../avisos.js';
import {current,hit,denied,priceText} from '../../../mercado.js';
import {sources,parse,seboLink,vinylCatalog,bookBatches,searchPage} from './lojas.js';
const env=k=>Deno.env.get(k),base=env('SUPABASE_URL'),service=env('SUPABASE_SERVICE_ROLE_KEY');
const iso=()=>new Date().toISOString(),enc=encodeURIComponent;
async function api(path,method='GET',body){
  const r=await fetch(base+path,{headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=representation'},method,body:body&&JSON.stringify(body),signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw Error('Banco indisponível');
  return r.json();
}
const db=(path,...args)=>api('/rest/v1/'+path,...args);
async function get(url){
  const r=await fetch(url,{signal:AbortSignal.timeout(8000),redirect:'error'});
  if(!r.ok)throw Error('Loja indisponível');
  return r.text();
}
async function collect(watches,links,result,allBooks){
  const works=await db('works?select=id,title,kind,creator,editions,cover&collected=eq.true&published=eq.true&order=id');
  const list=works.flatMap(w=>sources(w,links));
  const prev=await db('ug_prices?select=*'),lookup=new Map(prev.map(p=>[p.id,p]));
  const hour=Math.floor(Date.now()/3600000);
  const todo=[];
  for(const [name,parts,cap] of [['iMusic',8,10],['Sebo Espaço Literário',24,14]]){
    const candidates=list.filter(p=>p.shop===name);
    const priority=candidates.filter(p=>watches.some(w=>w.key===p.w.id));
    const batch=candidates.filter((p,i)=>i%parts===hour%parts||(p.lp&&['Abbey Road','Dookie'].includes(p.w.title)&&!lookup.has(p.id)));
    const first=priority.length?hour*3%priority.length:0;
    todo.push(...new Set([...batch,...priority.slice(first),...priority.slice(0,first)].slice(0,cap)));
  }
  // Limite de 12 fichas diretas. Revezar os alertas a cada hora e reservar
  // espaço para as demais obras na rodada regular de seis em seis horas.
  const direct=list.filter(p=>!p.isbn&&!p.lp&&!p.sebo);
  const watched=new Set(watches.map(w=>w.key));
  const tracked=direct.filter(p=>watched.has(p.w.id));
  const routine=direct.filter(p=>!watched.has(p.w.id)&&(hour%6===0||!lookup.has(p.id)));
  function rotate(list,n){
    if(!list.length)return [];
    const start=n%list.length;
    return [...list.slice(start),...list.slice(0,start)];
  }
  const priority=rotate(tracked,hour);
  const slots=hour%6===0?12-Math.min(6,routine.length):12;
  todo.push(...[...priority.slice(0,slots),...rotate(routine,Math.floor(hour/6)),...priority.slice(slots)].slice(0,12));
  const books=list.filter(p=>p.isbn);
  const selected=books.filter((p,i)=>allBooks||i%4===hour%4||watches.some(w=>w.key===p.w.id));
  const batches=bookBatches(selected);
  result.total=list.length;result.queries=todo.length+batches.length;
  result.books=selected.length;
  const remove=new Set(prev.filter(r=>!list.some(p=>p.id===r.id)).map(r=>r.id));
  const rows=[],cached=new Set();
  let backup;
  async function readPage(p){
    if(p.shop==='Vinil Records'){
      const api=vinylCatalog(p);
      if(api){
        try{
          const data=await get(api);
          if(Array.isArray(JSON.parse(data)))return data;
        }catch{/* Tenta a ficha verificada na coleta complementar. */}
      }
      backup??=get('https://raw.githubusercontent.com/Gryphon13/biblioteca-jogos/edicoes/data/store.json').then(JSON.parse).catch(()=>null);
      const store=await backup;
      const entry=store?.vinyl?.[p.url];
      if(entry&&Date.now()-Date.parse(store.vinylDate)<48*3600000){
        if(api)count(result.errors,p.shop);
        cached.add(p.id);
        return '<script type="application/ld+json">'+JSON.stringify(entry)+'</script>';
      }
    }
    return get(p.url);
  }
  function count(group,shop){group[shop]=(group[shop]||0)+1}
  async function processItem(p,body){
    let html;
    const prior=lookup.get(p.id);
    function hidePrice(){
      if(prior)rows.push({id:p.id,work:p.w.id,item:{...prior.item,price:null},checked:iso()});
    }
    try{
      html=body??await readPage(p);
      const product=p.sebo&&seboLink(p.w,html);
      if(product){
        // A página de busca não substitui a ficha do exemplar em caso de queda.
        html=undefined;
        html=await get(product);
      }
      const item=p.sebo?(product&&parse({...p,url:product},html)):parse(p,html);
      if(!item){
        if(p.lp||p.sebo){
          if(!searchPage(p,html))throw Error('Página não reconhecida');
          count(result.unconfirmed,p.shop);
        }else count(result.unavailable,p.shop);
        hidePrice();
        return;
      }
      const checked=iso(),date=checked.slice(0,10);
      const prevItem=prior?.item;
      const history=(prevItem?.url===item.url?prevItem.history:[]).filter(a=>a[0]!==date).slice(-89);
      history.push([date,item.price]);
      rows.push({id:p.id,work:p.w.id,item:{...item,seen:checked,history},checked});
    }catch{
      count(result.errors,p.shop);
      // Não anunciar preço incerto nem descartar a série ao receber HTML incompleto.
      if(html!=null)hidePrice();
    }
  }
  const tasks=todo.map(p=>()=>processItem(p));
  for(const {url,batch} of batches)tasks.push(async()=>{
    try{
      const body=await get(url);
      await Promise.all(batch.map(p=>processItem(p,body)));
    }catch{count(result.errors,batch[0].shop)}
  });
  for(let i=0;i<tasks.length;i+=4)await Promise.all(tasks.slice(i,i+4).map(run=>run()));
  if(rows.length)await db('ug_prices?on_conflict=id','POST',rows);
  for(const id of remove){
    if(!lookup.delete(id))continue;
    await db('ug_prices?id=eq.'+enc(id),'DELETE');
  }
  for(const p of rows)lookup.set(p.id,p);
  const items=[...lookup.values()].map(p=>p.item).filter(x=>current(x));
  result.prices=items.length;
  // Mostrar a última cotação ainda válida não deve consumir um alerta de preço.
  return rows.filter(p=>!cached.has(p.id)&&current(p.item)).map(p=>p.item);
}
async function alerts(watches,items,links,result){
  if(watches.some(w=>w.key.startsWith('game:'))){
    for(const name of ['store','psn','xbox']){
      try{
        const d=JSON.parse(await get('https://raw.githubusercontent.com/Gryphon13/biblioteca-jogos/edicoes/data/'+name+'.json'));
        for(const x of d.games)if(current(x,name==='store'?d.checked:{[x.shop]:d.checked})&&watches.some(w=>hit(w,x)))items.push(x);
      }catch{result.errors[name]=1}
    }
  }
  const claims=[];
  for(const w of watches){
    const best=items.filter(x=>hit(w,x)&&!denied(links,w.key,x.url)).sort((a,b)=>a.price-b.price)[0];
    if(!best)continue;
    const at=iso();
    const path='ug_watch?key=eq.'+enc(w.key)+'&created_at=eq.'+enc(w.created_at);
    const claim=await db(path+'&notified_at=is.null','PATCH',{notified_at:at});
    if(claim.length)claims.push({path:path+'&notified_at=eq.'+enc(at),line:[w.title,best.shop,best.platform,best.condition,best.edition,best.description,priceText(best.price)].filter(Boolean).join(' · ')+'\n'+best.url});
  }
  if(!claims.length)return;
  try{
    const {email}=await api('/auth/v1/admin/users/e5723e52-41e4-46cd-85cb-37ae533251d4');
    const r=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'Content-Type':'application/json','api-key':env('CP_BREVO_KEY')},body:JSON.stringify({
      ...nextNotice(),sender:{name:'Universo Gryphon',email},to:[{email}],subject:'De olho · preço encontrado no seu acervo',
      textContent:'Consulta de '+new Date().toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})+' (Brasília). O preço pode mudar.\n\n'+claims.map(c=>c.line).join('\n\n')+'\n\nConfira a edição e o frete na loja. Para criar outro alerta, acesse https://www.universogryphon.com.br/#painel/de-olho'
    }),signal:AbortSignal.timeout(12000)});
    if(!r.ok)throw Error();
    result.sent=claims.length;
  }catch{
    result.errors.Brevo=1;
    for(const c of claims)await db(c.path,'PATCH',{notified_at:null});
  }
}
Deno.serve(async req=>{
  const bearer=req.headers.get('x-ug-cron');
  if(req.method!=='POST'||!bearer||!await db('rpc/ug_worker_ok','POST',{bearer}))return new Response('',{status:403});
  const started=iso(),result={errors:{},unavailable:{},unconfirmed:{},sent:0};
  const path='ug_price_runs?id=is.true';
  await db(path,'PATCH',{started});
  try{
    const watches=await db('ug_watch?select=*&notified_at=is.null'),links=await db('ug_market_links?select=*');
    const {allBooks=false}=await req.json().catch(()=>({}));
    const items=await collect(watches,links,result,allBooks===true);
    await alerts(watches,items,links,result);
  }catch{result.errors.coleta=1}
  await db(path,'PATCH',{finished:iso(),result});
  return Response.json(result);
});
