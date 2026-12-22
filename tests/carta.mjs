import assert from 'node:assert/strict';
import {digest} from '../carta.js';
const letter=digest([{id:'x',content:{title:'Ensaio'}}],{
  picks:[{title:'Série',id:'series:abc'}],news:[{title:'Notícia',url:'https://example.org/n'}],
  videos:[{title:'Vídeo',annotation:{headline:'Outro título'},url:'https://example.org/v'}]
});
for(const term of ['Ensaio','#contraponto/ler/x','#obra/series%3Aabc','Notícia','Outro título','https://example.org/v'])assert.ok(letter.includes(term));
const env={SUPABASE_SERVICE_ROLE_KEY:'fake',SUPABASE_URL:'https://example.invalid',CP_BREVO_KEY:'fake',UG_CONTACT_API_KEY:'fake'};
let sender='carta@universogryphon.com.br',api,requests=2,confirmations=[],ops=[];
globalThis.Deno={env:{get:k=>env[k]},serve:f=>api=f};
globalThis.fetch=async (url,o)=>{
  if(url.endsWith('/ug_letter_sender'))return Response.json(sender);
  if(url.endsWith('/ug_curador'))return Response.json(o.headers.Authorization==='Bearer owner');
  if(url.includes('aggregatedReport'))return Response.json({requests});
  const data=JSON.parse(o.body);
  if(url.endsWith('/ug_letter_op')){
    ops.push(data.op);
    if(data.op==='subscribe')return Response.json(data.args.credits>40?{token:'x',cancel:'y'}:{blocked:true});
    if(data.op==='review')return Response.json({count:5,week:'2026-12-21'});
    throw Error('Operação inesperada');
  }
  assert.ok(url.endsWith('/smtp/email'));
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
assert.ok(confirmations[0].textContent.includes('/carta/#confirmar/x'));
assert.ok(confirmations[0].textContent.includes('/carta/#sair/y'));
console.log('Carta · seleção, remetente simulado, acesso, consentimento e limite OK');

assert.equal(confirmations[0].sender.email,correct);
assert.equal(confirmations[0].replyTo.email,'universogryphon@gmail.com');
