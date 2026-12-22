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
  if(!r.ok)return 0;
  const {requests}=await r.json();
  return Number.isSafeInteger(requests)&&requests>=0?Math.max(0,300-requests):0;
}
async function mail(email,subject,body,cancel){
  if(!await sender())return false;
  const exit=site+'/carta/#sair/'+cancel;
  const response=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:provider,
    signal:AbortSignal.timeout(9000),body:JSON.stringify({
      sender:{name:'Universo Gryphon',email:address},replyTo:{email:'universogryphon@gmail.com'},to:[{email}],subject,
      textContent:body+'\n\nUniverso Gryphon · Carta do Grifo\nCancelar inscrição em um clique\n'+exit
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
      if(dest.email&&dest.cancel)state=await mail(dest.email,batch.subject,batch.body,dest.cancel).catch(()=>false)?'accepted':'unknown';
      await op('finish',{...claim,state});
    }
  }
  await Promise.allSettled(Array.from({length:4},worker));
}
Deno.serve(async req=>{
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
      if(typeof data.token!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(data.token))return error('Link inválido.');
      return reply(await op(action,{token:data.token}));
    }
    if(action==='health')return reply({ready:await quota()>40});
    if(['subscribe','send','resume'].includes(action)&&!await sender())return error('Carta pausada até a autenticação do remetente.',503);
    if(action==='subscribe'){
      const email=typeof data.email==='string'?data.email.trim().toLowerCase():'';
      if(data.website||data.consent!==true||email.length>254||!/^[a-z0-9._%+~-]+@[a-z0-9.-]+\.[a-z]{2,63}$/.test(email))return error('Confira o e-mail.');
      const credits=await quota();
      const row=await op('subscribe',{email,credits,net:await networkTag(req)});
      if(row.blocked)return error('Inscrições pausadas. Tente novamente amanhã.',429);
      if(row.token&&!await mail(email,'Confirme sua inscrição na Carta do Grifo',
        'Você pediu para receber a seleção semanal gratuita de ensaios, notícias, vídeos e indicações do Universo Gryphon. Confirme em até 48 horas.\n\n'+
        site+'/carta/#confirmar/'+row.token+'\n\nSe não foi você, ignore esta mensagem. O pedido expira sozinho.',row.cancel))throw Error();
      return reply({ok:true});
    }
    const jwt=req.headers.get('authorization');
    if(!['review','save','send','resume'].includes(action)||!/^Bearer [\w.-]+$/.test(jwt)||await rpc('ug_curador',{},jwt).catch(()=>false)!==true)return error('Entre como curador.',403);
    const credits=await quota().catch(()=>0);
    const args={credits,week:data.week,version:data.version};
    if(action==='save'){
      if(typeof data.subject!=='string'||typeof data.body!=='string'||!data.subject.trim()||!data.body.trim()||/[\r\n]/.test(data.subject)||data.subject.length>150||data.body.length>16000)return error('Confira o assunto e o texto.');
      Object.assign(args,{subject:data.subject,body:data.body});
    }
    if(action==='send'||action==='resume')Object.assign(args,{count:data.count,approval:data.approval});
    const result=await op(action,args);
    if(result.changed||result.blocked)return error('A edição, a lista ou o saldo mudou. Reabra a Carta e confira os dados.',409);
    if(action==='send'||action==='resume'){
      await deliver(result);
      return reply(await op('review',{credits:await quota().catch(()=>0)}));
    }
    return reply(result);
  }catch{return error('Não consegui confirmar a operação. Confira a conexão e tente novamente.',503)}
});
