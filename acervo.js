import {hit,ref,norm,gameName,code,current,deal,group,priceText,lowest,isbnOf,denied,compatible} from './mercado.js?v=ios60';
import {destinations} from './agenda.js?v=ug156';
const esc=v=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const enc=encodeURIComponent;
const day=s=>new Date(s).toLocaleDateString('pt-BR',{timeZone:'UTC'});
const uniq=a=>[...new Set(a)];
const url=(name,href)=>/^https:\/\/[^\s]+$/i.test(href)?`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(name)} ↗</a>`:'';
const search=(label,prefix,query)=>url('Buscar '+label,prefix+enc(query));
const google=(label,q)=>search(label,'https://www.google.com/search?q=',q);
const youtube=(label,q)=>search(label,'https://www.youtube.com/results?search_query=',q);
const box=(title,html)=>html?`<details><summary>${title}</summary><div class="mk-list">${html}</div></details>`:'';
const local='ug-acervo-fav';
let app,works=[],links=[],watches=[],physical=[],store={},media=[],agenda=[],error='',ownerReady=false;
let index=new Map(),videos=new Map(),library=new Map(),versions=new Map(),extras=new Map();
const owner=()=>app?.owner()&&!!app.user();
const favorite=k=>{try{return localStorage.getItem(local+k)==='1'}catch{return false}};
function deviceList(){
  try{return JSON.parse(localStorage.getItem('ug-olho-v1')||'[]').filter(x=>x?.key)}catch{return []}
}
const watching=()=>owner()?watches:deviceList();
let guestCache;
const watch=k=>owner()?watches.find(x=>x.key===k):(guestCache??=new Map(deviceList().map(a=>[a.key,a]))).get(k);
const device=g=>app?.consoleFor(g)||g.console||g.platform;
const devices=g=>{
  const list=app?.devicesOf?.(g);
  return list?.length?list:[device(g)];
};
const valid=x=>x.work?library.has(x.work):(!x.department||x.department==='Games');
export const onShelf=x=>valid(x)&&library.has(code(x))&&!denied(links,code(x),x.url);
export const activePrices=()=>physical.filter(x=>current(x)&&onShelf(x));
const add=(map,k,x)=>{if(!map.has(k))map.set(k,[]);map.get(k).push(x)};
export function catalogGames(games){
  library=new Map(works.map(w=>[w.id,w]));versions=new Map();
  for(const g of games){const k=ref(g);library.set(k,g);for(const console of devices(g))add(versions,k,console)}
}
function rebuild(){
  index=new Map();extras=new Map();
  for(const x of [...(store.games||[]),...physical]){
    if(!current(x,store.checked)||!valid(x)||denied(links,code(x),x.url))continue;
    const row={...x,seen:x.seen||store.checked?.[x.shop],history:x.history||store.history?.[x.id]||[]};
    add(index,code(x),row);
    if(!x.work){
      const base=x.title.split(/\s+[-–—:]\s+(?=DLC\b|expans[aã]o\b|expansion\b|season pass\b|passe de temporada\b)/i)[0];
      if(base!==x.title)add(extras,ref({title:base}),row);
    }
  }
}
function refreshMedia(){
  videos=new Map();
  for(const w of library.values()){
    const n=norm(w.title);
    if(n.length<4)continue;
    const matches=media.filter(x=>x.name.includes(' '+n+' ')&&(w.kind!=='LP'||x.name.includes(norm(w.creator).split(' ').filter(t=>t.length>2)[0]||norm(w.creator))));
    if(matches.length)videos.set(ref(w),matches.slice(0,4));
  }
}
export function marketFeed(items,data){
  if(store!==data){
    store=data;rebuild();refreshPrices();
    if(document.querySelector('#cr-watch')&&!document.querySelector('#cr-watch form :focus'))notify();
  }
  if(items!==marketFeed.last){
    marketFeed.last=items;
    media=items.filter(x=>x.video).map(x=>({...x,name:' '+norm(x.title)+' '})).sort((a,b)=>Number(b.language==='pt')-Number(a.language==='pt'));
    refreshMedia();
  }
}
export function marketAgenda(list){agenda=list}
const offers=w=>(index.get(ref(w))||[]).filter(x=>current(x));
function platformRank(x,target){
  if(Array.isArray(target))return Math.min(...target.map(t=>platformRank(x,t)));
  if(!target||compatible(x,target))return 0;
  return /^PS/.test(target)&&x.platform==='PlayStation'?1:2;
}
export function orderPrices(rows,target){
  return rows.sort((a,b)=>platformRank(a,target)-platformRank(b,target)||
    Number(!!a.member)-Number(!!b.member)||Number(a.currency==='USD')-Number(b.currency==='USD')||a.price-b.price);
}
const targetFor=w=>ref(w).startsWith('game:')?devices(w):'';
const ranked=w=>orderPrices(offers(w),targetFor(w));
export function platformNote(x,target){
  const rank=platformRank(x,target);
  if(!rank)return '';
  if(rank===1)return 'Sem confirmação para '+[target].flat().filter(t=>/^PS/.test(t)).join(' / ');
  return 'Outra plataforma · '+(x.platform||x.shop);
}
export function cheapestVolume(volumes){
  return volumes.map(v=>({...v,offer:ranked(v.work)[0]})).filter(v=>v.offer).sort((a,b)=>a.offer.price-b.offer.price)[0];
}
export function badge(w,prefix='',targets){
  const target=targets?.length?targets:targetFor(w);
  const list=orderPrices(offers(w),target),alert=watch(ref(w));
  const reached=alert&&list.find(x=>hit(alert,x));
  const x=list[0];
  if(!x)return '';
  const details=[platformNote(x,target),x.shop,x.member?'assinante':'',x.condition&&x.condition!=='Novo'?x.condition:''];
  if(deal(x))details.push('−'+Number(x.discount)+'%');
  if(reached===x)details.push('De olho ✓');
  const value=x.price===0?'Grátis':priceText(x.price,x.currency);
  const note=details.filter(Boolean).join(' · ');
  return `<small class="${deal(x)?'mk-sale':'mk-regular'}"><a class="mk-buy" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(w.title)} · ${esc(value)} · ${esc(note)} (abrir loja em nova aba)">${esc(prefix)}<b>${esc(value)}</b> · ${esc(note)} ↗</a></small>`;
}
const filters=['Em promoção','Menor preço registrado','Com vídeos','Favoritos'];
const options=(a,v)=>a.map(x=>`<option${x===v?' selected':''}>${esc(x)}</option>`).join('');
export function marketFilter(id,value){
  return `<select id="${id}" aria-label="Ofertas, vídeos e favoritos"><option value="">Todos os itens</option>${options(['Com preço',...filters,'De olho'],value)}</select>`;
}
export function meets(w,f){
  switch(f){
    case 'Com preço':return offers(w).length>0;
    case filters[0]:return offers(w).some(deal);
    case filters[1]:return offers(w).some(lowest);
    case filters[2]:return !!store.library?.[w.title]?.trailer||videos.has(ref(w))||links.some(l=>l.key===ref(w)&&/trailer|vídeo/i.test(l.label));
    case filters[3]:return favorite(ref(w));
    case 'De olho':return !!watch(ref(w));
    default:return true;
  }
}
const boardInfo={
 'carcassonne':['2 a 5','30 a 45','Leve',822,7],'catan o jogo':['3 a 4','60 a 120','Média',13,10],
 'everdell':['1 a 4','40 a 80','Média',199792,14],'ticket to ride':['2 a 5','30 a 60','Leve',9209,8],
 'wingspan':['1 a 5','40 a 70','Média',266192,10],'gloomhaven':['1 a 4','60 a 120','Alta',174430,12],
 'exploding kittens':['2 a 5','15','Leve',172225,7],'dixit 2 edicao':['3 a 8','30','Leve',39856,8],
 'slay the spire o jogo de tabuleiro':['1 a 4','60 a 120','Alta',338960,12],
 'duna imperium uprising':['1 a 6','60 a 120','Alta',397598,13],
 'a guerra dos tronos board game':['3 a 6','120 a 240','Alta',103343,14]
};
export function tableFacts(title){
  const entry=boardInfo[norm(title)];
  if(!entry)return null;
  const [players,minutes,weight,bgg,age]=entry;
  return {players,minutes,weight,bgg,age};
}
function discovery(w,rows){
  const t=w.title,name=[t,w.creator].filter(Boolean).join(' '),k=ref(w),isbn=isbnOf(w);
  const lp=w.kind==='LP',board=w.kind==='Board game',game=k.startsWith('game:');
  const b=board&&boardInfo[norm(t)],disc=w.link?.match(/discogs\.com\/release\/(\d+)/)?.[1];
  const q=game?t+' jogo '+(device(w)||''):lp?name+' vinil':board?t+' jogo de tabuleiro':isbn||name+' livro';
  const typed=links.filter(l=>l.key===k&&l.label!=='Ocultar');
  let info=typed.map(l=>url(l.label==='Monitorar loja'?'Ver na loja':l.label,l.url)).join('');
  let news='',specific='',used='',newItems='';
  if(game){
    const match=agenda.find(a=>gameName(a.title)===gameName(t));
    const libraryGame=store.library?.[t];
    const d=destinations({...match,title:t,steam:libraryGame?.url},['PS5','Xbox Series','Switch','PC']);
    if(libraryGame?.dlc)info+=url('DLCs e expansões na Steam',libraryGame.dlc);
    if(libraryGame?.trailer)info+=url('Vídeos na Steam',libraryGame.url);
    if(current(libraryGame?.extra||{}))news=box('DLCs e expansões na Steam',prices([libraryGame.extra]));
    if(!typed.some(l=>l.label==='Site oficial'))info+=url('Site oficial',libraryGame?.site)||google('site oficial',t+' game official site');
    if(!typed.some(l=>l.label==='Trailer'))info+=d.links.filter(a=>a.labels[0]==='trailer').map(a=>url(a.search?'Buscar trailer oficial':'Trailer oficial',a.url)).join('');
    newItems+=d.links.filter(a=>a.labels[0]!=='trailer').map(a=>{
      const label=({PS5:'PS Store','Xbox Series':'Xbox',Switch:'Nintendo',PC:'Steam'})[a.labels[0]]||a.labels[0];
      const direct=rows.find(x=>x.shop===label);
      return url((direct||!a.search?'':'Buscar na ')+label,direct?.url||a.url);
    }).join('');
    info+=youtube('análises',t+' jogo análise português')+search('DLCs e expansões','https://store.playstation.com/pt-br/search/',t+' DLC');
    news+=box('DLCs e expansões',prices(extras.get(k)||[]));
  }else if(lp){
    if(disc)specific=url('Discogs · faixas e créditos',w.link)+url('Marketplace · esta prensagem','https://www.discogs.com/sell/release/'+disc);
    else info+=search('faixas e créditos no Discogs','https://www.discogs.com/search/?q=',name);
    info+=google('site do artista',w.creator+' official music')+youtube('entrevistas',w.creator+' entrevista')+youtube('resenhas',name+' resenha')+search('no Deezer','https://www.deezer.com/search/',name);
    used+=search('na Vinil Records','https://vinilrecords.com.br/?post_type=product&s=',t);
    newItems+=search('na iMusic Brasil','https://imusic.com.br/vinyl/search?query=',t)+google('em lojas de discos',q+' novo loja Brasil');
  }else if(board){
    info+=(b?url('BoardGameGeek','https://boardgamegeek.com/boardgame/'+b[3]):search('no BoardGameGeek','https://boardgamegeek.com/geeksearch.php?action=search&objecttype=boardgame&q=',t))
      +google('editora',q+' editora Brasil')+google('manual em português',q+' manual pt-br pdf')+youtube('como jogar',t+' como jogar português')+youtube('partidas',q+' gameplay português')+youtube('análises',q+' review português')+google('expansões',q+' expansões ludopedia');
    newItems+=google('no Compara Jogos','site:comparajogos.com.br/item/ '+t);
    used+=google('na Ludopedia','site:ludopedia.com.br/produto/ '+q+' usado');
  }else{
    if(isbn)specific=search('ISBN no Google Books','https://books.google.com.br/books?q=isbn:',isbn)+search('ISBN no Open Library','https://openlibrary.org/search?isbn=',isbn);
    info+=google('editora',name+' editora '+(isbn||''))+search('no Goodreads','https://www.goodreads.com/search?q=',name)+google('no Skoob','site:skoob.com.br '+name)+youtube('resenhas',name+' resenha');
    if(w.kind!=='Livro')info+=['panini.com.br','editorajbc.com.br','pipocaenanquim.com.br'].map(s=>google('em '+s,'site:'+s+' '+t)).join('');
    used+=search('no Sebo Espaço Literário','https://www.seboespacoliterario.com.br/buscar?q=',t)+search('na Estante Virtual','https://www.estantevirtual.com.br/busca/',isbn||name)+google('no Sebo do Messias','site:sebodomessias.com.br/livro/ '+name);
  }
  newItems+=search('novos no Mercado Livre','https://lista.mercadolivre.com.br/',q+' novo');
  used+=search('usados no Mercado Livre','https://lista.mercadolivre.com.br/',q+' usado');
  const related=(videos.get(k)||[]).map(x=>url(x.source+' · '+x.title,x.url)).join('');
  return (b?`<p>${b[0]} jogadores · ${b[1]} min · Complexidade ${b[2].toLowerCase()}</p>`:'')+
    box(lp?'Esta prensagem':'Esta edição',specific)+box('Sites e vídeos',info+related)+news+
    `<div class="mk-amazon">${search('na Amazon Brasil','https://www.amazon.com.br/s?k=',q)}<small>Consulte o preço e a edição na Amazon.</small></div>`+
    box(lp?'Outras prensagens · novos':'Lojas · novos',newItems)+box('Usados e sebos',used);
}

function prices(rows,k){
  return rows.map(x=>{
    const log=x.history||[];
    const min=log.length>1?Math.min(...log.map(r=>r[1])):null;
    const owned=versions.get(k)?.filter(v=>compatible(x,v))||[];
    return `<div class="mk-price">${url([x.shop,x.platform,priceText(x.price,x.currency),deal(x)?'−'+Number(x.discount)+'%':''].filter(Boolean).join(' · '),x.url)}
      <small>${esc([owned.length?'Seu console · '+uniq(owned).join(', '):'',x.description,x.edition,x.member?'Exige assinatura':'',day(x.seen)].filter(Boolean).join(' · '))}</small>
      ${min!=null?box('Mínimo observado · '+priceText(min,x.currency),log.slice().reverse().map(([d,n])=>`<small>${day(d)} · ${priceText(n,x.currency)}</small>`).join('')):''}
      ${owner()&&k?`<button data-hide-price="${esc(x.url)}">Desvincular oferta</button>`:''}</div>`;
  }).join('');
}
function panelPrices(w){
  const k=ref(w),rows=ranked(w);
  return ['Novo','Usado','Sebo','Estado a confirmar'].map(c=>{
    const a=rows.filter(x=>(x.condition||'Novo')===c);
    return a.length?`<h4>${c==='Novo'?'Novos e digitais':c==='Sebo'?'Sebos':c==='Usado'?'Usados':c}</h4>${prices(a,k)}`:'';
  }).join('')||'<small>Sem preço confirmado agora. Confira as buscas nas lojas.</small>';
}
function watchForm(w,k=ref(w)){
  const a=watch(k);
  return `<details class="mk-watch"><summary>${a?'✓ De olho':'De olho'}${a?.target?' · até '+priceText(a.target):''}</summary>
   <form data-watch-key="${esc(k)}">
    <small>${owner()?'Aviso no site e um e-mail por meta. Salve novamente para reativar.':'Salvo neste navegador. Veja seus avisos em Favoritos → De olho.'} Sem meta, vale qualquer desconto em reais. O preço é do produto, sem calcular frete ou tributos adicionais. Ofertas exclusivas para assinantes ficam de fora.</small>
    <label>Preço máximo em R$<input name="target" inputmode="decimal" placeholder="Qualquer promoção" value="${a?.target?(a.target/100).toFixed(2).replace('.',','):''}"></label>
    ${k.startsWith('game:')?`<label>Plataforma<select name="platform">${options(uniq(['Todos',...(versions.get(k)||[]),'PlayStation','PS4','PS5','Xbox','Switch','Switch 2','PC']),a?.platform||device(w))}</select></label>`:''}
    <label>Condição<select name="condition">${options(['Novo','Usado','Sebo','Todos'],a?.condition)}</select></label>
    <button>${a?'Atualizar alerta':'Acompanhar'}</button>${a?'<button type="button" data-stop>Parar de acompanhar</button>':''}
   </form></details>`;
}
function management(w){
  if(!owner()||w.published===false)return '';
  const k=ref(w);
  return box('Curadoria · revisar links',links.filter(l=>l.key===k).map(l=>`<div>${url(l.label==='Ocultar'?'Oferta ocultada':l.label,l.url)} <button data-unlink="${esc(l.id)}">${l.label==='Ocultar'?'Restaurar':'Remover'}</button></div>`).join('')+
   `<form data-shop-key="${esc(k)}"><label>Adicionar à ficha<select name="label">${options(['Site oficial','Trailer','Vídeo','Loja','Editora','Manual','Créditos','Expansões',...(!w.kind?[]:['Monitorar loja'])])}</select></label>
   <input type="url" name="url" placeholder="https://" aria-label="Endereço público" required>
   <small>Monitoramento de páginas de produto com preço estruturado na Borba Games, Vinil Records e Sebo do Messias. Confira a edição antes de vincular.</small><button>Adicionar link público</button></form>`);
}
export function marketDetail(w){
  const k=ref(w);
  if(!k.startsWith('game:')&&!['LP','Livro','HQ','Mangá','Board game'].includes(w.kind))return '';
  return `<section class="mk" data-market="${esc(k)}"><h3>Onde encontrar</h3>
  <button data-star aria-pressed="${favorite(k)}">${favorite(k)?'★ Nos favoritos':'☆ Favoritar neste aparelho'}</button>
  ${watchForm(w)}<div data-prices>${panelPrices(w)}</div>${discovery(w,ranked(w))}${management(w)}<small role="status"></small></section>`;
}
function refreshPrices(){
  document.querySelectorAll('[data-market] [data-prices]').forEach(el=>{
    const w=library.get(el.closest('[data-market]').dataset.market);
    if(w&&!el.querySelector('details[open]'))el.innerHTML=panelPrices(w);
  });
}
export function favoriteWorks(search=''){
  const norm=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]+/g,' ').trim();
  const fav=[...library.values()].filter(w=>favorite(ref(w))&&norm([w.title,w.creator].join(' ')).includes(norm(search.trim())));
  return fav.length?'<h3>Favoritos do acervo neste aparelho</h3>'+fav.map(w=>`<button data-market="${esc(ref(w))}" data-show-market>${esc(w.title)} ›</button>`).join(''):'';
}
export function watchList(privateView=false){
  const list=watching().map(a=>{
    const w=library.get(a.key);
    const found=w&&ranked(w).find(x=>hit(a,x));
    return {a,w,found};
  }).sort((a,b)=>Number(!!b.found)-Number(!!a.found));

  return `<section class="mk mk-desk"><h2>De olho · ${list.length}</h2><p>${owner()?'Suas metas estão sincronizadas.':'Seus avisos ficam neste navegador.'} ${list.length?'Preços encontrados · '+list.filter(a=>a.found).length:'Abra uma ficha do acervo e toque em De olho para acompanhar.'}</p>${list.map(({a,w,found})=>`<article data-market="${esc(a.key)}"><button data-show-market>${esc(a.title)} ›</button>
    <small>${esc([a.platform,a.condition,a.target?'Até '+priceText(a.target):'Qualquer promoção',a.notified_at?'Aviso solicitado para as 14h':''].filter(Boolean).join(' · '))}</small>
    ${found?url('Preço encontrado · '+priceText(found.price)+' · '+found.shop,found.url):'<small>Nenhuma oferta que atenda à meta agora.</small>'}
    ${watchForm(w||a,a.key)}<small role="status"></small></article>`).join('')}
    ${!privateView?favoriteWorks():''}
    ${error?'<p role="status">'+esc(error)+'</p>':''}</section>`;
}
export const countHits=()=>watching().filter(a=>library.has(a.key)&&offers(library.get(a.key)).some(x=>hit(a,x))).length;
function notify(){
  document.dispatchEvent(new Event('ug-market'));
  const desk=document.querySelector('#cr-watch');
  if(desk&&owner())desk.innerHTML=watchList(true);
}
async function change(table,body,filter=''){
  if(!owner()||!await app.ensureSession()||!owner())throw Error('Entre novamente.');
  return app.api('/rest/v1/'+table+filter,{method:body?'POST':'DELETE',headers:{Prefer:'resolution=merge-duplicates,return=representation'},body:body&&JSON.stringify(body)});
}
async function saveAlert(k,w,form,remove){
  const data=new FormData(form),s=data.get('target').trim().replace(',','.');
  if(!remove&&s&&(!/^\d{1,6}(\.\d{1,2})?$/.test(s)||Number(s)<=0))throw Error('Use um valor como 89,90.');
  const row={key:k,title:w.title,platform:data.get('platform')||'',target:s?Math.round(Number(s)*100):null,condition:data.get('condition'),created_at:new Date().toISOString(),notified_at:null};
  const list=watching().filter(a=>a.key!==k);
  if(!remove)list.push(row);
  if(owner()){
    if(!ownerReady)throw Error('Atualize a página para consultar suas metas.');
    await change('ug_watch',remove?null:row,remove?'?key=eq.'+enc(k):'?on_conflict=key');
    watches=list;
  }else{localStorage.setItem('ug-olho-v1',JSON.stringify(list));guestCache=null}
}
async function action(e){
  const b=e.target.closest(e.type==='submit'?'form[data-watch-key],form[data-shop-key]':'[data-star],[data-stop],[data-show-market],[data-hide-price],[data-unlink]');
  const root=b?.closest('[data-market]');
  if(!root)return;
  e.preventDefault();
  const k=root.dataset.market,w=library.get(k)||watch(k);
  if(!w)return;
  if(b.hasAttribute('data-show-market')){
    if(!library.has(k))return app.toast('Esta ficha não está mais no acervo.');
    return k.startsWith('game:')?app.openGame(w):app.openWork(k);
  }
  const status=root.querySelector('[role="status"]');
  if(root.ariaBusy==='true')return;
  root.ariaBusy='true';
  try{
    let message='Alteração salva.';
    if(b.hasAttribute('data-star')){
      localStorage.setItem(local+k,favorite(k)?'0':'1');
      b.textContent=favorite(k)?'★ Nos favoritos':'☆ Favoritar neste aparelho';
      b.setAttribute('aria-pressed',favorite(k));
    }else if(b.hasAttribute('data-stop')||b.dataset.watchKey){
      const remove=b.hasAttribute('data-stop');
      await saveAlert(k,w,b.closest('form'),remove);
      root.querySelector('.mk-watch').outerHTML=watchForm(w,k);
      message=remove?'Acompanhamento removido.':'Alerta salvo no De olho.';
    }else{
      const id=b.dataset.unlink;
      if(id){
        await change('ug_market_links',null,'?id=eq.'+enc(id));links=links.filter(l=>l.id!==id);
      }else{
        const data=b.dataset.shopKey?new FormData(b):null;
        const href=new URL(b.dataset.hidePrice||data.get('url'));
        if(href.protocol!=='https:'||href.username||href.password)throw Error('Use uma página pública HTTPS.');
        const label=data?.get('label')||'Ocultar';
        if(label==='Monitorar loja'&&(!['www.borbagames.com.br','vinilrecords.com.br','sebodomessias.com.br'].includes(href.host)||href.search||href.hash))throw Error('Use o link direto de uma das três lojas, sem parâmetros.');
        links.push(...await change('ug_market_links',{key:k,label,url:href.href}));
      }
      rebuild();root.outerHTML=marketDetail(w);
    }
    status.textContent=message;
    if(root.closest('#feed'))document.activeElement?.blur();
    notify();
  }catch(err){status.textContent=err.message||'Não foi possível salvar.'}
  finally{root.ariaBusy='false'}
}
let seq=0;
let pricesState='loading';
export function priceSummary(list){
  if(pricesState==='loading')return 'Consultando preços…';
  const n=list.filter(w=>offers(w).length>0).length;
  return pricesState==='error'?'Não foi possível atualizar os preços.':n+' com preço';
}
export async function loadMarket(context,items,request){
  if(!app){
    document.addEventListener('click',action);
    document.addEventListener('submit',action);
    window.addEventListener('storage',e=>{if(!e.key||e.key.startsWith('ug-')){guestCache=null;notify()}});
  }
  app=context;
  const token=++seq,admin=owner();
  if(!admin){watches=[];ownerReady=false}
  works=items.filter(w=>w.published&&w.collected);
  catalogGames(app.games());refreshMedia();rebuild();
  const result=await Promise.allSettled([request('ug_prices?select=item'),request('ug_market_links?select=*'),admin?request('ug_watch?select=*&order=created_at.desc'):[]]);
  if(token!==seq||admin!==owner())return;
  error=result.some(x=>x.status==='rejected')?'Não foi possível atualizar todos os preços e alertas.':'';
  pricesState=result[0].status==='fulfilled'?'done':'error';
  if(result[0].value)physical=result[0].value.map(x=>x.item);
  if(result[1].value)links=result[1].value;
  ownerReady=admin&&!!result[2].value;
  watches=result[2].value||[];
  rebuild();refreshPrices();notify();
}
export function privateMarket(context){
  const area=document.getElementById('cr-watch');
  if(area)area.innerHTML=watchList(true);
  const run=document.getElementById('cr-prices');
  if(run)context.api('/rest/v1/ug_price_runs?select=*').then(([r])=>{
    const counts=group=>Object.entries(r.result?.[group]||{}).map(([name,n])=>esc(name)+' ('+Number(n)+')').join(', ');
    const issues=counts('errors'),unavailable=counts('unavailable'),unconfirmed=counts('unconfirmed');
    run.innerHTML=`<h2>Preços e De olho</h2>${r.finished?`<p>${Date.now()-Date.parse(r.finished)>7200000?'Consulta atrasada':issues.length?'Atenção':'Em dia'} · ${new Date(r.finished).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})} (Brasília)</p>
    <small>${Number.isFinite(r.result?.prices)?r.result.prices+' preços físicos disponíveis':'Contagem de preços indisponível'}${Number.isFinite(r.result?.queries)?' · '+r.result.queries+' consultas neste lote':''} · ${Number(r.result?.sent||0)} avisos enviados</small>
    ${issues?'<p>Falha ao consultar ou enviar · '+issues+'</p>':''}
    ${unavailable?'<p>Sem exemplar · '+unavailable+'</p>':''}
    ${unconfirmed?'<p>Não confirmado · '+unconfirmed+'. A busca não confirmou um exemplar com preço.</p>':''}`:'Aguardando a primeira consulta.'}`;
  }).catch(()=>run.textContent='Registro de preços indisponível.');
}
