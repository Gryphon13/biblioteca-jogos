import os from 'node:os';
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
const until=async expression=>{for(let i=0;i<120;i++){if(await inspect(expression))return;await wait(180)}console.log(await inspect('[document.body.innerText.slice(0,290),document.documentElement.dataset.access,location.href,window.books?.length,performance.getEntriesByType("resource").slice(-4).map(e=>e.name.slice(0,60))]'));throw Error(expression)};
await send('Page.enable');await send('Runtime.enable');
socket.addEventListener('message',e=>{const o=JSON.parse(e.data);if(o.method==='Runtime.exceptionThrown')console.log(o.params.exceptionDetails.exception.description)});
const go=async route=>{await inspect("location.hash='"+route+"'");await wait(400)};
const click=async s=>{await inspect("document.querySelector('"+s+"').click()");await wait(180)};
await send('Emulation.setDeviceMetricsOverride',{width:process.argv[3]==='desktop'?1366:390,height:844,deviceScaleFactor:1,mobile:true});


await send('Network.enable');
await send('Log.enable');
socket.addEventListener('message',e=>{const o=JSON.parse(e.data);if(o.method==='Log.entryAdded'&&o.params.entry.level==='error'&&o.params.entry.url?.startsWith('http://127'))console.log(o.params.entry.url,o.params.entry.text)});
await send('Network.setBlockedURLs',{urls:['https://*']});
await send('Page.addScriptToEvaluateOnNewDocument',{source:`
localStorage.setItem('ug-sem-metricas','1');
const nativeFetch=window.fetch;
window.fetch=(url,options)=>String(url).includes('/rest/v1/works?')?
  new Promise(ok=>{window.releaseWorks=()=>ok(Response.json([]))}):String(url).startsWith('https://')?
  Promise.resolve(Response.json([])):nativeFetch(url,options);
`});
await send('Page.navigate',{url:'http://127.0.0.1:8907/#inicio'});
await until("Number(document.querySelector('#shown-count')?.textContent)>1");
const bannerCount=()=>inspect("performance.getEntriesByType('resource').filter(e=>e.name.includes('covers/banner-')).length");
assert.equal(await bannerCount(),0);
await until('!!window.releaseWorks');
await go('obra/inexistente');
assert.equal(await inspect("document.querySelector('#ug-modal').open"),false);
await inspect('window.releaseWorks()');
await until("document.querySelector('#ug-modal').open");
assert.equal(await inspect("document.querySelector('#ug-title').textContent"),'Esta ficha não está mais disponível');
await click('#ug-body a');
await until("location.hash==='#colecoes' && !document.querySelector('#ug-modal').open");
assert.equal(await bannerCount(),0);
await go('games-biblioteca');
await until("document.querySelector('#scenery').naturalWidth>0 && [...document.querySelectorAll('#picks img')].some(img=>img.naturalWidth>0)");
assert.ok(await bannerCount()>0);
await until("document.title==='Biblioteca de jogos · Universo Gryphon'");
await click('#details');
await until("document.title===document.querySelector('#info-title').textContent+' · Universo Gryphon'");
await inspect("document.querySelector('#info').close()");
await until("document.title==='Biblioteca de jogos · Universo Gryphon'");
assert.ok(await inspect("[...document.querySelectorAll('#picks img')].every(img=>img.src.endsWith('.thumb.webp'))"));
console.log('Início sem banners. Biblioteca com destaque e miniaturas.');
}finally{
  socket?.close();chrome.kill();server?.kill();
  await fs.rm(profile,{recursive:true,force:true,maxRetries:4});
}
