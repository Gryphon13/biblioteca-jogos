import assert from 'node:assert/strict';
import {languageKey,audiencePanel,siteRoot,sourceOf,campaign,renderAudience,pageOf,startVisits,trackOpen,trackShare} from '../audiencia.js';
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
assert.equal(sourceOf('?via=ig','',false),'instagram');
assert.equal(sourceOf('?via=ig&utm_source=instagram&utm_content=link_in_bio','',false),'ig-bio');
assert.equal(sourceOf('?via=ig&utm_source=youtube','',false),'youtube');
assert.equal(sourceOf('?via=ig-extra','',false),'direto');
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
const highlighted=renderAudience({...data,shares:{owner_visits:4,visits:3},items:[
  {metric:'reading',label:'Ensaio',hits:5},{metric:'receive',label:'inicio',hits:2}]});
assert.match(highlighted,/5<\/strong> leituras estimadas/);
assert.match(highlighted,/2<\/strong> cliques/);
assert.match(highlighted,/7<\/strong> visitas por links/);
assert.match(highlighted,/não confirma uma assinatura/);
assert.match(panel,/Compartilhamentos · 6 ações/);
assert.match(panel,/Contraponto · &lt;Teste&gt;/);
assert.match(panel,/WhatsApp aberto/);
for(const [tag,code] of [['pt-BR','pt'],['pt-PT','pt'],['EN-ca','en'],['zh-Hant-TW','zh'],['fil-PH','fil'],['zxx','und'],[null,'und'],['en,pt','und'],['<img>','und']]){
  assert.equal(languageKey(tag),code);
}
assert.match(audiencePanel,/value="21">Últimos 21 dias/);
const languages=renderAudience({...data,daily:[...daily,...daily,...daily],items:[
  {metric:'language',label:'pt',hits:6},{metric:'language',label:'en',hits:2},{metric:'language',label:'und',hits:2}
]});
assert.match(languages,/21 dias anteriores/);
assert.match(languages,/Idioma informado em 8 de 35 visitas/);
assert.match(languages,/Português<\/span><b>6<\/b><small>75%/);
assert.match(languages,/Inglês<\/span><b>2<\/b><small>25%/);
assert.match(renderAudience(data),/Idioma preferido do navegador[\s\S]*?Sem registros neste período/);
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{language:'en-CA',languages:['en-CA','de']}});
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
assert.deepEqual(sent.filter(x=>'lang_key' in x).map(x=>x.lang_key),['en']);
assert.equal(sent.find(x=>x.kind_key).kind_key,'article');
location.hash='#games';
window.dispatchEvent(new Event('hashchange'));
assert.equal(sent.at(-1).first_source,null);
assert.ok(!('lang_key' in sent.at(-1)));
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

const {taggedLink}=await import('../audiencia.js');
const short='https://nogrifo.com.br/lps';
const direct='https://www.universogryphon.com.br/';
assert.equal(taggedLink(short),short+'?via=leitor');
assert.equal(taggedLink(direct+'#livros?tipo=Livro'),direct+'?via=leitor#livros?tipo=Livro');
assert.equal(taggedLink('https://example.org/x'),'https://example.org/x');
owner=true;
assert.equal(taggedLink(short),short+'?via=grifo');
assert.equal(taggedLink(direct+'#obra/a'),direct+'?via=grifo#obra/a');
assert.equal(taggedLink('https://example.org/x'),'https://example.org/x');
owner=false;
localStorage.getItem=()=> '1';
assert.equal(taggedLink(short),short);
localStorage.getItem=()=>null;
const visits=[];
function arrive(path,again=false){
  if(!again)storage.clear();
  globalThis.window=new EventTarget();
  globalThis.document=Object.assign(new EventTarget(),{visibilityState:'visible',querySelector:()=>null,querySelectorAll:()=>[]});
  globalThis.location=new URL(direct+path);
  globalThis.history={replaceState:(state,title,url)=>{globalThis.location=new URL(url)}};
  startVisits({owner:()=>owner,api:async(path,o)=>{if(path.endsWith('/ug_share'))visits.push(JSON.parse(o.body))}});
  document.dispatchEvent(new Event('visibilitychange'));
}
arrive('?via=leitor&utm_source=whatsapp#livros?tipo=Livro');
assert.equal(location.href,direct+'?utm_source=whatsapp#livros?tipo=Livro');
assert.deepEqual(visits,[{channel:'visit',kind_key:'page',item_label:'Livros'}]);
arrive('?via=leitor#games',true);
arrive('#games');
arrive('?via=leitor#painel');
owner=true;
arrive('?via=leitor#games');
owner=false;
assert.equal(visits.length,1);
let tick;
globalThis.MutationObserver=class{constructor(fn){tick=fn}observe(){}disconnect(){}};
arrive('?via=leitor#contraponto/ler/abc');
document.querySelectorAll=()=>[{dataset:{publicUrl:direct+'#contraponto/ler/abc',shareTitle:'Kafka'}}];
tick();
window.dispatchEvent(new Event('pagehide'));
assert.deepEqual(visits.slice(1),[{channel:'visit',kind_key:'article',item_label:'Kafka'}]);
const received=renderAudience({...data,shares:{visits:7,methods:{native:1},landings:[{category:'page',label:'<Teste>',hits:4}]}});
assert.match(received,/Compartilhamentos · 1 ação/);
assert.match(received,/Links de leitores<b>7/);
assert.match(received,/50% das visitas/);
assert.match(received,/Página · &lt;Teste&gt;/);

arrive('?via=grifo#games');
arrive('?via=wa#games',true);
arrive('?via=wa#colecoes?sem=Infantil');
arrive('?utm_source=whatsapp&via=grifo#livros?tipo=Livro');
arrive('?utm_source=whatsapp#livros?tipo=Livro');
arrive('?utm_source=whatsapp&via=leitor#livros?tipo=Livro');
arrive('?via=grifo');
owner=true;
arrive('?via=wa#games');
owner=false;
localStorage.getItem=()=> '1';
arrive('?via=grifo#games');
assert.deepEqual(visits.slice(2).map(r=>[r.channel,r.item_label]),[
  ['owner','No Dawn'],['owner_wa','LPs'],['owner_wa','Livros'],['visit','Livros'],['owner','Início']
]);
const attributed=renderAudience({...data,shares:{visits:1,owner_visits:3,owner_whatsapp:2,
 owner_landings:[{category:'work',label:'Lateralus',hits:2}],whatsapp_landings:[{category:'article',label:'<Kafka>',hits:1}]}});
assert.match(attributed,/Minhas divulgações<b>3/);
assert.match(attributed,/Links de leitores<b>1/);
assert.match(attributed,/2 de 3 visitas/);
assert.match(attributed,/Contraponto · &lt;Kafka&gt;/);
assert.match(attributed,/Ficha · Lateralus/);

localStorage.getItem=()=>null;
visits.length=0;
arrive('?via=wa&g=ab0123456789#livros?tipo=Livro');
assert.equal(location.href,direct+'#livros?tipo=Livro');
arrive('?via=wa&g=123456abcdef#games',true);
arrive('?utm_source=whatsapp&via=grifo&g=ab0123456789#games');
arrive('?via=leitor&g=ab0123456789#games');
arrive('?via=wa&g=Nome%20privado#games');
arrive('?via=grifo&g=ab0123456789#games');
arrive('?g=ab0123456789#games');
assert.deepEqual(visits.map(x=>x.channel),['owner_wa:ab0123456789','owner_wa:ab0123456789','visit','owner_wa','owner']);
assert.ok(!JSON.stringify(visits).includes('privado'));
const groupsPanel=renderAudience({...data,shares:{owner_visits:4,owner_whatsapp:3,wa_groups:[
  {name:'A <B>',active:false,hits:2,items:[{category:'work',label:'LP',hits:2}]},
  {name:'Novo',active:true,hits:0,items:null}]}});
assert.match(groupsPanel,/A &lt;B&gt; · Arquivado/);
assert.match(groupsPanel,/Sem grupo <b>1 visita/);
assert.match(groupsPanel,/Ficha · LP/);

const report=renderAudience({...data,posts:[
  {headline:'<Kafka>',manual:true,collaboration:'confirmed',day:'2026-12-21'},
  {headline:'Sísifo',manual:false,collaboration:'pending',day:'2026-12-22'},
  {headline:'Outro',manual:false,collaboration:'solo',day:'2026-12-22'}
]});
assert.match(report,/Em colaboração <strong>1<\/strong><br><small>Pelo iPhone ou app · 1/);
assert.match(report,/Convite pendente <strong>1<\/strong>/);
assert.match(report,/&lt;Kafka&gt;/);
assert.doesNotMatch(report,/<Kafka>/);

// Ensaio estático. O destino no site recebe os mesmos parâmetros e a leitura
// continua sujeita ao tempo e à fração visível da página.
globalThis.location=new URL('https://www.universogryphon.com.br/ensaio/kafka-abc/?via=leitor&utm_source=whatsapp');
globalThis.window=new EventTarget();
storage.clear();
const page={getBoundingClientRect:()=>({top:0,bottom:1000,height:1000})};
globalThis.innerHeight=800;
globalThis.document=Object.assign(new EventTarget(),{visibilityState:'visible',querySelector:s=>
  s==='h1'?{textContent:'Kafka'}:s==='.cp-reader'?{dataset:{publicArticle:'abc'}}:page});
const previousInterval=globalThis.setInterval;
let advance;
globalThis.setInterval=callback=>{advance=callback};
const essayEvents=[];
startVisits({essay:'abc',owner:()=>false,api:async(path,o)=>essayEvents.push(JSON.parse(o.body))});
for(let i=0;i<29;i++)advance();
assert.ok(!essayEvents.some(x=>x.kind_key==='reading'));
advance();
assert.equal(essayEvents.find(x=>x.kind_key==='reading').item_key,'abc');
assert.equal(essayEvents.find(x=>x.channel==='visit').item_label,'Kafka');
assert.equal(location.searchParams.get('via'),'leitor');
globalThis.setInterval=previousInterval;

// A chegada pelo WhatsApp continua local. Só a origem do site sai no link.
const {substackTarget}=await import('../publicacao/substack.js');
const sub='https://fabiosouzagyp.substack.com';
assert.equal(substackTarget(sub+'/publish/posts/drafts','ensaio','abc'),null);
assert.equal(substackTarget('https://fabiosouzagyp.substack.com.example.org/p/test','ensaio','abc'),null);
assert.equal(substackTarget(sub+'/p/test','inicio',''),null);
assert.equal(substackTarget(sub+'/subscribe','curadoria',''),null);
assert.equal(substackTarget(sub+'/subscribe','sobre','').action,'receive');
function follow(href,type='click',button=0){
  const a={href,rel:'noopener noreferrer',hasAttribute:()=>true,closest:()=>document.querySelector('.cp-reader'),
    removeAttribute(){delete this.referrerPolicy}};
  const event=new Event(type);
  Object.defineProperties(event,{target:{value:{closest:()=>a}},button:{value:button}});
  document.dispatchEvent(event);
  return a;
}
const link=follow(sub+'/p/kafka?r=123&utm_content=teste');
assert.equal(link.rel,'noopener');
assert.equal(link.referrerPolicy,'origin');
assert.equal(link.href,sub+'/p/kafka?utm_source=universogryphon.com.br&utm_medium=referral&utm_campaign=contraponto&utm_content=ler_abc');
assert.deepEqual(essayEvents.at(-1),{kind_key:'post',item_key:'abc',placement_key:'ensaio',first_source:'whatsapp',paired_read:true});
const receive=follow(sub+'/subscribe','auxclick',1);
assert.ok(receive.href.includes('utm_content=receber_abc'));
assert.equal(essayEvents.at(-1).kind_key,'receive');
assert.equal(essayEvents.at(-1).paired_read,false);
const count=essayEvents.length;
follow(sub+'/subscribe','auxclick',2);
localStorage.getItem=()=> '1';
assert.equal(follow(sub+'/subscribe').href,sub+'/subscribe');
assert.equal(essayEvents.length,count);
localStorage.getItem=()=>null;
await new Promise(resolve=>setTimeout(resolve,5));
assert.equal(link.rel,'noopener noreferrer');
const subPanel=renderAudience({...data,substack:{since:'2026-12-10',essays:[{id:'abc',title:'<Exemplo>',views:9,readings:5}],
  counts:[{essay:'abc',placement:'ensaio',source:'whatsapp',post:2,subscribe:1,measured:4,paired:1}]}});
assert.match(subPanel,/&lt;Exemplo&gt;/);
assert.match(subPanel,/25%<\/strong> das leituras/);
assert.match(subPanel,/WhatsApp<\/span><b>3/);
assert.doesNotMatch(subPanel,/<Exemplo>/);
console.log('OK · saídas para o Substack, origem, leitura com clique único e privacidade');
