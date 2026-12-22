import assert from 'node:assert/strict';
import {digest} from '../carta.js';
const letter=digest([{id:'x',content:{title:'Ensaio'}}],{
  picks:[{title:'Série',id:'series:abc'}],news:[{title:'Notícia',url:'https://example.org/n'}],
  videos:[{title:'Vídeo',annotation:{headline:'Outro título'},url:'https://example.org/v'}]
});
for(const term of ['Ensaio','#contraponto/ler/x','#obra/series%3Aabc','Notícia','Outro título','https://example.org/v'])assert.ok(letter.includes(term));
const env={SUPABASE_SERVICE_ROLE_KEY:'fake',SUPABASE_URL:'https://example.invalid',CP_BREVO_KEY:'fake',UG_CONTACT_API_KEY:'fake'};
let limit=false,fail=false;
let sender='carta@universogryphon.com.br',api,requests=2,confirmations=[],ops=[];
globalThis.Deno={env:{get:k=>env[k]},serve:f=>api=f};
globalThis.fetch=async (url,o)=>{
  if(url.endsWith('/ug_letter_sender'))return Response.json(sender);
  if(url.endsWith('/ug_curador'))return Response.json(o.headers.Authorization==='Bearer owner');
  if(url.includes('aggregatedReport'))return Response.json({requests});
  const data=JSON.parse(o.body);
  if(url.endsWith('/ug_letter_op')){
    ops.push(data.op);
    if(data.op==='cancel_lookup')return Response.json({});
    if(data.op==='cancel')return Response.json({ok:true});
    if(data.op==='confirmation_failed')return Response.json({});
    if(data.op==='subscribe'&&limit)return Response.json({limited:true});
    if(data.op==='subscribe')return Response.json(data.args.credits>40?{token:'x',cancel:'y'}:{blocked:true});
    if(data.op==='review')return Response.json({count:5,week:'2026-12-21'});
    throw Error('Operação inesperada');
  }
  assert.ok(url.endsWith('/smtp/email'));
  if(fail)throw Error('rede');
  confirmations.push(data);
  return Response.json({});
};
await import('../supabase/functions/ug-carta/index.js');
const call=(data,auth='')=>api(new Request('https://example.invalid/',{method:'POST',headers:{
  origin:'https://www.universogryphon.com.br',apikey:'fake','content-type':'application/json',authorization:auth},body:JSON.stringify(data)}));
assert.equal((await call({action:'send',approval:'ENVIAR'})).status,403);
assert.equal((await call({action:'send',approval:'ENVIAR'},'Bearer member')).status,403);
assert.deepEqual(ops,[]);
assert.equal((await call({action:'review'},'Bearer owner')).status,200);
const signup={action:'subscribe',email:'example@example.invalid',consent:true};
assert.equal((await call({...signup,website:'spam'})).status,400);
assert.equal((await call({...signup,consent:false})).status,400);
requests=270;
assert.equal((await call(signup)).status,429);
requests=null;
assert.equal((await call(signup)).status,429);
assert.equal(confirmations.length,0);
const correct=sender;
sender=null;
for(const action of ['subscribe','send','resume'])assert.equal((await call({...signup,action},'Bearer owner')).status,503);
sender=correct;
requests=0;
assert.equal((await call(signup)).status,200);
assert.equal(confirmations.length,1);
assert.ok(confirmations[0].textContent.includes('/carta/?v=ios131#confirmar/x.'));
assert.ok(confirmations[0].textContent.includes('/carta/#sair/y'));
console.log('Carta · seleção, remetente simulado, acesso, consentimento e limite OK');

assert.equal(confirmations[0].sender.email,correct);
assert.equal(confirmations[0].replyTo.email,'universogryphon@gmail.com');

import {weeklyQuery} from '../carta.js';
const q=new URL(weeklyQuery(new Date('2026-12-23T01:30:00Z')),'https://example.invalid').searchParams;
assert.deepEqual(q.getAll('content->>date'),['gte.2026-12-16','lte.2026-12-22']);
assert.equal(q.get('status'),'eq.published');
assert.ok(!q.has('published_at'));
const full=digest([{id:'z',content:{title:'Título',subtitle:'Subtítulo'}}],{picks:[{title:'Livro',id:'k',phrase:'Comentário'}],videos:[{title:'Vídeo',url:'v',annotation:{phrase:'Minha frase'}}],news:[{title:'Notícia',url:'n',annotation:{headline:'Chamada',phrase:'Minha opinião'}}]});
for(const block of ['Título\nSubtítulo\n','Livro\nComentário\n','Vídeo\nMinha frase\nv','Chamada\nMinha opinião\nn'])assert.ok(full.includes(block));
limit=true;
const limited=await call(signup);
assert.equal(limited.status,429);
assert.equal((await limited.json()).message,'Muitas inscrições agora, tente mais tarde');
limit=false;fail=true;
assert.equal((await call(signup)).status,503);
assert.equal(ops.at(-1),'confirmation_failed');
fail=false;
assert.equal((await call(signup)).status,200);
const headers=confirmations[0].headers;
assert.equal(headers['List-Unsubscribe-Post'],'List-Unsubscribe=One-Click');
assert.equal(headers['List-Unsubscribe'],'<https://example.invalid/functions/v1/ug-carta/unsubscribe/y>');
const exit='https://example.invalid/functions/v1/ug-carta/unsubscribe/00000000-0000-4000-8000-000000000001';
assert.equal((await api(new Request(exit))).status,405);
assert.equal((await api(new Request(exit,{method:'POST',body:'test'}))).status,400);
assert.ok(!ops.includes('cancel'));
for(const body of [new URLSearchParams(),new FormData()]){
  body.set('List-Unsubscribe','One-Click');
  assert.equal((await api(new Request(exit,{method:'POST',body}))).status,204);
}
assert.equal(ops.filter(o=>o==='cancel').length,2);

const {seal,open,register,ref,destination,cancel}=await import('../supabase/functions/ug-carta/contacts.js');
const {valid,markup,plain}=await import('../carta-layout.js');
const sealed=await seal('test',signup.email);
assert.ok(!sealed.includes(signup.email));
assert.equal(await open('test',sealed.split('.')[1]),signup.email);
await assert.rejects(open('invalid',sealed.split('.')[1]));
const id=await ref(signup.email);
assert.match(id,/^[a-f0-9]{64}$/);
assert.equal(id,await ref(signup.email.toUpperCase()));
let contact={id:7,listIds:[1],email:signup.email};
globalThis.fetch=async(url,init)=>{
  if(url.endsWith('/contacts/lists/3'))return Response.json({id:3,name:'Carta do Grifo'});
  if(init.method==='POST'){
    assert.deepEqual(JSON.parse(init.body),{emails:[signup.email]});
    if(url.endsWith('/lists/3/contacts/add'))contact.listIds.push(3);
    else if(url.endsWith('/lists/3/contacts/remove'))contact.listIds=contact.listIds.filter(v=>v!==3);
    else throw Error('Tentativa inesperada');
    return Response.json({});
  }
  return Response.json(contact);
};
assert.equal(await register(signup.email),7);
assert.equal(await register(signup.email),7);
assert.deepEqual(contact.listIds,[1,3]);
assert.equal(await destination({contact:7,ref:id}),signup.email);
assert.equal(await destination({contact:7,ref:'outro'}),undefined);
contact.emailBlacklisted=true;
assert.equal(await destination({contact:7,ref:id}),undefined);
contact.emailBlacklisted=false;
await cancel(async op=>op==='cancel_lookup'?{contact:7}:{ok:true},'token');
assert.deepEqual(contact.listIds,[1]);
assert.equal(await destination({contact:7,ref:id}),undefined);
const sample={intro:'<script>',preheader:'Carta',closing:'Fim',blocks:[
  {group:'Vídeo',title:'A & B',note:'Grifo',mark:[0,5],image:'https://example.org/test.png',url:'https://example.org/'},
  {hidden:true,title:'Oculto',group:''}]};
assert.ok(valid(sample));
assert.ok(markup(sample).includes('>Grifo</span>'));
assert.ok(!markup(sample).includes('<script>'));
assert.ok(!markup(sample).includes('Oculto'));
assert.ok(!plain(sample).includes('Oculto'));
sample.blocks[0].url='javascript:alert(1)';
assert.ok(!valid(sample)&&!markup(sample).includes('javascript:'));
console.log('Carta · confirmação protegida, isolamento da lista, cancelamento e prévia OK');

// A indicação em cache não autoriza inscrições nem envios com saldo desconhecido.
let lease=true, cached=true, requestsToBrevo=0, rateLimited=true;
globalThis.fetch=async(url,init)=>{
  if(url.endsWith('/ug_letter_health')){
    const {op,args}=JSON.parse(init.body);
    if(op==='read')return Response.json(lease?{ready:cached,lease:'one'}:{ready:cached});
    assert.equal(args.lease,'one');lease=false;
    if(op==='store')cached=args.ready;
    else assert.equal(op,'limited');
    return Response.json({ready:cached});
  }
  if(url.endsWith('/ug_letter_sender'))return Response.json(correct);
  if(url.includes('aggregatedReport')){
    requestsToBrevo++;
    return rateLimited?new Response(null,{status:429}):Response.json({requests:298});
  }
  if(url.endsWith('/ug_letter_op')){
    const {args}=JSON.parse(init.body);
    assert.equal(args.credits,0);return Response.json({blocked:true});
  }
  throw Error('Inesperado');
};
const check=async()=> (await call({action:'health'})).json();
assert.deepEqual(await check(),{ready:true});
assert.deepEqual(await check(),{ready:true});
assert.equal(requestsToBrevo,1);
assert.equal((await call(signup)).status,429);
assert.equal(requestsToBrevo,2);
rateLimited=false;lease=true;
assert.deepEqual(await check(),{ready:false});
rateLimited=true;lease=true;
assert.deepEqual(await check(),{ready:false});
console.log('Carta · cache compartilhado, resposta 429 e saldo real OK');
