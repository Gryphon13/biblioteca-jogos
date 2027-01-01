import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {kit} from '../supabase/functions/ug-instagram/kit.js';

const endpoint='../supabase/functions/ug-instagram/index.js';
const owner=readFileSync(new URL(endpoint,import.meta.url),'utf8').match(/const ownerId='([^']+)'/)[1];
let handler,content,job,media,posts,manual,publishing;
globalThis.EdgeRuntime={waitUntil:task=>{publishing=task}};
globalThis.Deno={env:{get:k=>({SUPABASE_URL:'https://mock.invalid',UG_INSTAGRAM_ID:'123',UG_INSTAGRAM_TOKEN:'demo'})[k]},serve:h=>handler=h};
globalThis.fetch=async (url,options={})=>{
  const json=Response.json.bind(Response);
  if(url.includes('graph.facebook.com/')){
    const path=new URL(url).pathname;
    if(path.endsWith('/123'))return json({id:'123',username:'universo.gryphon'});
    if(path.endsWith('/123/media')){
      media.push(Object.fromEntries(options.body));return json({id:String(media.length)});
    }
    if(path.endsWith('/123/media_publish')){posts++;return json({id:'new'})}
    if(url.endsWith('fields=status_code'))return json({status_code:'FINISHED'});
    if(url.endsWith('fields=permalink'))return json({permalink:'https://www.instagram.com/reels/test/?igsh=teste'});
  }
  if(url.endsWith('/auth/v1/user'))return json({id:options.headers.Authorization==='Bearer owner'?owner:'visitor'});
  if(url.includes('/ug_ig_access?'))return json([]);
  if(url.includes('/ug_divulgacao?'))return json([{content,approved_at:'2026-01-01'}]);
  if(url.includes('/ug_envios?')){
    if(options.method==='PATCH')Object.assign(job,JSON.parse(options.body));
    return json([job]);
  }
  if(url.includes('/storage/v1/object/sign/'))return json({signedURL:'/test'});
  if(url.includes('/storage/v1/object/'))return json({});
  if(url.endsWith('/ug_worker_ok'))return json(true);
  if(url.endsWith('/ug_feed_queue')){
    const args=JSON.parse(options.body);
    job={post:args.p,revision:args.v,state:'queued',due:args.d,files:args.f,collaboration:args.invite?'pending':'solo'};
    return json(true);
  }
  if(url.endsWith('/ug_feed_manual')){manual=JSON.parse(options.body);return json(4)}
  throw Error('Requisição inesperada · '+url);
};
await import(endpoint);
const send=(action,data={},user='owner')=>handler(new Request('https://mock.invalid',{method:'POST',
  headers:action==='run'?{'x-ug-cron':'simulado'}:{authorization:'Bearer '+user},
  body:JSON.stringify({id:'ensaio',revision:4,action,...data})}));
for(const inviteProfessional of [false,true]){
  for(const count of [1,3]){
    media=[];posts=0;job=null;
    const pages=Array(count).fill('/9j/AAAA');
    content={headline:'Ensaio',caption:'Texto',items:pages.slice(1).map(()=>({scene:'x'})),inviteProfessional};
    assert.equal(kit(content,pages).body.includes('@fabiosouza.psi'),inviteProfessional);
    assert.ok(!kit(content,pages.slice(0,1),true).body.includes('@fabiosouza.psi'));
    const due=new Date(Date.now()+120000).toISOString();
    assert.equal((await send('queue',{pages,due,inviteProfessional:!inviteProfessional})).status,400);
    assert.equal(job,null);
    assert.equal((await send('queue',{pages,due,inviteProfessional})).status,400);
    assert.equal(job,null);
    content.reminderAt=due;
    const reservation=await send('queue',{pages,inviteProfessional});
    assert.equal(reservation.status,200);
    assert.equal((await reservation.json()).attempt,job.due);
    await publishing;
    assert.ok(Date.parse(job.due)<Date.parse(due));
    assert.equal(job.collaboration,inviteProfessional?'pending':'solo');

    assert.equal(job.state,'sent');
    assert.equal(job.link,'https://www.instagram.com/reel/test/');
    assert.equal(posts,1);
    assert.equal(media.length,count===1?1:count+1);
    assert.equal(media.at(-1).collaborators,inviteProfessional?'["fabiosouza.psi"]':undefined);
    assert.ok(media.slice(0,-1).every(child=>!child.collaborators && !child.caption));
  }
}
const status={previous:'pending',collaboration:'confirmed'};
const updated=job.updated;
assert.equal((await send('collaboration',status,'visitor')).status,403);
assert.equal((await send('collaboration',{...status,collaboration:'other'})).status,400);
assert.equal((await send('collaboration',status)).status,200);
assert.equal(job.updated,updated);
assert.equal(job.collaboration,'confirmed');
assert.equal((await send('manual',status)).status,200);
assert.equal(manual.collab,'confirmed');
assert.equal(posts,1);
for(const delivery of ['manual','automatic']){
  content={kind:'Contraponto',caption:'Ensaio',firstComment:'Continua aqui.',items:[],delivery};
  job=null;media=[];posts=0;
  const refused=await send('queue',{pages:['/9j/AAAA']});
  assert.equal(refused.status,400);
  assert.match((await refused.json()).message,/primeiro comentário/);
  assert.equal(job,null);
  job={post:'ensaio',revision:4,state:'queued',due:new Date().toISOString(),files:['exemplo.jpg'],collaboration:'solo'};
  await send('run');
  assert.equal(job.state,'failed');
  assert.match(job.result,/primeiro comentário/);
  assert.equal(media.length+posts,0);
}
console.log('Publicação e convites simulados, confirmação manual, histórico e bloqueios OK');
