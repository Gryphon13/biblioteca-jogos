import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {sourceOf} from '../audiencia.js';

const preview=readFileSync(new URL('../publicacao/abrir.js',import.meta.url),'utf8');
// UG_DIRETO aponta para direto.js da cópia do No Grifo que será publicada.
const direct=process.env.UG_DIRETO&&readFileSync(process.env.UG_DIRETO,'utf8');
function redirected(script,referrer,search='',route='#extras/teste'){
  let result;
  const hostname='www.universogryphon.com.br';
  runInNewContext(script,{
    URL,URLSearchParams,
    location:{hostname,search,replace:href=>{result=new URL(href)}},
    document:{referrer,querySelector:()=>({content:route,href:'https://'+hostname+'/'+route})}
  });
  assert.equal(result.hash,route);
  assert.ok(!result.href.includes('com.whatsapp')&&!result.href.includes('confidencial'));
  return result.searchParams.get('utm_source');
}
for(const [id,expected] of Object.entries({
  'com.whatsapp':'whatsapp','com.whatsapp.w4b':'whatsapp',
  'com.instagram.android':'instagram','com.instagram.lite':'instagram',
  'com.facebook.katana':'facebook','com.facebook.lite':'facebook',
  'com.google.android.youtube':'youtube','com.google.android.googlequicksearchbox':'google',
  'com.whatsapp.fake':'outros','instagram.com':'outros','com.google.android.maps':'outros',
  'outro@com.whatsapp':'outros','com.facebook.lite:123':'outros','constructor':'outros'
})){
  const ref='android-app://'+id+'/https/confidencial';
  assert.equal(sourceOf('',ref,false),expected,id);
  assert.equal(sourceOf('?utm_source=qr',ref,false),'qr');
  for(const script of [preview,direct].filter(Boolean)){
    assert.equal(redirected(script,ref),expected,id);
    assert.equal(redirected(script,ref,'','#obra/teste'),expected,id);
    assert.equal(redirected(script,ref,'?utm_source=qr'),'qr');
  }
}
if(direct)assert.equal(redirected(direct,'android-app://com.instagram.android','?via=wa'),'whatsapp');
console.log('Origens Android, privacidade e campanhas OK',direct?'com No Grifo':'no site e nas prévias');
