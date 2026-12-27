import {ref,seal,open,register,destination,cancel,listOK} from './contacts.js';
import {valid,plain,markup,visible} from './layout.js';
const env=k=>Deno.env.get(k)||'';
const service=env('SUPABASE_SERVICE_ROLE_KEY'), base=env('SUPABASE_URL');
const site='https://www.universogryphon.com.br';
const origins=new Set([site,'https://universogryphon.com.br','https://gryphon13.github.io']);
const provider={'api-key':env('CP_BREVO_KEY'),'Content-Type':'application/json'};
async function rpc(name,data,jwt='Bearer '+service){
  const r=await fetch(base+'/rest/v1/rpc/'+name,{method:'POST',headers:{
    apikey:service,Authorization:jwt,'Content-Type':'application/json'},body:JSON.stringify(data)});
  if(!r.ok)throw Error('db');
  return r.json();
}
const op=(op,args)=>rpc('ug_letter_op',{op,args});
const address="carta@universogryphon.com.br";
async function sender(){
  return await rpc('ug_letter_sender',{})===address?address:null;
}
async function quota(){
  if(!provider['api-key']||!await sender())return 0;
  const r=await fetch('https://api.brevo.com/v3/smtp/statistics/aggregatedReport?days=1',
    {headers:provider,redirect:'error',signal:AbortSignal.timeout(7000)});
  if(!r.ok)throw Object.assign(Error('quota'),{status:r.status});
  const {requests}=await r.json();
  if(!Number.isSafeInteger(requests)||requests<0)throw Error('quota');
  return Math.max(0,300-requests);
}
// Apenas a indicação do formulário usa cache. Toda operação de envio consulta a cota real.
async function health(){
  const cache=(op,args={})=>rpc('ug_letter_health',{op,args});
  let row=await cache('read');
  if(row.pending&&row.ready==null){
    await new Promise(resolve=>setTimeout(resolve,800));
    row=await cache('read');
  }
  if(row.pending&&row.ready==null)return {pending:true};
  if(!row.lease)return {ready:row.ready===true};
  const lease=row.lease;
  let ready;
  try{
    ready=await quota()>40&&await listOK();
  }catch(e){
    const limited=e.status===429;
    await cache(limited?'limited':'failure',{lease});
    return {ready:limited&&row.ready===true};
  }
  await cache('store',{lease,ready});
  return {ready};
}
async function mail(email,subject,body,cancel,layout,tag){
  if(!await sender())return false;
  const exit=cancel?site+'/carta/#sair/'+cancel:'';
  const response=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:provider,
    signal:AbortSignal.timeout(9000),body:JSON.stringify({
      sender:{name:'Universo Gryphon',email:address},replyTo:{email:'universogryphon@gmail.com'},to:[{email}],subject,
      ...(layout?{htmlContent:markup(layout,exit)}:{}),
      ...(tag?{tags:[tag]}:{}),
      ...(cancel?{headers:{'List-Unsubscribe':'<'+base+'/functions/v1/ug-carta/unsubscribe/'+cancel+'>',
        'List-Unsubscribe-Post':'List-Unsubscribe=One-Click'}}:{}),
      textContent:body+(cancel?'\n\nUniverso Gryphon · Carta do Grifo\nCancelar inscrição em um clique\n'+exit:'')
    })});
  return response.ok;
}
async function networkTag(req){
  const ip=req.headers.get('cf-connecting-ip')||req.headers.get('x-forwarded-for')?.split(',')[0].trim()||'shared';
  const enc=new TextEncoder(),key=await crypto.subtle.importKey('raw',enc.encode(service),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const sig=await crypto.subtle.sign('HMAC',key,enc.encode('letter/'+ip));
  return Array.from(new Uint8Array(sig).slice(0,16),x=>x.toString(16).padStart(2,'0')).join('');
}
async function deliver(batch){
  const ids=batch.ids.slice();
  async function worker(){
    while(ids.length){
      const claim={week:batch.week,id:ids.shift()};
      const dest=await op('claim',claim);
      if(!dest.claimed)continue;
      let state='skipped';
      if(dest.contact&&dest.cancel){
        let email;
        try{email=await destination(dest)}
        catch{await op('release',claim);continue}
        if(email)state=await mail(email,batch.subject,batch.body,dest.cancel,batch.layout,'carta-'+batch.week).catch(()=>false)?'accepted':'unknown';
      }
      await op('finish',{...claim,state});
    }
  }
  await Promise.allSettled(Array.from({length:4},worker));
}
Deno.serve(async req=>{
  // RFC 8058. O endereço é individual. Pré-visualizações por GET não cancelam.
  const path=new URL(req.url).pathname;
  const unsubscribe=path.match(/\/ug-carta\/unsubscribe\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/);
  if(unsubscribe){
    const stop=status=>new Response(null,{status,headers:{'Cache-Control':'no-store'}});
    if(req.method!=='POST')return stop(405);
    if(Number(req.headers.get('content-length'))>4096)return stop(413);
    const fields=await req.formData().catch(()=>null);
    if(fields?.get('List-Unsubscribe')!=='One-Click')return stop(400);
    try{await cancel(op,unsubscribe[1]);return stop(204)}catch{return stop(503)}
  }
  const origin=req.headers.get('origin');
  if(!origins.has(origin))return new Response(null,{status:403});
  const headers={Vary:'Origin','Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'apikey, content-type, authorization',
    'Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
  const reply=(data,status=200)=>Response.json(data,{headers,status});
  const error=(message,status=400)=>reply({message},status);
  if(req.method==='OPTIONS')return new Response(null,{headers,status:204});
  const key=env('UG_CONTACT_API_KEY')||'sb_publishable_uv9mC4MnKO0SMSDt-N6Opg_SgfjOC24';
  if(!key||req.headers.get('apikey')!==key||req.method!=='POST')return error('Acesso indisponível.',403);
  if(!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length'))>80000)return error('Pedido inválido.');
  try{
    const data=await req.json(),action=data?.action;
    if(action==='confirm'||action==='cancel'){
      const m=typeof data.token==='string'&&data.token.match(/^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?:\.([A-Za-z0-9_-]{40,390}))?$/);
      if(!m)return error('Link inválido.');
      const [,token,code]=m;
      if(action==='cancel')return reply(await cancel(op,token));
      if(!code)return reply({ok:false});
      const email=await open(token,code).catch(()=>null);
      if(!email)return error('Link inválido.');
      const args={token,ref:await ref(email)};
      if(!(await op('pending',args)).ok)return reply({ok:false});
      const contact=await register(email);
      return reply(await op('confirm',{...args,contact}));
    }
    if(action==='archive'){
      if(data.week&&!/^\d{4}-\d{2}-\d{2}$/.test(data.week))return error('Data inválida.');
      const result=await op('archive',{week:data.week||null});
      if(result.issue?.layout)result.issue.layout.blocks=visible(result.issue.layout);
      return reply(result);
    }
    if(action==='health')return reply(await health());
    if(['subscribe','send','resume'].includes(action)&&!await sender())return error('Carta pausada até a autenticação do remetente.',503);
    if(action==='subscribe'){
      const email=typeof data.email==='string'?data.email.trim().toLowerCase():'';
      if(data.website||data.consent!==true||email.length>254||!/^[a-z0-9._%+~-]+@[a-z0-9.-]+\.[a-z]{2,63}$/.test(email))return error('Confira o e-mail.');
      const credits=await quota().catch(()=>0);
      const row=await op('subscribe',{ref:await ref(email),credits,net:await networkTag(req)});
      if(row.limited)return error('Muitas inscrições agora, tente mais tarde',429);
      if(row.blocked)return error('Inscrições pausadas. Tente novamente amanhã.',429);
      if(row.token&&!await mail(email,'Confirme sua inscrição na Carta do Grifo',
        'Você pediu para receber a Carta do Grifo. De vez em quando, enviamos uma seleção gratuita de ensaios, notícias, vídeos e indicações do Universo Gryphon. Confirme em até 48 horas.\n\n'+
        site+'/carta/?v=ug156#confirmar/'+await seal(row.token,email)+'\n\nSe não foi você, ignore esta mensagem. O pedido expira sozinho.',row.cancel).catch(()=>false)){
        await op('confirmation_failed',{token:row.token});
        return error('Falha ao enviar a confirmação. Tente novamente agora.',503);
      }
      return reply({ok:true});
    }
    const jwt=req.headers.get('authorization');
    if(!['review','save','send','resume','proof'].includes(action)||!/^Bearer [\w.-]+$/.test(jwt)||await rpc('ug_curador',{},jwt).catch(()=>false)!==true)return error('Entre como curador.',403);
    const credits=await quota().catch(()=>0);
    const args={credits,week:data.week,version:data.version};
    if(action==='save'){
      if(typeof data.subject!=='string'||typeof data.body!=='string'||!data.subject.trim()||!data.body.trim()||/[\r\n]/.test(data.subject)||data.subject.length>150||data.body.length>16000)return error('Confira o assunto e o texto.');
      if(data.layout&&(!valid(data.layout)||plain(data.layout).trim()!==data.body.trim()))return error('Confira os blocos, links e imagens da Carta.');
      Object.assign(args,{subject:data.subject,body:data.body,layout:data.layout||null});
    }
    if(action==='send'||action==='resume')Object.assign(args,{count:data.count,approval:data.approval});
    if(action==='proof')args.approval=data.approval;
    if(['send','resume'].includes(action)&&!await listOK())return error('Confira a lista da Carta.',503);
    const result=await op(action,args);
    if(result.changed||result.blocked)return error('A edição, a lista ou o saldo mudou. Reabra a Carta e confira os dados.',409);
    if(action==='proof'){
      if(!await mail('universogryphon@gmail.com','[Prévia] '+result.subject,result.body,null,result.layout))return error('Falha ao enviar a prévia.',503);
    }
    if(action==='send'||action==='resume')await deliver(result);
    const state=['proof','send','resume'].includes(action)?await op('review',{week:args.week,credits:await quota().catch(()=>0)}):result;
    if(state.issue?.approved){
      const stats=await fetch('https://api.brevo.com/v3/smtp/statistics/aggregatedReport?days=30&tag=carta-'+state.week,
        {headers:provider,redirect:'error',signal:AbortSignal.timeout(5000)}).then(r=>r.ok?r.json():null).catch(()=>null);
      if(stats)state.stats={delivered:stats.delivered,clicks:stats.clicks};
    }
    return reply(state);
  }catch{return error('Não consegui confirmar a operação. Confira a conexão e tente novamente.',503)}
});
