import assert from 'node:assert/strict';
import {kit} from '../supabase/functions/ug-instagram/kit.js';
import {campaign} from '../audiencia.js';
const content={kind:'Contraponto',headline:'Diante da lei',caption:'Legenda do carrossel',section:'#contraponto/ler/abc_d',items:[{scene:'x'}],music:{title:'Nuages gris',artist:'Zimerman'}};
const pages=['/9j/AAAA'];
const pack=kit(content,pages,true);
assert.deepEqual(pack.attachment,[{name:'Story-Diante-da-lei.jpg',content:pages[0]}]);
assert(pack.body.includes(campaign('ig-gryphon',content.section)));
assert.match(pack.body,/Nuages gris Zimerman/);
assert(!pack.body.includes(content.caption));
assert(kit({...content,music:null},pages,true));
assert(!kit({...content,section:'https://example.invalid'},pages,true).body.includes('example.invalid'));
assert(!kit(content,pages));
assert(!kit(content,[...pages,...pages],true));
assert(!kit(content,['bad'],true));
const emails=[];
let handler,recorded=false,feedPost,captions=[],reservations=0;
globalThis.Deno={env:{get:key=>({SUPABASE_URL:'https://example.invalid',CP_BREVO_KEY:'test'})[key]},serve:f=>{handler=f}};
const owner=(await import('node:fs')).readFileSync(new URL('../supabase/functions/ug-instagram/index.js',import.meta.url),'utf8').match(/const ownerId='([^']+)'/)[1];
globalThis.fetch=async(url,opt)=>{
  if(url.endsWith('/auth/v1/user'))return Response.json({id:opt.headers.Authorization==='Bearer owner'?owner:'other'});
  if(url.includes('/ug_divulgacao?')&&opt.method==='GET')return Response.json([{content,approved_at:'2026-01-01'}]);
  if(url.includes('/ug_envios?'))return Response.json(feedPost?[feedPost]:[]);
  if(url.endsWith('/rpc/ug_feed_manual'))return Response.json(3);
  if(url.includes('/ug_story_captions?'))return Response.json(captions,{status:captions===null?503:200});
  if(url.endsWith('/rpc/ug_reservar_story')){reservations++;return Response.json(!recorded)}
  if(url.includes('/auth/v1/admin/users/'))return Response.json({email:'owner@example.invalid'});
  if(url==='https://api.brevo.com/v3/smtp/email'){emails.push(JSON.parse(opt.body));return Response.json({})}
  if(url.includes('/ug_story_email?')&&opt.method==='PATCH'){recorded=true;return Response.json([])}
  throw Error('Operação inesperada');
};
await import('../supabase/functions/ug-instagram/index.js');
const send=(auth,action='story',story={storyCaption:'Sugestão',storyBase:null})=>handler(new Request('https://example.invalid',{method:'POST',headers:{authorization:'Bearer '+auth},
  body:JSON.stringify({action,id:'pauta-1',revision:2,pages,email:'ignored@example.invalid',...story})}));
content.caption='#Contraponto #UniversoGryphon #Psicanálise #Kafka #Liszt #NuagesGris';
for(const action of ['email','queue']){
  const res=await send('owner',action);
  assert.equal(res.status,400);
  assert.match((await res.json()).message,/5 hashtags/);
}
assert.equal((await send('owner','manual')).status,200);
assert.equal((await send('other')).status,403);
const current={post:'pauta-1',caption:'Outra aba'};
for(captions of [null,{},[{}],[{...current,post:'outra'}],[current,current],[current]]){
  assert.equal((await send('owner')).status,400);
}
assert.equal((await send('owner','story',{storyBase:current.caption,storyCaption:'Desatualizada'})).status,400);
assert.equal(reservations,0);
assert.equal(emails.length,0);
captions=[];
assert.equal((await send('owner')).status,200);
assert(recorded);
assert.equal((await send('owner')).status,400);
assert.equal(emails.length,1);
assert.deepEqual(emails[0].to,[{email:'owner@example.invalid'}]);
assert.deepEqual(emails[0].attachment,pack.attachment);
console.log('Story · envio privado simulado, link, trilha, anexo único e limite de reenvio OK');
const one=kit(content,pages,true,null,'Qual desses\nvocês estão esperando?','Ver agenda');
assert.match(one.body,/Qual desses vocês estão esperando\?/);
assert.match(one.body,/Ver agenda/);
assert(!one.body.includes(content.caption));
assert(!kit(content,pages,true,null,'x'.repeat(91)));

const ranking={rankingVersion:1,section:'#biblioteca',kind:'Jogos',headline:'Retrospectiva',items:[]};
const wrong='https://nogrifo.com.br/post-c080f9c4?via=ig';
assert.doesNotMatch(kit(ranking,pages,true,wrong,'Veja no feed','Ver no site').body,/nogrifo|universogryphon|adesivo|Figurinhas|Ver no site/);
Object.assign(content,ranking,{music:null,delivery:'manual'});
const post={post:'pauta-1',revision:2,state:'sent',link:'https://www.instagram.com/p/Abcd_123/?igsh=exemplo'};
for(const job of [null,{...post,state:'queued'},{...post,revision:1},{...post,post:'outra'},{...post,link:wrong},{...post,link:null},post]){
  feedPost=job;recorded=false;
  const response=await send('owner');
  assert.equal(response.status,200);
  assert.equal((await response.json()).postLinked,job===post);
  const body=emails.at(-1).textContent;
  assert.doesNotMatch(body,/nogrifo|universogryphon|igsh=/);
  if(job===post){
    assert.ok(body.includes('https://www.instagram.com/p/Abcd_123/'));
    assert.match(body,/Ver publicação/);
  }else assert.doesNotMatch(body,/instagram\.com|adesivo|Figurinhas/);
}
console.log('Ranking sem link genérico e com post confirmado da mesma revisão OK');
captions=[current];
for(const data of [{storyCaption:current.caption},{storyCaption:current.caption,storyBase:current.caption}]){
  recorded=false;
  assert.equal((await send('owner','story',data)).status,200);
  assert.match(emails.at(-1).textContent,/Outra aba/);
}

{
 const {kit}=await import('../supabase/functions/ug-instagram/kit.js');
 const sample={kind:'Grifo nosso',grifoId:'privado',headline:'Cena',section:'#escolhas/privado',items:[]};
 assert.doesNotMatch(kit(sample,['/9j/'],true).body,/escolhas|universogryphon\.com/);
 assert.match(kit(sample,['/9j/'],true,'https://nogrifo.com.br/cena').body,/nogrifo\.com\.br\/cena/);
}
