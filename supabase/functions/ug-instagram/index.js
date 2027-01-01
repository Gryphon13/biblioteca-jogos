import {nextNotice} from '../avisos.js';
import {publishedLink,needsPostLink} from './story-link.js';
import {picture} from './pictures.js';
import {withMusic,postLink,kit,validPages,MAX_PAGES} from './kit.js';
import {storyFrames,verticalPages,storyLinks,storyMail} from './story-pack.js';
import {continuationWarning} from './continuacao.js';
import {reminder,current,fingerprint,rotate,shouldRotate,inspect} from './access.js';
// O endereço do perfil é fixo. As credenciais ficam nos segredos da função.
const env=k=>Deno.env.get(k)||'';
const base=env('SUPABASE_URL'),service=env('SUPABASE_SERVICE_ROLE_KEY');
const ig=env('UG_INSTAGRAM_ID'),seed=env('UG_INSTAGRAM_TOKEN');
const ownerId='e5723e52-41e4-46cd-85cb-37ae533251d4';
const host='https://graph.facebook.com/v25.0/';
const checkCaption=content=>check((content.caption.match(/[#＃][\p{L}\p{M}\p{N}_]+/gu)?.length||0)<=5,'Use até 5 hashtags na legenda do feed.');
function checkMeta(content){
  check(!content.storyOnly,'O Story avulso é publicado manualmente no Instagram.');
  checkCaption(content);
  // A fila sempre usa a Meta, independentemente do formato salvo pela tela.
  const warning=continuationWarning({...content,delivery:'automatic'});
  check(!warning,warning);
}
const cors={Vary:'Origin','Access-Control-Allow-Headers':'authorization,apikey,content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
const reply=(obj,status=200)=>Response.json(obj,{status,headers:cors});
class Issue extends Error{}
function check(ok,why){if(!ok)throw new Issue(why)}
const raw='https://raw.githubusercontent.com/Gryphon13/biblioteca-jogos/edicoes/data/';
const enc=encodeURIComponent;
async function api(path,method='GET',body,auth='Bearer '+service){
  const r=await fetch(base+path,{headers:{Authorization:auth,apikey:service,'Content-Type':'application/json',Prefer:'return=representation'},method,body:body&&JSON.stringify(body),signal:AbortSignal.timeout(15000)});
  if(!r.ok&&path==='/rest/v1/rpc/ug_feed_manual'&&r.status===409&&(await r.json().catch(()=>null))?.code==='23505')
    throw new Issue('Este link já foi registrado em outra pauta. Confira a publicação.');
  if(!r.ok)throw new Error('Banco indisponível');
  return r.json();
}
const db=(path,...a)=>api('/rest/v1/'+path,...a);
const storage=(path,body)=>api('/storage/v1/object/'+path,'POST',body);
async function owner(req){
  const a=req.headers.get('authorization')||'';
  if(!a.startsWith('Bearer '))return false;
  const r=await fetch(base+'/auth/v1/user',{headers:{apikey:service,Authorization:a}});
  return r.ok&&(await r.json()).id===ownerId;
}
async function graph(token,path,params=null){
  const r=await fetch(host+path,{method:params?'POST':'GET',headers:{Authorization:'Bearer '+token},body:params?new URLSearchParams(params):undefined,signal:AbortSignal.timeout(15000)});
  const d=await r.json();
  if(!r.ok||d.error){
    const code=Number(d.error?.code||r.status);
    throw Object.assign(new Issue('A Meta recusou a solicitação. Confira as permissões e a conta. Código '+code),{code});
  }
  return d;
}
const accessPath='ug_ig_access?profile=eq.universo.gryphon';
async function readingAccount(token,checkMedia=false){
  const id='17841480498928198';
  check(token,'Acesso de leitura ausente.');
  const user=await graph(token,id+'?fields=id,username');
  if(user.id!==id||user.username!=='fabiosouza.psi')
    throw Object.assign(new Issue('Perfil de leitura incorreto.'),{code:190});
  if(checkMedia){
    const media=await graph(token,id+'/media?limit=1&fields=id');
    check(Array.isArray(media.data),'Leitura indisponível.');
  }
  return token;
}
async function account(token){
  if(token===undefined)token=await current(seed,(await db(accessPath))[0]);
  check(/^\d+$/.test(ig)&&token,'Conecte o Instagram @universo.gryphon antes de enviar.');
  const user=await graph(token,ig+'?fields=id,username');
  check(user.id===ig&&user.username==='universo.gryphon','O perfil conectado não corresponde ao Universo Gryphon.');
  return token;
}
async function validate(content,at=Date.now()){
  const items=content.items;
  check(content.caption?.trim()&&content.caption.length<=2200,'Revise a legenda.');
  check(!content.until||Date.parse(content.until)>at,'Oferta expirada ou horário posterior ao fim da oferta.');
  const groups=new Map();
  for(const g of items){
    if(g.price==null)continue;
    check(!g.until||Date.parse(g.until)>at,'Oferta encerrada antes do envio.');
    const key=g.shop==='PS Store'?'psn':g.shop==='Xbox'?'xbox':'store';
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(g);
  }
  for(const [key,games] of groups){
    const res=await fetch(raw+key+'.json?check='+Math.floor(Date.now()/300000),{signal:AbortSignal.timeout(16000)});
    check(res.ok,'Não foi possível conferir a loja.');
    const feed=await res.json();
    for(const g of games){
      const date=key==='store'?feed.checked[g.shop]:feed.checked;
      const r=feed.games.find(i=>i.id===g.id&&i.shop===g.shop);
      check(Date.parse(date)>=Date.now()-36*3600000&&r&&!r.member&&r.price===g.price&&r.currency===g.currency&&r.discount===g.discount&&(!r.until||Date.parse(r.until)>at),'Confira novamente o preço e a disponibilidade de '+g.title);
    }
  }
}
async function ready(token,id){
  for(let n=0;n<10;n++){
    const result=await graph(token,id+'?fields=status_code');
    if(result.status_code==='FINISHED')return;
    check(result.status_code==='IN_PROGRESS','A Meta não processou uma das imagens.');
    await new Promise(r=>setTimeout(r,1800));
  }
  throw new Issue('A Meta demorou a processar o carrossel.');
}
// Uma reserva gera uma pasta UUID exclusiva e páginas numeradas a partir de zero.
function validFiles(files){
  if(!Array.isArray(files)||!files.length||files.length>MAX_PAGES||typeof files[0]!=='string')return false;
  const folder=files[0].split('/')[0];
  return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(folder)&&
    files.every((file,i)=>file===folder+'/'+i+'.jpg');
}
async function cleanup(files){
  if(!validFiles(files))return false;
  const deleted=await api('/storage/v1/object/ug-posts','DELETE',{prefixes:files}).catch(()=>null);
  if(!Array.isArray(deleted))return false;
  if(files.every(file=>deleted.some(item=>item?.name===file)))return true;
  // Uma exclusão anterior pode ter funcionado e a resposta se perdido.
  const prefix=files[0].split('/')[0]+'/';
  const left=await storage('list/ug-posts',{prefix,limit:1}).catch(()=>null);
  return Array.isArray(left)&&left.length===0;
}
const fileArray=files=>enc('{'+files.join(',')+'}');
async function releaseFiles(where,files){
  if(!await cleanup(files))return false;
  // O estado, a tentativa e a lista precisam continuar iguais após o Storage.
  // Não tocar em updated: ele data a publicação ou inicia a espera de dez minutos.
  const rows=await db(where+'&files=eq.'+fileArray(files)+'&select=post','PATCH',{files:[]});
  return rows.length===1;
}
async function notice(subject,content,route='divulgacao',attachment,automatic=false){
  const {email}=await api('/auth/v1/admin/users/'+ownerId);
  check(email&&env('CP_BREVO_KEY'),'Aviso indisponível.');
  const r=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'Content-Type':'application/json','api-key':env('CP_BREVO_KEY')},body:JSON.stringify({
    ...(automatic?nextNotice():{}),sender:{name:'Universo Gryphon',email},to:[{email}],subject:'Universo Gryphon · '+subject,
    attachment,textContent:route?content+'\n\nhttps://www.universogryphon.com.br/#'+route:content
  }),signal:AbortSignal.timeout(12000)});
  check(r.ok,'Falha no aviso.');
}
async function availableStoryMail(){
  const key=env('CP_BREVO_KEY');
  if(!key)return false;
  // Mesma margem diária da Carta. Uma sequência inteira consome um e-mail.
  const r=await fetch('https://api.brevo.com/v3/smtp/statistics/aggregatedReport?days=1',{
    headers:{'api-key':key},redirect:'error',signal:AbortSignal.timeout(7000)});
  if(!r.ok)return false;
  const {requests}=await r.json();
  return Number.isSafeInteger(requests)&&requests>=0&&requests<300;
}
async function independentStory(data,filter){
  const source='ug_divulgacao?id=eq.'+data.id+'&revision=eq.'+data.revision+'&status=eq.approved';
  const [row]=await db(source);
  const frames=row?.approved_at&&storyFrames(row.content);
  check(frames,'Salve e revise a versão atual do Story.');
  const preview=data.action==='storyLinks';
  if(!preview){
    check(verticalPages(data.pages,frames.length),'Confira todas as imagens do Story em 1080 × 1920.');
    check(await availableStoryMail().catch(()=>false),'Cota de e-mail indisponível ou esgotada. Tente novamente mais tarde.');
  }
  const links=await storyLinks(row.content,db);
  if(preview)return reply({links});
  const pack=storyMail(row.content,frames,data.pages,links);
  const reserved=await db('rpc/ug_reservar_story','POST',{p:data.id,v:data.revision});
  check(reserved,'A versão mudou ou já foi solicitada. Confira a pauta e aguarde um minuto antes de reenviar.');
  // A reserva compartilhada também aceita rascunhos do Contraponto. Aqui, só a
  // versão aprovada ainda vigente pode sair, mesmo com demora nas consultas.
  const [confirmed]=await db(source+'&select=approved_at');
  check(confirmed?.approved_at,'A revisão mudou. Reabra a pauta antes de enviar.');
  const heading=[...row.content.headline];
  const subject=heading.length>120?heading.slice(0,119).join('')+'…':row.content.headline;
  await notice(subject+(frames.length===1?' · Story':' · Stories')+' para o Instagram',pack.body,null,pack.attachment);
  const accepted=new Date().toISOString();
  const saved=await db('ug_story_email'+filter,'PATCH',{accepted}).catch(()=>[]);
  return reply({accepted,links,recorded:saved.length===1});
}
async function maintenance(reading=false){
  const now=Date.now(),path=reading?'ug_ig_access?profile=eq.fabiosouza.psi':accessPath;
  const initial=reading?env('CONTRAPONTO_INSTAGRAM_TOKEN'):seed;
  const verify=reading?token=>readingAccount(token,true):account;
  const lock=new Date(now+180000).toISOString();
  const [info]=await db(path+'&locked_until=lt.'+enc(new Date(now).toISOString()),'PATCH',{locked_until:lock});
  if(!info)return;
  const save=async patch=>{
    const [saved]=await db(path+'&locked_until=eq.'+enc(lock),'PATCH',patch);
    check(saved,'Verificação interrompida.');
    Object.assign(info,saved);
  };
  try{
    const id=await fingerprint(initial);
    const patch={checked_at:new Date(now).toISOString()};
    let active;
    try{
      const credential=await current(initial,info);
      active=reading?await readingAccount(credential,!info.checked_at||info.credential_id!==id||info.checked_at===info.renewed_at):await account(credential);
      patch.status='valid';
      if(info.credential_id&&info.credential_id!==id){
        Object.assign(patch,{expires_at:reading?null:new Date(now+60*86400000).toISOString(),estimated:true,
          last_notice:null,rotation:null,attempted_at:null,renewed_at:null,sealed:null});
      }
      patch.credential_id=id;
    }catch(error){
      patch.status=[10,102,190,200].includes(error.code)||!initial?'invalid':'unavailable';
    }
    const secret=env('UG_META_APP_SECRET'),state={...info,...patch};
    if(active&&secret&&shouldRotate(state,now)){
      Object.assign(patch,await rotate(state,now,initial,secret,active,verify));
    }
    await save(patch);
    const alert=reminder(info,now);
    if(alert){
      await notice(alert.subject,alert.message,reading?'contraponto/curadoria':'divulgacao',undefined,true);
      await save({last_notice:alert.level});
    }
  }finally{await save({locked_until:new Date(0).toISOString()})}
}
async function digest(){
  const r=await fetch(raw+'garimpo.json');
  const edition=await r.json();
  if(!r.ok||edition.entries?.length<5||Date.parse(edition.checked)<Date.now()-36*3600000)return;
  await notice('Garimpo para revisar','A nova seleção da semana já está disponível. Confira os jogos, ajuste suas frases e escolha quando publicar no @universo.gryphon. Só uma confirmação de envio na Central publica no Instagram.','divulgacao',undefined,true);
}
async function run(){
  const now=new Date().toISOString();
  const pending=await db('ug_envios?state=eq.queued&due=lte.'+enc(now)+'&order=due&limit=1');
  if(!pending.length)return;
  const job=pending[0],where='ug_envios?post=eq.'+job.post+'&revision=eq.'+job.revision+'&due=eq.'+enc(job.due);
  async function change(from,state,extra={}){
    const rows=await db(where+'&state=eq.'+from,'PATCH',{updated:new Date().toISOString(),state,...extra});
    return rows.length===1;
  }
  if(!await change('queued','running'))return;
  let sending=false;
  try{
    const [row]=await db('ug_divulgacao?id=eq.'+job.post+'&revision=eq.'+job.revision+'&status=eq.approved');
    check(row?.approved_at,'A versão não está aprovada.');
    checkMeta(row.content);
    check(!withMusic(row.content),'Finalize a publicação com música pelo aplicativo.');
    check(validFiles(job.files),'Confira as imagens da tentativa.');
    check(Date.now()-Date.parse(job.due)<30*60000,'O horário agendado passou. Selecione um novo horário.');
    const token=await account();
    await validate(row.content);
    const invite=job.collaboration==='pending';
    check(invite===(row.content.inviteProfessional===true),'A escolha da colaboração mudou. Revise a pauta.');
    const feed={caption:row.content.caption};
    if(invite)feed.collaborators=JSON.stringify(['fabiosouza.psi']);
    const many=job.files.length>1;
    const children=await Promise.all(job.files.map(async file=>{
      const {signedURL}=await storage('sign/ug-posts/'+file,{expiresIn:1800});
      const image_url=base+'/storage/v1'+signedURL;
      const {id}=await graph(token,ig+'/media',{image_url,...(many?{is_carousel_item:'true'}:feed)});
      check(id,'Falha ao preparar a imagem.');
      await ready(token,id);
      return id;
    }));
    const container=many?(await graph(token,ig+'/media',{media_type:'CAROUSEL',children:children.join(','),...feed})).id:children[0];
    check(container,'A Meta não preparou o carrossel.');
    if(many)await ready(token,container);
    check(!row.content.until||Date.parse(row.content.until)>Date.now(),'Prazo esgotado.');
    if(!await change('running','sending',{container}))return;
    sending=true;
    const {id}=await graph(token,ig+'/media_publish',{creation_id:container});
    check(id,'Sem confirmação de publicação.');
    const link=await graph(token,id+'?fields=permalink').then(o=>postLink(o.permalink)||null).catch(()=>null);
    await change('sending','sent',{link,media_id:id,result:'Publicado em @universo.gryphon'});
  }catch(e){
    const result=sending?'Confira o Instagram. O envio não será repetido sem confirmação.':e instanceof Issue?e.message:'Falha ao preparar o envio. Nada foi publicado.';
    await change(sending?'sending':'running',sending?'uncertain':'failed',{result});
    await notice('Confira o envio de '+job.post,result,'divulgacao',undefined,true).catch(()=>{});
  }finally{await releaseFiles(where+'&state=in.(sent,uncertain,failed)',job.files).catch(()=>{})}
}
async function upload(path,file){
  const arr=new Uint8Array(await file.arrayBuffer());
  check(file.type==='image/jpeg'&&arr[0]===255&&arr[1]===216&&arr.length<2097152,'Imagem JPEG inválida.');
  const r=await fetch(base+'/storage/v1/object/ug-posts/'+path,{method:'POST',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'image/jpeg'},body:arr});
  check(r.ok,'Não foi possível salvar a imagem aprovada.');
}
// Diagnóstico do agendador, só leitura. Sem criar mídia ou trocar credenciais.
async function diagnostic(){
  const secret=env('UG_META_APP_SECRET');
  const publisher=await account();
  const reader=await current(env('CONTRAPONTO_INSTAGRAM_TOKEN'),(await db('ug_ig_access?profile=eq.fabiosouza.psi'))[0]);
  await readingAccount(reader,true);
  const [publish,read,limit]=await Promise.allSettled([
    inspect(publisher,secret,false),inspect(reader,secret,true),
    graph(publisher,ig+'/content_publishing_limit?fields=quota_usage')
  ]);
  return {accounts:true,publishScope:publish.status==='fulfilled',readOnlyScope:read.status==='fulfilled',
    quotaReadable:typeof limit.value?.data?.[0]?.quota_usage==='number'};
}
async function action(req){
  if(req.method==='OPTIONS')return new Response(null,{headers:cors});
  if(req.method!=='POST')return reply({},405);
  const bearer=req.headers.get('x-ug-cron');
  if(bearer){
    if(!await db('rpc/ug_worker_ok','POST',{bearer}))return reply({},403);
    const {action}=await req.json();
    if(action==='diagnostic')return reply(await diagnostic());
    if(action==='digest')await digest();
    else if(action==='maintenance')await maintenance();
    else if(action==='contraponto-access')await maintenance(true);
    else if(action==='run')await run();
    else return reply({},400);
    return reply({ok:true});
  }
  if(!await owner(req))return reply({message:'Acesso privado.'},403);
  const data=await req.json();
  if(data.action==='scene'){
    const {mime,bytes}=await picture(data.url,raw+'portal.json').catch(()=>{throw new Issue('Imagem indisponível ou fora da edição atual.')});
    let str='';
    for(let i=0;i<bytes.length;i+=24000)str+=btoa(String.fromCharCode(...bytes.subarray(i,i+24000)));
    return reply({src:'data:'+mime+';base64,'+str});
  }
  if(data.action==='status'){await account();return reply({ok:true})}
  check(typeof data.id==='string'&&/^[a-z0-9-]{1,80}$/.test(data.id)&&Number.isInteger(data.revision),'Versão inválida.');
  const filter='?post=eq.'+data.id+'&revision=eq.'+data.revision;
  if(data.action==='storyPack'||data.action==='storyLinks')return independentStory(data,filter);
  if(data.action==='cancel'||data.action==='cleanupUncertain'){
    check(typeof data.attempt==='string'&&Number.isFinite(Date.parse(data.attempt)),'Reabra a pauta antes de continuar.');
    const where='ug_envios'+filter+'&due=eq.'+enc(data.attempt);
    if(data.action==='cleanupUncertain'){
      const uncertain=where+'&state=eq.uncertain&manual=eq.false';
      // Confirmar o vínculo atual do dono pela política da própria fila.
      // Só o serviço lê os nomes das artes.
      const [visible]=await db(uncertain+'&select=post','GET',undefined,req.headers.get('authorization'));
      check(visible,'Registro alterado. Reabra a pauta.');
      const [job]=await db(uncertain+'&select=files');
      check(job,'Registro alterado. Reabra a pauta.');
      if(Array.isArray(job.files)&&!job.files.length)return reply({ok:true});
      const unsafe='Peça à manutenção para conferir as artes temporárias desta tentativa.';
      check(validFiles(job.files),unsafe);
      const others=await db('ug_envios?post=neq.'+data.id+'&files=ov.'+fileArray(job.files)+'&select=post&limit=1');
      check(Array.isArray(others)&&!others.length,unsafe);
      check(await releaseFiles(uncertain,job.files),'Não consegui conferir a remoção das artes temporárias. Reabra a pauta antes de responder.');
      return reply({ok:true});
    }
    const [job]=await db(where+'&state=eq.queued','PATCH',{state:'canceled',updated:new Date().toISOString()});
    check(job,'Agendamento indisponível ou envio já iniciado.');
    await releaseFiles(where+'&state=eq.canceled',job.files).catch(()=>{});
    return reply({ok:true});
  }
  const validCollab=value=>['solo','pending','confirmed'].includes(value);
  if(data.action==='manual'||data.action==='collaboration'){
    // O estado da colaboração pode pertencer a uma revisão anterior do Feed.
    const revision=data.action==='manual'?'&revision=eq.'+data.revision:'';
    const [row]=await db('ug_divulgacao?id=eq.'+data.id+revision+'&select=status,approved_at,storyOnly:content->storyOnly');
    check(row,'A versão mudou. Reabra a pauta.');
    if(row.storyOnly)check(data.action==='manual'&&row.status==='approved'&&row.approved_at&&
        !data.link&&(!data.collaboration||data.collaboration==='solo'),'Registre apenas o Story aprovado, sem colaboração ou link de Feed.');
  }
  if(data.action==='collaboration'){
    check(validCollab(data.previous)&&validCollab(data.collaboration),'Confira o estado da colaboração.');
    const [record]=await db('ug_envios'+filter+'&state=eq.sent&collaboration=eq.'+data.previous,'PATCH',{collaboration:data.collaboration});
    check(record,'O histórico mudou. Atualize antes de confirmar.');
    return reply({collaboration:record.collaboration});
  }
  if(data.action==='manual'){
    const permalink=postLink(data.link);
    check(permalink!==false,'Confira o link da publicação no Instagram.');
    const collab=data.collaboration??'solo';
    check(validCollab(collab),'Confira o estado da colaboração.');
    const revision=await db('rpc/ug_feed_manual','POST',{p:data.id,v:data.revision,permalink,collab});
    check(revision,'Essa versão mudou, já está agendada ou já foi publicada. Confira o histórico.');
    return reply({revision});
  }
  if(data.action==='email'||data.action==='story'){
    const story=data.action==='story';
    const [row]=await db('ug_divulgacao?id=eq.'+data.id+'&revision=eq.'+data.revision+'&status=in.(draft,approved)');
    check(row,'Salve a versão atual antes de enviar por e-mail.');
    check(!row.content.storyOnly,'Use Receber Story na pauta avulsa.');
    if(!story)checkCaption(row.content);
    let shortcut=null;
    if(story){
      const [sent]=await db('ug_envios?select=post,revision,state,link&post=eq.'+enc(data.id)+'&revision=eq.'+data.revision+'&state=eq.sent').catch(()=>[]);
      shortcut=publishedLink(sent,data.id,data.revision);
    }
    if(story&&!shortcut&&row.content.grifoId){
      const id=row.content.grifoId;
      check(/^[a-f0-9-]{36}$/.test(id),'Confira a edição.');
      const [live]=await db('ug_grifos?select=revision,updated_at&id=eq.'+id);
      if(live&&live.revision===row.content.grifoRevision){
        const route='#escolhas/'+id;
        shortcut='https://www.universogryphon.com.br/?via=ig'+route;
        const read=async file=>{
          const r=await fetch('https://raw.githubusercontent.com/Gryphon13/nogrifo/main/'+file+'.json',{redirect:'error',signal:AbortSignal.timeout(3500)});
          if(r.ok)return r.json();
        };
        const [index,details]=await Promise.all([read('catalogo'),read('detalhes')]).catch(()=>[]);
        const code=index?.routes?.[route],image=details?.[index?.aliases?.[code]||code]?.[2];
        if(/^[a-z0-9-]{1,60}$/.test(code||'')&&image==='https://www.universogryphon.com.br/extra/grifo-'+id+'/'+Date.parse(live.updated_at)+'-0.jpg')
          shortcut='https://nogrifo.com.br/'+code+'?via=ig';
      }
    }else if(story&&!shortcut&&!needsPostLink(row.content)){
      const [link]=await db('ug_links?select=slug&origin=eq.'+enc('post:'+data.id)).catch(()=>[]);
      if(link){
        const [state]=await db('ug_link_service?select=ready').catch(()=>[]);
        const valid=await db('rpc/ng_go','POST',{code:link.slug,measure:false}).catch(()=>null);
        if(valid)shortcut=state?.ready?'https://nogrifo.com.br/'+link.slug+'?via=ig':
          'https://www.universogryphon.com.br/ir/?l='+link.slug+'&via=ig';
      }
    }
    if(story){
      // A legenda tem vida própria. A revisão do Feed não detecta outra aba no Story.
      const rows=await db('ug_story_captions?select=post,caption&post=eq.'+enc(data.id)).catch(()=>null);
      const valid=Array.isArray(rows)&&(!rows.length||rows.length===1&&rows[0]?.post===data.id&&
        typeof rows[0].caption==='string'&&rows[0].caption.trim()&&[...rows[0].caption.trim()].length<=90&&!/\p{Cc}/u.test(rows[0].caption));
      check(valid,'Não consegui conferir a legenda do Story. Tente novamente.');
      const saved=rows[0]?.caption??null;
      // Kits do Contraponto já gravam a legenda junto com o material.
      const expected=data.storyBase===undefined?data.storyCaption:data.storyBase;
      check(expected===saved&&typeof data.storyCaption==='string'&&data.storyCaption.trim()&&
        (saved===null||saved.replace(/\s+/gu,' ').trim()===data.storyCaption),
        'A legenda do Story mudou. Reabra a pauta e confira antes de enviar.');
    }
    const pack=kit(row.content,data.pages,story,shortcut,data.storyCaption,data.sticker);
    check(pack,'Confira a música e as imagens antes de enviar.');
    check(await db(story?'rpc/ug_reservar_story':'rpc/ug_reservar_kit','POST',{p:data.id,v:data.revision}),'Aguarde um minuto antes de reenviar esta versão.');
    const subject=story?' · Story para o Instagram':' · Artes e legenda para o Instagram';
    await notice(row.content.headline.replace(/[\r\n]+/g,' ')+subject,pack.body,story?null:'divulgacao',pack.attachment);
    const accepted=new Date().toISOString();
    await db((story?'ug_story_email':'ug_kit_email')+filter,'PATCH',{accepted}).catch(()=>{});
    return reply({accepted,postLinked:story&&!!postLink(shortcut)});
  }
  check(data.action==='queue','Comando inválido.');
  const [row]=await db('ug_divulgacao?id=eq.'+data.id+'&revision=eq.'+data.revision+'&status=eq.approved');
  check(row?.approved_at,'Salve e aprove a versão atual antes de publicar.');
  checkMeta(row.content);
  check(!withMusic(row.content),'Para incluir música, finalize a publicação no aplicativo.');
  const invite=row.content.inviteProfessional===true;
  check(invite===(data.inviteProfessional===true),'Confira a colaboração e aprove a versão atual.');
  check(data.due==null,'A data agora é só um lembrete. Atualize a Central e confirme Publicar agora.');
  const at=Date.now();
  const n=1+row.content.items.filter(i=>i.scene).length;
  check(validPages(data.pages,n),'Confira todas as páginas antes de enviar.');
  await account();await validate(row.content,at);
  const files=[],folder=crypto.randomUUID();
  try{
    for(const [i,b64] of data.pages.entries()){
      const path=folder+'/'+i+'.jpg';
      await upload(path,new Blob([Uint8Array.from(atob(b64),x=>x.charCodeAt(0))],{type:'image/jpeg'}));files.push(path);
    }
    const ok=await db('rpc/ug_feed_queue','POST',{p:data.id,v:data.revision,d:new Date(at).toISOString(),f:files,invite});
    check(ok,'Esta edição já está agendada, publicada ou mudou.');
  }catch(e){await cleanup(files);throw e}
  if(at<=Date.now())EdgeRuntime.waitUntil(run());
  return reply({ok:true,attempt:new Date(at).toISOString()});
}
const origins=new Set(["https://gryphon13.github.io","https://www.universogryphon.com.br","https://universogryphon.com.br"]);
Deno.serve(async req=>{
  const response=await action(req).catch(e=>reply({message:e instanceof Issue?e.message:'Não foi possível concluir a operação. Confira o histórico.'},400));
  const origin=req.headers.get('origin');
  if(origins.has(origin))response.headers.set('Access-Control-Allow-Origin',origin);
  return response;
});
