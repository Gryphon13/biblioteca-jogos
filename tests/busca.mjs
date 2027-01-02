import assert from 'node:assert/strict';
import {buildSearch,matches,setupSearch} from '../busca.js';
import {setupGrifo} from '../grifo.js';
import {instagramArchive} from '../instagram.js';
const data={
  works:[{id:'livro',kind:'Mangá',published:true,title:'LUA',creator:'Fábio',collected:true,recommended:true},
    {id:'secreto',title:'Lua Oculta',collected:true,published:false}],
  games:['PS4','PS5'].map(platform=>({id:'game:lua',title:'Lua',notes:'só para mim',platforms:[platform]})),
  choices:new Map(),articles:[{id:'1',status:'published',content:{title:'Lua',original:'memória'}}],
  drafts:[{id:'2',status:'draft',content:{title:'Lua oculta'}}],
  connections:[{origin:'livro',target:'cp:1',relation:'Lua',state:'approved'},{origin:'livro',target:'secreto',state:'approved'}],
  feed:[{title:'Lua',url:'https://example.org/'},{title:'Lua',url:'https://example.org/v',video:true}]
};
const index=buildSearch(data);
assert.deepEqual(index.map(g=>g.name),['Acervo','Indicações','Ensaios','Conexões','Notícias','Vídeos']);
const count=(query,owner=false)=>matches(owner?buildSearch({...data,owner}):index,query).map(g=>g.items.length);
assert.deepEqual(count('lúa'),[2,1,1,1,1,1]);
assert.deepEqual(count('OcUlTa'),[0,0,0,0,0,0]);
assert.deepEqual(count('oculta',true),[1,0,1,1,0,0]);
assert.equal(count('SO PARA MIM',true)[0],1);
assert.equal(count('SO PARA MIM')[0],0);
assert.equal(count('FABIO manga')[0],1);
assert.equal(count('memoria')[2],1);
assert.equal(count('PS5')[0],1);
assert.doesNotMatch(JSON.stringify(index),/oculta|secreto|para mim/i);

const extra=buildSearch({...data,owner:true,extras:[{id:'1',title:'Extra de teste',published_at:null},{id:'2',title:'Outro extra',published_at:'2026-12-01'}]});
assert.deepEqual(matches(extra,'extra')[2].items.map(r=>r.extra),['2']);
const cards=buildSearch({...data,grifos:[
  {id:'1',headline:'Jogo',published_at:'2026-12-25',reader:{items:[{title:'Álbum',line:'Take Five',scene:'proibido'}],music:{artist:'Brubeck'}}},
  {id:'2',headline:'Outro',reader:{items:[{line:'Take Five'}]}}
]});
for(const term of ['TAKE five','album','brubeck'])assert.deepEqual(matches(cards,term)[2].items.map(r=>r.grifo),['1']);
assert.doesNotMatch(JSON.stringify(cards),/proibido/);
const edition={id:'edicao',revision:3,headline:'Jazz e cidade',published_at:'2026-12-01'};
const reader={...edition,music:{title:'Take Five',artist:'Dave Brubeck'},items:Array.from({length:9},(_,i)=>
  ({title:'Página '+i,line:i===8?'Música da cidade. '.repeat(9)+'Pra mim, Take Five…':'Outro assunto'}))};
const indexed=buildSearch({...data,grifos:[{...edition,reader},{...edition,id:'antiga',revision:4,reader}]});
const found=matches(indexed,'táke FIVE')[2].items;
assert.equal(found.length,1);
assert.match(found[0].detail,/Cartão 10 de 10.*Pra mim, Take Five/);
assert.equal(found[0].card,9);
assert.match(found[0].detail,/…(?:Música|da|cidade\.) /);
assert.equal(matches(indexed,'Brubeck')[2].items[0].card,0);
assert.equal(matches(indexed,'assunto Take Five')[2].items[0].card,undefined);
assert.equal(matches(indexed,'página 2')[2].items[0].card,3);

// A busca fica disponível quando uma leitura trava. Simulamos o vencimento sem esperar.
const timeout=AbortSignal.timeout;
let controller;
AbortSignal.timeout=ms=>{
  assert.equal(ms,20000);
  controller=new AbortController();
  return controller.signal;
};
const wait=signal=>new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason)));
let stuck=true,repaint=0;
const grifo=setupGrifo({
  request:async(path,method,body,signal)=>stuck?wait(signal):[edition],
  getAll:async(path,deadline)=>stuck?wait(deadline()):[reader],
  retry:()=>repaint++,esc:s=>s
});
const loading=grifo.load();controller.abort();await loading;
assert(grifo.settled());assert.deepEqual(grifo.all(),[]);
stuck=false;
let lists=0,reads=0;
const stale=setupGrifo({
  request:async()=>{if(++lists===1)throw Error();return [{...edition,revision:lists===2?2:3}]},
  getAll:async()=>{reads++;return [reader]}
});
await stale.load();
assert.ok(stale.failed());
const recovery=stale.searchCards();
assert.equal(recovery,stale.searchCards());
await recovery;
assert.equal(stale.searchable()[0].reader,reader);
assert.equal(lists,3);assert.equal(reads,1);
await grifo.load();
stuck=true;const failed=grifo.searchCards();controller.abort();await assert.rejects(failed);
stuck=false;await grifo.searchCards();
AbortSignal.timeout=timeout;
// Só uma falha rápida justifica outra leitura automática da capa.
const clock=globalThis.performance;
let now=0;
globalThis.performance={now:()=>now};
try{
  let calls=0,resume;
  const returning=setupGrifo({request:async()=>{
    if(++calls===1)throw Error('Falha rápida');
    return new Promise(done=>{resume=()=>done([{...edition,featured:true}])});
  }});
  await returning.load();
  assert.ok(returning.failed()&&returning.canRetry());
  const retry=returning.load();
  now+=7000;
  // Ao voltar para a capa, reaproveitar a consulta mesmo antes da resposta.
  assert.ok(returning.failed()&&returning.canRetry());
  assert.equal(returning.load(),retry);
  resume();await retry;
  assert.equal(returning.feature().id,edition.id);
  assert.equal(calls,2);
  for(const delay of [9999,10000,20000]){
    const slow=setupGrifo({request:async()=>{now+=delay;throw Error('Sem conexão')}});
    await slow.load();
    assert.ok(slow.failed());
    assert.equal(slow.canRetry(),delay<10000);
    assert.equal(await slow.hydrate({isConnected:true},edition,quick=>quick),delay<10000);
  }
}finally{globalThis.performance=clock}
globalThis.location={hash:'#escolhas'};
let message='';
setupGrifo({}).archive({querySelector:()=>null,querySelectorAll:()=>[],insertAdjacentHTML:(_,html)=>message=html});
assert.match(message,/Carregando o arquivo/);
globalThis.location={hash:'#escolhas/edicao'};
globalThis.requestAnimationFrame=()=>{};
const output={},prev={setAttribute(){}},next={setAttribute(k,v){this[k]=v}},box={isConnected:true,querySelector:q=>q==='output'?output:{children:[]},querySelectorAll:()=>[prev,next]};
await grifo.hydrate(box,edition);next.onclick();
assert.equal(output.textContent,'2 de 10');
grifo.openResult(found[0]);
assert.equal(repaint,1);
await grifo.hydrate(box,edition);
assert.equal(output.textContent,'10 de 10');
assert.equal(next['aria-disabled'],'true');next.onclick();
assert.equal(output.textContent,'10 de 10');
grifo.openResult({...found[0],card:2,revision:1});
await grifo.hydrate(box,edition);
assert.equal(output.textContent,'10 de 10');

// O aviso de consulta parcial permanece ao digitar e desaparece depois de uma leitura válida.
const marked=[];
function element(tag){
  return {tag,dataset:{},children:[],
    append(...parts){
      for(const child of parts)if(typeof child!=='string'){
        child.parentElement=this;this.children.push(child);
      }
    },
    remove(){
      const siblings=this.parentElement?.children;
      if(siblings)siblings.splice(siblings.indexOf(this),1);
      this.parentElement=null;
    },
    replaceChildren(...parts){
      if(this===out)marked.length=0;
      this.children=[];this.append(...parts);
      marked.push(...parts.filter(p=>p.tag==='mark').map(p=>p.textContent));
    },
    focus(options){document.activeElement=this;this.preventScroll=options?.preventScroll},
    getBoundingClientRect(){return this.rect??{top:120,bottom:164}},
    scrollIntoView({block}){
      assert.equal(document.activeElement,this);
      this.revealed={block,top:out.scrollTop};
    }
  };
}
const field=element('input'),status={},out=element('div');
out.rect={top:100,bottom:500};
out.contains=item=>out.children.some(group=>group.children.includes(item));
field.value='';
const dialog=Object.assign(new EventTarget(),{showModal(){this.open=true},querySelector:q=>q==='input'?field:q==='[role=status]'?status:out});
const open={};
globalThis.scrollX=globalThis.scrollY=0;
globalThis.history={pushState(){}};
globalThis.window=new EventTarget();
globalThis.document=Object.assign(new EventTarget(),{querySelector:q=>q==='#ug-search'?dialog:open,createElement:element});
let release;
const refresh=setupSearch(()=>({...data,grifos:[{...edition,reader}]}),null,()=>false,{},()=>stuck?Promise.reject(Error()):new Promise(resolve=>release=resolve));
stuck=true;await open.onclick();await new Promise(resolve=>setImmediate(resolve));
field.value='xyz';field.oninput();assert.match(status.textContent,/não puderam ser consultados/);
field.value='';field.oninput();assert.match(status.textContent,/não puderam ser consultados/);
stuck=false;refresh();
field.value='xyz';field.oninput();
assert.equal(status.textContent,'Ainda consultando os textos dos cartões.');
field.value='a take';field.oninput();
assert.match(status.textContent,/1 resultado\. Ainda consultando/);
assert.deepEqual(marked,['Take']);
field.value='página 2';field.oninput();
assert.deepEqual(marked,['Página','2']);
field.value='xyz';field.oninput();
release();await new Promise(resolve=>setImmediate(resolve));
assert.equal(status.textContent,'Nenhum resultado. Tente outro termo.');
assert.doesNotMatch(status.textContent,/não puderam ser consultados/);

// A consulta de cartões pode falhar enquanto o arquivo ainda carrega.
let posts=[],finishArchive;
setupSearch(()=>({...data,instagram:posts}),null,()=>false,{},()=>Promise.reject(Error()),null,
  ()=>new Promise(resolve=>finishArchive=resolve));
await open.onclick();
field.value='inconfundivel';field.oninput();
await new Promise(resolve=>setImmediate(resolve));
assert.match(status.textContent,/não puderam ser consultados.*Ainda consultando o arquivo do Instagram/);
posts=[{title:'Inconfundível',url:'https://www.instagram.com/p/Teste/',series:'Quadro',published:'2027-01-01',related:[]}];
finishArchive();await new Promise(resolve=>setImmediate(resolve));
assert.match(status.textContent,/1 resultado.*não puderam ser consultados/);

// Chegadas em etapas preservam grupos, página, foco, rolagem e avisos da outra fonte.
const feed=Array.from({length:16},(_,i)=>({title:'Lua',url:'https://example.org/'+i}));
let instagram=[],doneCards,donePosts;
const update=setupSearch(()=>({...data,feed,instagram}),null,()=>false,{},
  ()=>new Promise(resolve=>doneCards=resolve),null,()=>new Promise(resolve=>donePosts=resolve));
await open.onclick();
field.value='lua';field.oninput();
const group=name=>out.children.find(g=>g.dataset.group===name);
group('Acervo').open=false;
group('Notícias').open=true;
function expandNews(first){
  const more=group('Notícias').children.at(-1);
  more.focus();
  more.onclick({detail:0});
  assert.ok(document.activeElement===group('Notícias').children[first],'O teclado deve chegar ao primeiro resultado novo');
}
expandNews(7);
group('Notícias').children[11].focus();
out.scrollTop=150;
doneCards();await new Promise(resolve=>setImmediate(resolve));
assert.match(status.textContent,/Ainda consultando o arquivo do Instagram/);
assert.doesNotMatch(status.textContent,/cartões/);
assert.equal(document.activeElement,group('Notícias').children[11]);
instagram=[{...posts[0],title:'Lua'}];
donePosts();await new Promise(resolve=>setImmediate(resolve));
assert.doesNotMatch(status.textContent,/consultando/);
assert.ok(group('No Instagram').open);
assert.ok(!group('Acervo').open&&group('Notícias').open);
assert.equal(group('Notícias').children.length,14);
assert.equal(document.activeElement,group('Notícias').children[11]);
assert.equal(out.scrollTop,150);
assert.deepEqual(document.activeElement.revealed,{block:'nearest',top:150});
expandNews(13);
assert.equal(group('Notícias').children.length,17);
group('Acervo').children[0].focus();
update();
assert.equal(document.activeElement,group('Acervo').children[0]);
donePosts();await new Promise(resolve=>setImmediate(resolve));
assert.match(status.textContent,/Ainda consultando os textos dos cartões/);
assert.doesNotMatch(status.textContent,/Instagram/);
doneCards();await new Promise(resolve=>setImmediate(resolve));
assert.equal(document.activeElement,group('Acervo').children[0]);
assert.deepEqual(document.activeElement.revealed,{block:'nearest',top:150});

// Ao rolar para longe do título com foco, a resposta tardia não deve puxar a lista de volta.
update();
out.scrollTop=1201;
document.activeElement.rect={top:56,bottom:100};
donePosts();await new Promise(resolve=>setImmediate(resolve));
assert.equal(document.activeElement,group('Acervo').children[0]);
assert.equal(document.activeElement.preventScroll,true);
assert.equal(document.activeElement.revealed,undefined);
assert.equal(out.scrollTop,1201);
document.activeElement.rect={top:500,bottom:544};
doneCards();await new Promise(resolve=>setImmediate(resolve));
assert.equal(document.activeElement,group('Acervo').children[0]);
assert.equal(document.activeElement.revealed,undefined);

// A chegada do acervo pode empurrar o quinto resultado para fora da janela.
let works=[];
const reload=setupSearch(()=>({...data,works,games:[],feed}),null,()=>false,{},()=>null);
await open.onclick();
field.value='lua';field.oninput();
group('Notícias').open=true;
group('Notícias').children[5].focus();
document.activeElement.rect={top:480,bottom:524};
works=Array.from({length:6},(_,i)=>({...data.works[0],id:'lua-'+i}));
reload();
assert.equal(document.activeElement,group('Notícias').children[5]);
assert.deepEqual(document.activeElement.revealed,{block:'nearest',top:0});
field.focus();
out.scrollTop=75;
reload();
assert.equal(document.activeElement,field);
assert.equal(field.revealed,undefined);
assert.equal(out.scrollTop,75);

// Mesmo sem uma lista válida, repintar o acervo não desmonta o controle em uso.
field.focus();
const archive=instagramArchive({api:async()=>[]},String);
archive.render({querySelector:()=>({contains:e=>e===field}),set innerHTML(_){assert.fail('Perdeu o foco no arquivo')}});
await archive.search();
assert.equal(archive.search(),undefined,'Não anunciar espera pelo arquivo se a lista ainda é atual');
archive.invalidate();
assert.deepEqual(await archive.search(),[]);
