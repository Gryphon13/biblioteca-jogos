import assert from 'node:assert/strict';
import {startVisits,renderAudience,pageOf} from '../audiencia.js';

const id='00000000-0000-0000-0000-000000000003',route='#extras/'+id;
const fire=()=>document.dispatchEvent(new Event('ug-public-page'));
function open(path,referrer='',owner=false,optout=false){
  const sent=[];
  const state={shown:false,top:200};
  globalThis.window=new EventTarget();
  globalThis.location=new URL(path,'https://www.universogryphon.com.br/');
  globalThis.history={replaceState:(_,__,url)=>{globalThis.location=new URL(url)}};
  globalThis.document=Object.assign(new EventTarget(),{referrer,visibilityState:'visible',
    querySelector:sel=>{
      if(sel==='.extra-reader'&&state.shown)return {dataset:{publicExtra:id}};
      if(sel==='.extra-reader .extra-prose'&&state.shown)return {getBoundingClientRect:()=>({top:state.top,height:1000,bottom:state.top+1000})};
      if(sel==='#ug-body'&&state.sheet)return {dataset:state.sheet};
      return null;
    }});
  globalThis.innerHeight=800;
  globalThis.matchMedia=()=>({matches:false});
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>optout?'1':null}});
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{getItem:()=>null,setItem(){}}});
  globalThis.setInterval=cb=>{state.tick=cb;return 1};
  globalThis.clearInterval=()=>{state.tick=null};
  startVisits({owner:()=>owner,api:async(path,o)=>sent.push({rpc:path.split('/').at(-1),...JSON.parse(o.body)})});
  state.sent=sent;
  return state;
}
const s=open('?via=wa&g=abcdef123456'+route);
assert.deepEqual(s.sent,[]);
s.shown=true;fire();fire();
window.dispatchEvent(new Event('hashchange'));
assert.equal(s.sent.length,2);
assert.equal(s.sent[0].section_key,'extras');
assert.deepEqual(s.sent[1],{rpc:'ug_extra_count',item_id:id,source_key:'whatsapp',link_kind:'owner',group_code:'abcdef123456',event_kind:'arrival'});
document.visibilityState='hidden';
for(let i=0;i<30;i++)s.tick();
document.visibilityState='visible';
document.dispatchEvent(new Event('visibilitychange'));
s.top=0;
for(let i=0;i<29;i++)s.tick();
assert.equal(s.sent.length,2);
s.top=200;s.tick();assert.equal(s.sent.length,2);
s.top=50;s.tick();assert.equal(s.sent[2].event_kind,'reading');
assert.equal(s.tick,null);
for(const [query,ref,source,kind] of [
 ['?via=leitor&utm_source=whatsapp','','whatsapp','reader'],
 ['?via=grifo','https://l.instagram.com/link','instagram','owner'],
 ['','https://www.google.com.br/','google','unmarked'],['','','direto','unmarked']
]){
  const x=open(query+route,ref);x.shown=true;fire();
  assert.equal(x.sent[1].source_key,source);
  assert.equal(x.sent[1].link_kind,kind);
}
for(const [owner,optout] of [[true,false],[false,true]]){
  const x=open(route,'',owner,optout);x.shown=true;fire();assert.deepEqual(x.sent,[]);
}
const archive=open('#extras');assert.equal(archive.sent.length,1);
location.hash=route;archive.shown=true;fire();
assert.equal(archive.sent[2].source_key,'interno');
assert.equal(archive.sent[2].event_kind,'view');
const work=open('#obra/teste');assert.deepEqual(work.sent,[]);
work.sheet={linkedRoute:'#obra/teste',linkedSection:'livros'};fire();
assert.equal(work.sent[0].section_key,'livros');
for(const [path,expected] of [['/fontes.html','fontes'],['/carta/arquivo.html','carta'],['#noticias','noticias'],['#lancamentos/radar','radar'],['#analises?arquivo=acervo','acervo-videos']]){
  assert.equal(open(path).sent[0].section_key,expected);
}
for(const path of ['/carta/?token=abc','#painel','#contraponto/curadoria'])assert.deepEqual(open(path).sent,[]);
assert.equal(pageOf('#inicio?tipo=noticia'),'noticias');
const html=renderAudience({daily:[{day:'2026-12-01',visits:0,views:0},{day:'2026-12-02',visits:1,views:2}],
  extras:[{id,title:'<Extra>',source:'whatsapp',channel:'owner',group_name:'<Grupo>',views:2,readings:1,arrivals:1}]});
assert.match(html,/2 aberturas · 1 leitura estimada · 1 visita iniciada/);
assert.match(html,/WhatsApp · &lt;Grupo&gt;/);
assert.doesNotMatch(html,/<Extra>|<Grupo>/);
console.log('OK · Grifo Extra, origens, leitura, rotas públicas e privacidade');
