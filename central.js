// A lista é uma projeção dos registros privados. Abrir uma aba nunca muda o estado de uma pauta.
const states={draft:'Rascunhos',sent:'Publicados',archived:'Arquivados',idea:'Para hoje'};
// O banco pode devolver as chaves do JSON em outra ordem. A ordem dos cartões importa.
const canonical=value=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)
  ?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
export async function checkPost(request,id,status,content){
  const rows=await request('ug_divulgacao?select=*&id=eq.'+encodeURIComponent(id));
  const row=rows?.[0];
  if(!Array.isArray(rows)||rows.length!==1||row?.id!==id||!Number.isInteger(row.revision)||
    !['draft','approved','archived'].includes(row.status)||!Array.isArray(row.content?.items))throw Error();
  return {row,matched:row.status===status&&canonical(row.content)===canonical(content)};
}
export function feedDifferences(local,remote){
  const a=local.content,b=remote.content,changes=[];
  function compare(label,x,y){
    if(canonical(x)!==canonical(y))changes.push(label);
  }
  const fields={headline:'Título',subtitle:'Subtítulo',caption:'Legenda do Feed',firstComment:'Primeiro comentário',whatsapp:'WhatsApp',
    kind:'Categoria',storyHeadline:'Título do Story',storySubtitle:'Subtítulo do Story',music:'Música',
    reminderAt:'Lembrete',sources:'Fontes',delivery:'Forma de publicação',inviteProfessional:'Colaboração',
    palette:'Paleta',layout:'Montagem',coverPhoto:'Foto de abertura',albumCover:'Capa'};
  for(const [key,label] of Object.entries(fields))compare(label,a[key],b[key]);
  for(let i=0;i<Math.max(a.items.length,b.items.length);i++){
    const item=a.items[i],saved=b.items[i],label='Cartão '+(i+2);
    if(!item||!saved){changes.push(label+(item?' só nesta aba':' só na versão salva'));continue}
    const {scene,originalScene,...rest}=item,{scene:other,originalScene:prior,...others}=saved;
    compare(label+' · foto',[scene,originalScene],[other,prior]);
    compare(label+' · texto ou dados',rest,others);
  }
  const rest=c=>Object.fromEntries(Object.entries(c).filter(([key])=>key!=='items'&&!Object.hasOwn(fields,key)));
  compare('Outros ajustes da pauta',rest(a),rest(b));
  compare('Estado da pauta',local.status,remote.status);
  return changes;
}
// Só uma leitura bem-sucedida e vazia autoriza a sugestão e o primeiro INSERT.
export async function readStory(request,id){
  const rows=await request('ug_story_captions?select=post,caption&post=eq.'+encodeURIComponent(id));
  if(!Array.isArray(rows)||rows.length>1)throw Error();
  if(!rows.length)return null;
  const row=rows[0];
  if(row?.post!==id||typeof row.caption!=='string'||!row.caption.trim()||[...row.caption.trim()].length>90||/\p{Cc}/u.test(row.caption))throw Error();
  return row.caption;
}
export async function writeStory(app,id,before,caption){
  if(before!==null&&typeof before!=='string')throw Error();
  const insert=before===null;
  const filter=insert?'':'?post=eq.'+encodeURIComponent(id)+'&caption=eq.'+encodeURIComponent(before);
  const rows=await app.api('/rest/v1/ug_story_captions'+filter,{method:insert?'POST':'PATCH',
    headers:{Prefer:'return=representation'},body:JSON.stringify(insert?{post:id,caption}:{caption})});
  if(!Array.isArray(rows)||rows.length!==1||rows[0]?.post!==id||rows[0]?.caption!==caption)throw Error();
}
const normal=value=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const day=value=>!value?'':/^\d{4}-\d{2}-\d{2}$/.test(value)?value:
  Number.isFinite(Date.parse(value))?new Date(value).toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'}):'';
// PostgREST devolve apenas os nomes dos cartões para evitar repetir sugestões recentes.
export async function summaries(getAll){
  const labels=['headline','date','kind','reminderAt','section','workId','grifoId','extraId','storyOnly'];
  const titles=Array.from({length:19},(_,i)=>'t'+i+':content->items->'+i+'->>title');
  const select=['id','revision','status','updated_at',...labels.map(k=>k+':content->>'+k),...titles].join(',');
  const data=await getAll('ug_divulgacao?select='+select+'&order=updated_at.desc,id');
  return data.map(row=>{
    if(row.content)return row;
    const content=Object.fromEntries(labels.map(k=>[k,row[k]]));
    if(content.storyOnly==='true')content.storyOnly=true;else delete content.storyOnly;
    content.items=titles.map((_,i)=>row['t'+i]).filter(Boolean).map(title=>({title}));
    return {id:row.id,revision:row.revision,status:row.status,updated_at:row.updated_at,content,partial:true};
  });
}
export function records(posts,jobs,sources){
  // Um envio de e-mail, uma aprovação ou um lembrete nunca comprovam publicação.
  const rows=posts.map(({id,content:c,status,updated_at})=>{
    const live=jobs.find(j=>j.post===id&&j.state==='sent');
    return {post:id,title:id.startsWith('copia-')?'Cópia '+id.slice(6,10).toUpperCase()+' · '+c.headline:c.headline,kind:c.kind||'Instagram',platform:'Instagram',
      date:day(live?.updated||live?.due||updated_at||c.date),image:c.albumCover?.scene||c.items[0]?.scene,
      state:live?'sent':status==='approved'?'draft':status,approved:status==='approved',
      reminder:!live&&status!=='archived'&&day(c.reminderAt),source:c.grifoId||c.extraId};
  });
  for(const j of jobs)if(j.state==='sent'&&!rows.some(r=>r.post===j.post))
    rows.push({title:j.post,kind:'Instagram',platform:'Instagram',state:'sent',date:day(j.updated||j.due),href:'#ig-history',missing:true});
  return rows.concat(sources).sort((a,b)=>b.date.localeCompare(a.date));
}
const listDate=(row,state)=>state==='idea'&&row.reminder||row.date;
export function reminderOnly(row,saved){
  if(!saved||row.id!==saved.id||!['approved','draft'].includes(row.status)||
    row.content.reminderAt===saved.content.reminderAt)return false;
  const without=({reminderAt,...rest})=>JSON.stringify(rest);
  return without(row.content)===without(saved.content);
}
export function todayOrder(a,b){
  if(a.reminder&&b.reminder)return a.reminder.localeCompare(b.reminder);
  return a.reminder?-1:b.reminder?1:b.date.localeCompare(a.date);
}
export function match(row,q){
  const date=listDate(row,q.state);
  return (q.state==='idea'?row.state==='idea'||row.reminder&&row.reminder<=q.today:q.state?row.state===q.state:true)
    &&(!q.kind||q.kind===row.kind)&&(!q.platform||q.platform===row.platform)
    &&(!q.start||date>=q.start)&&(!q.end||date&&date<=q.end)
    &&normal(row.kind+' '+row.title).includes(normal(q.search.trim()));
}
export async function siteRecords({getAll,legacy,app,isAdmin}){
  const sources=[],errors=[];
  async function task(name,fn){try{await fn()}catch{errors.push(name)}}
  const add=(title,kind,date,state,href,extra={})=>sources.push({title,kind,date:day(date),state,href,platform:'Site',...extra});
  await Promise.all([
    task('Grifo nosso',async()=>{
      const fields='id,revision,headline:content->>headline,updated_at';
      const [desk,live]=await Promise.all([getAll('ug_grifo_desk?select='+fields+'&order=id'),getAll('ug_grifos?select='+fields+',published_at&order=id')]);
      for(const r of live)add(r.headline,'Grifo nosso',r.published_at,'sent','#escolhas/'+r.id,{source:r.id});
      for(const r of desk)if(!live.some(x=>x.id===r.id&&r.revision===x.revision))
        add(r.headline,'Grifo nosso',r.updated_at,'draft','#painel/grifos',{source:r.id,desk:'grifo'});
    }),
    task('Grifo Extra',async()=>{
      for(const r of await getAll('ug_extra?select=id,title,published_at,updated_at&order=id'))
        add(r.title,'Grifo Extra',r.published_at||r.updated_at,r.published_at?'sent':'draft',r.published_at?'#extras/'+r.id:'#painel/extra',{source:r.id,desk:r.published_at?'':'extra'});
    }),
    task('Contraponto',async()=>{
      const fields='id,status,title:content->>title,date:content->>date';
      for(const r of await getAll('cp_articles?select='+fields+',published_at&status=eq.published&order=id'))
        add(r.title||r.content?.title,'Contraponto',r.date||r.published_at,'sent','#contraponto/ler/'+encodeURIComponent(r.id));
      for(const r of await getAll('cp_desk?select='+fields+',changed_at&status=neq.published&order=id'))
        add(r.title||r.content?.title,'Contraponto',r.changed_at,r.status==='archived'?'archived':'draft','#contraponto/editar/'+encodeURIComponent(r.id));
    }),
    task('Carta do Grifo',async()=>{
      if(!isAdmin()||!await app.ensureSession()||!isAdmin())throw Error();
      const state=await app.api('/functions/v1/ug-carta',{method:'POST',body:JSON.stringify({action:'review'})});
      for(const r of state.issues||[]){
        const sent=r.approved&&r.accepted>0;
        add(r.subject,'Carta do Grifo',sent?r.approved:r.week,sent?'sent':'draft','#painel/carta/'+r.week,{platform:'E-mail'});
      }
    })
  ]);
  for(const p of legacy())add(p.title,'Grifo nosso',p.date,'sent','#escolhas/'+encodeURIComponent(p.id||''));
  return {sources,errors};
}
export function library(root,ctx,open,onFilter=()=>{}){
  const {esc,isAdmin}=ctx;
  const $=s=>root.querySelector(s);
  let rows=[],sources=[],posts=[],jobs=[],filter='',limit=30;
  root.innerHTML=`<div class="ce-filters" aria-label="Pautas">
    ${Object.entries({'':'Todas',idea:'Para hoje',draft:'Rascunhos',sent:'Publicados',archived:'Arquivados'}).map(([k,t])=>`<button type="button" data-filter="${k}" aria-pressed="${!k}">${t}</button>`).join('')}</div>
    <div class="ce-query"><input type="search" aria-label="Buscar uma pauta" placeholder="Buscar uma pauta">
    <select aria-label="Quadro" data-kind></select>
    <details><summary>Filtros</summary><div><label>Plataforma<select data-platform><option value="">Todas</option><option>Site</option><option>Instagram</option><option>E-mail</option></select></label>
    <label>De<input type="date" data-start></label><label>Até<input type="date" data-end></label>
    <button type="button" class="tool" data-clear-filters hidden>Limpar filtros</button></div></details></div>
    <small role="status" data-error>Conferindo o histórico…</small><div class="ce-list"></div>`;
  function paint(){
    if(!root.isConnected||!isAdmin())return;
    const q={state:filter,kind:$('[data-kind]').value,search:$('input').value,platform:$('[data-platform]').value,start:$('[data-start]').value,end:$('[data-end]').value,today:day(new Date().toISOString())};
    const show=rows.filter(r=>match(r,q));
    const count=[q.platform,q.start,q.end].filter(Boolean).length;
    $('.ce-query summary').textContent=count?'Filtros · '+count:'Filtros';
    $('.ce-query [data-clear-filters]').hidden=!count;
    onFilter(filter);
    if(filter==='idea')show.sort(todayOrder);
    const empty=filter==='archived'&&!rows.some(r=>r.state==='archived')
      ?'<p>Nenhuma pauta arquivada.</p><small>As pautas que você arquivar aparecerão aqui. As publicações ficam em Publicados.</small>'
      :'<p>Nenhuma pauta nesta seleção.</p>'+(count?'<button type="button" class="ug-link" data-clear-filters>Limpar filtros</button>':'');
    $('.ce-list').innerHTML=show.slice(0,limit).map(r=>{
      const label=r.reminder&&filter==='idea'?
        (r.reminder<q.today?'Lembrete atrasado':'Lembrete')+(r.approved?' · Aprovado':' · Rascunho'):
        r.state==='sent'?'Publicado':r.state==='archived'?'Arquivado':r.state==='idea'?'Sugestão':r.approved?'Aprovado':'Rascunho';
      const meta=[r.kind,r.platform,label,listDate(r,filter).split('-').reverse().join('/')].filter(Boolean).join(' · ');
      const img=/^data:image\/(jpeg|png|webp);base64,/.test(r.image||'')?`<img loading="lazy" src="${esc(r.image)}" alt="">`:'';
      const inner=img+'<span><b>'+esc(r.title||r.kind)+'</b><small>'+esc(meta)+'</small></span> <span aria-hidden="true">›</span>';
      return r.post||r.desk||r.missing?`<button data-entry="${rows.indexOf(r)}">${inner}</button>`:`<a href="${esc(r.href)}">${inner}</a>`;
    }).join('')+(show.length>limit?'<button data-next-list>Mostrar mais</button>':show.length?'':empty);
  }
  function update(all,history){
    posts=all;jobs=history;
    rows=records(posts,jobs,sources);
    const select=$('[data-kind]'),prior=select.value,kinds=[...new Set(rows.map(r=>r.kind))].sort();
    select.replaceChildren(new Option('Todos os quadros',''),...kinds.map(k=>new Option(k,k)));
    if(kinds.includes(prior))select.value=prior;
    paint();
  }
  root.oninput=()=>{limit=30;paint()};
  root.onclick=async e=>{
    const b=e.target.closest('button');if(!b||!isAdmin())return;
    if(b.hasAttribute('data-clear-filters')){
      for(const input of root.querySelectorAll('.ce-query details :is(input,select)'))input.value='';
      limit=30;paint();$('.ce-query summary').focus();return;
    }
    if(b.hasAttribute('data-next-list')){limit+=30;paint();return}
    if(b.dataset.filter!=null){
      filter=b.dataset.filter;limit=30;
      root.querySelectorAll('[data-filter]').forEach(v=>v.setAttribute('aria-pressed',String(v===b)));
      paint();return;
    }
    const r=rows[b.dataset.entry];if(!r)return;
    if(r.missing){const h=document.querySelector('#ig-history');h.open=true;h.scrollIntoView();return}
    const linked=r.source&&posts.find(p=>p.status!=='archived'&&!jobs.some(j=>j.post===p.id&&j.state==='sent')&&[p.content.grifoId,p.content.extraId].includes(r.source));
    if(r.post||linked)return open(r.post||linked.id,!r.post);
    try{await ctx[r.desk].open(r.source)}catch{ctx.app.toast('Reabra a edição para conferir a versão mais recente.')}
  };
  let generation=0;
  async function refresh(){
    const seq=++generation,data=await siteRecords(ctx);
    if(seq!==generation)return;
    if(!root.isConnected||!isAdmin())return;
    sources=data.sources;
    $('[data-error]').textContent=data.errors.length?'Não foi possível conferir '+data.errors.join(', ')+'. Reabra a Central para tentar de novo.':'';
    update(posts,jobs);
  }
  refresh();
  return {update,refresh};
}
