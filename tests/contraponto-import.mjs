import assert from 'node:assert/strict';
import {instagramPost,knownPosts,editorSource} from '../supabase/functions/contraponto-import/source.js';
const code='AbCd-123_X';
const clean='https://www.instagram.com/p/'+code+'/';
const tracked=clean+'?utm_source=ig_web_copy_link&igsh=123';
for(const url of [tracked,clean,'https://instagram.com/perfil.psi/p/'+code+'?igsh=ABC#ref']){
  assert.equal(editorSource(url),clean);
  assert.deepEqual(instagramPost(url),{slug:code,url:clean});
  const known=knownPosts([{id:'uuid',source:url},{id:'outro',source:null}]);
  assert.ok(known.has(code)&&known.has('uuid')&&known.has('outro'));
  assert.ok(!known.has(code.toLowerCase()));
}
assert.equal(editorSource(clean,tracked),tracked);
for(const type of ['reel','tv'])assert.equal(editorSource('https://instagram.com/perfil/'+type+'/'+code),clean.replace('/p/','/'+type+'/'));
for(const other of ['https://instagram.com.example.org/p/123','https://example.org','https://instagram.com/a/b/p/c/','']){
  assert.equal(instagramPost(other),null);
  assert.equal(editorSource(other),other);
}

// O importador deve parar antes de baixar qualquer mídia ou escrever no banco.
let handler;
const fetchOrig=globalThis.fetch;
globalThis.Deno={env:{get:()=> 'simulado'},serve:fn=>{handler=fn}};
const unexpected=[];
globalThis.fetch=async address=>{
  const path=String(address);
  if(path.endsWith('rpc/cp_claim'))return Response.json(true);
  if(path.includes('ug_ig_access?'))return Response.json([]);
  if(path.includes('fields=id,username'))return Response.json({id:'17841480498928198',username:'fabiosouza.psi'});
  if(path.includes('/media?'))return Response.json({data:[{permalink:clean}]});
  if(path.includes('cp_articles?select=id,source:content->>source'))return Response.json(
    path.endsWith('offset=0')?[{id:'uuid',source:tracked}]:[]);
  unexpected.push(path);throw Error('Unexpected');
};
try{
  await import('../supabase/functions/contraponto-import/index.js');
  const result=await handler(new Request('https://example.org',{method:'POST',headers:{'x-cp-ticket':'00000000-0000-0000-0000-000000000001'}}));
  assert.deepEqual(await result.json(),{seen:1,existing:1,added:0,errors:[]});
  assert.deepEqual(unexpected,[]);
}finally{
  globalThis.fetch=fetchOrig;delete globalThis.Deno;
}
