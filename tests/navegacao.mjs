import os from 'node:os';
import {checkAgeColors} from './auditoria.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import {setTimeout as wait} from 'node:timers/promises';
const server=spawn('python3',['-c',`import http.server as h; h.ThreadingHTTPServer.request_queue_size=128; h.SimpleHTTPRequestHandler.extensions_map['.mjs']='text/javascript'; h.ThreadingHTTPServer(('127.0.0.1',8907),h.SimpleHTTPRequestHandler).serve_forever()`],{stdio:'ignore'});
const profile=await fs.mkdtemp(os.tmpdir()+'/gryphon-preview-');
const chrome=spawn(process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless','--disable-gpu','--disable-background-networking','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
let socket;
try{
let port;
for(let tries=0;tries<40;tries++){
port=await fs.readFile(profile+'/DevToolsActivePort','utf8').then(a=>a.split('\n')[0]).catch(()=>null);if(port)break;await wait(200);
}
const targets=await fetch('http://127.0.0.1:'+port+'/json/list').then(r=>r.json());
socket=new WebSocket(targets.find(a=>a.type==='page').webSocketDebuggerUrl);
await new Promise((ok,bad)=>{socket.onopen=ok;socket.onerror=bad});
let id=0;
function send(method,params={}){return new Promise((ok,bad)=>{
const current=++id,handler=e=>{const reply=JSON.parse(e.data);if(reply.id!==current)return;socket.removeEventListener('message',handler);if(reply.error)bad(Error(JSON.stringify(reply.error)));else ok(reply.result)};
socket.addEventListener('message',handler);socket.send(JSON.stringify({id:current,method,params}));})}
const inspect=async expression=>{const response=await send('Runtime.evaluate',{expression,returnByValue:true});if(response.exceptionDetails)throw Error(response.exceptionDetails.exception?.description);return response.result.value};
const until=async expression=>{for(let i=0;i<120;i++){if(await inspect(expression))return;await wait(180)}console.log(await inspect('[document.body.innerText.slice(0,290),document.documentElement?.dataset.access,location.href,window.books?.length,performance.getEntriesByType("resource").slice(-4).map(e=>e.name.slice(0,60))]'));throw Error(expression)};
await send('Page.enable');await send('Runtime.enable');
socket.addEventListener('message',e=>{const o=JSON.parse(e.data);if(o.method==='Runtime.exceptionThrown')console.log(o.params.exceptionDetails.exception.description)});
const go=async route=>{await inspect("location.hash='"+route+"'");await wait(400)};
const click=async s=>{await inspect("document.querySelector('"+s+"').click()");await wait(180)};
const dragMira=async (trash,byCard=false)=>{
  if(!trash){
    await inspect("document.querySelector('.mira-list .ug-art').insertAdjacentHTML('afterbegin','<img src=icon-192.png alt=teste>')");
    await until("document.querySelector('.mira-list .ug-art img')?.naturalWidth>0");
  }
  await inspect(`(()=>{
    const zone=document.querySelector('.mira-list');zone.scrollLeft=0;
    const handle=zone.querySelector('${byCard?'.ug-art':'[data-grip]'}');handle.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    let last,stable=0;window.miraStable=false;
    function frame(){
      const pos=[scrollY,zone.scrollLeft,handle.getBoundingClientRect().top,zone.children[1].getBoundingClientRect().left].join();
      stable=last===pos?stable+1:0;last=pos;
      if(stable>=4)window.miraStable=true;
      else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  })()`);
  await until("window.miraStable");
  const [x,y,tx,ty]=await inspect(`(()=>{
    const zone=document.querySelector('.mira-list'),handle=zone.querySelector('${byCard?'.ug-art':'[data-grip]'}');
    const a=handle.getBoundingClientRect(),b=zone.children[1].getBoundingClientRect();
    return [a.x+a.width/2,a.y+a.height/2,${trash?'innerWidth/2,innerHeight-48':'b.left+22,b.top+68'}];
  })()`);
  const touch=process.argv[3]!=='desktop';
  async function event(type,x,y){
    if(touch)await send('Input.dispatchTouchEvent',{type:['touchStart','touchMove','touchEnd'][type],touchPoints:type===2?[]:[{x,y}]});
    else await send('Input.dispatchMouseEvent',{type:['mousePressed','mouseMoved','mouseReleased'][type],x,y,button:'left',buttons:type===2?0:1,clickCount:1});
    await wait(100);
  }
  await event(0,x,y);
  if(byCard&&touch)await wait(280);
  await event(1,tx,ty);
  assert.ok(await inspect(`(()=>{
    const el=document.querySelector('.order-ghost'),box=el?.getBoundingClientRect();
    return el?.querySelector('.ug-art') && !el.querySelector('button') && box.width>100 &&
      box.left>=0 && box.top>=0 && box.right<=innerWidth && box.bottom<=innerHeight &&
      el.querySelector('strong').textContent===document.querySelector('.order-moving [data-work] strong').textContent &&
      getComputedStyle(el).pointerEvents==='none' && el.classList.contains('over-bin')===${trash};
  })()`),'Miniatura do cartão no arraste');
  if(!trash)assert.ok(await inspect("document.querySelector('.order-ghost img')?.naturalWidth>0"));
  assert.ok(await inspect(trash?"!!document.querySelector('.order-bin.over')":"!!document.querySelector('.mira-list .order-over')"));
  await event(2,tx,ty);await wait(1000);
  assert.equal(await inspect("!!document.querySelector('.order-bin,.order-ghost')"),false);
};
await send('Emulation.setDeviceMetricsOverride',{width:Number(process.argv[5])||(process.argv[3]==='desktop'?1366:375),height:844,deviceScaleFactor:1,mobile:process.argv[3]!=='desktop'});


await send('Network.enable');
await send('Log.enable');
socket.addEventListener('message',e=>{const o=JSON.parse(e.data);if(o.method==='Log.entryAdded'&&o.params.entry.level==='error'&&o.params.entry.url?.startsWith('http://127'))console.log(o.params.entry.url,o.params.entry.text)});
await send('Network.setBlockedURLs',{urls:['https://*']});
await send('Page.addScriptToEvaluateOnNewDocument',{source:`
localStorage.setItem('ug-sem-metricas','1');
// Conservar as medições de imagens após percorrer também a capa e Games.
performance.setResourceTimingBufferSize(3000);
const nativeFetch=window.fetch;
const visitorExtra={id:'visita',title:'Extra da visita',body:'Subtítulo',alt:'Foto',featured:true,
  updated_at:'2026-12-22',published_at:'2026-12-22',revision:1};
const grifoTeste={id:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',headline:'Um jogo e uma cidade',subtitle:'Música',published_at:'2026-01-01',updated_at:'2026-01-01',revision:1};
window.placement='featured';
const testReader={...grifoTeste,albumCover:{},items:Array.from({length:9},(_,i)=>({title:'Cartão '+(i+2),tag:'Teste',line:i===8?'Visita pública à orquestra':'Visita pública'}))};
const originalPhoto=document.createElement('canvas').toDataURL('image/jpeg');
window.fetch=(url,options)=>${process.argv[4]==='auditoria'}&&String(url).includes('ug_grifos?')?
  String(url).includes('ug_grifos?id=eq.')&&!String(url).includes(grifoTeste.id)?Promise.resolve(Response.json([])):
  String(url).includes('select=src:')?Promise.resolve(Response.json([{src:originalPhoto}])):
  window.placement==='error'?Promise.resolve(new Response(null,{status:503})):
  !location.search.includes('owner')&&!window.releasedGrifo?new Promise(resolve=>{window.releaseGrifo=()=>{window.releasedGrifo=true;resolve(Response.json([{...grifoTeste,featured:true}]))}}):
  Promise.resolve(Response.json(window.placement==='draft'?[]:[{...grifoTeste,featured:window.placement==='featured'}])):
  String(url).includes('ug_grifo_reader?')?Promise.resolve(Response.json([testReader])):
  ${process.argv[4]==='auditoria'}&&String(url).includes('/rest/v1/ug_extra?')?
  Promise.resolve(Response.json(String(url).includes('select=jpeg')?[{jpeg:'${(await fs.readFile('covers/007-first-light-psn.jpg')).toString('base64')}'}]:[visitorExtra])):
  ${process.argv[4]==='auditoria'}&&String(url).includes('/rest/v1/picks?')?Promise.resolve(Response.json([{id:'primeiro',work_id:'visita',quote:'O grifo inaugural'}])):
  String(url).includes('/rest/v1/works?')?
  new Promise(ok=>{window.releaseWorks=()=>ok(Response.json([{id:'visita',title:'Mangá da visita',kind:'Mangá',collected:true,published:true},{id:'no-dawn',kind:'Indie',title:'Indie de teste',creator:'Estúdio de teste',published:true}]))}):String(url).startsWith('https://')?
  Promise.resolve(Response.json(String(url).includes('/rest/v1/ug_mira?')?[{escolhas:[{id:'visita'}]}]:[])):nativeFetch(url,options);
`});
await send('Page.navigate',{url:'http://127.0.0.1:8907/#inicio'});
await until("Number(document.querySelector('#shown-count')?.textContent)>1");
const bannerCount=()=>inspect("performance.getEntriesByType('resource').filter(e=>e.name.includes('covers/banner-')).length");
assert.equal(await bannerCount(),0);
await until('!!window.releaseWorks');
if(process.argv[4]==='auditoria'){
  await until("!!window.releaseGrifo && !!document.querySelector('#choice .gn-wait')");
  assert.ok(await inspect("!document.querySelector('#choice').textContent.includes('Lateralus')&&document.querySelector('.gn-wait').offsetHeight>300"));
  await inspect('window.releaseGrifo()');
}
await go('obra/inexistente');
assert.equal(await inspect("document.querySelector('#ug-modal').open"),false);
await inspect('window.releaseWorks()');
await until("document.querySelector('#ug-modal').open");
assert.equal(await inspect("document.querySelector('#ug-title').textContent"),'Esta ficha não está mais disponível');
await click('#ug-body a');
await until("location.hash==='#colecoes' && !document.querySelector('#ug-modal').open");
assert.equal(await bannerCount(),0);
await go('livros');
await until("!!document.querySelector('.mk-open[data-work=visita]')");
assert.equal(await inspect("!!document.querySelector('[data-mira-pin],[data-mira-edit],[data-grip]')"),false);
await go('indica');
await until("!!document.querySelector('.ug-recs [data-work=visita]')");
assert.equal(await inspect("!!document.querySelector('[data-mira-pin],[data-mira-edit],[data-grip]')"),false);
const youtubeChannel='https://www.youtube.com/@GrifoEmJogo';
for(const selector of ['link[rel=me]','#cp-menu .ug-channel','.site-footer .ug-channel']){
  assert.equal(await inspect(`document.querySelector('${selector}').href`),youtubeChannel);
}
for(const [page,selector] of [['inicio','#feed'],['games','#universe']]){
  await go(page);
  const call=`document.querySelector('${selector} .ug-game-channel')`;
  await until(`!!${call}`);
  assert.equal(await inspect(call+'.href'),youtubeChannel);
  await inspect(call+".scrollIntoView({block:'center',behavior:'instant'})");
  await until(call+".querySelector('img').naturalWidth>0");
  assert.ok(await inspect("document.documentElement.scrollWidth<=innerWidth"));
}
assert.equal(await inspect("document.querySelector('.nd-story blockquote a').href"),youtubeChannel);
await go('sobre');
assert.equal(await inspect("document.querySelector('.ug-prose .ug-channel').href"),youtubeChannel);
await click('#ug-search-open');
for(const term of ['Grifo em Jogo','@grifoemjogo']){
  await inspect(`(()=>{const f=document.querySelector('#ug-search input');f.value='${term}';f.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  await until(`[...document.querySelectorAll('#ug-search .ug-results a')].some(a=>a.href==='${youtubeChannel}')`);
}
await click('#ug-search .icon-button');
console.log('Grifo em Jogo · menu, rodapé, capa, Games, No Dawn, Sobre e busca OK');
await go('noticias');
await until("!!document.querySelector('.news-side .news-choice')");
if(await inspect('innerWidth<=414')){
  await until("document.querySelector('.topic-strip>button')?.offsetHeight>=44");
  await click('.topic-strip>button');
  await until("document.querySelector('#news-tools .topics').scrollLeft>0");
  assert.ok(await inspect("document.documentElement.scrollWidth<=innerWidth"));
}
assert.equal(await inspect("!!document.querySelector('[data-pin],[data-unpin-media],[data-video-pin],[data-grip]')"),false);
await go('games-biblioteca');
await until("document.querySelector('#scenery').naturalWidth>0 && [...document.querySelectorAll('#picks img')].some(img=>img.naturalWidth>0)");
assert.ok(await bannerCount()>0);
assert.equal(await inspect("document.querySelectorAll('[data-mira-pin]').length"),0);
await until("document.title==='Biblioteca de jogos · Universo Gryphon'");
const totalTitles=await inspect("document.querySelector('#shown-count').textContent");
await click('#group-toggle');
assert.equal(await inspect("document.querySelector('#shown-count').textContent"),totalTitles);
await click('#group-toggle');
await click('#details');
await until("document.title===document.querySelector('#info-title').textContent+' · Universo Gryphon'");
await inspect("document.querySelector('#info').close()");
await until("!history.state?.ugDialog");
await until("document.title==='Biblioteca de jogos · Universo Gryphon'");
assert.ok(await inspect("[...document.querySelectorAll('#picks img')].every(img=>img.src.endsWith('.thumb.webp'))"));
console.log('Início sem banners. Biblioteca com destaque e miniaturas.');

if('auditoria'===process.argv[4]){
  await (await import('./auditoria.mjs')).surfaces({send,inspect,until,go,click,wait},false);
}
// Segunda visita local. Credenciais e respostas fictícias, sem acesso ao serviço real.
const owner='curador-mock';
await send('Page.addScriptToEvaluateOnNewDocument',{source:`
const previous=window.fetch;
const limitMode=new URLSearchParams(location.search).get('limitWorks');
const limitWorks=limitMode?Array.from({length:61},(_,i)=>({id:'obra-'+i,title:'Obra limite '+i,kind:'Livro',published:true,collected:true})):[];
// Imagens de teste locais. As solicitações externas seguem bloqueadas.
// O HTML da capa usa src diretamente e não passa pelo setter da prévia.
document.addEventListener('error',event=>{
  const img=event.target;
  if(img.matches?.('.ug-video-title img')&&img.src.startsWith('https://i.ytimg.com/')){
    event.stopPropagation();
    img.dataset.testUrl=img.src;
    img.src='/icon-192.png';
  }
},true);
const src=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
Object.defineProperty(HTMLImageElement.prototype,'src',{...src,set(value){
  if((this.alt==='Miniatura do vídeo'||this.alt==='Imagem da notícia')&&!value.startsWith('blob:')){
    this.dataset.testUrl=value;
    if(value.includes('/atrasada.jpg')){window.releaseImage=()=>src.set.call(this,'/icon-180.png');return}
    if(value.includes('/quebrada.jpg'))return src.set.call(this,'data:,');
    return src.set.call(this,'/icon-192.png');
  }
  src.set.call(this,value);
}});
let sample={id:crypto.randomUUID(),title:'Exemplo',platform:'PlayStation',console:'PS4',
  priority:'2',notes:'anotação',trophiesEarned:7,trophiesTotal:35};
window.writes=[];
window.photos=[];
window.links=['Games','Música','Hardware'].map((area,i)=>({area,source:'Canal '+i,video:true,
  url:'https://www.youtube.com/watch?v=exemplovid'+i,image:'https://i.ytimg.com/vi/exemplovid'+i+'/hqdefault.jpg',
  title:'Vídeo de teste '+i,date:'2026-12-22T12:00:00Z'}));
if(${process.argv[4]==='auditoria'}){
  // A verificação das prévias 404 no fim da auditoria usa o histórico de recursos.
  performance.setResourceTimingBufferSize(3000);
  const titles=['Um título curto','Título extenso com várias palavras para testar o alinhamento dos botões na lista de itens fixados na página inicial','Outra indicação'];
  window.links.forEach((r,i)=>Object.assign(r,{slot:i+1,title:titles[i]}));
  window.news=titles.map((title,i)=>({title,url:'https://example.org/'+i,display_order:i+1,pinned_at:'2026-12-22T12:00:00Z'}));
}
localStorage.setItem('biblioteca-jogos-v1',JSON.stringify([sample]));
localStorage.setItem('biblioteca-jogos-session-v1',JSON.stringify({access_token:'mock',expires_at:Date.now()/1000+900}));
window.fetch=async (input,opts)=>{
  const url=String(input);
  if(${process.argv[4]==='auditoria'}&&url.includes('partes/psn.json')){
    const rows=['PPSA1','CUSA2'].map(id=>['mock-'+id,'Jogo de auditoria',500,95,10000,null,'https://store.playstation.com/'+id]);
    return Response.json({checked:new Date().toISOString().slice(0,10),rows});
  }
  if(url.startsWith('https://raw.'))return new Response(null,{status:404});
  if(url.endsWith('data/games.json'))return Response.json([sample]);
  if(url.includes('referencias.json'))return Response.json({'mesa':['822',7.41,134900,'2025-09-15'],'8576571552':['OL1W',4.5,98,'2026-12-22'],'Artista | Disco':['album',4,11,'2026-12-22']});
  if(!url.startsWith('https://')||url.includes('/ug_grifos?')||url.includes('/ug_grifo_reader?'))return previous(input,opts);
  if(url.includes('/storage/v1/object/covers/')&&opts?.method==='POST'){
    window.photos.push({url,type:opts.body.type,size:opts.body.size});
    return Response.json({});
  }
  if(url.endsWith('/rpc/ug_mira_notes')){
    const {selection,excluded,notes}=JSON.parse(opts.body);
    for(const n of notes){
      if(n.value){(window.extras??={})[n.id]=n.value;continue}
      if(n.id!==window.anime.id||n.before!==window.anime.personal_note)return new Response(null,{status:409});
      Object.assign(window.anime,{personal_note:n.phrase,personal_mark:n.mark||null,rating:n.rating===undefined?window.anime.rating:n.rating});
    }
    window.slot=selection;window.hiddenMira=excluded;
    return new Response(null,{status:204});
  }
  if(url.endsWith('/rpc/ug_update_work')&&opts?.method==='POST'){
    const {work_id,changes}=JSON.parse(opts.body);
    if(work_id==='disco')window.disco={...window.disco,...changes};
    else if(work_id==='full')Object.assign(window.anime,changes);
    else throw Error('Ficha inesperada no teste');
    return Response.json({ok:true,published:true});
  }
  if(url.includes('/rest/v1/works?'))return Response.json([...(window.anime?[window.anime]:[]),{id:'test',title:'Teste de leitura',editions:['ISBN 8576571552'],kind:'Livro',recommended:true,published:true,collected:true,cover:'https://covers.openlibrary.org/b/isbn/0306406152-L.jpg',rating:5},
    ...[1,2].map(n=>({id:'akira'+n,title:'Akira - Volume '+n,kind:'Mangá',published:true,collected:true})),
    {id:'disco',title:'Disco',creator:'Artista',kind:'LP',rating:5,published:true,collected:true,personal_note:'',...window.disco},
    {id:'mesa',title:'Tabuleiro',kind:'Board game',published:true,collected:true},
    {id:'reserva',title:'Outro disco',kind:'LP',published:true,collected:true},
    {id:'rascunho',title:'Privado',kind:'LP',published:false,collected:true},...limitWorks]);
  if(url.includes('/rest/v1/cp_desk?'))return Response.json([{id:'privado',revision:7,status:'draft',content:{title:'Ensaio privado',original:'Primeira frase do ensaio. Outra frase completa.'}}]);
  if(url.endsWith('/rpc/cp_publish_kit')){
    window.publishKit=JSON.parse(opts.body);
    window.kitPublished=(window.kitPublished||0)+1;
    return Response.json(1);
  }
  if(url.endsWith('/rpc/cp_save_kit')){
    const data=JSON.parse(opts.body);
    (window.kitSaves??=[]).push(data);
    if(window.saveLost&&data.previous_id!==window.savedKit.id)return Response.json({},{status:409});
    if(data.expected_revision!==3||data.article_id!=='privado')return Response.json({}, {status:409});
    window.savedKit={id:data.post_id,revision:1,content:data.materials,updated_at:'2026-12-22'};
    window.savedStory=data.story_text;
    if(window.saveLost)throw Error('Resposta perdida');
    return Response.json({id:data.post_id,revision:1});
  }
  if(url.includes('/rest/v1/ug_divulgacao?')&&url.includes('cp-manual-'))return Response.json(window.savedKit?[window.savedKit]:[]);
  if(url.includes('/rest/v1/ug_story_captions?'))return Response.json(window.savedKit&&new URL(url).searchParams.get('post')==='eq.'+savedKit.id?[{post:savedKit.id,caption:window.savedStory}]:[]);
  if(window.savedKit&&url.includes('/rest/v1/ug_kit_email?'))return Response.json([{revision:1,accepted:'2026-12-22'}]);
  if(window.savedKit&&url.includes('/rest/v1/ug_story_email?'))return Response.json([]);
  if(window.publishKit&&url.includes('/rest/v1/cp_articles?'))return Response.json([{id:'privado',revision:3,status:'published',published_at:'2026-12-21',content:{...window.publishKit.essay,title:'Título público'}}]);
  if(url.includes('/rest/v1/cp_articles?'))return Response.json([{id:'teste',status:'published',published_at:'2025-01-01',content:{title:'Teste da coluna',original:'Uma frase completa para testar.'}}]);
  if(url.endsWith('/rpc/ug_cover_dates')){
    const ages={'https://example.org/n1':0,'https://example.org/n2':1,'https://example.org/n3':11};
    if(window.slot?.length===5)Object.assign(ages,{'game:exemplo':0,mesa:1,disco:window.discoDays??10,reserva:12});
    const rows=(section,items,n)=>items.map(v=>({section,item:v.url||v.id,started:new Date(Date.now()-(ages[v.url||v.id]??n)*86400000).toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})}));
    return Response.json([...rows('mira',window.slot||[],11),...rows('news',window.news||[],10),...rows('video',window.links.filter(v=>v.slot),12)]);
  }
  if(url.includes('/rest/v1/pinned_news?'))return Response.json(window.news||[]);
  if(url.endsWith('/rpc/ug_set_highlights')){
    const {section,items,entry}=JSON.parse(opts.body);
    window.links??=[];window.news??=[];
    if(entry&&(entry.video||entry.manual)&&!window.links.some(x=>x.url===entry.url))window.links.push({...entry,date:'2026-12-22T12:00:00Z'});
    const pool=section==='video'?window.links:window.news;
    if(section==='video')pool.forEach(x=>x.slot=null);
    const result=items.map(({id,...annotation},i)=>{
      const row=pool.find(x=>x.url===id)||window.links.find(x=>x.url===id)||entry;
      return Object.assign(row,{annotation,pinned_at:'2026-12-22T12:00:00Z',slot:section==='video'?i+1:null,display_order:i+1});
    });
    if(section==='news')window.news=result;
    return new Response(null,{status:204});
  }
  if(url.includes('/rest/v1/ug_editorial_links?')){
    if(opts?.method==='PATCH')Object.assign(window.links.find(v=>v.url===new URL(url).searchParams.get('url').slice(3)),JSON.parse(opts.body));
    return Response.json(window.links||[]);
  }
  if(url.endsWith('/functions/v1/ug-link-preview')){
    const item=JSON.parse(opts.body);
    (window.lookups??=[]).push(item.url);
    if(item.url.endsWith('/slow'))await new Promise(ok=>setTimeout(ok,1400));
    if(item.url.endsWith('/blocked'))return Response.json({}, {status:422});
    if(item.url.endsWith('.jpg'))return Response.json({title:'Foto',source:'Revista',image:item.url});
    if(item.video)return Response.json({title:'Hiromi: The Most Electrifying Pianist Alive',source:'Rick Beato',date:'2025-10-03',section:'Music'});
    return Response.json({title:item.url.endsWith('/slow')?'Atrasado':'Livro novo',source:'Editora',section:'Livros',date:'2026-12-20',image:'https://example.org/img.jpg'});
  }
  if(url.endsWith('/rest/v1/rpc/ug_save_editorial')){
    const {item,pin}=JSON.parse(opts.body);
    (window.links??=[]).push({...item,slot:pin?window.links.length+1:null,date:'2026-12-22T12:00:00Z'});
    return Response.json(null);
  }
  if(url.includes('/rest/v1/ug_mira?')){
    if(window.failHome)return new Response(null,{status:503});
    if(opts?.method==='PATCH'&&window.failChoice)return new Response(null,{status:503});
    if(opts?.method==='PATCH'){window.slot=JSON.parse(opts.body).escolhas;window.hiddenMira=JSON.parse(opts.body).dismissed}
    return Response.json([{escolhas:window.slot||[],dismissed:window.hiddenMira||[],extras:window.extras||{}}]);
  }
  if(url.includes('/rest/v1/ug_linkable?')&&location.search.includes('draftPicks='))return Response.json([]);
  if(url.includes('/rest/v1/ug_divulgacao?')&&location.search.includes('reload=1')){
    const content={kind:'Na vitrola',headline:'Teste de recarga',music:{title:'Faixa fictícia'},caption:'Apenas uma simulação',section:'#colecoes',date:'2026-12-26',items:[{title:'Disco',line:'Exemplo'}]};
    const rows=[{id:'teste-recarga',revision:1,status:'draft',content},
      {id:'teste-publicar',revision:2,status:'approved',content:{...content,headline:'Alarme de envio',delivery:'automatic'}},
      {id:'teste-grifo',revision:3,status:'approved',content:{...content,kind:'Grifo nosso',headline:'Registro da publicação',grifoId:'grifo-simulado',grifoRevision:2,section:'#escolhas/grifo-simulado'}}];
    if(location.search.includes('draftPicks=origin'))Object.assign(rows[0].content,{workId:'test'});
    if(limitMode==='manual'||limitMode==='queue')rows[1].content.archiveWorks=limitWorks.map(w=>w.id);
    if(location.search.includes('waOffline=1'))Object.assign(rows[1].content,{workId:'test',whatsapp:'Mensagem salva'});
    const cover=new URLSearchParams(location.search).get('archiveCover');
    if(cover){
      const g=document.createElement('canvas').getContext('2d');
      g.fillStyle='#00ff00';g.fillRect(0,0,300,150);
      const scene=g.canvas.toDataURL('image/jpeg'),c=rows[1].content;
      c.editorial=true;c.items=[{title:'Primeira',line:'Teste',scene:'data:image/jpeg;base64,AAAA'}];
      if(cover==='single'){
        Object.assign(c,{rankingVersion:1,layout:'single',single:9});
        c.items.push({title:'Última',line:'Teste',scene},{title:'Pergunta',line:'E você?',question:true});
      }else c.albumCover={scene};
    }
    const filter=new URL(url).searchParams.get('id');
    if(opts.method==='PATCH'&&location.search.includes('draftPicks=1')){
      window.igDraft=JSON.parse(opts.body);
      return Response.json([{...rows[1],...window.igDraft,revision:window.igDraft.status?3:2}]);
    }
    return Response.json(rows.filter(r=>!filter||filter==='eq.'+r.id));
  }
  if(url.includes('/ug_grifo_desk?id=eq.grifo-simulado'))return Response.json([{revision:3,content:{items:[]}}]);
  if(url.endsWith('/rest/v1/ug_divulgacao')&&opts?.method==='POST')
    return Response.json([{...JSON.parse(opts.body),revision:1,status:'draft'}]);
  if(url.endsWith('/rpc/ug_instagram_archive')){
    if(location.search.includes('arquivo=1')&&!window.archiveRequested){
      window.archiveRequested=true;await new Promise(resolve=>window.releaseList=resolve);
    }
    return Response.json([
    {url:'https://www.instagram.com/p/Exemplo1/',series:'Na vitrola',title:'Disco fictício',published:'2026-12-21',related:[{id:'test',title:'Teste de leitura',creator:'Márcia'}]},
    {url:'https://www.instagram.com/p/Exemplo2/',series:'Garimpo do Gryphon',title:'Oferta antiga',published:'2026-12-22',related:[]},
    ...Array.from({length:11},(_,i)=>({url:'https://www.instagram.com/p/Test'+i+'/',series:'Jogos',title:'Exemplo '+i,published:'2026-12-22',related:[]}))]);
  }
  if(url.endsWith('/rpc/ug_resolver_envio')){
    const q=JSON.parse(opts.body);
    (window.resolutions??=[]).push(q);
    if(!window.cleaned||window.sent.state!=='uncertain'||window.sent.due!==q.attempt||q.rev!==2)return Response.json({message:'Registro alterado'},{status:400});
    window.sent.state=q.published?'sent':'canceled';
    window.sent.link=q.permalink;
    if(location.search.includes('offline=1'))window.noHistory=true;
    else if(q.published)throw Error('Resposta perdida');
    if(q.published)return Response.json('sent');
    return Response.json('canceled');
  }
  if(url.endsWith('/rpc/ug_index_instagram')){
    const change=JSON.parse(opts.body);window.indexChange=change;
    if(window.rejectIndex)return Response.json({message:'Falha simulada'},{status:503});
    if(window.badVersion)return new Response(window.badVersion==='empty'?'':'{');
    if(window.sent&&change.previous!==(window.sent.index_version||0))return Response.json({message:'Registro alterado. Reabra a pauta.'},{status:409});
    if(change.photo)window.hasThumb=true;
    if(window.sent)Object.assign(window.sent,{index_ids:change.ids,index_version:change.previous+1,link:change.permalink||window.sent.link});
    return Response.json(change.previous+1);
  }
  if(url.includes('/rest/v1/ug_envios?')){
    window.reads=(window.reads||0)+1;
    if(window.noHistory||location.search.includes('waOffline=1'))return Response.json({},{status:503});
    if(url.includes('thumb=is.null')&&location.search.includes('lateThumb=1')&&!window.thumbReady)return Response.json({},{status:503});
    if(location.search.includes('restorePicks=1'))window.sent??={post:'teste-publicar',revision:2,state:'sent',manual:true,updated:'2026-12-21',due:'2026-12-21',link:'https://www.instagram.com/p/Local177/'};
    if(location.search.includes('uncertain='))window.sent??={post:'teste-publicar',revision:2,state:'uncertain',updated:'2026-12-21',due:'2026-12-21',index_ids:[]};
    if(location.search.includes('pending=1'))window.sent??={post:'teste-publicar',revision:2,state:'sent',updated:'2026-12-21',due:'2026-12-21',index_version:1};
    if(limitMode==='1')window.sent??={post:'teste-publicar',revision:2,state:'sent',updated:'2026-12-21',due:'2026-12-21',link:'https://www.instagram.com/p/Limite/',index_version:1,index_ids:limitWorks.map(w=>w.id)};
    if(url.includes('thumb=is.null')&&window.hasThumb)return Response.json([]);
    return Response.json(window.sent?[window.sent]:[]);
  }
  if(url.endsWith('/functions/v1/ug-instagram')){
    const data=JSON.parse(opts.body);
    if(data.id?.startsWith('cp-manual-')){
      (window.kitRequests??=[]).push(data.action);
      const kit=window.savedKit?.id===data.id?window.savedKit.content:data.id===window.publishKit?.post_id?window.publishKit.materials:null;
      if(!kit||data.pages.length!==(data.action==='story'?1:kit.items.length+1))return Response.json({}, {status:400});
      if(data.action==='story'&&window.kitRequests.length===2)return Response.json({}, {status:503});
      return Response.json({accepted:'2026-12-21'});
    }
    if(data.action==='cleanupUncertain'){
      window.cleaned=data.id===window.sent.post&&data.attempt===window.sent.due;return Response.json({ok:window.cleaned});
    }
    if(data.action==='scene')return Response.json({});
    (window.igActions??=[]).push(data.action);
    if(data.action==='manual'&&window.otherTab){
      window.sent=window.otherTab;
      return Response.json({message:'Já registrado em outra aba.'},{status:409});
    }
    if(['manual','queue'].includes(data.action)&&location.search.includes('lostReceipt=')){
      const due=new Date().toISOString();
      if(location.search.includes('lostReceipt=offline'))window.noHistory=true;
      window.staged=Object.keys(localStorage).some(k=>k.startsWith('ug:ig-start:')&&JSON.parse(localStorage[k]).ids.includes('test'));
      window.sent={post:data.id,revision:data.revision,due,updated:due,manual:data.action==='manual',
        state:'sent',link:data.link||'https://www.instagram.com/p/Queue178/'};
      if(location.search.includes('lostReceipt=400'))return Response.json({message:'Não foi possível concluir a operação. Confira o histórico.'},{status:400});
      if(location.search.includes('lostReceipt=partial'))return new Response('{"ok":');
      throw Error('Resposta perdida');
    }
    if(data.action==='queue')return Response.json({attempt:new Date().toISOString()});
    if(data.action==='manual')window.sent={post:data.id,revision:2,link:data.link,state:'sent',updated:'2026-12-21',due:'2026-12-21',result:'Manual',manual:true,collaboration:data.collaboration};
    if(data.action==='collaboration')window.sent.collaboration=data.collaboration;
    return Response.json({revision:2,collaboration:window.sent?.collaboration});
  }
  if(url.endsWith('/rpc/ug_curador')){
    if(location.search.includes('failed=1'))return Response.json({}, {status:403});
    if(location.search.includes('slow=1'))await new Promise(resolve=>{window.finishCheck=resolve});
    return Response.json(!location.search.includes('member'));
  }
  if(url.includes('/auth/v1/user'))return Response.json({id:location.search.includes('member')?'member':'${owner}',email:'teste@example.com'});
  if(url.includes('/rest/v1/games?')){
    const previous=sample.updatedAt||'2026-01-01T00:00:00.000Z';
    if(opts?.method==='POST'||opts?.method==='PATCH'){
      if(opts.method==='PATCH'&&new URL(url).searchParams.get('updated_at')!=='eq.'+previous)return Response.json([]);
      sample=JSON.parse(opts.body).data;
      window.writes.push({data:sample});
      return Response.json([{id:sample.id,data:sample,updated_at:sample.updatedAt}]);
    }
    return Response.json([{id:sample.id,data:sample,updated_at:previous}]);
  }
  if(url.endsWith('/ug-carta')){
    const data=JSON.parse(opts.body);
    (window.letters??=[]).push(data.action);
    if(data.action==='health')return Response.json({ready:true});
    if(data.action==='save')window.issue={subject:data.subject,body:data.body,version:'mock'};
    return Response.json({week:'2026-12-21',count:9,available:42,issue:window.issue});
  }
  if(url.endsWith('/ug-monitor'))return Response.json({items:[],issues:0,tasks:{community:0,works:0,comments:0,essays:0,studio:0,conflicts:0}});
  return Response.json([]);
};
`});
await send('Page.navigate',{url:'http://127.0.0.1:8907/?owner=mock&arquivo=1#instagram'});
await until("!!window.releaseList && !!document.querySelector('.ia-controls input')");
await inspect("const iq=document.querySelector('.ia-controls input');iq.value='marcia';iq.dispatchEvent(new Event('input'));window.releaseList()");
await until("document.querySelectorAll('.ia-post').length===1");
assert.equal(await inspect("iq.value"),'marcia');
await inspect("iq.value='';iq.dispatchEvent(new Event('input'))");
await click('#ia-page > button');
await until("document.querySelectorAll('.ia-post').length===13 && document.activeElement===document.querySelectorAll('.ia-post')[12]");
assert.ok(await inspect(`document.documentElement.scrollWidth<=innerWidth && !!document.querySelector('#cp-menu a[href="#instagram"]')`));
await inspect("iq.value='marcia';iq.dispatchEvent(new Event('input'))");
assert.equal(await inspect("document.querySelectorAll('.ia-post').length"),1);
await click('.ia-works a');
await until("!!document.querySelector('dialog[open] .ia-related')");
assert.equal(await inspect("document.querySelector('dialog[open] .ia-related').href"),'https://www.instagram.com/p/Exemplo1/');
await inspect('history.back()');
await until("location.hash==='#instagram'&&!document.querySelector('dialog[open]')&&document.querySelectorAll('.ia-post').length===1");
console.log('Arquivo do Instagram, busca e volta à ficha OK');
await send('Page.navigate',{url:'http://127.0.0.1:8907/?owner=mock&reload=1&pending=1#divulgacao'});
await until("document.querySelector('#ia-pending button')?.textContent.includes('sem link e sem miniatura')");
await click('#ia-pending summary');await click('#ia-pending button');
await until("document.querySelector('#ia-editor')?.open");
await inspect("document.querySelector('#ia-editor input[type=url]').value='https://instagram.com/reels/Novo1/';window.sent.index_version=2");
await click('#ia-editor > button');
await until("document.querySelector('#ia-editor [role=status]')?.textContent.includes('Reabra')");
await inspect("window.confirm=()=>true");
await click('#ce-back');
await until("!document.querySelector('#ce-library').hidden");
await click('#ia-pending button');
await until("document.querySelector('#ia-editor')?.open");
await inspect("document.querySelector('#ia-editor input[type=url]').value='https://instagram.com/reels/Novo1/'");
await click('#ia-editor > button');
await until("window.sent.index_version===3&&document.querySelector('#ia-pending').hidden");
assert.ok(await inspect("window.sent.link==='https://www.instagram.com/reel/Novo1/'&&window.hasThumb&&!window.igActions?.length"));
console.log('Pendências, conflito entre abas, reabertura e miniatura sem envio OK');
assert.equal(await inspect("document.querySelectorAll('#ig-check button').length"),0);
await inspect("window.noHistory=true");
await click('#ce-back');await until("!document.querySelector('#ce-library').hidden");
await inspect("[...document.querySelectorAll('#ce-index [data-entry]')].find(b=>b.textContent.includes('Teste de recarga')).click()");
await until("document.querySelector('#studio-alert')?.textContent.includes('Histórico indisponível')");
await inspect("window.noHistory=false;window.dispatchEvent(new Event('online'))");
await until("!document.querySelector('#studio-alert').textContent.includes('Histórico indisponível')");
for(const [published,offline] of [[true,false],[false,false],[true,true],[false,true]]){
  const tag=String(published)+'&offline='+Number(offline);
  await send('Page.navigate',{url:'http://127.0.0.1:8907/?owner=mock&reload=1&uncertain='+tag+'#divulgacao'});
  await until("location.search.includes('uncertain="+tag+"')&&!!document.querySelector('#ia-pending .ia-urgent')");
  await click('#ia-pending summary');await click('#ia-pending .ia-urgent');
  await until("document.querySelector('#ig-check [data-no]')?.offsetWidth>0");
  assert.ok(await inspect("document.documentElement.scrollWidth<=innerWidth"));
  await inspect("window.confirm=()=>false");
  await click('#ig-check [data-no]');
  assert.ok(await inspect("!window.cleaned"));
  await inspect("window.confirm=()=>true");
  if(published){
    await click('#ig-check [data-yes]');await click('#ig-check [data-confirm]');
    assert.ok(await inspect("!window.cleaned"));
    await inspect("document.querySelector('#ig-check input').value='https://instagram.com/reels/Test176/?utm_source=x'");
    await click('[data-format=story]');
    assert.ok(await inspect("document.querySelector('#ig-check').hidden"));
    await click('[data-format=feed]');
    assert.ok(await inspect("document.querySelector('#ig-check input').value.includes('Test176')"));
    await click('#ig-check [data-confirm]');
    await until("window.sent.link==='https://www.instagram.com/reel/Test176/'&&document.querySelector('#ig-message').textContent.includes('registrada')");
    if(offline){
      assert.ok(await inspect("!document.querySelector('#ig-history').textContent.includes('A conferir')"));
      assert.ok(await inspect("!document.querySelector('#ig-check input')&&document.querySelector('#ig-receipt').textContent.includes('Publicado')&&!document.querySelector('#ig-receipt').textContent.includes('A conferir')"));
      await inspect("window.noHistory=false;window.dispatchEvent(new Event('online'))");
      await until("!document.querySelector('#studio-alert').textContent.includes('Histórico indisponível')");
    }
    assert.ok(await inspect("document.querySelector('#ia-pending').textContent.includes('conferir fichas')"));
    await click('#ce-more');await click('#ia-editor summary');await click('#ia-editor [data-skip-thumb]');
    await until("window.indexChange?.photo==='' && window.indexChange.ids===null && !document.querySelector('#ia-editor > button').disabled");
    assert.ok(await inspect("document.querySelector('#ia-pending').textContent.includes('conferir fichas')&&!document.querySelector('#ia-pending').textContent.includes('sem miniatura')"));
    await click('#ia-editor > button');
    await until("window.indexChange?.previous===1 && window.indexChange.photo===null && Array.isArray(window.indexChange.ids)");
    assert.ok(await inspect("document.querySelector('#ia-editor [role=status]').textContent.includes('continua sem miniatura')"));
  }else{
    await click('#ig-check [data-no]');
    await until("window.sent.state==='canceled'&&document.querySelector('#ig-message').textContent.includes('cancelado')");
  }
  if(offline&&!published){
    assert.ok(await inspect("!document.querySelector('#ig-history').textContent.includes('A conferir')"));
    assert.ok(await inspect("document.querySelector('#studio-head').readOnly && document.querySelector('#ig-receipt').textContent.includes('Cancelado')"));
    await inspect("window.noHistory=false;window.dispatchEvent(new Event('online'))");
    await until("!document.querySelector('#studio-head').readOnly");
  }
  assert.ok(await inspect("!document.querySelector('#ig-history').textContent.includes('A conferir')"));
  assert.ok(await inspect("window.resolutions.length===1 && !window.igActions?.length && !document.querySelector('#ig-check button')"));
}
console.log('Histórico indisponível, resolução em uma tentativa, resposta perdida e aviso sem foto OK');
await send('Page.navigate',{url:'http://127.0.0.1:8907/?owner=mock&reload=1&savePicks=1#divulgacao/teste-publicar'});
await until("location.search.includes('savePicks=1') && !!document.querySelector('#ia-editor [type=search]')");
await inspect("window.confirm=()=>true;window.rejectIndex=true;const pick=document.querySelector('#ia-editor [type=search]');pick.value='Teste de leitura';pick.dispatchEvent(new Event('input'))");
await until("!!document.querySelector('#ia-editor [data-found] button')");
await click('#ia-editor [data-found] button');
await inspect("document.querySelector('#ig-permalink').value='https://www.instagram.com/p/Local177/'");
await click('#ig-manual');
await until("window.indexChange?.ids?.includes('test') && document.querySelector('#ig-message').textContent.includes('Seleção guardada')");
await send('Page.navigate',{url:'http://127.0.0.1:8907/?owner=mock&reload=1&restorePicks=1#divulgacao/teste-publicar'});
await until("location.search.includes('restorePicks=1') && document.querySelector('#ia-editor [data-picked]')?.textContent.includes('Teste de leitura')");
assert.ok(await inspect("!window.indexChange&&!window.igActions"));
await click('#ia-editor > button');
await until("window.indexChange?.ids?.includes('test') && !Object.keys(localStorage).some(k=>k.startsWith('ug:ig-works:'))");
assert.ok(await inspect('!window.igActions'));
console.log('Seleção restaurada na mesma tentativa sem repetir a publicação OK');
async function openApprovedPost(query){
  await send('Page.navigate',{url:'http://127.0.0.1:8907/?owner=mock&reload=1&'+query+'#divulgacao/teste-publicar'});
  await until(`location.search.includes('${query}') && !!document.querySelector('#ia-editor [type=search]')&&!document.querySelector('#ig-form').hidden&&!document.querySelector('#ig-manual').disabled`);
  await inspect("window.prompts=[];window.confirm=message=>{prompts.push(message);return true};document.querySelector('#ig-permalink').value='https://www.instagram.com/p/Test178/'");
}
async function pickRelatedWork(title){
  await inspect(`const field=document.querySelector('#ia-editor [type=search]');field.value='${title}';field.dispatchEvent(new Event('input'))`);
  await click('#ia-editor [data-found] button');
  assert.ok(await inspect("document.querySelector('#ia-editor').hasEdits()"));
}
const tickets="Object.keys(localStorage).filter(k=>k.startsWith('ug:ig-start:')).map(k=>JSON.parse(localStorage[k]).ids)";
await openApprovedPost('expireBeforeManual=1');
await pickRelatedWork('Teste de leitura');
await inspect(`const now=Date.now,initial=window.fetch;Date.now=()=>now()+3600000;
  window.fetch=(url,opts)=>String(url).includes('/auth/v1/token')?Promise.resolve(Response.json({},{status:503})):initial(url,opts);true`);
await click('#ig-manual');
await until("document.querySelector('#ig-message').textContent==='Entre novamente.'");
assert.deepEqual(await inspect(`[window.igActions||[],${tickets},document.querySelector('#ia-editor').hasEdits()]`),[[],[],true]);
console.log('Sessão vencida antes do registro · orientação correta, sem pedido nem cópia provisória OK');
for(const mode of ['manual','queue']){
  const button=mode==='manual'?'#ig-manual':'#ig-send';
  await openApprovedPost('limitWorks='+mode);
  assert.equal(await inspect("document.querySelector('#ia-editor').selected().length"),61);
  await click(button);
  assert.ok(await inspect("document.querySelector('#toast').textContent.includes('60 fichas')"),mode);
  assert.deepEqual(await inspect(`[prompts.length,window.igActions||[],!!window.indexChange,${tickets}]`),[0,[],false,[]],mode);
  await click('#ia-editor [data-picked] button');
  const selected=await inspect("document.querySelector('#ia-editor').selected()");
  assert.equal(selected.length,60);
  await click(button);
  await until("!!window.indexChange");
  assert.deepEqual(await inspect('window.indexChange.ids'),selected);
  await until("document.querySelector('#ig-message').textContent.includes('Fichas salvas no arquivo')");
  assert.deepEqual(await inspect('window.igActions'),mode==='manual'?['manual']:['status','queue']);
}
console.log('Registro manual e Publicar agora · 61 fichas bloqueiam antes de confirmar, 60 permitem um pedido OK');
const lostCases=[['queue','offlineQueue'],['manual','offlineManual']];
if(process.argv[4]!=='auditoria')lostCases.push(['manual','manual'],['queue','queue'],['manual','400'],['queue','partial']);
for(const [mode,failure] of lostCases){
  await openApprovedPost('lostReceipt='+failure);
  await pickRelatedWork('Teste de leitura');
  await click(mode==='manual'?'#ig-manual':'#ig-send');
  if(failure.startsWith('offline')){
    await until("document.querySelector('#ig-message').textContent.includes('Seleção guardada')&&document.querySelector('#studio-alert').textContent.includes('Histórico indisponível')");
    assert.ok(await inspect("window.staged&&!window.indexChange&&!document.querySelector('#ia-editor').hasEdits()"));
    assert.deepEqual(await inspect(tickets),[['test']]);
    assert.deepEqual(await inspect('window.igActions'),mode==='manual'?['manual']:['status','queue']);
    if(mode==='manual'){
      // A segunda aba ainda não viu o registro da primeira. Só a releitura após a recusa o revela.
      const receipt=await inspect('window.sent');
      await openApprovedPost('secondTab=1');
      await pickRelatedWork('Tabuleiro');
      await inspect(`window.otherTab=${JSON.stringify(receipt)}`);
      await click('#ig-manual');
      await until("document.querySelector('#ia-editor [role=status]')?.textContent.includes('desta aba')");
      assert.deepEqual(await inspect("document.querySelector('#ia-editor').selected()"),['mesa']);
      assert.deepEqual(await inspect(tickets+'.flat().sort()'),['mesa','test']);
    }else await inspect("window.noHistory=false;window.dispatchEvent(new Event('online'))");
  }
  await until("document.querySelector('#ia-editor')?.textContent.includes('Recuperar seleção de fichas')");
  assert.match(await inspect("[...document.querySelectorAll('#ia-editor button')].find(b=>b.textContent.startsWith('Recuperar seleção de fichas')).textContent"),/\d\d:\d\d:\d\d · 1 ficha$/);
  if(failure!=='offlineManual')assert.ok(await inspect("window.staged&&!window.indexChange&&!document.querySelector('#ia-editor [data-picked] button')&&!document.querySelector('#ia-editor [data-skip-thumb]').hidden"));
  await inspect("[...document.querySelectorAll('#ia-editor button')].find(b=>b.textContent.startsWith('Recuperar seleção de fichas')).click()");
  assert.deepEqual(await inspect("[document.querySelector('#ia-editor').selected(),!!window.indexChange]"),[['test'],false]);
  await click('#ia-editor > button');
  if(failure==='offlineManual'){
    await until("window.indexChange?.ids?.includes('test')&&document.querySelectorAll('#ia-editor [data-discard]').length===1");
    assert.deepEqual(await inspect(tickets),[['mesa']]);
    await click('#ia-editor [data-discard]');
    assert.deepEqual(await inspect("document.querySelector('#ia-editor').selected()"),['test']);
  }
  await until("window.indexChange?.ids?.includes('test')&&!Object.keys(localStorage).some(k=>k.startsWith('ug:ig-start:'))");
  assert.ok(await inspect("document.querySelector('#ig-message').textContent.includes('Fichas salvas no arquivo')&&!document.querySelector('#ia-editor').hasEdits()"));
  assert.deepEqual(await inspect('window.igActions'),mode==='manual'?['manual']:['status','queue']);
}
console.log('Respostas perdidas do registro e da fila, histórico indisponível e recusa da segunda aba · recuperação explícita sem reenvio OK');
if(process.argv[4]!=='auditoria'){
  async function answerPrompts(button,...answers){
    await inspect(`window.prompts=[];window.confirm=message=>{prompts.push(message);return ${JSON.stringify(answers)}[prompts.length-1]??false};true`);
    await click(button);
    const messages=await inspect('prompts');
    assert.equal(messages.length,answers.length,button);
    return messages;
  }
  async function checkLocalPicks(ids,copies){
    assert.deepEqual(await inspect(`[document.querySelector('#ia-editor').selected(),${tickets},window.igActions||[],!!window.sent,!!window.indexChange]`),
      [ids,copies,[],false,false]);
  }
  for(const mode of ['manual','queue']){
    const button=mode==='manual'?'#ig-manual':'#ig-send';
    await openApprovedPost('interrupted='+mode);
    await pickRelatedWork('Teste de leitura');
    // A conexão cai depois de guardar a seleção, antes de o serviço receber o pedido.
    await inspect(`const service=window.fetch;window.fetch=async(url,opts)=>{
      if(String(url).endsWith('/functions/v1/ug-instagram')&&JSON.parse(opts.body).action==='${mode}'){
        window.interrupted=(window.interrupted||0)+1;window.copiesAtRequest=${tickets};
        throw Error('Conexão interrompida');
      }
      return service(url,opts);
    };true`);
    await click(button);
    await until("!!window.interrupted&&!document.querySelector('#ig-manual').disabled&&!document.querySelector('#ia-editor').hasEdits()");
    assert.deepEqual(await inspect('[window.interrupted,window.copiesAtRequest,window.igActions||[],!!window.sent,!!window.indexChange]'),
      [1,[['test']],mode==='manual'?[]:['status'],false,false]);
    await answerPrompts('#ce-back');
    await until("location.hash==='#divulgacao'&&!document.querySelector('#ce-library').hidden");
    await openApprovedPost('reopen='+mode);
    assert.ok(await inspect("!!document.querySelector('#ia-editor [data-recover]')"));
    await checkLocalPicks([],[['test']]);
    await pickRelatedWork('Tabuleiro');
    const [warning]=await answerPrompts(button,false);
    assert.match(warning,/seleção guardada/i);
    assert.ok(await inspect("document.querySelector('#ia-editor').open&&!document.querySelector('#ce-options').hidden"));
    await checkLocalPicks(['mesa'],[['test']]);
    const [review,normal]=await answerPrompts(button,true,false);
    assert.match(review,/seleção guardada/i);
    assert.match(normal,/Alarme de envio/);
    await checkLocalPicks(['mesa'],[['test']]);
    await answerPrompts('#ia-editor [data-recover]',false);
    await checkLocalPicks(['mesa'],[['test']]);
    await answerPrompts('#ia-editor [data-recover]',true);
    await checkLocalPicks(['test'],[['test']]);
    assert.deepEqual(await answerPrompts(button,false),[normal]);
    await checkLocalPicks(['test'],[['test']]);
    await openApprovedPost('discard='+mode);
    await pickRelatedWork('Tabuleiro');
    await answerPrompts('#ia-editor [data-discard]',false);
    await checkLocalPicks(['mesa'],[['test']]);
    await answerPrompts('#ia-editor [data-discard]',true);
    await checkLocalPicks(['mesa'],[]);
    assert.ok(await inspect("!document.querySelector('#ia-editor [data-recover],#ia-editor [data-discard]')"));
  }
  console.log('Registro e fila interrompidos sem histórico · revisão, recuperação e descarte sem envio nem gravação OK');
  await openApprovedPost('discardLive=1');
  await pickRelatedWork('Teste de leitura');
  await inspect("const service=window.fetch;window.fetch=(u,o)=>String(u).endsWith('/functions/v1/ug-instagram')?Promise.reject(Error('Sem rede')):service(u,o);true");
  await click('#ig-manual');
  await until("!!document.querySelector('#ia-editor [data-discard]')&&!document.querySelector('#ia-editor').hasEdits()");
  const interrupted=await inspect("Object.entries(localStorage).find(([k])=>k.startsWith('ug:ig-start:'))");
  await click('#ia-editor [data-discard]');
  assert.ok(await inspect("document.querySelector('#ia-editor').hasEdits()"));
  assert.doesNotMatch(await inspect("document.querySelector('#ig-message').textContent"),/seleção guardada neste aparelho/i);
  await checkLocalPicks(['test'],[]);
  // Reabra o mesmo caso com o pedido interrompido, desta vez para editar a pauta.
  await inspect(`localStorage.setItem(...${JSON.stringify(interrupted)})`);
  await openApprovedPost('draftPicks=1&revisionGuard=1');
  await inspect("const date=document.querySelector('#ig-date');date.value='2027-01-08T14:35';date.dispatchEvent(new Event('change'))");
  await answerPrompts('#studio-save');
  await until("window.igDraft?.content.reminderAt&&!!document.querySelector('#ia-editor [data-recover]')&&!document.querySelector('#ig-manual').disabled");
  assert.equal(await inspect('window.igDraft.status'),undefined);
  await checkLocalPicks([],[['test']]);
  await inspect("window.igDraft=null;const cap=document.querySelector('#studio-text');cap.value='Edição com seleção pendente';cap.dispatchEvent(new Event('input'))");
  assert.ok(await inspect("document.querySelector('#ia-revision')?.offsetWidth>0"));
  const [revisionPrompt]=await answerPrompts('#studio-save',false);
  assert.match(revisionPrompt,/seleç|fichas/i);
  assert.ok(await inspect("!window.igDraft&&document.querySelector('#ia-editor').open&&!document.querySelector('#ce-options').hidden"));
  await checkLocalPicks([],[['test']]);
  await answerPrompts('#ia-editor [data-recover]',true);
  await checkLocalPicks(['test'],[['test']]);
  await answerPrompts('#studio-save');
  await until("window.igDraft?.status==='draft'");
  assert.deepEqual(await inspect('[igDraft.content.archiveWorks,igDraft.content.caption,window.igActions||[]]'),
    [['test'],'Edição com seleção pendente',[]]);
  await inspect(`localStorage.removeItem(${JSON.stringify(interrupted[0])})`);
  console.log('Seleção pendente · lembrete sem revisão, cancelamento antes de editar e fichas recuperadas no rascunho OK');
  await openApprovedPost('archivedConflict=1');
  await pickRelatedWork('Tabuleiro');
  await inspect(`window.otherTab={post:'teste-publicar',revision:2,state:'sent',manual:true,updated:'2026-12-21',due:'2026-12-21',
    link:'https://www.instagram.com/p/Test178/',index_version:1,index_ids:['test']}`);
  await click('#ig-manual');
  await until("document.querySelector('#ia-editor [data-archived]')?.textContent.includes('Teste de leitura')");
  const comparison=await inspect("document.querySelector('#ia-editor [data-archived]').textContent");
  assert.match(comparison,/Acrescentadas[^]*Tabuleiro/);
  assert.match(comparison,/Retiradas[^]*Teste de leitura/);
  assert.deepEqual(await inspect("[document.querySelector('#ia-editor').selected(),window.sent.index_ids,window.igActions,!!window.indexChange]"),
    [['mesa'],['test'],['manual'],false]);
  assert.deepEqual(await inspect(tickets),[['mesa']]);
  await click('#ia-editor [data-discard]');
  console.log('Registro em outra aba · fichas salvas e marcas locais disponíveis para comparação OK');
  for(const issue of ['empty','partial','full']){
    await openApprovedPost('version='+issue);
    await pickRelatedWork('Teste de leitura');
    await inspect("window.badVersion='"+issue+"'");
    if(issue==='full')await inspect("const put=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.startsWith('ug:ig-'))throw Error('Sem espaço');put.call(this,k,v)};true");
    await click('#ig-manual');
    await until("document.querySelector('#ia-editor [type=url]')&&document.querySelector('#ig-message').textContent.includes('Não repita')");
    assert.deepEqual(await inspect("document.querySelector('#ia-editor').selected()"),['test']);
    assert.equal(await inspect("document.querySelector('#ia-editor').hasEdits()"),issue==='full');
    assert.equal(await inspect("!!document.querySelector('#ia-local')"),issue==='full');
    await click('#ia-editor > button');
    assert.ok(await inspect("document.querySelector('#ia-editor [role=status]').textContent.includes('Não consegui confirmar')"));
    await inspect('window.badVersion=false');
    await click('#ia-editor > button');
    await until("document.querySelector('#ig-message').textContent.includes('Fichas salvas no arquivo')&&!document.querySelector('#ia-local')&&!document.querySelector('#ia-editor').hasEdits()");
    assert.deepEqual(await inspect('window.igActions'),['manual']);
  }
  await openApprovedPost('lostReceipt=offlineManual&full=1');
  await pickRelatedWork('Teste de leitura');
  await inspect("Storage.prototype.setItem=()=>{throw Error('Sem espaço')};true");
  await click('#ig-manual');
  await until("document.querySelector('#ia-local')?.textContent.includes('Teste de leitura')&&document.querySelector('#studio-alert').textContent.includes('Histórico indisponível')");
  assert.ok(await inspect("document.querySelector('#ia-editor').hasEdits()&&document.querySelector('#ia-local').offsetWidth>0"));
  const temporary=await inspect("document.querySelector('#ia-choices').textContent");
  assert.match(temporary,/aba/i);
  assert.doesNotMatch(temporary,/guardadas/i);
  console.log('Vínculos sem recibo válido, armazenamento cheio e seleção consultável sem histórico OK');
  await send('Page.navigate',{url:'http://127.0.0.1:8907/?owner=mock&reload=1&waOffline=1#divulgacao/teste-publicar'});
  await until("location.search.includes('waOffline=1')&&document.querySelector('#studio-alert')?.textContent.includes('Histórico indisponível')&&!!document.querySelector('[data-format=wa]')");
  await inspect("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.copied=text}}});true");
  await click('[data-format=wa]');
  await click('#ce-action');
  assert.equal(await inspect("window.copied"),'Mensagem salva');
  await send('Page.navigate',{url:'http://127.0.0.1:8907/?owner=mock&reload=1&pending=1&lateThumb=1#divulgacao/teste-publicar'});
  await until("location.search.includes('lateThumb=1')&&document.querySelector('#ia-editor [data-skip-thumb]')?.hidden");
  await inspect("window.openInput=document.querySelector('#ia-editor [type=url]');openInput.value='https://www.instagram.com/p/Test178/';window.thumbReady=true;true");
  await until("document.querySelector('#ia-editor [data-skip-thumb]')?.hidden===false");
  assert.ok(await inspect("openInput.isConnected&&openInput.value.includes('Test178')"));
  console.log('WhatsApp sem histórico e miniatura conferida com o editor aberto OK');
  await send('Page.navigate',{url:'http://127.0.0.1:8907/?owner=mock&reload=1&limitWorks=1#divulgacao/teste-publicar'});
  await until("document.querySelectorAll('#ia-editor [data-picked] button').length===61");
  await click('#ce-more');await click('#ia-editor summary');await click('#ia-editor > button');
  assert.ok(await inspect("!window.indexChange&&document.querySelector('#ia-editor [role=status]').textContent.includes('60 fichas')"));
  await click('#ia-editor [data-picked] button');await click('#ia-editor [data-picked] button');
  await inspect("const query=document.querySelector('#ia-editor [type=search]');query.value='Obra limite';query.dispatchEvent(new Event('input'))");
  assert.equal(await inspect("document.querySelectorAll('#ia-editor [data-found] button').length"),2);
  await click('#ia-editor [data-found] button');
  assert.ok(await inspect("!document.querySelector('#ia-editor [data-found] button')&&document.querySelector('#ia-editor small').textContent.includes('60 fichas')"));
  await click('#ia-editor > button');
  await until("window.indexChange?.ids?.length===60");
  assert.ok(await inspect("!window.igActions"));
  for(const cover of ['album','single']){
    await send('Page.navigate',{url:'http://127.0.0.1:8907/?owner=mock&reload=1&pending=1&archiveCover='+cover+'#divulgacao/teste-publicar'});
    await until(`location.search.includes('archiveCover=${cover}')&&document.querySelector('#studio-alert')?.textContent.includes('Falha na imagem da página 1.')&&!!document.querySelector('#ia-editor [data-thumbnail]')`);
    await click('#ce-more');await click('#ia-editor summary');await click('#ia-editor [data-thumbnail]');
    await until("document.querySelector('#ia-editor [role=status]')?.textContent.includes('Miniatura atualizada')");
    await inspect("const mini=new Image();mini.src='data:image/jpeg;base64,'+window.indexChange.photo");
    await until('mini.naturalWidth===360');
    assert.ok(await inspect(`(()=>{
      const g=document.createElement('canvas').getContext('2d');
      g.drawImage(mini,-180,-150);
      const [r,v,b]=g.getImageData(0,0,1,1).data;
      return v>230&&r<20&&b<20&&!window.igActions;
    })()`),'A miniatura deve usar a foto verde · '+cover);
  }
  console.log('Limite de 60 fichas, capa própria e última capa do ranking com a primeira foto indisponível OK');
  await send('Page.navigate',{url:'http://127.0.0.1:8907/?owner=mock&reload=1&draftPicks=1#divulgacao/teste-publicar'});
  await until("location.search.includes('draftPicks=1') && !!document.querySelector('#ia-editor [type=search]')");
  await inspect("window.confirm=()=>true;const choose=document.querySelector('#ia-editor [type=search]');choose.value='Teste de leitura';choose.dispatchEvent(new Event('input'))");
  await until("!!document.querySelector('#ia-editor [data-found] button')");
  await click('#ia-editor [data-found] button');
  await inspect("const cap=document.querySelector('#studio-text');cap.value='Nova legenda';cap.dispatchEvent(new Event('input'))");
  await click('#studio-save');
  await until("window.igDraft?.status==='draft' && !!document.querySelector('#ia-editor [data-picked] button')");
  assert.deepEqual(await inspect('window.igDraft.content.archiveWorks'),['test']);
  assert.equal(await inspect('window.igDraft.content.caption'),'Nova legenda');
  await click('#studio-approve');await click('#ug-body [data-approve]');
  await until("!document.querySelector('#studio-approve').disabled && !document.querySelector('#ug-modal[open]')");
  assert.ok(await inspect("window.igDraft.status==='draft' && !window.igActions"));
  assert.ok(await inspect("document.querySelector('#toast').textContent.includes('Uma ficha deixou de ser pública')"));
  await send('Page.navigate',{url:'http://127.0.0.1:8907/?owner=mock&reload=1&draftPicks=origin#divulgacao/teste-recarga'});
  await until("location.search.includes('draftPicks=origin')&&document.querySelector('#studio-approve')?.disabled===false");
  await inspect("window.confirm=()=>true");
  await click('#studio-approve');await click('#ug-body [data-approve]');
  assert.ok(await inspect("!window.igActions&&document.querySelector('#toast').textContent.includes('A obra que originou esta pauta saiu do ar')"));
  console.log('Volta ao rascunho conserva a seleção e a aprovação recusa ficha retirada OK');
}
// Isolar a leitura da Carta feita pela lista da Central do teste de confirmação da Carta.
await send('Page.navigate',{url:'http://127.0.0.1:8907/?owner=mock&story=1#painel/catalogar'});
await until("location.search.includes('story=1')&&!!document.querySelector('[data-queue=every]')");
await (await import('./story-interface.js')).exerciseStory({go,click,inspect,until,wait});
if(process.argv[4]==='auditoria'){
  await send('Page.navigate',{url:'http://127.0.0.1:8907/?owner=mock&reload=1#divulgacao'});
  await until("!!document.querySelector('#ce-index [data-entry]')");
  await inspect("[...document.querySelectorAll('#ce-index [data-entry]')].find(b=>b.textContent.includes('Teste de recarga')).click()");
  const ready="document.querySelector('#studio-list')?.value==='teste-recarga'&&document.querySelector('#studio-approve')?.disabled===false";
  await until(ready);
  await click('#ce-action');
  await until("history.state?.ugDialog&&!!document.querySelector('#ug-modal[open] .ce-review')");
  await inspect("window.beforeReload=true;history.replaceState({...history.state,keep:'teste'},'')");
  await send('Page.reload',{ignoreCache:true});
  await until("!window.beforeReload&&"+ready);
  assert.ok(await inspect("history.state?.keep==='teste'&&!history.state.ugDialog&&!document.querySelector('dialog[open]')"));
  await click('#ce-back');
  assert.equal(await inspect('location.hash'),'#divulgacao');
  assert.equal(await inspect("document.querySelector('#ce-library').hidden"),false);
  await click('#ce-create');await click('[data-choose-work]');
  await inspect(`const shows=document.querySelector('.ce-choose select');shows.value='album';shows.dispatchEvent(new Event('change'));
    const query=document.querySelector('.ce-choose input');query.value='ARTÍSTA';query.dispatchEvent(new Event('input'))`);
  assert.equal(await inspect("document.querySelector('.ce-choose .ce-list').textContent"),'Disco · Artista');
  await click('.ce-choose .ce-list button');
  await until("document.querySelector('#studio-list')?.value.startsWith('acervo-')");
  assert.ok(await inspect("!document.querySelector('#ce-track-warning').hidden && !document.querySelector('#studio-save').disabled"));
  await click('#studio-save');
  await until("document.querySelector('#studio-state').textContent==='Rascunho'");
  assert.ok(await inspect("document.querySelector('#studio-approve').disabled && document.querySelector('#ce-action').disabled"));
  await click('#ce-track-warning button');
  assert.ok(await inspect("document.activeElement.dataset.music==='title'"));
  await click('#ce-back');
  await go('divulgacao/teste-grifo');
  await until("document.querySelector('#studio-alert')?.textContent.includes('Grifo nosso alterado')");
  assert.ok(await inspect("!document.querySelector('#ig-manual').disabled && document.querySelector('#ig-email').disabled"));
  await click('#ce-back');
  await go('divulgacao/teste-publicar');
  await until("document.querySelector('#ig-form')?.hidden===false");
  await inspect("const field=document.querySelector('#ia-editor [type=search]');field.value='Teste de leitura';field.dispatchEvent(new Event('input'))");
  await click('#ia-editor [data-found] button');
  assert.ok(await inspect("document.querySelector('#ia-editor').hasEdits()"));
  await inspect('window.prompts=[];window.confirm=message=>{prompts.push(message);return false}');
  await click('#ig-send');
  assert.deepEqual(await inspect('[prompts.length,prompts[0]?.includes("Alarme de envio"),window.igActions||[]]'),[1,true,[]]);
  await inspect('window.confirm=message=>{prompts.push(message);return true}');
  await click('#ig-send');
  await until("window.igActions?.includes('queue')");
  await until("window.indexChange?.ids?.includes('test')&&!document.querySelector('#ia-editor').hasEdits()");
  assert.deepEqual(await inspect('[prompts.length,window.igActions]'),[2,['status','queue']]);
}
await send('Page.navigate',{url:'http://127.0.0.1:8907/?failed=1#painel/catalogar'});
await until("location.search.includes('failed=1')&&document.documentElement?.dataset.access==='visitor'&&document.body.innerText.includes('Entrar para acessar a curadoria')");
await send('Page.navigate',{url:'http://127.0.0.1:8907/?owner=mock&slow=1#painel/catalogar'});
await until("typeof window.finishCheck==='function'");
assert.ok(await inspect("document.body.innerText.includes('Conferindo sua sessão…')&&!document.body.innerText.includes('Entrar para acessar a curadoria')"));
await inspect("history.replaceState(history.state,'','?owner=mock#painel/catalogar');window.finishCheck();true");

await until("!!document.querySelector('[data-queue=every]')");
if(process.argv[4]==='auditoria'){
  await (await import('./auditoria.mjs')).audit({send,inspect,until,go,click,wait});
}else{
await go('painel/carta');
await until("document.querySelector('#cr-carta textarea')?.value.includes('Carta do Grifo')");
assert.ok(await inspect("document.querySelector('#cr-carta [data-send]').disabled"));
await click('#cr-carta [type=submit]');
await until("document.querySelector('#cr-carta [data-proof]')?.disabled===false");
assert.ok(await inspect("document.querySelector('#cr-carta [data-send]').disabled"));
assert.ok(await inspect('document.documentElement.scrollWidth<=innerWidth'));
assert.deepEqual(await inspect("window.letters"),['review','save']);
await go('painel/catalogar');
await until("!!document.querySelector('[data-queue=every]')");
await click('[data-queue=every]');
const selected=prefix=>inspect(`[...document.querySelectorAll('[data-${prefix}-field=console][aria-pressed=true]')].map(el=>el.dataset.value).sort()`);
assert.deepEqual(await selected('tri'),['PS4']);
await click('[data-tri-field=console][data-value=PS5]');
await click('[data-tri-field=console][data-value=Switch]');
assert.deepEqual(await selected('tri'),['PS4','PS5','Switch']);
const fillText=async(selector,text)=>{
  await inspect(`{const f=document.querySelector(${JSON.stringify(selector)});f.focus();f.select()}`);
  await send('Input.insertText',{text});
};
assert.ok(await inspect("document.querySelector('#triage-notes').spellcheck && document.querySelector('#triage-notes').lang==='pt-BR'"));
assert.equal(await inspect("document.querySelector('#editor-form [name=cover]').spellcheck"),false);
await fillText('#triage-notes','a'.repeat(4002));
await wait(650);
await click('#triage-next');
assert.ok(await inspect("document.querySelector('#triage-dialog').open && document.querySelector('#triage-notes').value.length===4002"));
assert.ok(await inspect("window.writes.every(w=>w.data.notes==='anotação')"));
await fillText('#triage-notes','anotação');
await click('#triage-next');
await until("window.writes.length>0");
const game=await inspect("window.writes.at(-1).data");
assert.deepEqual([game.console,...game.extraConsoles],['PS4','PS5','Switch']);
assert.deepEqual([game.priority,game.notes,game.trophiesEarned],['2','anotação',7]);
for(const c of ['PS4','PS5','Switch']){
 await go('games-biblioteca?console='+c);
 assert.equal(await inspect("document.querySelectorAll('.game-card').length"),1);
}
await go('games-biblioteca?plataforma=Switch');
assert.equal(await inspect("document.querySelectorAll('.game-card').length"),1);
await go('games-biblioteca');
await click('.game-card [data-details]');
await click('#info [data-edit]');
assert.ok(await inspect(`[...document.querySelectorAll('#editor-form [data-limit]')].every(f=>
  f.nextElementSibling.textContent===f.value.length.toLocaleString('pt-BR')+' / '+Number(f.dataset.limit).toLocaleString('pt-BR')+' caracteres')`));
assert.equal(await inspect("document.querySelectorAll('#editor-form .char-count').length"),4);
await fillText('#editor-form [name=title]','b'.repeat(161));
await inspect("document.querySelector('#editor-form').requestSubmit()");
assert.ok(await inspect("document.querySelector('#editor-dialog').open && document.querySelector('#editor-form [name=title]').value.length===161"));
assert.ok(await inspect("document.querySelector('#editor-form .char-count').textContent.includes('Remova 1 caractere para salvar.')"));
assert.ok(await inspect("document.querySelector('#editor-dialog').scrollWidth<=document.querySelector('#editor-dialog').clientWidth"));
await inspect("window.confirm=()=>true");
await click('#editor-dialog [data-back]');
assert.ok(await inspect("document.querySelector('#info').open && !document.querySelector('#editor-dialog').open"));
await click('#info [data-edit]');
assert.deepEqual(await selected('ed'),['PS4','PS5','Switch']);
await click('[data-ed-field=console][data-value=PS4]');
assert.deepEqual(await selected('ed'),['PS5','Switch']);
await inspect("document.querySelector('#editor-form').requestSubmit()");
await until("!document.querySelector('#editor-dialog').open");
assert.ok(await inspect("document.querySelector('#info').open"));
await click('#info [data-back]');
await click('[data-devices] summary');
assert.deepEqual(await selected('quick'),['PS5','Switch']);
await click('[data-quick-field=console][data-value=PS4]');
assert.deepEqual(await selected('quick'),['PS4','PS5','Switch']);
console.log('Curadoria, sincronização simulada, filtros, edição, card OK',await inspect("document.documentElement.scrollWidth"),await inspect("innerWidth"));
await go('painel/mira');
await until("!!document.querySelector('#cr-mira select option')");
await click('#cr-mira [data-add]');
await inspect(`{const f=document.querySelector('#cr-mira textarea');f.value='Uma frase';f.dispatchEvent(new Event('input'));f.setSelectionRange(4,9)}`);
assert.equal(await inspect("document.querySelector('#cr-mira textarea').nextElementSibling.textContent"),'9 / 400 caracteres');
await click('#cr-mira fieldset button');
await click('#cr-mira [data-save]');
await until("!!window.slot?.length");
await until("document.querySelector('#cr-mira time.ug-age-old')?.textContent==='Escolhido há 11 dias'");
await checkAgeColors(inspect,'#cr-mira time.ug-age');
await go('inicio');
await until("document.querySelector('.mira mark')?.textContent==='frase'");
await until("!document.querySelector('.mira img')");
assert.equal(await inspect("document.querySelectorAll('.mira time.ug-age-old').length"),1);
await checkAgeColors(inspect,'.mira time.ug-age');
await click('.mira [data-mira-edit=test]');
assert.equal(await inspect("document.querySelector('.mira-edit mark').textContent"),'frase');
assert.equal(await inspect("document.querySelector('.mira-edit .char-count').textContent"),'9 / 400 caracteres');
await inspect(`{const f=document.querySelector('.mira-edit textarea');f.focus();f.select()}`);
await send('Input.insertText',{text:'á'.repeat(360)});
assert.equal(await inspect("document.querySelector('.mira-edit .char-count').dataset.state"),'near');
await send('Input.insertText',{text:'🎵'.repeat(22)});
assert.equal(await inspect("document.querySelector('.mira-edit textarea').value.length"),404);
assert.equal(await inspect("document.querySelector('.mira-edit .char-count').textContent"),'404 / 400 caracteres · Remova 4 caracteres para salvar.');
await click('.mira-edit [data-save]');
assert.ok(await inspect("document.querySelector('.mira-edit').open && !document.querySelector('.mira-edit textarea').validity.valid"));
await fillText('.mira-edit textarea','á'.repeat(360)+'🎵'.repeat(20));
assert.ok(await inspect("document.querySelector('.mira-edit textarea').validity.valid"));
assert.equal(await inspect("document.querySelector('.mira-edit .char-count').textContent"),'400 / 400 caracteres');
assert.equal(await inspect("document.querySelector('.mira-edit .char-count').dataset.state"),'limit');
await inspect("document.querySelector('.mira-edit textarea').maxLength=500");
assert.equal(await inspect("document.querySelector('.mira-edit .char-count').textContent"),'400 / 500 caracteres');
assert.equal(await inspect("document.querySelectorAll('.mira-edit .char-count').length"),1);
await click('.mira-edit [data-cancel]');
await dragMira(false);
assert.deepEqual(await inspect('window.slot.map(v=>v.id)'),['disco','test']);
await click('#toast button');
await until("window.slot.length===1 && window.slot[0].id==='test'");
await click('.mira [data-mira-edit=disco]');
assert.equal(await inspect("document.querySelector('.mira-edit [data-save]').textContent"),'Salvar e fixar');
await click('.mira-edit [data-save]');
await until("window.slot[1]?.id==='disco' && !document.querySelector('.mira-edit')");
await click('.mira [data-mira-edit=disco]');
await click('.mira-edit [data-unpin]');
await until("window.slot.length===1 && !document.querySelector('.mira-edit')");
assert.ok(await inspect("document.querySelector('.mira .book').textContent.includes('Teste de leitura')"));
assert.equal(await inspect("getComputedStyle(document.querySelector('.ug-counts')).position"),'static');
assert.equal(await inspect("document.querySelectorAll('#portal [data-receive]').length"),0);
assert.equal(await inspect("document.querySelector('#cp-call > .cp-call')?.hash"),'#contraponto/ler/teste');
assert.equal(await inspect("document.querySelectorAll('#portal #carta-grifo:not([hidden])').length"),1);
await inspect("document.querySelector('#carta-form').scrollIntoView({behavior:'instant'})");
await until("document.querySelector('#carta-form input[type=email]')?.disabled===false");
assert.equal(await inspect("window.letters.filter(x=>x==='health').length"),1);
await inspect("scrollTo({top:0,behavior:'instant'})");
assert.ok(await inspect("document.querySelector('#cp-call .cp-call').getBoundingClientRect().height>=44 && document.documentElement.scrollWidth<=innerWidth"));
await inspect(`document.querySelector('#portal .mira-list [data-work]').insertAdjacentHTML('beforeend','<q class="long-review">'+'Revisão longa. '.repeat(30)+'</q>')`);
if(process.argv[3]!=='desktop'){
 await until("!!document.querySelector('#portal .mira .quote-more:not([hidden])')");
 await click('#portal .mira .quote-more:not([hidden])');
 assert.ok(await inspect("document.querySelector('#portal .long-review').classList.contains('quote-full')"));
 await click('#portal .mira .quote-more:not([hidden])');
}else assert.equal(await inspect("getComputedStyle(document.querySelector('.long-review')).webkitLineClamp"),'none');
await inspect(`window.failHome=true;import(performance.getEntriesByType('resource').find(r=>r.name.includes('/universo.js?')).name).then(m=>m.updateUniverse());void 0`);
await until("!!document.querySelector('[data-retry-home]')");
await inspect("window.failHome=false");
await click('[data-retry-home]');
await until("!document.querySelector('[data-retry-home]') && !!document.querySelector('.ug-counts')");
if(await inspect("!document.querySelector('.topbar nav a[href=\"#noticias\"]').offsetWidth")){
  await click('#cp-more');
  await click('#cp-menu a[href="#noticias"]');
  assert.ok(await inspect("!document.querySelector('#cp-menu').open"));
}else{
  await click('.topbar nav a[href="#noticias"]');
}
await until("document.querySelector('.topbar nav a[aria-current]')?.hash==='#noticias'");
assert.ok(await inspect("document.querySelector('#find-news').getBoundingClientRect().width>0"));
assert.ok(await inspect("!!document.querySelector('[data-add-link=news]')"));
const checkSectionMenus=async()=>{
  assert.ok(await inspect(`(()=>{
    const main=document.querySelector('.topbar nav');
    if([...document.querySelectorAll('#portal nav')].some(n=>getComputedStyle(n).position==='fixed'))return false;
    if(innerWidth>760)return true;
    const r=main.getBoundingClientRect();
    return getComputedStyle(main).position==='fixed' && r.bottom<=innerHeight &&
      [...main.children].filter(el=>el.offsetWidth).every(el=>{
        const b=el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
      });
  })()`),'A navegação principal precisa permanecer livre para toque');
};
await click('#news-tools [data-topic="Colecionismo"]');
await until("!!document.querySelector('.collector-links')");
await click('.collector-links summary');
await checkSectionMenus();
await go('analises');
await checkSectionMenus();
await click('[data-video-mode="acervo"]');
await until("document.querySelector('[data-video-mode=acervo]')?.ariaPressed==='true'");
await checkSectionMenus();
await click('[data-video-mode=""]');
{
  const selector='.news-side [data-video-pin]';
  await until(`!!document.querySelector('${selector}')`);
  const title=await inspect("document.querySelector('.news-side .news-choice strong').textContent");
  await click(selector);
  assert.equal(await inspect("document.querySelector('.mira-edit .ug-form>strong').textContent"),title);
  await click('.mira-edit [data-cancel]');
}
await inspect("window.confirm=()=>true");
const address='#ug-body input[name=url]';
const linkFields="document.querySelector('#ug-body form').elements";
const preview="document.querySelector('#ug-body [data-picture] img')";
const highlightPreview="document.querySelector('.mira-edit [data-preview-frame] img')";
const panPreview=async(scope='#ug-body')=>{
  const preview="document.querySelector('"+scope+" [data-preview-frame] img')";
  const [x,y,w,h]=await inspect(`(()=>{
    const box=document.querySelector('${scope} [data-preview-frame]'), zoom=document.querySelector('${scope} [data-framing] input');
    zoom.value='150';zoom.dispatchEvent(new Event('input'));
    box.scrollIntoView({behavior:'instant',block:'center'});
    const r=box.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,r.width,r.height];
  })()`);
  assert.ok(Math.abs(w/h-16/9)<.01);
  for(const [i,dx,dy] of [[0,0,0],[1,39,-40],[2,39,-40]]){
    const point={x:x+dx,y:y+dy};
    if(process.argv[3]==='desktop')await send('Input.dispatchMouseEvent',{...point,type:['mousePressed','mouseMoved','mouseReleased'][i],button:'left',buttons:i===2?0:1,clickCount:1});
    else await send('Input.dispatchTouchEvent',{type:['touchStart','touchMove','touchEnd'][i],touchPoints:i===2?[]:[point]});
    await wait(85);
  }
  const pos=await inspect(preview+".style.objectPosition");
  const [left,top]=pos.split(' ').map(parseFloat);
  assert.ok(left<50&&top>50,pos);
  assert.equal(await inspect(preview+".style.transform"),'scale(1.5)');
  return pos;
};
const choosePhoto=async(method='')=>{
  const scope=method?'.mira-edit':'#ug-body';
  const preview=method?highlightPreview:"document.querySelector('#ug-body [data-picture] img')";
  await inspect(`{
    const canvas=document.createElement('canvas');canvas.width=2400;canvas.height=1600;
    canvas.toBlob(blob=>{
      const input=document.querySelector('${scope} input[type=file]'),dt=new DataTransfer();
      dt.items.add(new File([blob],'celular.png',{type:'image/png'}));
      if('${method}'==='paste')input.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true}));
      else if('${method}'==='drop')input.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true}));
      else {input.files=dt.files;input.dispatchEvent(new Event('change'))}
    });
  }`);
  await until(preview+"?.src.startsWith('blob:')");
  assert.deepEqual(await inspect('['+preview+'.naturalWidth,'+preview+'.naturalHeight]'),[1200,800]);
};
await click('[data-add-link=video]');
await fillText(address,'https://youtu.be/exemplovid1?si=123');
await until("document.querySelector('#ug-body [data-existing]').textContent.includes('Vídeo de teste 1')");
await until(preview+"?.dataset.testUrl.endsWith('/exemplovid1/hqdefault.jpg')");
assert.ok(await inspect(preview+".offsetHeight>0 && "+preview+".referrerPolicy==='no-referrer'"));
assert.ok(await inspect("document.querySelector('#ug-body [data-new-link]').disabled && document.querySelector('#ug-body [type=submit]').textContent==='Fixar na capa'"));
await click('#ug-body [type=submit]');
await until("!!document.querySelector('.mira-edit[open]')");
await click('.mira-edit [data-cancel]');
assert.equal(await inspect('window.lookups?.length||0'),0);
await fillText(address,'https://www.youtube.com/watch?v=xcKd9OkMPcc');
await until(preview+"?.dataset.testUrl.endsWith('/xcKd9OkMPcc/hqdefault.jpg')");
assert.ok(await inspect(linkFields+".includeImage.closest('label').hidden && document.querySelector('[data-picture] a').href==="+preview+".dataset.testUrl"));
await panPreview();
await click('#ug-body [data-reset-frame]');
assert.equal(await inspect(preview+".style.objectPosition"),'50% 50%');
assert.equal(await inspect(preview+".style.transform"),'scale(1)');
await until(linkFields+".source.value==='Rick Beato'");
assert.deepEqual(await inspect("Array.from(['title','area','date'],name=>"+linkFields+"[name].value)"),['Hiromi: The Most Electrifying Pianist Alive','Música','2025-10-03']);
await choosePhoto();
await click('#ug-body [data-original]');
await until(preview+"?.dataset.testUrl.endsWith('/xcKd9OkMPcc/hqdefault.jpg')");
assert.equal(await inspect('window.photos.length'),0);
assert.ok(await inspect("!document.querySelector('#ug-body [data-new-link]').disabled && document.querySelector('#ug-body [type=submit]').textContent==='Publicar na lista'"));
await click('#ug-modal [data-back]');
for(const id of ['abcdefghijk','12345678901']){
  await click('[data-add-link=video]');
  await inspect(`{const f=document.querySelector('#ug-body form');f.elements.url.value='https://youtu.be/'+ '${id}'+'?si=ignored';f.elements.title.value='Entrevista ${id}';f.elements.source.value='Exemplo';f.elements.area.value='Música';f.elements.pin.checked=true;f.requestSubmit()}`);
  await until("!!document.querySelector('.mira-edit[open]')");
  await click('.mira-edit [data-save]');
  await until("!document.querySelector('#ug-modal').open");
}
await go('inicio');
await until("document.querySelectorAll('.ug-videos article').length===2");
assert.equal(await inspect("document.querySelectorAll('#feed [data-add-link]').length"),2);
await click('#feed [data-add-link=video]');
await fillText(address,'https://youtu.be/abcdefghijk');
await until("document.querySelector('#ug-body [data-existing]').textContent.includes('Entrevista abcdefghijk')");
assert.equal(await inspect("document.querySelector('#ug-body [type=submit]').textContent"),'Editar destaque');
await click('#ug-body [type=submit]');
assert.ok(await inspect("!!document.querySelector('.mira-edit [data-unpin]')"));
await click('.mira-edit [data-cancel]');
await click('#ug-modal [data-back]');
assert.ok(await inspect('document.documentElement.scrollWidth<=innerWidth'));
assert.equal(await inspect("document.querySelector('.ug-video-title').href"),'https://www.youtube.com/watch?v=abcdefghijk');
await click('[data-video-pin]');
await until('!!'+highlightPreview);
assert.ok(await inspect("document.querySelector('.mira-edit').scrollWidth<=document.querySelector('.mira-edit').clientWidth"));
assert.ok(await inspect("!!document.querySelector('.mira-edit [name=archive_video]')&&!!document.querySelector('.mira-edit [name=area]')"));
await inspect(`{const f=document.querySelector('.mira-edit textarea');f.value='conseito';f.dispatchEvent(new Event('input',{bubbles:true}))}`);
await until("Array.from(document.querySelectorAll('.mira-edit .ug-spelling button')).some(b=>b.textContent==='conceito')");
await inspect("Array.from(document.querySelectorAll('.mira-edit .ug-spelling button')).find(b=>b.textContent==='conceito').click()");
assert.equal(await inspect("document.querySelector('.mira-edit textarea').value"),'conceito');
const videoPosition=await panPreview('.mira-edit');
await inspect(`{const f=document.querySelector('.mira-edit textarea');f.value='Música';f.dispatchEvent(new Event('input'));f.setSelectionRange(0,6)}`);
await click('.mira-edit [data-highlight]');
await click('.mira-edit [data-save]');
await until("document.querySelector('.ug-videos mark')?.textContent==='Música'");
const featuredImage="document.querySelector('.ug-videos .news-feature-art img')";
assert.equal(await inspect(featuredImage+".style.objectPosition"),videoPosition);
assert.equal(await inspect(featuredImage+".style.transform"),'scale(1.5)');
await click('[data-video-pin]');
await until('!!'+highlightPreview);
assert.equal(await inspect(highlightPreview+".style.objectPosition"),videoPosition);
assert.equal(await inspect(highlightPreview+".style.transform"),'scale(1.5)');
await click('.mira-edit [data-reset-frame]');
assert.equal(await inspect(highlightPreview+".style.transform"),'scale(1)');
await click('.mira-edit [data-cancel]');
assert.equal(await inspect(featuredImage+".style.objectPosition"),videoPosition);
await click('[data-video-feature]');
await until("document.querySelector('.ug-video-title').href.endsWith('12345678901')");
const smallVideo="document.querySelector('.ug-videos .news-choice-thumb img')";
assert.equal(await inspect(smallVideo+".style.objectPosition"),videoPosition);
assert.ok(await inspect(smallVideo+".closest('a').href.endsWith('abcdefghijk')"));
await inspect(smallVideo+".scrollIntoView({block:'center',behavior:'instant'})");
await until(smallVideo+"?.naturalWidth>0");
assert.ok(await inspect(smallVideo+".offsetWidth>0 && "+smallVideo+".offsetWidth<=156"));
assert.ok(await inspect("document.documentElement.scrollWidth<=innerWidth"));
await click('[data-video-pin]');
await click('.mira-edit [data-unpin]');
await until("document.querySelectorAll('.ug-videos article').length===1");
assert.equal(await inspect("document.querySelector('.ug-videos mark')?.textContent"),'Música');
const beforePin=await inspect('window.links.length');
await click('#feed [data-add-link=video]');
await fillText(address,'https://youtube.com/shorts/exemplovid1?si=123');
await choosePhoto();
const photoPosition=await panPreview();
await click('#ug-body [type=submit]');
await click('.mira-edit [data-cancel]');
assert.equal(await inspect('window.photos.length'),0);
await click('#ug-body [type=submit]');
await click('.mira-edit [data-save]');
await until("!document.querySelector('#ug-modal').open && document.querySelectorAll('.ug-videos article').length===2");
assert.equal(await inspect('window.links.length'),beforePin);
assert.ok(await inspect("window.photos.length===1 && window.photos[0].type==='image/jpeg' && window.photos[0].size<5242880"));
await until("document.querySelectorAll('.ug-videos article')[1].dataset.thumbnail.includes('/destaque-')");
await click('#feed [data-add-link=video]');
await fillText(address,'https://youtu.be/exemplovid1');
await until(preview+"?.dataset.testUrl.includes('/destaque-')");
assert.equal(await inspect(preview+".style.objectPosition"),photoPosition);
assert.equal(await inspect(preview+".style.transform"),'scale(1.5)');
await click('#ug-body [data-original]');
await until(preview+"?.style.transform==='scale(1)'");
await click('#ug-body [type=submit]');
await click('.mira-edit [data-save]');
await until("!document.querySelector('#ug-modal').open && document.querySelectorAll('.ug-videos article')[1].dataset.thumbnail.includes('exemplovid1/hqdefault.jpg')");
assert.equal(await inspect('window.photos.length'),1);
await go('indica');
await until("document.querySelector('.mira mark')?.textContent==='frase'");
await until("!!document.querySelector('[data-mira-pin=test]')");
const editPhrase=async text=>{
  await until("!!document.querySelector('.mira-edit[open]')");
  assert.ok(await inspect("document.querySelector('.mira-edit').scrollWidth<=document.querySelector('.mira-edit').clientWidth"));
  await inspect(`{const f=document.querySelector('.mira-edit textarea');f.value=${JSON.stringify(text)};
    f.dispatchEvent(new Event('input'));f.setSelectionRange(0,4);
    document.querySelector('.mira-edit [data-highlight]').dispatchEvent(new PointerEvent('pointerdown'));
    f.setSelectionRange(0,0);document.querySelector('.mira-edit [data-highlight]').dispatchEvent(new MouseEvent('click',{detail:1}));}`);
  assert.equal(await inspect("document.querySelector('.mira-edit mark')?.textContent"),text.slice(0,4));
};
await click('[data-mira-pin=test]');
assert.equal(await inspect("document.querySelector('.mira-edit mark').textContent"),'frase');
await click('.mira-edit [data-clear-mark]');
assert.equal(await inspect("!!document.querySelector('.mira-edit mark')"),false);
await click('.mira-edit [data-cancel]');
assert.deepEqual(await inspect("window.slot[0].mark"),[4,9]);
await click('[data-mira-pin=test]');
await click('.mira-edit [data-unpin]');
await until("window.slot.length===0");
await click('[data-mira-pin=test]');
await editPhrase('Vale a leitura.');
await click('.mira-edit [data-save]');
await until("window.slot[0]?.id==='test'");
assert.equal(await inspect("document.querySelector('.mira mark')?.textContent"),'Vale');
await go('livros');
const noRatingShortcuts=async()=>assert.equal(await inspect("!!document.querySelector('.book-stack [data-rate-work],.mk-entry [data-rate-work],.book-stack [data-rate-series],.mk-entry [data-rate-series]')"),false);
await noRatingShortcuts();
await click('.book-stack .mk-open');
await until("!!document.querySelector('[data-mira-pin=akira2]')?.offsetWidth");
const pin=async id=>{
  const selector='[data-mira-pin="'+id+'"]';
  await until(`(()=>{const b=document.querySelector('${selector}');b.scrollIntoView({block:'center',behavior:'instant'});
    const r=b.getBoundingClientRect();return r.height>=44 && document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===b && document.documentElement.scrollWidth<=innerWidth})()`);
  await click(selector);
  if(id==='akira2'){
    await editPhrase('Arte <incrível>!');
    assert.equal(await inspect('window.slot.length'),1);
    await inspect('window.failChoice=true');
    await click('.mira-edit [data-save]');
    await until("document.querySelector('.mira-edit [role=status]')?.textContent.includes('Não foi possível')");
    assert.equal(await inspect("document.querySelector('.mira-edit textarea').value"),'Arte <incrível>!');
    await inspect('window.failChoice=false');
  }
  await click('.mira-edit [data-save]');
  await until(`document.querySelector('${selector}')?.getAttribute('aria-pressed')==='true'`);
};
await pin('akira2');
assert.deepEqual(await inspect("window.slot.map(v=>v.id)"),['test','akira2']);
await click('[data-mira-pin=akira2]');
await editPhrase('Leia devagar.');
await click('.mira-edit [data-save]');
await until("window.slot[1]?.phrase==='Leia devagar.'");
assert.deepEqual(await inspect('window.slot.map(v=>v.id)'),['test','akira2']);
await go('inicio');
await until("document.querySelector('.mira [data-work=akira2] mark')?.textContent==='Leia'");
await go('indica');
assert.equal(await inspect("document.querySelectorAll('.ug-recs [data-work=akira2]').length"),1);
assert.equal(await inspect("document.querySelectorAll('.ug-recs [data-work=test]').length"),1);
await click('[data-mira-pin=akira2]');
await click('.mira-edit [data-unpin]');
await until("!document.querySelector('.ug-recs [data-work=akira2]')");
await go('livros');
await until("!!document.querySelector('[data-mira-pin=akira2]')");
assert.equal(await inspect("document.querySelector('[data-mira-pin=akira2]').getAttribute('aria-pressed')"),'false');
await go('games-biblioteca');
await pin('game:exemplo');
await go('mesa');
assert.ok(await inspect("document.querySelector('.mk-entry .ug-reference-score')?.textContent.includes('BoardGameGeek · 7,41/10')"));
await noRatingShortcuts();
await click('.mk-entry [data-work=mesa]');
assert.equal(await inspect("document.querySelectorAll('#ug-modal .ug-viewing [name=rating]').length"),5);
await click('#ug-modal [data-back]');
await pin('mesa');
await go('colecoes');
assert.equal(await inspect("!!document.querySelector('[data-mira-pin=rascunho]')"),false);
await pin('disco');
await pin('reserva');
await go('livros');
const beforeSwap=await inspect('window.slot');
await click('[data-mira-pin=akira1]');
assert.equal(await inspect("document.querySelectorAll('.mira-edit [data-slot]').length"),5);
assert.ok(await inspect("document.querySelector('.mira-edit [data-save]').disabled"));
assert.deepEqual(await inspect("[...document.querySelectorAll('.mira-replace strong')].map(b=>b.textContent)"),
  ['Teste de leitura','Exemplo','Tabuleiro','Disco','Outro disco']);
await checkReplacementAges(['Escolhido há 11 dias','Escolhido hoje','Escolhido há 1 dia','Escolhido há 10 dias','Escolhido há 12 dias']);
assert.deepEqual(await inspect("Array.from(document.querySelectorAll('.mira-replace time.ug-age-old'),t=>t.closest('button').dataset.slot)"),['0','4']);
await click('.mira-edit [data-slot="2"] time');
assert.equal(await inspect("document.querySelector('.mira-replace [aria-pressed=true]').dataset.slot"),'2');
await click('.mira-edit [data-cancel]');
assert.deepEqual(await inspect('window.slot'),beforeSwap);
await click('[data-mira-pin=akira1]');
await editPhrase('Belo traço!');
await click('.mira-edit [data-slot="0"]');
await inspect("window.discoDays=2;window.slot[3].phrase='Mudança em outra janela'");
await click('.mira-edit [data-save]');
await until("document.querySelector('.mira-edit [data-save]')?.disabled && !document.querySelector('.mira-edit').inert");
assert.equal(await inspect("document.querySelector('.mira-edit [data-slot=\"3\"] time').textContent"),'Escolhido há 2 dias');
assert.equal(await inspect("window.slot[0].id"),'test');
assert.equal(await inspect("document.querySelector('.mira-edit textarea').value"),'Belo traço!');
await click('.mira-edit [data-slot="0"]');
assert.ok(await inspect("document.querySelector('.mira-edit [data-swap]').textContent.includes('Teste de leitura')"));
await click('.mira-edit [data-save]');
await until("window.slot[0].id==='akira1' && !document.querySelector('.mira-edit')");
beforeSwap[3].phrase='Mudança em outra janela';
assert.deepEqual(await inspect("window.slot.slice(1)"),beforeSwap.slice(1));
assert.deepEqual(await inspect("window.slot[0]"),{id:'akira1',phrase:'Belo traço!',mark:[0,4]});
await go('indica');
assert.equal(await inspect("document.querySelectorAll('.ug-recs [data-work]').length"),6);
await click('[data-mira-pin=test]');
await click('.mira-edit [data-slot="1"]');
await click('.mira-edit [data-save]');
await until("window.slot[1].id==='test' && !document.querySelector('.mira-edit')");
assert.deepEqual(await inspect('window.slot.map(v=>v.id)'),['akira1','test','mesa','disco','reserva']);
assert.equal(await inspect("document.querySelector('.mira [data-work=akira1] mark')?.textContent"),'Belo');
assert.equal(await inspect("document.querySelectorAll('.ug-recs [data-work]').length"),5);
assert.equal(await inspect(`document.querySelectorAll('.ug-recs [data-work="game:exemplo"]').length`),0);
await go('livros');
await click('.book-stack [data-mira-pin]');
await click('.mira-edit [data-slot="3"]');
await click('.mira-edit [data-save]');
await until("!document.querySelector('.mira-edit') && window.slot[3].id.startsWith('series:')");
await go('inicio');
const pencil='.mira [data-mira-edit^="series:"]';
const orderBefore=await inspect("window.slot.map(v=>v.id)");
assert.ok(await inspect(`(()=>{
  const b=document.querySelector('${pencil}');
  b.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
  const r=b.getBoundingClientRect();
  return r.height>=44 && b.contains(document.elementFromPoint(r.left+22,r.top+22));
})()`),'Lápis acessível na pilha');
await click(pencil);
await click('.mira-edit [name=rating][value="4"]');
await editPhrase('Arte da série');
await click('.mira-edit [data-save]');
await until(`document.querySelector('.mira [data-work^="series:"] mark')?.textContent==='Arte'`);
assert.deepEqual(await inspect("window.slot.map(v=>v.id)"),orderBefore);
await click('.mira [data-work^="series:"]');
await until("document.querySelectorAll('.series-detail .mk-entry').length===2");
assert.equal(await inspect("document.querySelector('.series-detail').parentNode.querySelector('[data-group-comment] mark').textContent"),'Arte');
await noRatingShortcuts();
await click('#ug-modal [data-rate-series]');
await until("!!document.querySelector('.mira-edit [name=rating]')");
await click('.mira-edit [data-cancel]');
await click('.series-detail [data-work]');
assert.ok(await inspect("document.querySelectorAll('#ug-body .ug-viewing [name=rating]').length===5 && !!document.querySelector('.reading-change form')"));
await click('#ug-modal [data-full-work]');
await click('#ug-modal [data-back]');
await until("!!document.querySelector('#ug-modal .ug-detail')");
await click('#ug-modal [data-back]');
await until("document.querySelectorAll('.series-detail .mk-entry').length===2");
await click('#ug-modal [data-back]');
await dragMira(false);
assert.equal(await inspect("window.slot[1].id"),'akira1');
await dragMira(true,true);
assert.equal(await inspect("window.slot.length"),4);
await click('#toast button');
await until('window.slot.length===5');
await dragMira(true);
assert.equal(await inspect("window.slot.length"),4);
await click('#toast button');
await until('window.slot.length===5');
await dragMira(false);
assert.equal(await inspect("window.slot[0].id"),'akira1');
await click('.mira [data-arrange]');
await click('.order-panel [data-shift="1"]');
await until("window.slot[1].id==='akira1' && document.querySelector('.order-panel [role=status]').textContent.includes('salva')");
await click('.order-panel .icon-button');
await go('indica');
console.log('Troca na coleção e na Mira, cancelamento, ordem, grifos e alteração simultânea OK');
assert.equal(await inspect("document.querySelectorAll('.mira [data-work]').length"),5);
console.log('Mira nas quatro coleções, volume individual, remoção e limite compartilhado OK');
await go('noticias');
await click('[data-add-link=news]');
await fillText(address,'https://example.org/quebrada.jpg');
await until("document.querySelector('[data-preview-frame]').textContent.includes('Não foi possível')");
assert.ok(await inspect("!"+preview+" && !document.querySelector('#ug-body [type=submit]').disabled"));
await fillText(address,'https://example.org/atrasada.jpg');
await until("!!window.releaseImage");
await fillText(address,'https://example.org/slow');
await until("window.lookups?.includes('https://example.org/slow')");
await click('#ug-body [data-image-url]');
await fillText('#ug-body input[name=photoUrl]','https://example.org/quebrada.jpg');
await until("document.querySelector('[data-photo-status]').textContent.includes('link direto')");
assert.ok(await inspect("document.querySelector('#ug-body [type=submit]').disabled"));
await fillText('#ug-body input[name=photoUrl]','https://example.org/outra.jpg');
await until(preview+"?.dataset.testUrl==='https://example.org/outra.jpg'");
await until(linkFields+".title.value==='Atrasado'");
assert.equal(await inspect(preview+".dataset.testUrl"),'https://example.org/outra.jpg');
await fillText(address,'https://example.org/livro?utm_source=abc');
await fillText('#ug-body input[name=title]','Meu título');
await until(linkFields+".area.value==='Leituras'");
await until(preview+"?.dataset.testUrl==='https://example.org/img.jpg'");
await inspect('window.releaseImage()');
await wait(1100);
assert.equal(await inspect(preview+".dataset.testUrl"),'https://example.org/img.jpg');
assert.ok(await inspect(preview+".offsetHeight>0 && "+preview+".offsetWidth<=innerWidth && "+linkFields+".includeImage.checked"));
await click('#ug-body input[name=includeImage]');
assert.equal(await inspect(linkFields+'.includeImage.checked'),false);
assert.deepEqual(await inspect("Array.from(['title','source','date'],name=>"+linkFields+"[name].value)"),['Meu título','Editora','2026-12-20']);
assert.ok(await inspect("document.querySelector('[data-picture] a').href==='https://example.org/img.jpg' && !"+linkFields+".pin.checked"));
await fillText(address,'https://example.org/blocked');
assert.ok(await inspect("!"+preview+" && !document.querySelector('[data-picture] a').hasAttribute('href')"));
await until(linkFields+".source.value==='example.org'");
assert.ok(await inspect("document.querySelector('[data-picture]').hidden && !"+linkFields+".date.value && !"+linkFields+".area.value && "+linkFields+".title.value==='Meu título'"));
assert.ok(await inspect("!window.links.some(x=>x.url.includes('example.org/livro'))"));
await click('#ug-modal [data-back]');
async function checkReplacementAges(expected){
  const selector='.mira-replace [data-slot] time.ug-age';
  assert.deepEqual(await inspect(`Array.from(document.querySelectorAll('${selector}'),t=>t.textContent)`),expected);
  await checkAgeColors(inspect,selector);
  const width=await inspect('innerWidth');
  for(const w of [1366,320,width]){
    await send('Emulation.setDeviceMetricsOverride',{width:w,height:844,deviceScaleFactor:1,mobile:w<768});
    await until('innerWidth==='+w);
    assert.ok(await inspect(`Array.from(document.querySelectorAll('${selector}')).every(t=>t.offsetWidth&&t.closest('button').scrollWidth<=t.closest('button').clientWidth)&&document.querySelector('.mira-edit').scrollWidth<=document.querySelector('.mira-edit').clientWidth`),'Tempo de fixação em '+w);
  }
}
for(let i=1;i<=5;i++){
  await click('[data-add-link=news]');
  await inspect(`{const f=document.querySelector('#ug-body form');f.elements.url.value='https://example.org/n${i}';f.elements.title.value='Notícia ${i}';f.elements.source.value='Exemplo';f.elements.area.value='Música';f.elements.pin.checked=true;f.requestSubmit()}`);
  await until("!!document.querySelector('.mira-edit[open]')");
  if(i===5){
    assert.equal(await inspect("document.querySelectorAll('.mira-edit [data-slot]').length"),4);
    await checkReplacementAges(['Fixada hoje','Fixada há 1 dia','Fixada há 11 dias','Fixada há 10 dias']);
    assert.equal(await inspect("document.querySelector('.mira-replace time.ug-age-old').closest('button').dataset.slot"),'2');
    await click('.mira-edit [data-slot="1"]');
    await editPhrase('Leia também!');
  }
  await click('.mira-edit [data-save]');
  await until("!document.querySelector('.mira-edit')");
}
await go('inicio');
await until("document.querySelector('.news-list .editor-quote mark')?.textContent==='Leia'");
assert.deepEqual(await inspect('window.news.map(x=>x.title)'),['Notícia 1','Notícia 5','Notícia 3','Notícia 4']);
await click('[data-arrange=news]');
await click('.order-panel [data-shift="1"]');
await until("document.querySelector('.order-panel [role=status]').textContent.includes('salva')");
await click('.order-panel .icon-button');
assert.equal(await inspect("window.news[0].title"),'Notícia 5');
console.log('Arrastar, lixeira, desfazer e notícias com frase e troca OK');
await go('noticias');
await until("!!document.querySelector('.news-side [data-unpin-media]')");
await click('.news-side [data-unpin-media]');
await until('window.news.length===3');
await click('#toast button');
await until('window.news.length===4');
const article=JSON.parse(await fs.readFile('data/portal.json','utf8')).items.find(x=>!x.video&&x.url.startsWith('https://')&&!x.url.includes('?'));
const beforeNews=await inspect('[window.links.length,window.lookups.length]');
await click('[data-add-link=news]');
await fillText(address,article.url+'?utm_source=teste#trecho');
await click('#ug-body [data-image-url]');
await fillText('#ug-body input[name=photoUrl]','https://example.org/foto.jpg');
await until(preview+"?.dataset.testUrl==='https://example.org/foto.jpg'");
const newsPosition=await panPreview();
assert.equal(await inspect("document.querySelector('#ug-body [type=submit]').textContent"),'Fixar na capa');
await click('#ug-body [type=submit]');
assert.equal(await inspect("document.querySelectorAll('.mira-edit [data-slot]').length"),4);
await click('.mira-edit [data-slot="1"]');
await click('.mira-edit [data-save]');
await until("!document.querySelector('#ug-modal').open && !document.querySelector('.mira-edit')");
assert.equal(await inspect('window.news[1].url'),article.url);
assert.equal(await inspect('window.news[1].annotation.image'),'https://example.org/foto.jpg');
await go('inicio');
await until("!!document.querySelector('.ug-pinned .news-list img[src*=foto]')");
assert.equal(await inspect("document.querySelector('.ug-pinned .news-list img[src*=foto]').style.objectPosition"),newsPosition);
await inspect("document.querySelector('.ug-pinned .news-list img[src*=foto]').closest('article').querySelector('[data-pin]').click()");
await until('!!'+highlightPreview);
assert.equal(await inspect(highlightPreview+".dataset.testUrl"),'https://example.org/foto.jpg');
assert.equal(await inspect(highlightPreview+".style.objectPosition"),newsPosition);
await click('.mira-edit [data-reset-frame]');
await click('.mira-edit [data-save]');
await until("!document.querySelector('.mira-edit') && document.querySelector('.ug-pinned .news-list img[src*=foto]')?.style.transform==='scale(1)'");
assert.deepEqual(await inspect('window.news[1].annotation.frame'),[50,50,100]);
assert.deepEqual(await inspect('[window.links.length,window.lookups.length]'),beforeNews);
const editPhoto='.mira-edit input[name=photoUrl]',headline='.mira-edit input[name=headline]';
const openVideo=async()=>{
  await click('.ug-videos [data-video-pin]');
  await until('!!'+highlightPreview);
};
await openVideo();
assert.ok(await inspect("document.querySelector('.ug-videos time.ug-age-old')?.textContent==='Fixado há 12 dias' && document.querySelector('.news-list time.ug-age:not(.ug-age-old)')?.textContent==='Fixada há 10 dias'"));
await checkAgeColors(inspect,'.ug-videos time.ug-age');
await checkAgeColors(inspect,'.news-list time.ug-age');
const sourceVideo=await inspect("window.links.find(v=>v.slot===1).title");
await fillText(headline,'Destaque <ao vivo>');
await click('.mira-edit [data-image-url]');
await fillText(editPhoto,'https://example.org/quebrada.jpg');
await until("document.querySelector('.mira-edit [data-photo-status]').textContent.includes('link direto')");
assert.ok(await inspect("document.querySelector('.mira-edit [data-save]').disabled"));
await fillText(editPhoto,'https://example.org/musica.jpg');
await until(highlightPreview+"?.dataset.testUrl?.endsWith('/musica.jpg')");
await click('.mira-edit .highlight-preview summary');
await until("document.querySelector('.highlight-preview strong').textContent==='Destaque <ao vivo>'");
assert.ok(await inspect("document.querySelector('.highlight-preview img').offsetWidth>0"));
await inspect("window.confirm=()=>false");
await click('.mira-edit [data-cancel]');
assert.ok(await inspect("!!document.querySelector('.mira-edit[open]')"));
await inspect('window.confirm=()=>true');
await click('.mira-edit [data-save]');
await until("!document.querySelector('.mira-edit') && document.querySelector('.ug-video-title strong')?.textContent==='Destaque <ao vivo>'");
assert.ok(await inspect(featuredImage+".src.endsWith('/musica.jpg')"));
assert.equal(await inspect("window.links.find(v=>v.slot===1).title"),sourceVideo);
await openVideo();
await click('.mira-edit [data-original]');
await until(highlightPreview+" && !"+highlightPreview+".dataset.testUrl.endsWith('/musica.jpg')");
await click('.mira-edit [data-undo-picture]');
await until(highlightPreview+"?.dataset.testUrl?.endsWith('/musica.jpg')");
await fillText(headline,'');
await click('.mira-edit [data-original]');
await click('.mira-edit [data-save]');
await until("!document.querySelector('.mira-edit')");
assert.equal(await inspect("document.querySelector('.ug-video-title strong').textContent"),sourceVideo);
const openNews=async()=>{
  await inspect("document.querySelector('.ug-pinned .news-list img[src*=foto]').closest('article').querySelector('[data-pin]').click()");
  await until('!!'+highlightPreview);
};
for(const method of ['paste','drop','file']){
  await openNews();
  await choosePhoto(method);
  assert.equal(await inspect('window.photos.length'),1);
  if(method!=='file')await click('.mira-edit [data-cancel]');
}
await fillText(headline,'Notícia em destaque');
await panPreview('.mira-edit');
await click('.mira-edit .highlight-preview summary');
await until("document.querySelector('.highlight-preview .news-thumb img')?.style.transform==='scale(1.5)'");
assert.ok(await inspect("document.querySelector('.mira-edit').scrollWidth<=document.querySelector('.mira-edit').clientWidth"));
await click('.mira-edit [data-save]');
await until("!document.querySelector('.mira-edit') && window.photos.length===2");
assert.equal(await inspect('window.news[1].title'),article.title);
assert.equal(await inspect('window.news[1].annotation.headline'),'Notícia em destaque');
assert.ok(await inspect("window.news[1].annotation.image.includes('/destaque-') && document.querySelector('.ug-pinned .news-list').innerText.includes('Notícia em destaque')"));
assert.deepEqual(await inspect('[window.links.length,window.lookups.length]'),beforeNews);
console.log('Edição da capa por link, colagem, arquivo e arraste, título separado, aviso, prévia e restauração OK');
console.log('Enquadramento direto na capa, persistência, cancelamento e redefinição OK');
console.log('Itens existentes, cancelamento, edição, troca de notícia e vídeo sem duplicar OK');
for(const id of ['videoextra1','videoextra2','videoextra3']){
  await click('#feed [data-add-link=video]');
  await inspect(`{const f=document.querySelector('#ug-body form').elements;f.url.value='https://youtu.be/${id}';f.title.value='Vídeo ${id}';f.source.value='Canal de teste';f.area.value='Música';f.pin.checked=true;f.url.form.requestSubmit()}`);
  await until("!!document.querySelector('.mira-edit[open]')");
  if(id==='videoextra3'){
    await checkReplacementAges(Array(4).fill('Fixado há 12 dias'));
    await click('.mira-replace [data-slot="1"] time');
    assert.equal(await inspect("document.querySelector('.mira-replace [aria-pressed=true]').dataset.slot"),'1');
    await click('.mira-edit [data-cancel]');
    await click('#ug-modal [data-back]');
    assert.ok(await inspect("!window.links.some(v=>v.url.endsWith('videoextra3'))"));
  }else await click('.mira-edit [data-save]');
  await until("!document.querySelector('#ug-modal').open");
}
console.log('Tempo de fixação nas quatro opções de notícias e vídeos, troca e cancelamento OK');
await go('divulgacao');
await until("document.querySelector('#studio-compose')?.disabled===false");
await click('#new-rank');
await until("!!document.querySelector('#ranking-panel [data-add]')");
assert.ok(await inspect("!document.querySelector('#studio-wa-hint').hidden&&!document.querySelector('#studio-wa').value.includes('https://')"));
const showEditor=async()=>{if(await inspect("document.querySelector('#ce-edit').offsetWidth>0&&document.querySelector('#studio-editor').dataset.editing==='false'"))await click('#ce-edit')};
await click('[data-format=wa]');
await fillText('#studio-wa','Minha seleção de jogos');
await click('[data-format=feed]');await showEditor();
await click('#ranking-panel [data-add]');
await until("document.querySelectorAll('[data-row]').length===3 && document.querySelectorAll('[data-page]')[3].getAttribute('aria-pressed')==='true'");
await fillText('#studio-slide','Título de teste');
await click('#ranking-panel [data-row="2"] [data-up]');
await until("document.querySelector('#ranking-panel [data-row=\"1\"] [data-go]')?.textContent.includes('Título de teste')");
await showEditor();
await inspect("document.querySelector('#ranking-panel').parentElement.open=true");
await inspect("document.querySelector('.rank-sequence [data-go]').textContent='Título muito longo '.repeat(15);document.querySelector('.rank-fields details').open=true");
const rankSize=await inspect('[document.documentElement.scrollWidth,innerWidth]');
console.log('Ranking aberto · página e tela',rankSize);
assert.equal(rankSize[0],rankSize[1]);
const rankOptions=await inspect(`Array.from(document.querySelectorAll('#ranking-panel .rank-fields input[type=checkbox]'),box=>{
  const label=box.closest('label'),r=document.createRange();
  r.selectNodeContents(label.lastChild);
  const text=r.getBoundingClientRect(),b=box.getBoundingClientRect(),row=label.getBoundingClientRect();
  return b.left===row.left&&text.left>=b.right&&text.left-b.right<16&&row.height>=44&&
    Math.abs((b.top+b.bottom-text.top-text.bottom)/2)<3;
})`);
assert.deepEqual(rankOptions,[true,true,true],'Ranking · cada caixa deve ficar à esquerda e alinhada ao seu texto');
const priorRank=await inspect("document.querySelector('#studio-pager [aria-pressed=true]').dataset.page");
await click('[data-format=story]');await showEditor();
assert.ok(await inspect(`['#ranking-panel','.rank-sequence','[data-sources]','#studio-head','#studio-tools','#studio-wa','#studio-save','#studio-archive','#ig-history','#studio-pager','#feed-caption','#ig-form'].every(q=>!document.querySelector(q)?.getClientRects().length)`));
assert.ok(await inspect("document.querySelector('#story-text').offsetWidth>0 && document.querySelector('#ce-action').offsetWidth>0 && document.documentElement.scrollWidth===innerWidth"));
assert.ok(await inspect("['#story-sticker','#studio-link','#ng-story'].every(q=>document.querySelector(q).hidden) && !document.querySelector('#story-sticker-name').offsetWidth"));
assert.equal(await inspect("document.querySelector('#story-text').value"),'Veja a lista completa no feed.');
await fillText('#story-text','Legenda exclusiva');
await click('[data-format=feed]');await showEditor();
assert.equal(await inspect("document.querySelector('#studio-pager [aria-pressed=true]').dataset.page"),priorRank);
assert.ok(await inspect(`document.querySelector('#ranking-panel').offsetWidth>0 && document.querySelector('.rank-fields details').open && document.querySelector('[data-row=\"1\"] [data-go]').textContent.includes('Título de teste')`));
await click('[data-format=story]');await showEditor();
assert.equal(await inspect("document.querySelector('#story-text').value"),'Legenda exclusiva');
await click('[data-format=feed]');await showEditor();
assert.equal(await inspect("document.querySelector('#studio-wa').value"),'Minha seleção de jogos');
await click('#ranking-panel [data-end]');
await until("document.querySelectorAll('#studio-pager button').length===5");
assert.ok(await inspect("document.querySelector('#ig-form').hidden && document.documentElement.scrollWidth<=innerWidth"));
await inspect("window.confirm=()=>true");
await click('#studio-compose');
await until("document.querySelector('#studio-wa')?.value.includes('contraponto/ler/teste')");
assert.ok(await inspect(`document.querySelector('#studio-wa').nextElementSibling.textContent.endsWith(' / 2.000 caracteres')`));
// A pauta abriu antes de o GitHub gerar o cartão do ensaio.
await inspect(`window.beforePreview=window.fetch;
  window.fetch=(url,o)=>String(url)==='/previas.json'?Promise.resolve(Response.json(window.cardReady?{'contraponto/ler/teste':'ensaio/teste/'}:{})):beforePreview(url,o)`);
await click('[data-format=wa]');
await until("document.querySelector('#ce-wa-note').textContent.includes('ainda não')");
assert.ok(await inspect("document.querySelector('#studio-copy-wa').disabled"));
await inspect("window.cardReady=true");
await click('#ce-retry-link');
await until("document.querySelector('#studio-wa').value.endsWith('/ensaio/teste/?via=wa')");
await inspect("window.fetch=beforePreview");
await click('[data-format=feed]');
assert.equal(await inspect("document.querySelectorAll('#feed-caption .char-count,#story-text + .char-count').length"),0);
assert.ok(await inspect("document.querySelector('#studio-copy-wa').disabled"));
await showEditor();
await inspect("document.querySelector('#ce-caption').open=true");
const caption=await inspect("document.querySelector('#studio-text').value");
assert.ok(caption.includes('?via=ig#contraponto/ler/teste'));
await fillText('#studio-text','a'.repeat(2212));
assert.ok(await inspect("document.querySelector('#studio-length').textContent.includes('Remova 12 caracteres') && document.querySelector('#studio-save').disabled"));
await fillText('#studio-text',caption);
await fillText('#studio-comment','Uma continuação de teste.');
assert.equal(await inspect("document.querySelector('#ig-invite').value"),'solo');
await inspect("window.confirm=()=>true;document.querySelector('#ig-invite').value='invite';document.querySelector('#ig-invite').dispatchEvent(new Event('change'))");
assert.equal(await inspect("document.querySelector('#ig-actual').value"),'pending');
await click('[data-format=story]');await showEditor();
assert.ok(await inspect("document.querySelector('#ig-delivery-box').hidden && document.querySelector('#ig-record').hidden"));
const originalStory=await inspect("document.querySelector('#story-text').value");
await fillText('#story-text','o'.repeat(91));
assert.ok(await inspect("document.querySelector('#story-count').textContent.includes('Remova 1 caractere ') && document.querySelector('#story-email').disabled"));
await fillText('#story-text',originalStory);
await click('[data-format=feed]');await showEditor();
await inspect("document.querySelector('#ig-date').value='2027-01-08T14:35';document.querySelector('#ig-date').dispatchEvent(new Event('change'))");
await click('#studio-save');
await until("document.querySelector('#studio-reminders').innerText.includes('14:35')");
assert.equal(await inspect("document.querySelector('#studio-comment').value"),'Uma continuação de teste.');
assert.equal(await inspect("document.querySelector('#ig-date').value"),'2027-01-08T14:35');
assert.deepEqual(await inspect("window.igActions||[]"),[]);
await until("!document.querySelector('#ig-manual').disabled");
assert.equal(await inspect("document.querySelector('#ig-invite').value"),'invite');
await click('#ce-more');await click('#ce-record summary');
await fillText('#ig-permalink','https://www.instagram.com/p/Abcd1234/?igsh=teste');
await click('#ig-manual');
await until("!document.querySelector('#ig-collab-record').hidden && document.querySelector('#ig-outcome').value==='pending'");
await inspect("document.querySelector('#ig-outcome').value='confirmed';document.querySelector('#ig-outcome').dispatchEvent(new Event('change'))");
assert.ok(await inspect("window.indexChange?.photo?.startsWith('/9j/')"));
await click('#ia-editor summary');
await fillText('#ia-editor input[type=url]','https://www.instagram.com/p/Segundo1/?igsh=teste');
await click('#ia-editor [data-thumbnail]');
await until("window.indexChange.previous===1 && window.indexChange.permalink===null && !document.querySelector('#ia-editor > button').disabled");
assert.ok(await inspect("window.indexChange.photo?.startsWith('/9j/') && document.querySelector('#ia-editor input[type=url]').value.includes('Segundo1')"));
await click('#ia-editor > button');
await until("window.indexChange.permalink==='https://www.instagram.com/p/Segundo1/'");
assert.ok(await inspect("window.indexChange.previous===2 && window.indexChange.photo?.startsWith('/9j/')"));
await click('#ig-update');
await until("document.querySelector('#ig-history').textContent.includes('Colaboração confirmada')");
assert.deepEqual(await inspect('window.igActions'),['manual','collaboration']);
await click('[data-format=story]');await showEditor();
assert.equal(await inspect("document.querySelector('#story-sticker-name').textContent"),'Ver publicação');
assert.equal(await inspect("document.querySelector('#studio-link').textContent"),'Copiar link da publicação');
await click('[data-format=feed]');await showEditor();
assert.ok(await inspect("document.documentElement.scrollWidth<=innerWidth && document.querySelector('#ig-update').getBoundingClientRect().width>0"));
console.log('Colaboração, curadoria, grifo, imagem bloqueada, notícias, pauta em revisão OK');
// Uma pauta aprovada guarda o endereço antigo e exibe o endereço do cartão.
await go('painel');
await inspect(`{
  const content={kind:'Contraponto',editorial:true,delivery:'manual',headline:'Ensaio',subtitle:'Exemplo',caption:'Legenda',section:'#contraponto/ler/teste',date:'2026-12-27',whatsapp:'Texto https://www.universogryphon.com.br/#contraponto/ler/teste',items:[{title:'Trecho',line:'Texto',scene:'tipo:frase'}]};
  const row={id:'cp-aprovado',revision:3,status:'approved',content};
  window.beforeCopy=window.fetch;
  window.fetch=async(url,o)=>{
    const path=String(url);
    if(path.includes('ug_kit_email?'))return Response.json([{post:row.id,revision:2,accepted:'2026-12-22'}]);
    if(path.includes('ug_divulgacao?'))return Response.json([path.includes('select=id,revision,status')?{...row,...content,content:undefined}:row]);
    return beforeCopy(url,o);
  };
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.copied=text}}});
}`);
await go('divulgacao/cp-aprovado');
await until("!!document.querySelector('[data-format=wa]')");
await until("document.querySelector('#ce-action').textContent.includes('Receber no iPhone')&&!document.querySelector('#ce-action').disabled");
await click('#ce-action');
assert.ok(await inspect("document.querySelector('.ce-review').textContent.includes('revisão 2 (atual 3)')"));
await click('#ug-modal .dialog-head button');
await until("!document.querySelector('dialog[open]')&&!history.state?.ugDialog");
await click('[data-format=wa]');
const displayedWA='Texto https://www.universogryphon.com.br/ensaio/teste/?via=wa';
await until("document.querySelector('#studio-wa').value.endsWith('/ensaio/teste/?via=wa')");
await fillText('#studio-wa',displayedWA+'x');
assert.ok(await inspect("document.querySelector('#studio-copy-wa').disabled"));
await fillText('#studio-wa',displayedWA);
await click('#studio-copy-wa');
assert.equal(await inspect('window.copied'),displayedWA);
assert.ok(await inspect("document.querySelector('#studio-save').hidden && document.querySelector('#studio-state').textContent==='Aprovado'"));
await inspect(`window.afterCopy=window.fetch;window.fetch=(url,opts)=>opts?.method==='PATCH'&&String(url).includes('ug_divulgacao?')?
  Response.json([{id:'cp-aprovado',revision:4,...JSON.parse(opts.body)}]):afterCopy(url,opts)`);
await fillText('#studio-wa','');
await click('#studio-save');
await until("document.querySelector('#studio-state')?.textContent==='Rascunho'");
assert.ok(await inspect("!!document.querySelector('[data-format=wa]')&&document.querySelector('#studio-wa').value===''"));
await inspect("window.fetch=beforeCopy;delete navigator.clipboard");
console.log('Central · primeiro comentário salvo e cópia do WhatsApp sem perder aprovação OK');
// A preparação não grava nem envia. A confirmação libera só os dois e-mails.
await go('contraponto/editar/privado');
await until("!!document.querySelector('#cp-form [name=manual]')");
assert.ok(await inspect("document.querySelector('#cp-form [name=original]').spellcheck && !document.querySelector('#cp-form [name=gallery]').spellcheck"));
const substack='https://fabiosouzagyp.substack.com/p/um-jogo-de-carteiro';
const tracked=substack+'?r=exemplo&utm_campaign=post&utm_medium=web';
const pastePost=value=>inspect(`(()=>{const f=document.querySelector('#cp-form [name=substack_url]');
  f.value=${JSON.stringify(value)};f.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertFromPaste'}));return f.value})()`);
await pastePost('https://fabiosouzagyp.substack.com.example.org/p/teste?utm_source=web');
await click('#cp-form [name=manual]');
assert.ok(await inspect("document.querySelector('#cp-form [role=status]').textContent.includes('link público')&&!document.querySelector('.cp-kit')"));
assert.equal(await pastePost(tracked),substack);
assert.equal(await pastePost('['+tracked+']('+tracked+')'),substack);
assert.equal(await pastePost(substack+'/#comments'),substack);
assert.equal(await pastePost(tracked),substack);
await click('#cp-form [name=manual]');
await until("document.querySelector('.cp-kit [type=submit]')?.disabled===false");
assert.equal(await inspect("document.querySelector('.cp-kit canvas').height"),1350);
assert.ok(await inspect("document.querySelector('.cp-kit').scrollWidth<=document.querySelector('.cp-kit').clientWidth"));
await inspect("window.confirm=()=>false");
await click('.cp-kit [type=submit]');
assert.equal(await inspect('window.publishKit||null'),null);
await click('.cp-kit [data-exit]');
assert.equal(await inspect("document.querySelector('#cp-form [name=title]').value"),'Ensaio privado');
await click('#cp-form [name=manual]');
await until("document.querySelector('.cp-kit [type=submit]')?.disabled===false");
await inspect(`{const page=document.querySelector('.cp-kit select');page.value='-1';page.dispatchEvent(new Event('change'));window.confirm=()=>true}`);
assert.equal(await inspect("document.querySelector('.cp-kit canvas').height"),1920);
await fillText('.cp-kit [name=headline]','Título do Story');
await fillText('.cp-kit [name=story]','Leia este ensaio.');
await fillText('.cp-kit [name=track]','Trilha escolhida');
await click('.cp-kit [type=submit]');
await until("document.querySelector('.cp-kit [role=status]')?.textContent.includes('Story · sem confirmação')");
assert.deepEqual(await inspect('window.kitRequests'),['email','story']);
assert.equal(await inspect('window.publishKit.materials.storyHeadline'),'Título do Story');
assert.equal(await inspect('window.publishKit.materials.headline'),'Ensaio privado');
assert.equal(await inspect('window.publishKit.materials.music.title'),'Trilha escolhida');
assert.equal(await inspect('window.publishKit.story_text'),'Leia este ensaio.');
assert.equal(await inspect('window.publishKit.expected_revision'),7);
assert.equal(await inspect('window.publishKit.essay.substack_url'),substack);
assert.equal(await inspect('window.publishKit.materials.section'),'#contraponto/ler/privado');
assert.ok(await inspect("window.publishKit.materials.caption.includes('#contraponto/ler/privado')"));
await click('.cp-kit [type=submit]');
await until("document.querySelector('.cp-kit [role=status]')?.textContent.includes('Story · envio aceito')");
assert.deepEqual(await inspect('window.kitRequests'),['email','story','story']);
assert.equal(await inspect('window.kitPublished'),1);
await click('.cp-kit [data-exit]');
await until("location.hash==='#contraponto/ler/privado'");
await until(`!!document.querySelector('.cp-reader a[href="${substack}"]')`);
console.log('Contraponto privado, prévia, confirmação e repetição isolada do e-mail pendente OK');
// No ensaio publicado, a revisão privada não pode vazar nem ser aprovada.
const openSaved=async()=>{
  await until("!!document.querySelector('[data-cp=instagram][data-essay=privado]')");
  await click('[data-cp=instagram][data-essay=privado]');
  await until("document.querySelector('.cp-kit [type=submit]')?.disabled===false");
  assert.ok(await inspect("document.querySelector('.cp-kit').scrollWidth<=document.querySelector('.cp-kit').clientWidth"));
};
await openSaved();
assert.equal(await inspect("document.querySelector('.cp-kit [name=headline]').value"),'Título público');
await fillText('.cp-kit [name=headline]','Título só da arte');
await fillText('.cp-kit [name=story]','Legenda guardada');
await fillText('.cp-kit [name=firstComment]','A continuação escolhida pelo autor.');
await click('.cp-kit [data-save]');
await until("document.querySelector('.cp-kit [role=status]')?.textContent.includes('Artes salvas')");
assert.equal(await inspect('window.kitSaves[0].materials.sourceRevision'),3);
assert.equal(await inspect('window.kitRequests.length'),3);
await click('.cp-kit [data-exit]');
await inspect('window.savedKit.content.sourceRevision=2');
await go('contraponto/curadoria');
await openSaved();
assert.ok(await inspect("document.querySelector('.cp-kit [data-saved]').textContent.includes('mudou')"));
assert.equal(await inspect("document.querySelector('.cp-kit [name=story]').value"),'Legenda guardada');
assert.equal(await inspect("document.querySelector('.cp-kit [name=firstComment]').value"),'A continuação escolhida pelo autor.');
assert.equal(await inspect("document.querySelector('.cp-kit [name=format]').value"),'story');
await click('.cp-kit [data-refresh]');
assert.equal(await inspect("document.querySelector('.cp-kit [name=headline]').value"),'Título público');
await click('.cp-kit [data-refresh]');
assert.equal(await inspect("document.querySelector('.cp-kit [name=headline]').value"),'Título só da arte');
await inspect('window.confirm=()=>false');
await click('.cp-kit [type=submit]');
assert.equal(await inspect('window.kitSaves.length'),1);
await inspect('window.confirm=()=>true');
await click('.cp-kit [type=submit]');
await until("document.querySelector('.cp-kit [role=status]')?.textContent.includes('Story · envio aceito')");
await click('.cp-kit [data-exit]');
await openSaved();
await inspect("document.querySelector('.cp-kit [name=format]').value='email'");
await click('.cp-kit [type=submit]');
await until("document.querySelector('.cp-kit [role=status]')?.textContent.includes('Carrossel · envio aceito')");
assert.deepEqual(await inspect('window.kitRequests'),['email','story','story','story','email']);
assert.equal(await inspect('window.kitPublished'),1);
assert.equal(await inspect('window.kitSaves[1].materials.headline'),'Título só da arte');
await click('.cp-kit [data-exit]');
await inspect(`savedKit.revision=2;savedKit.content.reminderAt='2027-01-10T12:00:00Z';
  savedKit.content.subtitle=savedKit.content.storySubtitle='a'.repeat(73)`);
await openSaved();
assert.match(await inspect("document.querySelector('.cp-kit [data-receipts]').textContent"),/revisão 1/);
await fillText('.cp-kit [name=line]','Subtítulo abreviado');
await inspect('window.saveLost=true');
await click('.cp-kit [data-save]');
await until("document.querySelector('.cp-kit [role=status]').textContent.includes('Copie seus textos')");
assert.equal(await inspect('savedKit.content.storySubtitle'),'Subtítulo abreviado');
assert.equal(await inspect("Object.hasOwn(savedKit.content,'reminderAt')"),false);
await fillText('.cp-kit [name=firstComment]','Minha revisão após a falha.');
await click('.cp-kit [data-save]');
await until("!document.querySelector('.cp-kit [data-save]').disabled");
assert.match(await inspect("document.querySelector('.cp-kit [role=status]').textContent"),/Copie seus textos/);
assert.equal(await inspect("document.querySelector('.cp-kit [name=firstComment]').value"),'Minha revisão após a falha.');
await inspect("window.saveLost=false;window.confirm=()=>true");
await click('.cp-kit [data-exit]');
console.log('Artes privadas de ensaio público, retomada, revisão e reenvio por formato OK');
// A mesma frase sai da ficha para a capa e volta sem perder a posição nem a nota.
await inspect(`window.anime={id:'full',title:'Fullmetal Alchemist: Brotherhood',kind:'Anime',recommended:true,published:true,personal_note:'Primeira frase'};
window.slot=[{id:'full'}];import(performance.getEntriesByType('resource').find(r=>r.name.includes('/universo.js?')).name).then(m=>m.updateUniverse());void 0`);
await go('inicio');
await until("!!document.querySelector('.mira [data-work=full]')");
await click('.mira [data-work=full]');
await inspect(`{const form=document.querySelector('.ug-viewing'),f=form.elements.personal_note;
  form.elements.watch_status.value='Já assisti';form.elements.rating.value='5';
  f.value='Nova frase';f.dispatchEvent(new Event('input'));f.setSelectionRange(0,4);
  form.querySelector('[data-highlight]').click();form.requestSubmit()}`);
await until("document.querySelector('.mira [data-work=full] mark')?.textContent==='Nova'");
assert.ok(await inspect("document.querySelector('#ug-modal').open && document.querySelector('.ug-viewing mark')?.textContent==='Nova' && window.anime.rating===5"));
await click('#ug-modal [data-full-work]');
await inspect("document.querySelector('#ug-body form [name=title]').value='Cancelar'");
await click('#ug-modal [data-back]');
assert.equal(await inspect("document.querySelector('#ug-title').textContent"),'Fullmetal Alchemist: Brotherhood');
await click('#ug-modal [data-full-work]');
await inspect("document.querySelector('#ug-body form').requestSubmit()");
await until("!!document.querySelector('#ug-modal[open] .ug-viewing mark')");
assert.ok(await inspect("document.querySelector('#ug-modal').scrollWidth<=document.querySelector('#ug-modal').clientWidth"));
await click('#ug-modal [data-back]');
await click('.mira [data-mira-edit=full]');
assert.equal(await inspect("document.querySelector('.mira-edit [name=rating]:checked').value"),'5');
await click('.mira-edit [name=rating][value="4"]');
await editPhrase('Grifo novo');
await click('.mira-edit [data-save]');
await until("window.anime.personal_note==='Grifo novo' && !document.querySelector('.mira-edit')");
await click('.mira [data-work=full]');
assert.equal(await inspect("document.querySelector('.ug-viewing mark')?.textContent"),'Grif');
await click('#ug-modal [data-back]');
assert.equal(await inspect('window.anime.rating'),4);
await go('livros');
assert.ok(await inspect("document.querySelector('.mk-entry .ug-reference-score')?.textContent.includes('Open Library · 4,5/5 · 98 votos')"));
await noRatingShortcuts();
await click('.mk-entry [data-work=test]');
assert.equal(await inspect("document.querySelectorAll('#ug-modal .ug-viewing [name=rating]').length"),5);
await click('#ug-modal [data-back]');
await go('colecoes');
assert.ok(await inspect("document.querySelector('.mk-entry .ug-reference-score')?.href.endsWith('/release-group/album')"));
await noRatingShortcuts();
await click('.mk-entry [data-work=disco]');
await inspect(`{const form=document.querySelector('.ug-viewing'),f=form.elements.personal_note;
  form.elements.rating.value='3';
  f.value='Disco favorito';f.dispatchEvent(new Event('input'));f.setSelectionRange(0,4);
  form.querySelector('[data-highlight]').click();form.requestSubmit()}`);
await until("window.disco?.rating===3 && document.querySelector('#ug-modal[open] .ug-viewing mark')?.textContent==='Disc'");
assert.equal(await inspect("document.querySelector('.ug-viewing mark').textContent"),'Disc');
assert.ok(await inspect("document.querySelector('.ug-viewing [data-screen]').hidden"));
assert.deepEqual(await inspect("window.slot.map(v=>v.id)"),['full']);
await click('#ug-modal [data-back]');
console.log('Voltar, salvar na ficha e compartilhar o grifo com a capa OK');
// Terceira visita com uma conta comum.
await send('Page.navigate',{url:'http://127.0.0.1:8907/?member=mock#inicio'});
await until("location.search.includes('member') && document.documentElement?.dataset.access==='visitor' && !!document.querySelector('.mira [data-work=test]')");
const noControls=async()=>assert.equal(await inspect("!!document.querySelector('[data-mira-edit],[data-grip],[data-arrange]:not([hidden]),[data-pin],[data-video-pin],[data-unpin-media],[data-rate-work],[data-rate-series]')"),false);
await noControls();
await go('analises');
await until("!!document.querySelector('.news-side .news-choice')");
await checkSectionMenus();
assert.ok(await inspect(`(()=>{
  const tabs=document.querySelector('.ug-video-tabs').getBoundingClientRect();
  return tabs.top>=document.querySelector('#find-news').getBoundingClientRect().bottom &&
    tabs.bottom<=document.querySelector('#news-tools .topics').getBoundingClientRect().top &&
    document.querySelectorAll('[data-video-mode]').length===2;
})()`),'Abas entre a busca e os temas da página de vídeos');
await noControls();
await go('noticias');
await until("!!document.querySelector('.news-side .news-choice')");
await noControls();
console.log('Conta comum sem controles de curadoria OK');
}
await send('Page.navigate',{url:'http://127.0.0.1:8907/tests/story-safari.html'});
await until("document.querySelector('#result')?.dataset.test==='ok'");
console.log('Diagnóstico local do JPEG vertical sem envio OK');
}finally{
  socket?.close();chrome.kill();server?.kill();
  await fs.rm(profile,{recursive:true,force:true,maxRetries:4});
}
