// Endpoint real de Stories independentes. Todos os serviços são simulados.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {storyFrames,verticalPages} from '../supabase/functions/ug-instagram/story-pack.js';
import {kit} from '../supabase/functions/ug-instagram/kit.js';
import {needsPostLink} from '../supabase/functions/ug-instagram/story-link.js';
const endpoint='../supabase/functions/ug-instagram/index.js';
const owner=readFileSync(new URL(endpoint,import.meta.url),'utf8').match(/const ownerId='([^']+)'/)[1];
const fakeJPEG=(n=0,w=1080,h=1920,meta=[])=>Buffer.from([
  255,216,...meta,255,192,0,11,8,h>>8,h&255,w>>8,w&255,1,1,17,0,
  255,218,0,8,1,1,0,0,63,0,n,255,217
]).toString('base64');
for(const bad of ['', '/9j/AAAA',fakeJPEG(0,1080,1350),fakeJPEG(0,1920,1080),
  fakeJPEG(0,1080,1920,[255,225,0,4,0,0]),fakeJPEG().slice(0,-4)]){
  assert.equal(verticalPages([bad],1),false);
}
const no='https://example.invalid/';
const items=[
  {id:'lp-1',title:'Primeiro disco',caption:'Recebi hoje',link:no},
  {id:'game:game x',title:'Jogo X',caption:'Jogando agora'},
  {id:'livro-1',title:'Livro retirado',caption:'Lendo agora',link:no},
  {id:'lp-2',title:'Sem endereço',noLink:true,link:no},
  {id:'hq-2',title:'HQ sem prévia',caption:'Relendo'}
];
const content={storyOnly:true,headline:'Chegaram por aqui',intro:{caption:'Uma novidade'},items};
for(const bad of [{storyOnly:false},{items:[]},{items:[...items,items[0]]},
  {items:[{...items[0],id:'cp:1'}]},{intro:{caption:'x'.repeat(91)}}]){
  assert.equal(storyFrames({...content,...bad}),null);
}
const pages=Array.from({length:6},(_,i)=>fakeJPEG(i));
const emails=[],accepted=[],manual=[],unexpected=[],queries=[];
const hidden=new Set(['livro-1']);
let withdraw=false;
let handler,failMail=false,lostLog=false,allow=true,lost=false,quota=10,checked=0,readIndex=0,readPreviews=0,reservations=0;
const row={id:'lote',revision:3,status:'approved',approved_at:'2026-01-01',content};
const json=value=>Response.json(value);
const originalFetch=globalThis.fetch;
globalThis.Deno={env:{get:k=>({SUPABASE_URL:'https://simulacao.invalid',CP_BREVO_KEY:'simulacao'})[k]},serve:f=>{handler=f}};
globalThis.fetch=async(url,opt={})=>{
  const {pathname:path,searchParams:q}=new URL(url);
  const body=opt.body?JSON.parse(opt.body):null;
  if(path==='/auth/v1/user')return json({id:opt.headers.Authorization==='Bearer dono'?owner:'outro'});
  if(path==='/rest/v1/ug_divulgacao'){
    const match=field=>!q.has(field)||q.get(field)==='eq.'+row[field]||q.get(field)==='in.(draft,approved)';
    return json(['id','revision','status'].every(match)?[{...row,storyOnly:content.storyOnly}]:[]);
  }
  if(path==='/rest/v1/ug_linkable'){
    const id=q.get('id').slice(3);
    queries.push(id);
    return json(hidden.has(id)?[]:[{id}]);
  }
  if(url==='https://raw.githubusercontent.com/Gryphon13/nogrifo/main/catalogo.json'){
    readIndex++;
    if(withdraw)hidden.add('lp-1');
    return json({routes:{'#obra/lp-1':'primeiro','#obra/livro-1':'retirado','#obra/hq-2':'../errado'}});
  }
  if(url==='https://www.universogryphon.com.br/previas.json'){
    readPreviews++;
    if(withdraw)hidden.add('game:game x');
    return json({'obra/game%3Agame%20x':'obra/game-x/','obra/hq-2':'//example.invalid/'});
  }
  if(url==='https://api.brevo.com/v3/smtp/statistics/aggregatedReport?days=1'){
    checked++;
    return quota===null?new Response(null,{status:503}):json({requests:quota});
  }
  if(path==='/rest/v1/rpc/ug_reservar_story'){
    reservations++;
    if(lost)row.revision++;
    return json(allow&&body.p==='lote'&&body.v===3);
  }
  if(path==='/auth/v1/admin/users/'+owner)return json({email:'dono@example.invalid'});
  if(url==='https://api.brevo.com/v3/smtp/email'){
    if(failMail)return new Response(null,{status:503});
    emails.push(body);return json({});
  }
  if(path==='/rest/v1/ug_story_email'&&opt.method==='PATCH'&&q.get('post')==='eq.lote'&&q.get('revision')==='eq.3'){
    if(lostLog)return new Response(null,{status:503});
    accepted.push(body.accepted);return json([body]);
  }
  if(path==='/rest/v1/rpc/ug_feed_manual'){manual.push(body);return json(row.revision)}
  unexpected.push(path);
  throw Error('Destino inesperado');
};
const send=(action='storyPack',patch={},user='dono')=>handler(new Request('https://simulacao.invalid',{
  method:'POST',headers:{authorization:'Bearer '+user},
  body:JSON.stringify({id:'lote',revision:3,action,pages,email:'outro@example.invalid',...patch})}));
try{
  await import(endpoint);
  for(const action of ['storyLinks','storyPack','manual']){
    assert.equal((await send(action,{},'visitante')).status,403);
    assert.equal((await send(action,{revision:2})).status,400);
    row.status='draft';
    assert.equal((await send(action)).status,400);
    row.status='approved';row.approved_at=null;
    assert.equal((await send(action)).status,400);
    row.approved_at='2026-01-01';
  }
  for(const action of ['email','story','queue','collaboration']){
    const res=await send(action,{collaboration:'confirmed',previous:'pending'});
    assert.equal(res.status,400);
    assert.match((await res.json()).message,/Story/);
  }
  assert.equal((await send('manual',{collaboration:'confirmed'})).status,400);
  assert.equal((await send('manual',{link:'https://www.instagram.com/p/abcd/'})).status,400);
  assert.equal(manual.length,0);
  for(const malformed of [pages.slice(1),[...pages,pages[0]],['/9j/AAAA',...pages.slice(1)]]){
    assert.equal((await send('storyPack',{pages:malformed})).status,400);
  }
  const links=['','https://nogrifo.com.br/primeiro?via=ig',
    'https://www.universogryphon.com.br/obra/game-x/?via=ig','','',
    'https://www.universogryphon.com.br/?via=ig#obra/hq-2'];
  assert.deepEqual(await (await send('storyLinks',{pages:null})).json(),{links});
  assert.deepEqual(queries,['lp-1','game:game x','livro-1','hq-2']);
  assert.deepEqual([checked,reservations,readIndex,readPreviews],[0,0,1,1]);
  for(quota of [300,null,-1,'0'])assert.equal((await send()).status,400);
  assert.deepEqual([reservations,readIndex,readPreviews,queries.length],[0,1,1,4]);
  quota=299;allow=false;
  assert.equal((await send()).status,400);
  allow=true;lost=true;
  assert.equal((await send()).status,400);
  row.revision=3;lost=false;failMail=true;
  assert.equal((await send()).status,400);
  assert.deepEqual([emails.length,accepted.length],[0,0]);
  failMail=false;
  const result=await (await send()).json();
  assert.deepEqual(result,{accepted:accepted[0],links,recorded:true});
  assert.equal(emails.length,1);
  assert.deepEqual(emails[0].to,[{email:'dono@example.invalid'}]);
  assert.deepEqual(emails[0].attachment,pages.map((content,i)=>({name:'0'+(i+1)+'-Story.jpg',content})));
  const body=emails[0].textContent;
  for(const str of [...links.filter(Boolean),...items.map(i=>i.caption).filter(Boolean),content.intro.caption])assert.ok(body.includes(str));
  assert.doesNotMatch(body,/example\.invalid|retirado\?via|\.\.\//);
  assert.match(body,/01 · Abertura.*02 · Primeiro disco.*03 · Jogo X.*04 · Livro retirado.*05 · Sem endereço.*06 · HQ/s);
  // As fichas ainda eram públicas no início da consulta, mas saíram do ar
  // enquanto o servidor buscava o catálogo curto e o índice de prévias.
  withdraw=true;
  const withdrawn=['','','','','',links.at(-1)];
  assert.deepEqual((await (await send('storyLinks')).json()).links,withdrawn);
  hidden.delete('lp-1');hidden.delete('game:game x');
  assert.deepEqual((await (await send()).json()).links,withdrawn);
  assert.doesNotMatch(emails.at(-1).textContent,/primeiro\?via|game-x\/|#obra\/lp-1/);
  assert.equal((await send('manual')).status,200);
  assert.deepEqual(manual,[{p:'lote',v:3,permalink:null,collab:'solo'}]);
  const before=[readIndex,readPreviews,queries.length];
  row.content={...content,intro:null,items:[items[3]]};
  lostLog=true;
  const retry=await (await send('storyPack',{pages:[pages[1]]})).json();
  assert.deepEqual(retry.links,['']);
  assert.ok(retry.accepted&&!retry.recorded);
  assert.equal(emails.length,3);
  assert.deepEqual([readIndex,readPreviews,queries.length],before);
  assert.deepEqual(unexpected,[]);
  console.log('Stories do acervo · links públicos, revisão, anexos, cota, envio privado e registro simulados OK');
}finally{
  globalThis.fetch=originalFetch;
  delete globalThis.Deno;
}

// O carrossel criado a partir de uma sequência não tem uma ficha de destino.
const derived={fromStory:true,delivery:'manual',kind:'Acervo',headline:'Seleção',items};
const storyBody=(content,link)=>kit(content,[pages[0]],true,link,'Legenda','Abrir ficha').body;
const feedURL='https://www.instagram.com/p/ab1234/';
const generic='https://nogrifo.com.br/post-abcdef00';
assert.ok(needsPostLink(derived));
for(const link of [null,generic])assert.doesNotMatch(storyBody(derived,link),/https:|adesivo/i);
assert.ok(storyBody(derived,feedURL).includes(feedURL));
assert.ok(!needsPostLink({...derived,workId:'lp-1'}));
assert.ok(storyBody({...derived,workId:'lp-1'},generic).includes(generic));
assert.ok(!needsPostLink({...derived,fromStory:false}));
