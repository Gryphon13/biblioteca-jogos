import {shelves} from '../../../leituras.js';
import {atTwo} from '../avisos.js';
function requiredSetting(name) {
  const value = Deno.env.get(name)
  if (!value) throw new Error('Falta configurar ' + name)
  return value
}
import {summarize,pending,isGrifoPage,incidentKey,incidentsOf} from './signals.js';
const env=k=>Deno.env.get(k),base=env('SUPABASE_URL'),service=env('SUPABASE_SERVICE_ROLE_KEY');
const owner=requiredSetting("UG_OWNER_ID");
const headers={'Cache-Control':'private, no-store',Vary:'Origin','Access-Control-Allow-Headers':'authorization,apikey,content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
const reply=(obj,status=200)=>Response.json(obj,{status,headers});
const db=async(path,body,method=body?'POST':'GET',auth='Bearer '+service)=>{
  const r=await fetch(base+path,{method,headers:{apikey:service,Authorization:auth,'Content-Type':'application/json',Prefer:'return=representation'},body:body&&JSON.stringify(body),signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error('unavailable');
  return r.json();
};
const rpc=(name,data={})=>db('/rest/v1/rpc/ug_'+name,data);
const checks='/rest/v1/ug_checks';
const last=async()=> (await db(checks+'?order=at.desc&limit=1'))[0];
async function remote(){
  const r=await fetch('https://raw.githubusercontent.com/Gryphon13/biblioteca-jogos/edicoes/data/portal.json?monitor='+Math.floor(Date.now()/300000),{signal:AbortSignal.timeout(14000)});
  if(!r.ok)return null;
  const {updated,checks,items}=await r.json();
  if(!Array.isArray(items)||!items.length)return null;
  return {updated,checks};
}
async function cardsRun(previous){
  const r=await fetch('https://api.github.com/repos/Gryphon13/nogrifo/actions/workflows/cartoes.yml/runs?branch=main&per_page=30',
    {headers:{'User-Agent':'Universo-Gryphon-monitor'},signal:AbortSignal.timeout(8500)});
  if(!r.ok)return null;
  // Um cancelamento não deve encobrir a última geração efetivamente concluída.
  const runs=(await r.json()).workflow_runs;
  if(!Array.isArray(runs)||!runs.length)return null;
  const done=runs.filter(x=>x.status==='completed'&&x.conclusion);
  const confirmed=done.find(x=>x.conclusion!=='cancelled');
  const run=confirmed||previous||done.at(-1);
  if(!run?.updated_at)return null;
  // Só autorizar a geração de segurança com consulta recente e fila livre.
  return {last:{updated_at:run.updated_at,conclusion:run.conclusion},
    idle:done.length===runs.length&&confirmed?.conclusion==='success'};
}
async function brevo(){
  const r=await fetch('https://api.brevo.com/v3/smtp/statistics/aggregatedReport?days=1',{headers:{'api-key':env('CP_BREVO_KEY')},redirect:'error',signal:AbortSignal.timeout(9000)});
  if(!r.ok){await r.body?.cancel();return {code:r.status}}
  const {requests,delivered,hardBounces}=await r.json();
  return {code:r.status,requests,delivered,hardBounces};
}
async function notify(list){
  const {email}=await db('/auth/v1/admin/users/'+owner);
  const r=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'Content-Type':'application/json','api-key':env('CP_BREVO_KEY')},signal:AbortSignal.timeout(12000),body:JSON.stringify({
    sender:{name:'Universo Gryphon',email},to:[{email}],subject:'Universo Gryphon · Confira as integrações',
    textContent:['As verificações detectaram problemas persistentes.',...list.map(i=>i.title+' — '+i.detail),'Confira os detalhes na Curadoria.','https://www.universogryphon.com.br/#painel/integracoes'].join('\n\n')
  })});
  return r.ok;
}
async function selectedSeries(){
  const [mira]=await db('/rest/v1/ug_mira?id=eq.1&select=escolhas');
  const ids=new Set(mira?.escolhas?.map(x=>x.id).filter(id=>id?.startsWith('series:')));
  if(!ids.size)return {};
  const works=[];
  for(;;){
    const batch=await db('/rest/v1/works?published=is.true&collected=is.true&kind=in.(Livro,HQ,Mang%C3%A1)&select=kind,title&order=title,id&limit=500&offset='+works.length);
    works.push(...batch);
    if(batch.length<500)break;
  }
  return Object.fromEntries(shelves(works).filter(g=>g.volumes&&ids.has('series:'+g.key)).map(g=>['series:'+g.key,g.name]));
}
async function coverMail(){
  const {email}=await db('/auth/v1/admin/users/'+owner);
  if(!email||!env('CP_BREVO_KEY'))return;
  const ticket=crypto.randomUUID();
  const series=await selectedSeries().catch(()=>({}));
  const due=await rpc('cover_due',{ticket,series});
  if(!due.length)return;
  const names={mira:'Na mira do Grifo',news:'Notícias fixadas',video:'Vídeos indicados'};
  const lines=due.map(({section,title,days})=>names[section]+' · '+title.replace(/\s+/g,' ')+' — há '+days+' dias na capa.');
  const textContent=[...lines,'É só um lembrete. Você pode manter tudo como está. Este aviso não se repete enquanto o item continuar fixado.',
    'https://www.universogryphon.com.br/#painel/capa'].join('\n\n');
  // Sem resposta, conservar a reserva para não duplicar um e-mail já aceito.
  const r=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',
    headers:{'Content-Type':'application/json','api-key':env('CP_BREVO_KEY')},signal:AbortSignal.timeout(12000),
    body:JSON.stringify({sender:{name:'Universo Gryphon',email},to:[{email}],
      subject:'Universo Gryphon · Há 11 dias ou mais na capa',textContent})});
  await rpc('cover_finish',{ticket,accepted:r.ok});
  await r.body?.cancel();
}
async function connectionsMail(){
  const {email}=await db('/auth/v1/admin/users/'+owner);
  const run=await rpc('new_connections');
  if(!run)return;
  let notice='check';
  try{
    const r=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'Content-Type':'application/json','api-key':env('CP_BREVO_KEY')},signal:AbortSignal.timeout(12000),body:JSON.stringify({
      sender:{name:'Universo Gryphon',email},to:[{email}],subject:'Universo Gryphon · '+run.total+(run.total===1?' nova conexão para revisar':' novas conexões para revisar'),
      textContent:['A varredura terminou. Veja o que entrou na sua fila de revisão.',run.titles.join('\n'),'Você pode editar, aprovar ou dispensar cada sugestão. Todas continuam privadas até sua aprovação.','https://www.universogryphon.com.br/#painel/conexoes'].join('\n\n')
    })});
    notice=r.ok?'sent':'retry';await r.body?.cancel();
  }catch{/* Sem confirmação da Brevo, não repetir um possível envio. */}
  await db('/rest/v1/ug_scans?notice=eq.sending&started=eq.'+encodeURIComponent(run.started),{notice,notice_at:new Date().toISOString()},'PATCH');
}
const scanInfo=async()=> (await db('/rest/v1/ug_scans?order=started.desc&limit=1'))[0];
async function linkStatus(){
  const statusPath='/rest/v1/ug_link_service?id=eq.true';
  const [service]=await db(statusPath);
  const probe=async path=>{
    const res=await fetch('https://nogrifo.com.br/'+path,{redirect:'error',signal:AbortSignal.timeout(6000)});
    if(!res.ok)return false;
    if(path==='health.json')return (await res.json()).site==='nogrifo';
    const page=await res.text();
    return isGrifoPage(page);
  };
  const [directory,home,path,code]=await Promise.all([
    db('/rest/v1/rpc/ng_catalog',{}),
    probe('health.json').catch(()=>false),probe('kafka/').catch(()=>false),
    db('/rest/v1/rpc/ng_go',{code:'inicio',measure:false}).catch(()=>null)
  ]);
  const ready=!!(home&&path&&code);
  const now=new Date().toISOString();
  const pending=!service.first_ok&&Date.now()-Date.parse(service.started)<24*3600000;
  await db(statusPath,{ready,checked:now,first_ok:service.first_ok||(ready?now:null)},'PATCH');
  const broken=directory.links.filter(r=>r.active&&!r.valid&&(!r.expires||Date.parse(r.expires)>Date.now()));
  const alert=!!broken.length||!ready&&!pending;
  const info=ready?'nogrifo.com.br · HTTPS ativo':pending?'Aguardando DNS e HTTPS':'O domínio curto não respondeu';
  return {id:'links',title:'No Grifo · Central de links',at:now,state:alert?'warn':ready?'ok':'waiting',alert,
   detail:info+' · '+directory.links.length+' atalhos · '+broken.length+' para revisar',
   more:[ready?'Redirecionamento e consulta do catálogo disponíveis.':'A Central usa o endereço do Universo Gryphon até a confirmação do domínio.',
     ...broken.slice(0,10).map(r=>'/'+r.slug+' · destino indisponível')]};
}
async function scan(scheduled,previous){
  const links=linkStatus().catch(()=>({id:'links',title:'No Grifo · Central de links',state:'warn',detail:'Falha ao consultar os atalhos.',at:new Date().toISOString(),more:[],alert:true}));
  const [report,mail,data,generation]=await Promise.all([remote().catch(()=>null),brevo().catch(()=>({code:0})),rpc('signals'),cardsRun(previous?.items?.lastCards).catch(()=>null)]);
  const cards=generation?.last;
  data.connections=await scanInfo().catch(()=>null);
  const summary=summarize(data,{report,mail,cards},previous?.items);
  // Mesmo dez cancelamentos ou uma recusa de acesso não reiniciam a contagem.
  summary.lastCards=cards||previous?.items?.lastCards;
  summary.cardsIdle=generation?.idle===true;
  summary.items.push(await links);
  const incidents=summary.items.filter(i=>i.alert).flatMap(incidentsOf);
  const since={};
  for(const i of incidents)since[incidentKey(i)]=previous?.items.since?.[incidentKey(i)]||data.now;
  // A consulta indisponível tem aviso independente. Não encerra um erro
  // anterior de geração nem autoriza repetir um aviso já entregue.
  if(!cards&&previous?.items?.since?.cards)since.cards=previous.items.since.cards;
  const notified=(previous?.notified||[]).filter(id=>Object.hasOwn(since,id));
  const [row]=await db(checks,{items:{...summary,mail,since},notified});
  // O backup tem prazo próprio. Os outros avisos aguardam duas horas. Nunca reenviar um alerta já aceito.
  const send=incidents.filter(i=>!notified.includes(incidentKey(i))&&(i.id==='backup'||Date.parse(data.now)-Date.parse(since[incidentKey(i)])>=7200000));
  if(scheduled&&send.length&&await notify(send).catch(()=>false)){
    await db(checks+'?id=eq.'+row.id,{notified:notified.concat(send.map(incidentKey))},'PATCH');
  }
  return row;
}
async function handler(req){
  if(req.method==='OPTIONS')return new Response(null,{headers});
  if(req.method!=='POST')return reply({},405);
  const bearer=req.headers.get('x-ug-cron'),auth=req.headers.get('Authorization');
  if(bearer){
    if(!await rpc('worker_ok',{bearer}))return reply({},403);
  }else if(!auth?.startsWith('Bearer ')||(await db('/auth/v1/user',null,'GET',auth).catch(()=>null))?.id!==owner)return reply({},403);
  const {action,section}=await req.json();
  if(bearer&&action==='links')return reply(await linkStatus());
  if(bearer&&action!=='scan'||!bearer&&!['read','badge','verify','import'].includes(action))return reply({},400);
  let row=await last(),message='';
  if(action==='import'){
    const started=await rpc('request_check',{kind:'import'});
    message=started?'Nova consulta solicitada. Confira o resultado em até 15 minutos.':'A importação já está em andamento ou não requer nova tentativa.';
  }
  if(action==='verify'&&!section){
    if(await rpc('request_check',{kind:'verify'})){
      const before=await rpc('signals');
      let ready=false;
      for(let n=0;n<5&&!ready;n++){
        await new Promise(res=>setTimeout(res,1250));
        const current=await rpc('signals');
        ready=Object.values(current.profiles).every(p=>Date.parse(p.at)>Date.parse(before.now)-1000);
      }
      message=ready?'Verificação concluída.':'Consulta enviada. A confirmação da Meta ainda pode demorar.';
    }else message='Já houve uma consulta neste minuto. Confira os horários abaixo.';
  }
  const daily=!!bearer&&atTwo();
  if((bearer||action==='verify'||!row)&&await rpc('request_check',{kind:'scan'}))row=await scan(daily,row);
  if(bearer){
    if(daily){
      const jobs=await Promise.allSettled([connectionsMail(),coverMail()]);
      if(jobs.some(x=>x.status==='rejected'))return reply({ok:false},502);
    }
    return reply({ok:true});
  }
  if(!row)return reply({},503);
  const d=await rpc('signals'),tasks=pending(d);
  d.connections=await scanInfo().catch(()=>null);
  const {items}=summarize(d,{report:row?.items.report,mail:row?.items.mail},row?.items);
  // As contagens para conferência só são entregues ao dono autenticado.
  const backup=items.find(i=>i.id==='backup');
  if(backup&&d.backup?.review?.stamp)backup.review=d.backup.review;
  const generation=row.items.items.find(x=>x.id==='cards');
  if(generation)items.push(generation);
  const linkItem=row.items.items.find(x=>x.id==='links');
  items.push(linkItem||{id:'links',title:'No Grifo · Central de links',state:'waiting',detail:'Aguardando a primeira verificação',more:[],at:null});
  for(const i of items){
    const saved=row.items.items.find(x=>x.id===i.id);
    if(saved&&(i.id==='mail'||i.id==='editions'||saved.state==='warn'&&i.state==='ok'&&i.id!=='backup'&&i.id!=='ig'&&i.id!=='cp'))Object.assign(i,saved);
  }
  if(Date.parse(d.now)-Date.parse(row.at)>3*3600000)items.unshift({id:'monitor',title:'Monitor de integrações',state:'error',detail:'Verificação automática atrasada',at:row.at,more:[]});
  if(action==='verify'&&section){
    const checked=items.find(i=>i.id===section);
    message=checked?checked.title+' · '+checked.detail+'. '+(checked.at?'Registro de '+new Date(checked.at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})+' (Brasília). ':'')+
      (checked.state==='ok'?'Tudo certo.':checked.more.find(v=>v.startsWith('Falharam'))||'O registro foi consultado. A próxima coleta é automática.'):'Consulta concluída.';
  }
  const issues=items.filter(i=>['error','warn'].includes(i.state)).length;
  if(action==='badge')return reply({tasks,issues});
  return reply({items,tasks,issues,message,at:row.at,history:await rpc('uptime')});
}
const origins=new Set(["https://gryphon13.github.io","https://www.universogryphon.com.br","https://universogryphon.com.br"]);
Deno.serve(async req=>{
  const response=await handler(req).catch(()=>reply({message:'Não foi possível verificar as integrações agora.'},503));
  const origin=req.headers.get('origin');
  if(origins.has(origin))response.headers.set('Access-Control-Allow-Origin',origin);
  return response;
});
