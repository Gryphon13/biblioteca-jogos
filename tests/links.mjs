import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {metrics,slugify,shortURL,linkState,drawQR} from '../links.js';
import {kit} from '../supabase/functions/ug-instagram/kit.js';
assert.equal(slugify(' Um grifo nosso! · São Paulo '),'um-grifo-nosso-sao-paulo');
assert.equal(shortURL('kafka',true,'wa'),'https://nogrifo.com.br/kafka?via=wa');
assert.equal(shortURL('kafka',false,'ig'),'https://www.universogryphon.com.br/ir/?l=kafka&via=ig');
const now=Date.parse('2026-12-21T01:00:00Z');
assert.deepEqual(metrics([{stats:[['2026-12-19','qr',7],['2026-12-20','qr',3],['2026-12-20','qr',1]]}],1,now),{hits:4,channels:[['qr',4]]});
assert.equal(linkState({valid:true,active:true,expires:'2026-12-21T01:00Z'},now),'Encerrado');
assert.equal(linkState({valid:true,active:false}),'Pausado');
assert.equal(linkState({valid:false,active:true}),'Revisar');
let pixels=0;
const canvas={getContext:()=>({fillRect(){pixels++}})};
await drawQR(canvas,shortURL('indica',true,'qr'));assert(pixels>200&&canvas.width>=960);
const pack=kit({items:[],headline:'Teste',kind:'Livro'},['/9j/'],true,shortURL('livro',true,'ig'));
assert.match(pack.body,/nogrifo\.com\.br\/livro\?via=ig/);
const js=readFileSync(new URL('../ir/go.js',import.meta.url),'utf8');
async function route(path,target,referrer=''){
  let request,redirect,el={};
  const url=new URL(path,'https://nogrifo.com.br');
  await vm.runInNewContext(js,{URL,URLSearchParams,AbortSignal,navigator:{},localStorage:{getItem:()=>null},document:{referrer,querySelector:()=>el},
    location:{search:url.search,pathname:url.pathname,replace:u=>redirect=u},
    fetch:async(url,o)=>{request=JSON.parse(o.body);return Response.json(target)}});
  return {request,redirect};
}
const grouped=await route('/lps?via=wa&g=ab0123456789','#colecoes?sem=Infantil');
assert.equal(grouped.redirect,'https://www.universogryphon.com.br/?utm_source=whatsapp&via=grifo&g=ab0123456789#colecoes?sem=Infantil');
assert.deepEqual(grouped.request,{code:'lps',via:'whatsapp',measure:true});
for(const q of ['via=wa&g=Grupo','via=leitor&g=ab0123456789','g=ab0123456789','via=ig&g=ab0123456789'])
  assert.ok(!new URL((await route('/lps?'+q,'#colecoes')).redirect).searchParams.has('g'));
const reader=await route('/nodawn?via=leitor','#games','https://web.whatsapp.com/');
assert.equal(reader.redirect,'https://www.universogryphon.com.br/?utm_source=whatsapp&via=leitor#games');
assert.equal(reader.request.via,'whatsapp');
assert.equal((await route('/lps?via=leitor','#colecoes')).redirect,'https://www.universogryphon.com.br/?via=leitor#colecoes');
assert.equal((await route('/?via=wa','#inicio')).redirect,'https://www.universogryphon.com.br/?utm_source=whatsapp&via=grifo#inicio');
assert.equal((await route('/lps?via=grifo','#colecoes?sem=Infantil')).redirect,'https://www.universogryphon.com.br/?via=grifo#colecoes?sem=Infantil');
assert.equal((await route('/ir/?l=lps&via=wa','#colecoes')).redirect,'https://www.universogryphon.com.br/?utm_source=whatsapp&via=grifo#colecoes');
assert.equal((await route('/lps','#colecoes','https://web.whatsapp.com/')).redirect,'https://www.universogryphon.com.br/?utm_source=whatsapp#colecoes');
const a=await route('/KAFKA/?via=ig','#contraponto/ler/DVPHwQjkZbd');
assert.equal(a.request.code,'kafka');assert.equal(a.request.via,'instagram');
assert.equal(a.redirect,'https://www.universogryphon.com.br/?utm_source=instagram&utm_content=ig-gryphon&via=grifo#contraponto/ler/DVPHwQjkZbd');
assert.equal((await route('/ir/?l=tool&via=qr','#obra/lp-10315855')).request.via,'qr');
assert.equal((await route('/ofertas',null)).redirect,undefined);
assert.equal((await route('/ofertas?to=bad','https://invalid.example')).redirect,undefined);
assert.equal((await route('/a/b','#inicio')).request,undefined);
assert.equal((await route('/','#inicio','https://m.facebook.com/')).request.via,'facebook');
console.log('No Grifo · período, estados, QR, Story, redirecionamento e origens OK');

const {groupLink,validGroup}=await import('../grupos.js');
const direct='https://www.universogryphon.com.br/?via=grifo#livros?tipo=Livro';
assert.equal(groupLink(direct,'ab0123456789'),direct.replace('via=grifo','via=wa&g=ab0123456789'));
assert.equal(groupLink(shortURL('lps',false,'grifo'),'ab0123456789'),'https://www.universogryphon.com.br/ir/?l=lps&via=wa&g=ab0123456789');
assert.equal(groupLink('https://example.com/s','ab0123456789'),'https://example.com/s');
for(const invalid of ['','Grupo','000','123456789abc123',null]){
 assert.equal(validGroup(invalid),false);
 assert.equal(groupLink(direct,invalid),direct);
}
