import assert from 'node:assert/strict';
import {extract} from '../supabase/functions/ug-link-preview/metadata.js';
import {publicURL,publicIP} from '../supabase/functions/ug-link-preview/lookup.js';

const url=publicURL('https://revista.com.br/noticia');
assert.equal(publicURL('../capa.jpg',url).href,'https://revista.com.br/capa.jpg');
for(const address of ['http://site.com','https://localhost','https://192.168.0.1','https://[::1]','https://0x7f000001',
  'https://a.internal','//conta:senha@site.com/','https://site.com:8443','file:///etc','javascript:alert(1)'])
  assert.throws(()=>publicURL(address,url));
for(const ip of ['10.1.2.3','100.64.1.1','127.0.0.1','0.0.0.0','169.254.169.254','172.31.1.1','192.168.0.1',
  '198.18.1.1','224.1.1.1','::ffff:127.0.0.1','::1','300.2.3.4'])assert.equal(publicIP(ip),false);
assert.equal(publicIP('1.1.1.1'),true);
const html='<title>Outra coisa</title><!-- <meta property="og:title" content="erro"> -->'+
  '<meta content="Livro &amp; Café &#x2014; &#39;HQ&#39;" property="og:title"><meta name="author" content="Autor">'+
  '<META content="/image.jpg" PROPERTY="og:image"><meta property="og:site_name" content="Revista">'+
  '<script type="application/ld+json">{"@graph":[{"@type":"NewsArticle","datePublished":"2026-12-20T23:25:00-03:00","articleSection":"Livros"}]}</script>';
assert.deepEqual(extract(html,url),{title:"Livro & Café — 'HQ'",source:'Revista',date:'2026-12-20',section:'Livros',image:'/image.jpg'});
assert.equal(extract(html,url,true).source,'Autor');
assert.equal(extract('<title> Meu  livro </title><time datetime="2026-02-31">',url).date,undefined);
assert.equal(extract('<title> Meu  livro </title>',url).title,'Meu livro');

let handler,viewer='visitante';
const calls=[];
const env={SUPABASE_URL:'https://auth.example.com',UG_OWNER_ID:'dono',SUPABASE_ANON_KEY:'fake'};
globalThis.Deno={serve:fn=>{handler=fn},env:{get:k=>env[k]}};
globalThis.fetch=async(endpoint,options)=>{
  if(endpoint===env.SUPABASE_URL+'/auth/v1/user')return Response.json({id:viewer},{status:viewer?200:401});
  calls.push({endpoint,options});
  if(endpoint.startsWith('https://www.youtube.com/oembed?'))return Response.json({title:'Uma entrevista',author_name:'Canal',thumbnail_url:'http://example.org/a.jpg'});
  return new Response('<meta itemprop="datePublished" content="2026-12-18"><meta itemprop="genre" content="Music">');
};
await import('../supabase/functions/ug-link-preview/index.js');
const post=(url,headers)=>handler(new Request('https://example.org/',{method:'POST',headers,body:JSON.stringify({url,video:true})}));
const yt='https://www.youtube.com/watch?v=abcdefghijk&si=ignored',auth={Authorization:'Bearer fake'};
assert.equal((await post(yt,{})).status,401);
assert.equal((await post(yt,auth)).status,403);
viewer='dono';
assert.equal((await post(yt,{...auth,Origin:'https://example.org'})).status,403);
assert.equal((await post('https://127.0.0.1',auth)).status,422);
assert.equal(calls.length,0);
assert.deepEqual(await (await post(yt,auth)).json(),{title:'Uma entrevista',source:'Canal',date:'2026-12-18',section:'Music'});
assert.equal(calls.length,2);
for(const {endpoint,options} of calls){
  assert.equal(new URL(endpoint).hostname,'www.youtube.com');
  assert.ok(!endpoint.includes('ignored'));
  assert.equal(options.redirect,'error');
  assert.deepEqual(Object.keys(options.headers),['User-Agent']);
}

const destinations=[];
let response='HTTP/1.0 302 Found\r\nLocation: https://outro.org/item\r\n\r\n';
Deno.resolveDns=async host=>[host==='revista.com.br'?'1.1.1.1':'127.0.0.1'];
Deno.connect=async({hostname,port})=>{
  destinations.push([hostname,port]);
  let body=new TextEncoder().encode(response);
  return {close(){},write:async b=>b.length,read:async buffer=>{
    if(!body.length)return null;
    const size=Math.min(18,body.length);
    buffer.set(body.subarray(0,size));body=body.subarray(size);
    return size;
  }};
};
Deno.startTls=async(socket,{hostname})=>{assert.equal(hostname,'revista.com.br');return socket};
assert.equal((await post(url.href,auth)).status,422);
assert.deepEqual(destinations,[['1.1.1.1',443]]);
response='HTTP/1.0 200 OK\r\nContent-Type: text/html; charset=utf-8\r\n\r\n'+html;
const result=await (await post(url.href,auth)).json();
assert.equal(result.image,'https://revista.com.br/image.jpg');
assert.equal(result.title,"Livro & Café — 'HQ'");
delete env.UG_OWNER_ID;
assert.equal((await post(yt,auth)).status,503);
env.SUPABASE_URL='https://yasqxdskeawmpexwwmjj.supabase.co';
viewer=null;
assert.equal((await post(yt,auth)).status,401);
viewer='visitante';
assert.equal((await post(yt,auth)).status,403);
viewer='e5723e52-41e4-46cd-85cb-37ae533251d4';
assert.equal((await post(yt,auth)).status,200);
