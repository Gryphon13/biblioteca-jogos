import assert from 'node:assert/strict';
import {essayWhatsApp} from '../edicao-link.js';
import {essayPreview,repairRoute,legacyItem,shareButton,pageURL,feedURL,feedRoute,collectionURL,sharePublic} from '../compartilhar.js';
import {selectionLink} from '../selecao.js';
import {pageOf} from '../audiencia.js';

const short='https://nogrifo.com.br/';
const site='https://www.universogryphon.com.br/#';
assert.equal(pageURL('games'),short+'nodawn');
assert.equal(pageURL('obra/game%3Adoom'),site+'obra/game%3Adoom');
assert.equal(pageOf('#obra/game%3Adoom'),'biblioteca');
for(const path of ['painel','painel/links','divulgacao','favoritos','contraponto/revisar/123','contraponto/curadoria','contraponto/salvos','obra/xyz?token=secret','__proto__']){
  assert.equal(shareButton(pageURL(path),'Privado'),'');
  assert.equal(feedURL(path,{}),'');
}
assert.equal(shareButton('javascript:alert(1)','x'),'');
assert.equal(shareButton('https://user:password@example.com/','x'),'');
assert.ok(shareButton('https://example.com/','" <img>').includes('&quot; &lt;img&gt;'));
assert.equal(collectionURL(selectionLink('colecoes',{itens:'De olho'})),short+'lps');
assert.equal(collectionURL(selectionLink('colecoes',{sem:'Infantil'})),site+'colecoes?sem=Infantil');
assert.equal(feedURL('ofertas',{loja:'PS Store'}),short+'psn');
assert.equal(feedURL('lancamentos',{periodo:'No radar'}),short+'radar');
assert.equal(feedURL('inicio',{formato:'Para você',query:'teste',email:'teste'}),short+'noticias');
for(const section of ['inicio','analises']){
  const topic='Áudio e Eletrônicos',source='Canal A & B';
  const address=feedURL(section,{tema:topic,fonte:source,busca:'privada'});
  assert.ok(!address.includes('privada'));
  const hash=new URL(address).hash;
  assert.equal(pageOf(hash),section==='inicio'?'noticias':section);
  const {read}=feedRoute(hash.slice(1));
  assert.equal(read('tema',[topic]),topic);
  assert.equal(read('tema',['Games']),'');
  assert.equal(read('fonte'),source);
}
assert.equal(feedRoute('inicio?fonte=%3Cimg%3E').read('fonte'),'');
assert.equal(feedRoute('ofertas?ordem=price').read('ordem',['price']),'price');
assert.equal(feedRoute('lancamentos?plataforma=Xbox').read('plataforma',['Xbox']),'Xbox');
let captured;
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{share:async data=>{captured=data}}});
await sharePublic(pageURL('games'),'No Dawn');
assert.deepEqual(captured,{url:short+'nodawn'});
for(const address of [short+'lps',short+'contraponto',site+'livros?tipo=Livro',site+'contraponto/ler/DVPHwQjkZbd','https://example.com/a?b=1&c=2']){
  await sharePublic(address,'Leituras','Texto extra');
  assert.deepEqual(captured,{url:address});
}
assert.equal(repairRoute('sobreUniverso%20Gryphon'),'sobre');
assert.equal(repairRoute('comunidadeIndica%C3%A7%C3%B5es'),'comunidade');
assert.equal(repairRoute('livros?tipo=LivroLeituras'),'livros?tipo=Livro');
assert.equal(repairRoute('livros?tipo=Mang%C3%A1Leituras'),'livros?tipo=Mang%C3%A1');
assert.equal(repairRoute('contraponto/trilhasContraponto'),'contraponto/trilhas');
assert.equal(repairRoute('colecoes?sem=InfantilLPs'),'colecoes?sem=Infantil');
assert.equal(repairRoute('livros?tipo=Livro'),'livros?tipo=Livro');
const sample=[{id:'abc',content:{title:'Um ensaio'}}];
assert.equal(legacyItem('abcUmensaio',sample,()=>''),sample[0]);
assert.equal(legacyItem('abcXYZ',sample,()=>''),undefined);
navigator.share=async()=>{throw new DOMException('Cancelado','AbortError')};
await sharePublic(pageURL('games'),'No Dawn');
console.log('Compartilhamento público OK');

// Uma aba aberta antes da geração do ensaio deve encontrar a capa ao compartilhar.
const route='contraponto/ler/carteiro';
const stale=pageURL(route);
globalThis.document={querySelectorAll:()=>[]};
globalThis.fetch=async()=>Response.json({[route]:'ensaio/um-jogo-de-carteiro-ABC/'});
navigator.share=async data=>{captured=data};
await sharePublic(stale,'Um jogo de carteiro','','article');
assert.equal(captured.url,'https://www.universogryphon.com.br/ensaio/um-jogo-de-carteiro-ABC/');
const essay={kind:'Contraponto',section:'#'+route,whatsapp:'Minhas palavras\n'+stale};
const fallback=await essayPreview(essay.section);
assert.equal(essayWhatsApp(essay,fallback),'Minhas palavras\n'+captured.url+'?via=wa');
assert.equal(essayWhatsApp(essay,{page:'',url:''}),null);
assert.equal(await essayPreview('#contraponto/editar/carteiro'),null);
const {groupLink}=await import('../grupos.js');
assert.equal(groupLink(captured.url,'123456abcdef'),captured.url+'?via=wa&g=123456abcdef');

// O mesmo botão do Extra recebe a URL estática e a versão do texto publicado.
const full='https://www.universogryphon.com.br/extra/local/';
const index={routes:{'#extras/local':'um-extra','#contraponto/ler/carteiro':'carteiro'},extraVersions:{'um-extra':'12345'}};
index.routes['#contraponto/ler/pendente']='ler-0123dcba-2';
index.routes['#contraponto/ler/pronto']='ler-87654321';
globalThis.location=new URL(site);
globalThis.fetch=async()=>Response.json(index);
const timer=globalThis.setTimeout;
globalThis.setTimeout=(fn,ms)=>timer(fn,ms).unref();
await sharePublic(full,'Texto','','extra',[],12345);
assert.equal(captured.url,short+'um-extra');
assert.equal(groupLink(captured.url,'123456abcdef'),short+'um-extra?via=wa&g=123456abcdef');
await sharePublic(full,'Texto','','extra',[],12346);
assert.equal(captured.url,full);
await sharePublic(site+'extras/local','Texto','','extra');
assert.equal(captured.url,site+'extras/local');
await sharePublic(site+'contraponto/ler/carteiro','Ensaio','','article');
assert.equal(captured.url,short+'carteiro');
const available=await essayPreview(essay.section);
for(const [left,right] of [['*','*'],['_','_'],['<','>'],['(*_<','>_*).']]){
  const whatsapp='Texto '+left+stale+right;
  assert.equal(essayWhatsApp({...essay,whatsapp},available),'Texto '+left+short+'carteiro/?via=wa'+right);
  assert.equal(essayWhatsApp({...essay,whatsapp},{page:'',url:''}),null);
}
for(const whatsapp of [stale+'_', '_'+stale+'_outro_', '<'+stale+'?outro>']){
  assert.equal(essayWhatsApp({...essay,whatsapp},available),whatsapp);
}
for(const old of [stale,stale.replace('www.',''),stale.replace('/#','/?via=wa#'),fallback.page,fallback.page+'?via=wa',short+'carteiro?via=wa']){
  const whatsapp='Meu texto\n('+old+').';
  assert.equal(essayWhatsApp({...essay,whatsapp},available),'Meu texto\n('+short+'carteiro/?via=wa).');
}
for(const whatsapp of ['Sem link',stale+'-outro','Outro https://exemplo.org/',short+'carteiro/?via=wa&g=abc']){
  assert.equal(essayWhatsApp({...essay,whatsapp},available),whatsapp);
}
assert.equal(essay.whatsapp,'Minhas palavras\n'+stale);
const repeated=essayWhatsApp({...essay,whatsapp:stale+'\n('+fallback.page+'). '+stale+'-outra'},available);
assert.equal(repeated,short+'carteiro/?via=wa\n('+short+'carteiro/?via=wa). '+stale+'-outra');
globalThis.fetch=async()=>Response.json({'contraponto/ler/pronto':'ensaio/pronto/'});
const pending=await essayPreview('#contraponto/ler/pendente');
assert.equal(pending.url,'');
assert.equal(essayWhatsApp({...essay,section:'#contraponto/ler/pendente',whatsapp:pending.temporary+'?via=wa'},pending),null);
const readyPreview=await essayPreview('#contraponto/ler/pronto');
assert.equal(readyPreview.url,'https://www.universogryphon.com.br/ensaio/pronto/');
assert.equal(essayWhatsApp({...essay,section:'#contraponto/ler/pronto',whatsapp:short+'ler-87654321'},readyPreview),readyPreview.url+'?via=wa');
await sharePublic(site+'livros?tipo=Livro&outro=abc','Filtro');
assert.equal(captured.url,site+'livros?tipo=Livro&outro=abc');
globalThis.setTimeout=timer;
console.log('Atalhos, prévia desatualizada, filtros e grupo OK');

const gid='dddddddd-dddd-dddd-dddd-dddddddddddd';
const hash=site+'escolhas/'+gid,preview='/extra/grifo-'+gid+'/';
const directPage=new URL(preview,site).href;
let warning;
globalThis.alert=message=>{warning=message};
captured=null;
globalThis.fetch=async()=>new Response('',{status:404});
await sharePublic(hash,'Grifo','','pick',[],456);
assert.match(warning,/preparação/);
assert.equal(captured,null);
globalThis.fetch=async url=>url===preview?new Response('<meta property="og:image" content="'+directPage+'456-0.jpg">'):Response.json({});
await sharePublic(hash,'Grifo','','pick',[],457);
assert.equal(captured,null);
await sharePublic(hash,'Grifo','','pick',[],456);
assert.equal(captured.url,directPage);
assert.equal(groupLink(captured.url,'123456abcdef'),directPage+'?via=wa&g=123456abcdef');

for(const simulate of [async()=>new Response('',{status:503}),async()=>{throw Error('offline')}]){
  globalThis.fetch=simulate;
  captured=null;warning=null;
  await sharePublic(hash,'Grifo','','pick',[],456);
  assert.match(warning,/consultar o link/);
  assert.equal(captured,null);
}
