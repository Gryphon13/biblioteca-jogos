import assert from 'node:assert/strict';
import {siteRoot,sourceOf,campaign,renderAudience,pageOf,startVisits,trackOpen,trackShare} from '../audiencia.js';
globalThis.location=new URL("https://gryphon13.github.io/biblioteca-jogos/");
for(const addr of ['https://www.universogryphon.com.br/','https://universogryphon.com.br/','https://gryphon13.github.io/biblioteca-jogos/']){
  assert(siteRoot(new URL(addr)));
}
for(const addr of ['https://www.universogryphon.com.br.example.org/','https://gryphon13.github.io/','https://www.universogryphon.com.br/fora','http://www.universogryphon.com.br/']){
  assert(!siteRoot(new URL(addr)));
}
for(const tag of ['ig-pessoal','ig-profissional','ig-gryphon','ig-bio','whatsapp','no-dawn']){
  assert.equal(new URL(campaign(tag)).origin,'https://www.universogryphon.com.br');
  assert.equal(sourceOf(new URL(campaign(tag)).search,'',false),tag);
}
assert.equal(sourceOf('?utm_source=instagram&utm_content=something','',''),'instagram');
assert.equal(sourceOf('','https://l.instagram.com/abc',false),'instagram');
assert.equal(pageOf('#painel'),null);
assert.equal(pageOf('#colecoes?sem=Infantil'),'colecoes');
assert.equal(pageOf('#games-biblioteca?plataforma=Switch'),'biblioteca');
assert.equal(pageOf('#painel?genero=Rock'),null);
assert.equal(pageOf('#contraponto/curadoria'),null);
const daily=Array.from({length:14},(_,i)=>({day:'2026-12-'+(10+i),visits:i<7?1:2,views:2}));
const data={daily,since:'2026-12-01',items:[{metric:'article',label:'<img src=x>',hits:3},{metric:'hour',label:'06',hits:4}]};
assert.match(renderAudience(data),/\+100%/);
assert.doesNotMatch(renderAudience(data),/<img/);
assert.match(renderAudience({...data,since:'2026-12-19'}),/Sem período anterior/);
const panel=renderAudience({...data,shares:{methods:{native:3,copy:2,whatsapp:1},ranking:[{category:'article',label:'<Teste>',hits:3}]}});
assert.match(panel,/Compartilhamentos · 6 ações/);
assert.match(panel,/Contraponto · &lt;Teste&gt;/);
assert.match(panel,/WhatsApp aberto/);
const sent=[];
globalThis.location=new URL('https://gryphon13.github.io/biblioteca-jogos/?utm_source=instagram&utm_content=ig-pessoal#contraponto/ler/test');
globalThis.window=new EventTarget();
globalThis.document=Object.assign(new EventTarget(),{visibilityState:'visible',querySelector:()=>({dataset:{publicArticle:'test'}})});
globalThis.matchMedia=()=>({matches:false});
globalThis.localStorage={getItem:()=>null};
const storage=new Map();
globalThis.sessionStorage={setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)};
let owner=false;
startVisits({owner:()=>owner,api:async(path,options)=>sent.push(JSON.parse(options.body))});
document.dispatchEvent(new Event('ug-article'));
document.dispatchEvent(new Event('visibilitychange'));
assert.equal(sent.length,2);
assert.equal(sent.find(x=>x.section_key).first_source,'ig-pessoal');
assert.equal(sent.find(x=>x.kind_key).kind_key,'article');
location.hash='#games';
window.dispatchEvent(new Event('hashchange'));
assert.equal(sent.at(-1).first_source,null);
owner=true;
trackShare('copy','page','LPs');
trackOpen('game','test');
owner=false;
localStorage.getItem=()=> '1';
trackOpen('work','test');
trackShare('native','work','Teste');
assert.equal(sent.length,3);
localStorage.getItem=()=>null;
trackShare('copy','page','https://example.com');
assert.equal(sent.length,3);
document.visibilityState='hidden';
trackShare('native','article','Teste');
assert.deepEqual(sent.slice(3),[{channel:'native',kind_key:'article',item_label:'Teste'}]);
console.log('OK · origens, comparações, conteúdo, deduplicação, privacidade');
