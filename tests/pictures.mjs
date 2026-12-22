import assert from 'node:assert/strict';
import {picture} from '../supabase/functions/ug-instagram/pictures.js';

const feed='https://example.org/portal.json';
const jbox='https://i0.wp.com/www.jbox.com.br/wp/photo.jpg?ssl=1';
let items=[{image:jbox}],ip='192.0.77.2',code=200,type='image/webp',length=3,calls=0;
globalThis.fetch=async (url,options)=>{
  assert.equal(options.redirect,'error');
  if(String(url)===feed)return Response.json({items});
  assert.equal(url.hostname,'assetsio.gnwcdn.com');
  return new Response('abc',{headers:{'content-type':type}});
};
globalThis.Deno={
  resolveDns:async()=>[ip],
  connect:async options=>{calls++;assert.equal(options.hostname,'192.0.77.2');return {}},
  startTls:async(_,options)=>{
    assert.equal(options.hostname,'i0.wp.com');
    let done=false;
    return {write:async b=>b.length,close(){},read:async b=>{
      if(done)return null;
      done=true;
      const data=new TextEncoder().encode('HTTP/1.0 '+code+' Status\r\nContent-Type: '+type+'\r\nContent-Length: '+length+'\r\n\r\nabc');
      b.set(data);return data.length;
    }};
  }
};
const test=()=>picture(jbox,feed);
assert.equal((await test()).bytes.length,3);
await assert.rejects(picture(jbox+'&changed',feed));
await assert.rejects(picture('https://127.0.0.1/image',feed));
items=[{image:jbox,video:true}];await assert.rejects(test());
items=[];await assert.rejects(test());
items=[{image:jbox}];for(ip of ['192.168.0.1','192.0.0.1','192.0.2.1','192.88.99.1'])await assert.rejects(test());
assert.equal(calls,1);
ip='192.0.77.2';code=302;await assert.rejects(test());
code=200;length=6000000;await assert.rejects(test());
length=3;type='text/html';await assert.rejects(test());
type='image/jpeg';assert.equal((await picture('https://assetsio.gnwcdn.com/p.jpg',feed)).mime,type);
console.log('Fotos de notícias · URL exata, edição, rede pública, redirecionamento, tipo e tamanho OK');
