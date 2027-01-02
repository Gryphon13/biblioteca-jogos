import {ageTag,refreshAges} from './tempo-capa.js?v=ug171';
import {setupGrifo} from './grifo.js?v=ug174';
import {workChange} from './fichas.js?v=ug167';
let grifo;
import {setupExtra} from './extra.js?v=ug174';
import {instagramArchive,relatedPosts} from './instagram.js?v=ug181';
let igArchive;
import {setupSearch} from './busca.js?v=ug181';
import {trackDialog,protectForm,hasChanges,mayLeave} from './edicao.js?v=ug170';
import {setupCards} from './cartoes.js?v=ug167';
import {setupOrder,prepareDrag,move,handle,orderPanel,orderButton} from './ordem.js?v=ios112';
import {editorialKey,linkIndex,videoOrder,completeLink,suggestArea,pictureFields,editHighlight,homepageItem} from './indicacoes.js?v=ios128';
import {areas} from './editorial.js?v=ios67';
import {selection as highlightsFor,shelf,editChoice,marked,stars,bindPhrase,phraseFields,editor as editShelf} from './mira.js?v=ug182';
import {setupGroups} from './grupos.js?v=ios137';
import {shareButton,pageURL,collectionURL,legacyItem} from './compartilhar.js?v=ug174';
import {matchesTags,choices,selectTags,selectionLink,shareList,selectedIds,clearSelectionLink} from './selecao.js?v=ug174';
import {readingCovers,usableImage,coverEditor,uploadFields,coverItems,coverIssue,coverReview,rememberImage} from './capas.js?v=ios120';
import {destination as streamingTarget} from './assistir.js?v=ios61';
import {shelves,ranges,rearrange,toggleVolumes} from './leituras.js?v=ios115';
import {countHits,marketDetail,priceSummary,cheapestVolume,badge as priceBadge,marketFilter,meets,marketFeed,loadMarket} from './acervo.js?v=ug171';
import {fromInstagram} from './agenda.js?v=ug156';
import {manageConnections,connectList,modeLabel} from './conexoes.js?v=ios57';
let nodes=[],connections=[],connectionError=false;
import {channel,channelCall} from './grifo-em-jogo.js?v=ug173';
import {noDawn} from './nodawn.js?v=ug173';
import {attachVideos,videoById,channelArea} from './videoteca.js?v=ios116';
import {accountSetup,refreshBadge,layout,bindPanel,updateCounts} from './curadoria.js?v=ug171';
import {mountStudio} from './divulgacao.js?v=ug181';
import {label,tintSelect,serviceLabel} from './classificacoes.js?v=ios67';
import {searchArticles,invitationLink,setupColumn,loadColumn,renderColumn,columnCall,leaveColumn,returnToColumn} from './contraponto.js?v=ug174';
import {audiencePanel,bindAudience,privacyControl,trackOpen} from './audiencia.js?v=ug174';
import {gallery} from './midia.js?v=ug159';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const date=d=>new Date(d).toLocaleDateString('pt-BR',{day:'numeric',month:'short',year:'numeric'});
const url=u=>/^https:\/\/[^\s]+$/i.test(u)?esc(u):'';
const art=u=>/^covers\/[\w.-]+\.(jpg|webp|png)$/i.test(u)?u:url(u);
const link=(href,label)=>url(href)?`<a class="ug-link" href="${url(href)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`:'';
const options=(list,chosen)=>list.map(k=>`<option ${k===chosen?'selected':''}>${esc(k)}</option>`).join('');
const channelLink=()=>$('.site-footer .ug-channel').outerHTML;
const heading=(k,t)=>`<div class="ug-head"><span>${esc(k)}</span><h1>${esc(t)}${screen==='games'?'':shareButton(pageURL(screen),t)}</h1></div>`;
const kinds=['Game','Música','Livro','HQ','Mangá','Board game','RPG de mesa','Anime','Filme','Série'];
const collectionTabs={biblioteca:'Jogos',colecoes:'LPs',livros:'Leituras',mesa:'Board games'};
const gameTabs={games:'Indies','games-biblioteca':'Biblioteca',lancamentos:'Agenda',ofertas:'Ofertas'};
const album={id:'lp-10315855',kind:'LP',genres:['Metal progressivo'],creator:'Tool',title:'Lateralus',cover:'covers/lateralus.jpg',rating:4,link:'https://www.discogs.com/release/10315855',editions:['2011 · 2xLP, Album, Ltd, Pic, RE · Zomba · 0614223116013'],description:'Álbum de 2001 · 13 faixas · 1 h 16 min',published:true,collected:true};
const indie={id:'no-dawn',kind:'Indie',title:'No Dawn',creator:'PixelLocus',cover:'covers/no-dawn.webp',link:'https://store.steampowered.com/app/5745740/No_Dawn/',published:true};
const initial={work_id:album.id,quote:'Tool é daquelas bandas em que você descobre algo novo a cada vez que escuta.'};
const fields='id,entry,target,title,kind,alias,message,score,link,cover,created_at,approved_at';
let extra,refreshSearch,app,refreshNews,screen,works=[album,indie],picks=[initial],pins=[],posts=[],offline=false;
let sharedIds=null,genresIn=[],genresOut=[],typesIn=[],typesOut=[];
const selectedTags=()=>[...typesIn,...typesOut,...genresIn,...genresOut].length;
function clearTags(){sharedIds=null;genresIn=[];genresOut=[];typesIn=[];typesOut=[]}
let mkFilter="",mediaType='',viewFilter='',provider='';
const reading=['Livro','HQ','Mangá'];
let draftQuery='',generation=0,category='',listing='',order='recent',query='';
const byId=id=>works.find(w=>w.id===id);
const isAdmin=()=>app.owner()&&!!app.user();
export const gameKey=t=>'game:'+norm(t);
export const titleCount=games=>new Set(games.map(g=>gameKey(g.title))).size;
let groupNotes={};
const groupData=id=>groupNotes[id]||{};
const gameWork=g=>{
  const id=gameKey(g.title),note=groupData(id);
  return {id,title:g.title,kind:'Game',cover:app.coverOf(g),game:g,...note,groupRating:note.rating,rating:note.rating||g.rating};
};
const allGames=()=>app.games().map(gameWork);
function seriesWorks(){
  return shelves(works.filter(w=>w.published&&w.collected&&reading.includes(w.kind))).filter(g=>g.volumes).map(g=>{
    const first=g.volumes[0].work;
    return {id:'series:'+g.key,...groupData('series:'+g.key),title:g.name,kind:first.kind,creator:first.creator,published:true,
      cover:first.cover,volumes:g.volumes,unit:g.unit,genres:[...new Set(g.volumes.flatMap(v=>v.work.genres||[]))],
      description:g.volumes.length+' '+g.unit+' · '+ranges(g.volumes)};
  });
}
const findWork=id=>byId(id)||(id.startsWith('series:')&&seriesWorks().find(w=>w.id===id))||(id.startsWith('game:')?allGames().find(g=>g.id===id):null);
const reviews=id=>posts.filter(p=>p.target===id&&p.entry==='review'&&p.approved_at);
function summary(id){
  const list=reviews(id);
  return {votes:list.length,mean:list.length?list.reduce((v,r)=>v+r.score,0)/list.length:0};
}
function communityScore(id){
  const {votes,mean}=summary(id);
  return votes?`★ ${mean.toLocaleString('pt-BR',{maximumFractionDigits:1})} de 5 · ${votes} ${votes===1?'voto':'votos'}`:'Ainda sem avaliações';
}
async function request(path,method='GET',body,signal){
  if(method!=='GET'&&!await app.ensureSession())throw Error('Entre novamente para continuar.');
  return app.api('/rest/v1/'+path,{method,body:body&&JSON.stringify(body),access:method!=='GET'||isAdmin(),signal});
}
async function getAll(path,deadline){
  const rows=[];
  for(;;){
    const batch=await request(path+'&limit=500&offset='+rows.length,'GET',undefined,deadline?.());
    rows.push(...batch);
    if(batch.length<500)return rows;
  }
}
const snapshot=fetch('referencias.json?v=ios129',{signal:AbortSignal.timeout(4500)}).then(r=>r.ok?r.json():{}).catch(()=>({}));
let references={};
function referenceScore(w,detail=false,raw=false){
  const music=w.kind==='LP',board=w.kind==='Board game';
  if(!music&&!board&&!reading.includes(w.kind))return '';
  const keys=board?[w.id]:music?[w.creator+' | '+w.title]:(w.editions||[]).flatMap(ed=>
    Array.from(ed.matchAll(/\bISBN(?:-1[03])?[: ]+(\d{13}|\d{9}[\dX])\b/gi),m=>m[1]));
  const hit=keys.map(k=>references[k]).find(Boolean);
  if(!Array.isArray(hit)){
    if(raw||!detail||music)return '';
    const lookup=board?'https://boardgamegeek.com/geeksearch.php?action=search&objecttype=boardgame&q=':'https://openlibrary.org/search?q=';
    return '<small>Sem média verificada. '+link(lookup+encodeURIComponent(keys[0]&&!board?keys[0]:w.title),board?'Buscar no BoardGameGeek':'Buscar na Open Library')+'</small>';
  }
  const [id,score,votes,day]=hit;
  if(!(score>0&&score<=(board?10:5)&&(votes===null||Number.isInteger(votes)&&votes>0)))return '';
  const name=board?'BoardGameGeek':music?'MusicBrainz':'Open Library';
  const href=(board?'https://boardgamegeek.com/boardgame/':music?'https://musicbrainz.org/release-group/':'https://openlibrary.org/works/')+encodeURIComponent(id);
  const value=Number(score).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:2});
  if(raw)return {name,href,value,scale:board?10:5,day,votes};
  const count=votes?' · '+votes.toLocaleString('pt-BR')+(votes===1?' voto':' votos'):'';
  return `<a class="ug-reference-score" href="${href}" target="_blank" rel="noopener noreferrer">${name} · ${value}/${board?10:5}${count} ↗</a>`+
    (detail?`<small>Média dos usuários ${music?'para o álbum':board?'para o jogo':'para a obra'} · ${date(day+'T12:00:00')}</small>`:'');
}
let coverDates=new Map();
const readDates=()=>request('rpc/ug_cover_dates').catch(()=>[]);
function applyDates(rows){
  coverDates=new Map((Array.isArray(rows)?rows:[]).map(r=>[r.section+':'+r.item,r.started]));
}
function coverAge(section,id){
  if(!isAdmin()||document.body.classList.contains('ug-public-look'))return '';
  return ageTag(section,coverDates.get(section+':'+id));
}
export async function updateUniverse(){
  const seq=++generation;
  worksLoaded=false;
  extra.load();
  const owner=isAdmin();
  const grifosReady=grifo.load().then(()=>{
    // O acervo público já pode estar disponível mesmo com o Grifo ainda carregando.
    if(generation!==seq||owner!==isAdmin()||!worksLoaded)return;
    if(screen==='inicio')homeChoice();
    if(screen==='escolhas')paint();
    refreshSearch?.();
  });
  loadColumn().finally(()=>{columnReady=true;updateLetter();refreshSearch?.()});
  refreshBadge(app);
  if(!owner){
    coverDates.clear();
    document.querySelectorAll('time.ug-age').forEach(el=>el.remove());
    connections=connections.filter(c=>c.state==='approved');
    works=works.filter(w=>w.published);
    posts=posts.filter(p=>p.approved_at);
    if(['painel','divulgacao'].includes(screen))paint();
  }
  try{
    const data=await Promise.all([getAll('works?select=*&order=title,id'),getAll('picks?select=*&order=picked_at.desc,id'),
      request('pinned_news?select=*&order=pinned_at.desc'),getAll('contributions?select='+fields+'&order=approved_at.desc.nullsfirst,created_at.desc,id'),
      getAll('ug_connections?select='+(owner?'*':'origin,target,relation,state,modality')+'&order=id').catch(()=>null),
      getAll('ug_linkable?select=id,title,kind,creator&kind='+(owner?'in.(Game,Contraponto)':'eq.Contraponto')+'&order=id').catch(()=>null),
      request('ug_mira?select=escolhas,dismissed,extras&id=eq.1').catch(()=>null),
      getAll('ug_editorial_links?select=*&order=date.desc,url').catch(()=>null),snapshot,owner?readDates():[]]);
    references=data[8];
    if(generation!==seq||owner!==isAdmin())return;
    applyDates(data[9]);
    [works,picks,pins,posts]=data;
    linksReady=Array.isArray(data[7]);
    if(linksReady)links=data[7];
    curationReady=Array.isArray(data[6]?.[0]?.escolhas);
    if(curationReady){groupNotes=data[6][0].extras||{};curated=data[6][0].escolhas;dismissed=data[6][0].dismissed||[]}
    pins.sort((a,b)=>(a.display_order??5)-(b.display_order??5)||Date.parse(b.pinned_at)-Date.parse(a.pinned_at)||a.url.localeCompare(b.url));
    nodes=(data[5]||[]).map(n=>({...n,published:true}));
    connectionError=data[4]===null||data[5]===null;connections=data[4]||[];
    offline=false;
  }catch{
    if(generation!==seq)return;
    offline=true;
  }
  if(owner)await grifosReady; // A Curadoria usa a seleção completa para montar a Carta.
  if(generation!==seq||owner!==isAdmin())return;
  worksLoaded=true;refreshSearch?.();
  loadMarket({...app,openWork},works,request);
  app.refreshCounts();
  syncMiraButtons();
  paint();if(screen==='inicio')homeChoice();refreshNews?.();openLinkedWork();
  document.querySelectorAll('[data-cp-links]').forEach(el=>{el.innerHTML=columnLinks(el.dataset.cpLinks)});
  const active=$('#ug-body').dataset.work;
  if(active&&$('#ug-modal').open&&findWork(active)&&!hasChanges($('#ug-body')))openWork(active,false);
  if($('#info').open)$('#info .ug-talk')?.refresh?.();
}
// Uma ficha pode levar a outra obra ou a um formulário no mesmo diálogo.
const trail=[];
function modal(title,html,id=''){
  const dialog=$('#ug-modal'),body=$('#ug-body'),previous=body.dataset.work;
  const refresh=dialog.open&&id&&id===previous;
  const top=refresh?dialog.scrollTop:0;
  if(!dialog.open)trail.length=0;
  else if(previous&&!refresh){
    trail.push({id:previous,top:dialog.scrollTop,focus:document.activeElement,nodes:[...body.childNodes],title:$('#ug-title').textContent});
  }
  if(id)body.dataset.work=id;
  else delete body.dataset.work;
  $('#ug-title').textContent=title;
  body.innerHTML=html;
  if(!dialog.open){dialog.showModal();trackDialog(dialog)}
  else if(!refresh)dialog.querySelector('[data-back]')?.focus({preventScroll:true});
  dialog.scrollTop=top;
}
function returnToWork(){
  const previous=trail.pop();
  if(!previous)return close();
  const body=$('#ug-body');
  body.replaceChildren(...previous.nodes);
  body.dataset.work=previous.id;
  $('#ug-title').textContent=previous.title;
  syncMiraButtons();
  if(previous.focus&&body.contains(previous.focus))previous.focus.focus({preventScroll:true});
  $('#ug-modal').scrollTop=previous.top;
}
function setupBack(){
  const work=$('#ug-modal');
  work.addEventListener('close',()=>{if(!work.open)trail.length=0});
  function addBack(dialog){
    const head=dialog.querySelector('.dialog-head, :scope > header');
    if(!head||head.querySelector('[data-back]'))return;
    const button=document.createElement('button');
    button.type='button';
    button.dataset.back='';
    button.title='Voltar';
    button.setAttribute('aria-label','Voltar');
    button.innerHTML='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg>';
    button.onclick=()=>{
      if(dialog===work)return returnToWork();
      if(dialog.requestClose)dialog.requestClose();
      else if(dialog.matches('.mira-edit'))dialog.querySelector('[data-cancel]').click();
      else dialog.close();
    };
    head.prepend(button);
  }
  for(const dialog of document.querySelectorAll('#ug-modal,#info,#editor-dialog,#triage-dialog'))addBack(dialog);
  document.addEventListener('beforetoggle',e=>{
    if(e.newState!=='open'||!(e.target instanceof HTMLDialogElement))return;
    if(e.target.matches('.mira-edit,.order-panel')||document.querySelector('dialog[open]'))addBack(e.target);
  },true);
  work.querySelector('[aria-label="Fechar"]').addEventListener('click',()=>$('#info').close());
  $('#info [aria-label="Fechar"]').addEventListener('click',close);
}
const close=()=>$('#ug-modal').close();
function formAction(fn,form=$('#ug-body form')){
  form.resetProtection=protectForm(form);
  form.onsubmit=async e=>{
    e.preventDefault();
    const button=form.querySelector('[type=submit]');
    if(button.disabled||form.inert)return;
    button.disabled=true;
    form.inert=true;
    form.setAttribute('aria-busy','true');
    try{await fn(Object.fromEntries(new FormData(form)),form)}
    catch(err){
      if(form.isConnected)form.querySelector(':scope > [role=status]')?.replaceChildren(errorText(err));
      else app.toast(errorText(err));
    }
    finally{button.disabled=false;form.inert=false;form.removeAttribute('aria-busy')}
  };
}
const workConflict='Esta ficha mudou em outra sessão ou foi removida. Copie suas alterações antes de recarregar e confira a versão atual.';
async function patchWork(work,values,initial){
  const patch=workChange(work,values,initial);
  if(!Object.keys(patch.changes).length)return work;
  const result=await request('rpc/ug_update_work','POST',patch);
  if(!result?.ok)throw Error(workConflict);
  // O formulário pode ter fechado enquanto o banco confirmava a alteração.
  // Formulários já abertos ainda precisam da base original para detectar conflito.
  const index=works.indexOf(work);
  if(index!==-1)works[index]={...work,...patch.changes};
  return result;
}
function errorText(err){
  if(err.message===workConflict)return workConflict;
  if(/Capa inválida|Falha no envio da capa/.test(err.message))return 'Confira a foto, o link da imagem ou o ISBN.';
  if(/works_distinct/.test(err.message))return 'Já existe uma ficha para essa obra. Acrescente a edição nela.';
  if(/Limite de envios|Confirme seu e-mail|Entre novamente/.test(err.message))return err.message;
  return 'Não foi possível salvar. Confira os campos, a conexão e a sua conta.';
}
async function saved(message,stay=false,source){
  const dialog=$('#ug-modal'),body=$('#ug-body');
  // Uma resposta antiga não pode fechar a próxima ficha nem liberar o descarte dela.
  if(source&&(!dialog.open||!body.contains(source))){app.toast(message);return}
  source?.resetProtection?.();
  if(stay&&dialog.open){
    if(!body.dataset.work&&trail.length)returnToWork();
    if(body.dataset.work){
      const id=body.dataset.work,top=dialog.scrollTop;
      await updateUniverse();
      if(dialog.open&&body.dataset.work===id){
        const note=document.createElement('p');
        note.setAttribute('role','status');
        note.className='ug-confirmed';
        note.textContent=message;
        const status=body.querySelector('.ug-viewing > [role=status]');
        if(status)status.replaceWith(note);
        else body.prepend(note);
        dialog.scrollTop=top;
      }
      return;
    }
  }
  close();
  if(!stay)$('#info').close();
  await updateUniverse();
  app.toast(message);
}
export function bindNews(fn){refreshNews=fn}
let links=[],linksReady=false;
export const manualLinks=()=>links;
export const pinnedVideos=()=>videoOrder(links);
export function addLinkButton(video,order=true){
  if(!isAdmin())return '';
  return `<div class="ug-actions ug-feed-actions"><button type="button" class="ug-pin" data-add-link="${video?'video':'news'}" ${linksReady?'':'disabled'}>＋ Adicionar por link</button> ${order?orderButton(video?'video':'news'):''}</div>`;
}
function existingLinkFinder(){
  let currentFeed,currentLinks,index;
  return url=>{
    const key=editorialKey(url);
    const pinned=[...pins,...pinnedVideos()].find(x=>editorialKey(x.url)===key);
    if(pinned)return {item:pinned,pinned:true};
    if(currentFeed!==feed||currentLinks!==links){
      currentFeed=feed;currentLinks=links;
      index=linkIndex([...links,...feed]);
    }
    const item=index.get(key);
    return item?{item,pinned:false}:null;
  };
}
async function lookupLink(link,video,signal){
  let meta;
  if(link.youtube){
    const id=new URL(link.url).searchParams.get('v');
    meta=await Promise.race([videoById(id),new Promise(resolve=>setTimeout(resolve,1200))]);
  }
  if(!meta){
    if(signal.aborted||!isAdmin()||!await app.ensureSession()||signal.aborted||!isAdmin())
      return {warning:'Entre novamente para consultar o link.'};
    meta=await app.api('/functions/v1/ug-link-preview',{method:'POST',access:true,
      body:JSON.stringify({url:link.url,video}),signal:AbortSignal.any([signal,AbortSignal.timeout(13000)])})
      .catch(error=>{if(/^(Entre novamente|Consulta restrita|A consulta de links|Não consegui confirmar)/.test(error.message))
        return {warning:error.message};throw error});
  }
  const area=(video&&channelArea(meta.source))||suggestArea(meta,feed,video);
  return {...meta,area};
}
function videoSettings(row){
  return `<label>Categoria<select name="area" required>${options(Object.keys(areas),row.area)}</select></label>${archiveField(row)}`;
}
function archiveField(row){
  return `<label><input type="checkbox" name="archive_video" ${row.archive_video?'checked':''}> Guardar no acervo de vídeos</label>
    <small>O vídeo continua no acervo mesmo depois de sair das novidades e da capa.</small>`;
}
function editVideo(item){
  const row=links.find(v=>v.url===item.url)||item;
  modal('Editar vídeo',`<form class="ug-form"><strong>${esc(row.title)}</strong>${videoSettings(row)}
    <button class="tool" type="submit">Salvar alterações</button><p role="status"></p></form>`);
  formAction(async (data,form)=>{
    const {url,title,source,date,image}=row;
    await request('rpc/ug_save_editorial','POST',{item:{url,title,source,date,image,area:data.area,video:true,archive_video:!!data.archive_video},pin:false});
    await saved('Vídeo atualizado.',false,form);
  });
}
function addLink(video){
  if(!linksReady)return;
  const list=video?pinnedVideos():pins,full=list.length>=4;
  modal(video?'Adicionar vídeo':'Adicionar notícia',`<form class="ug-form">
    <label>Endereço público<input name="url" type="url" required maxlength="1800" placeholder="https://"></label>
    <small aria-live="polite" data-lookup></small>
    <strong data-existing hidden></strong>
    ${pictureFields("frame-tip")}
    <a class="ug-link" data-check-link hidden target="_blank" rel="noopener noreferrer">Conferir link ↗</a>
    <fieldset data-new-link>
    <label>Título<input name="title" required maxlength="500"></label>
    <label>${video?'Canal ou autor':'Fonte'}<input name="source" required maxlength="200"></label>
    <label>Categoria<select name="area" required><option value="">Selecione</option>${options(Object.keys(areas),'')}</select></label>
    <label>Data original (opcional)<input name="date" type="date"></label>
    <small>Sem data, será exibido o dia em que você adicionou o link.</small>
    ${video?archiveField({archive_video:location.hash.includes('arquivo=acervo')}):''}
    <label><input type="checkbox" name="pin"> Fixar também na capa</label>
    ${full?'<small>Ao fixar, escolha qual dos quatro destaques substituir.</small>':''}
    </fieldset>
    <button class="tool" type="submit">Publicar na lista</button><p role="status"></p></form>`);
  const form=$('#ug-body form'),status=form.querySelector('[role=status]');
  form.elements.url.addEventListener('input',()=>{status.textContent=''});
  const validate=completeLink(form,video,(link,signal)=>lookupLink(link,video,signal),existingLinkFinder(),app.uploadCover);
  formAction(async data=>{
    let link,existing,photo;
    try{({link,existing,photo}=validate())}catch{status.textContent='Confira o endereço e a imagem escolhida.';return}
    if(existing)return editMedia(existing.item,true,photo,link.image_frame);
    if(!data.title||!data.source){status.textContent='O conteúdo mudou. Cole o link novamente.';return}
    const pin=!!data.pin;
    const item={url:link.url,image:link.image||null,image_frame:link.image_frame,title:data.title.trim(),source:data.source.trim(),
      area:data.area,archive_video:video&&!!data.archive_video,date:data.date?data.date+'T12:00:00-03:00':null,video};
    if(!item.title||!item.source){status.textContent='Confira o título e a fonte.';return}
    if(pin)return editMedia({...item,manual:true},true,photo);
    if(!confirm(`Publicar na lista “${item.title}”?\n${item.source} · ${item.area}\n${item.url}`))return;
    form.inert=true;
    try{
      if(photo)item.image=await photo();
      await request('rpc/ug_save_editorial','POST',{item,pin});
      await saved('Publicado na lista.',false,form);
    }finally{form.inert=false}
  });
}
const pinItems=new Map();
const mediaRows=key=>key==='video'?pinnedVideos():pins;
const mediaChoices=rows=>rows.map(x=>({id:x.url,...x.annotation}));
const mediaOption=x=>({id:x.url,title:x.annotation?.headline||x.title,kind:x.source,cover:artwork({title:x.title,cover:x.annotation?.image||x.image})});
async function saveMedia(key,expected,items,entry=null){
  if(!isAdmin()||!linksReady)throw Error();
  await request('rpc/ug_set_highlights','POST',{section:key,expected,items,entry});
}
function editMedia(item,fromLink=false,photo=null,frame){
  const key=item.video?'video':'news',id=item.url;
  let shown=mediaRows(key),expected=mediaChoices(shown);
  const saved=expected.find(v=>v.id===id);
  const pinned=shown.find(row=>row.url===id);
  const settings=pinned||links.find(v=>v.url===id)||item;
  let fields;
  const setupHighlight=(dialog,draft)=>{
    const photoEditor=pinned&&!fromLink?editHighlight(dialog,draft,pinned,shown[0]===pinned,app.uploadCover,marked):null;
    if(key!=='video')return photoEditor;
    fields=document.createElement('div');fields.className='ug-form';fields.innerHTML=videoSettings(settings);
    dialog.querySelector('.highlight-fields,.ug-form > strong').after(fields);
    return {dirty:()=>photoEditor?.dirty()||fields.querySelector('select').value!==settings.area||fields.querySelector('input').checked!==!!settings.archive_video,
      valid:()=>!photoEditor||photoEditor.valid(),prepare:()=>photoEditor?photoEditor.prepare():draft};
  };
  const choices=()=>!saved&&shown.length===4?shown.map(mediaOption):[];
  editChoice({id,title:item.title},saved,async(next,replaceId)=>{
    if(next){
      const framing=frame??(!saved?item.image_frame:null);
      if(framing)next.frame=framing;
    }
    if(next&&photo){
      const chosen=await photo();
      if(item.manual)item.image=chosen;
      else if(chosen)next.image=chosen;
      else delete next.image;
    }
    const target=saved?id:replaceId;
    const list=!next?expected.filter(v=>v.id!==id):target?expected.map(v=>v.id===target?next:v):[...expected,next];
    const {url,title,source,date,image,summary,area,manual}=item;
    const entry=key==='video'&&next?{url,title,source,date,image,image_frame:item.image_frame,area:fields.querySelector('select').value,
      archive_video:fields.querySelector('input').checked,video:true,manual:!!manual}:
      saved?null:{url,title,source,date,image,image_frame:item.image_frame,summary,area:area||'Games',video:key==='video',manual:!!manual};
    try{await saveMedia(key,expected,list,entry)}
    catch(err){
      await updateUniverse();
      if(!saved&&!sameChoices(mediaChoices(mediaRows(key)),expected)&&!mediaRows(key).some(x=>x.url===id)){
        shown=mediaRows(key);expected=mediaChoices(shown);return choices();
      }
      throw err;
    }
    if(manual||fromLink)close();
    await updateUniverse();
    app.toast(!next?'Destaque removido da capa.':replaceId?'Destaque substituído.':'Destaque salvo.');
  },choices(),{media:true,setupHighlight,age:url=>coverAge(key,url)});
}
export function newsPin(item,curation=false){
  if(!isAdmin()||!linksReady||!url(item.url))return '';
  const key=item.video?'video':'news',pos=mediaRows(key).findIndex(x=>x.url===item.url);
  pinItems.set(item.url,item);
  return `<div class="ug-video-controls">
    <button class="ug-pin" ${item.video?'data-video-pin':'data-pin'}="${esc(item.url)}">${pos===-1?'Fixar na capa':'Editar destaque'}</button>
    ${pos>=0?`<button class="ug-pin" data-unpin-media="${esc(item.url)}" data-section="${key}">Desafixar</button>`:''}
    ${item.video&&pos<0?`<button class="ug-pin" data-edit-video="${esc(item.url)}">${links.some(v=>v.url===item.url)?'Editar vídeo':'Guardar no acervo'}</button>`:''}
    ${item.video&&pos>0?`<button class="ug-pin" data-video-feature="${esc(item.url)}">Tornar destaque</button>`:curation&&item.video&&pos===0?'<span class="cr-featured">Em destaque</span>':''}</div>`;
}
export const ownerOrder=()=>isAdmin()&&linksReady&&!document.body.classList.contains('ug-public-look');
export function mediaControls(item){
  const note=item.annotation;
  return (note?.phrase?`<q class="editor-quote">${marked(note.phrase,note.mark)}</q>`:'')+
    (ownerOrder()?coverAge(item.video?'video':'news',item.url)+handle(item.title):'');
}
export function pinnedNews(){
  return pins.slice(0,4).map(p=>({...homepageItem(p),categories:[],more:[]}));
}
export function selectNews(recent){
  const used=new Set(),picked=[];
  const topic=x=>x.area||x.source;
  for(const p of [...pins,...recent]){
    const x=recent.find(i=>i.url===p.url)||{...p,more:[]};
    if(picked.some(y=>y.url===x.url||y.more.some(z=>z.url===x.url)||x.more.some(z=>z.url===y.url))||(!p.pinned_at&&used.has(topic(x))))continue;
    picked.push(x);used.add(topic(x));
    if(picked.length===4)break;
  }
  return picked;
}
function orderedRows(key){
  if(key!=='mira')return mediaRows(key).map(mediaOption);
  return highlightsFor(publicPool(),curated,dismissed).map(({work:w})=>({
    id:w.id,title:w.title,cover:artwork(w),automatic:!fixedInMira(w.id)
  }));
}
function openOrder(key){
  if(!isAdmin())return;
  if(!orderedRows(key).length)return app.toast('Ainda não há destaques nesta seção.');
  orderPanel(key,()=>orderedRows(key));
}
function refreshChoices(){
  const root=$('#mira-choices');
  if(!root)return;
  root.innerHTML=currentShelf(false);
  prepareDrag(root);
}
function refreshMira(){
  syncMiraButtons();
  refreshFront();
  if(screen==='indica')paint();
}
async function reorder(key,ids,from,to){
  if(!isAdmin())return;
  const mira=key==='mira',rows=orderedRows(key),before=mira?curated:mediaChoices(mediaRows(key));
  const hidden=dismissed;
  const auto=mira&&(rows[from]?.automatic||rows[to]?.automatic);
  try{
    if(ids.length!==rows.length||ids.some((v,i)=>v!==rows[i].id))throw Error();
    if(mira&&(curated.some(v=>!ids.includes(v.id))||!curationReady))throw Error();
    const removed=!mira&&to<0?mediaRows(key)[from]:null;
    const base=auto?ids.map(id=>before.find(v=>v.id===id)||{id}):before;
    const next=move(base,from,to);
    const write=async(expected,list,excluded)=>{
      if(!mira)return saveMedia(key,expected,list);
      const [latest]=await request('ug_mira?select=escolhas,dismissed,extras&id=eq.1');
      if(!sameChoices(latest?.escolhas,expected))throw Error();
      await saveChoices(list,excluded);
    };
    await write(before,next,mira&&to<0?[...new Set([...hidden,ids[from]])]:hidden);
    const refresh=()=>mira?refreshMira():updateUniverse();
    return async()=>{
      await refresh();
      app.toast(to<0?'Destaque retirado da capa.':auto?'Ordem salva e indicações fixadas.':'Ordem salva.',async()=>{
        try{
          const entry=to<0&&!mira?removed:null;
          if(entry)await saveMedia(key,next,before,{...entry,video:key==='video',area:entry.area||'Games'});
          else await write(next,before,hidden);
          await refresh();
          app.toast('Seleção anterior restaurada.');
        }catch{app.toast('A seleção mudou ou a conexão falhou. Confira a capa.')}
      });
    };
  }catch(err){
    app.toast('Não foi possível salvar a ordem. Confira a seleção atual.');
    throw err;
  }
}
function coverChoices(w,small=false){
  if(w.published&&reading.includes(w.kind))return readingCovers(w,small).map(art).filter(Boolean);
  return [art(w.cover),w.kind==='LP'&&art(w.reference_cover)].filter(Boolean);
}
function artwork(w,lazy=true){
  if(w.volumes)return `<span class="ug-art series-art">${w.volumes.slice(0,3).reverse().map(v=>artwork(v.work,lazy)).join('')}</span>`;
  const [img,...rest]=coverChoices(w,lazy);
  const ref=art(w.reference_cover);
  const queue=rest.map(src=>src.replaceAll('&amp;','&'));
  return `<span class="ug-art ${w.kind==='LP'?'record':reading.includes(w.kind)?'book':''}">${img?`<img src="${img}" alt="" ${lazy?'loading="lazy"':'fetchpriority="high"'} referrerpolicy="no-referrer" data-next="${esc(JSON.stringify(queue))}" data-reference="${ref}">`:''}<span aria-hidden="true" title="${esc(w.title)}">${reading.includes(w.kind)?esc([w.title,w.creator].filter(Boolean).join(' · ')):esc(w.title.slice(0,1))}</span>${ref&&ref===img?'<small class="reference">Referência</small>':''}</span>`;
}
export function latestRadar(){
  return app.api('/rest/v1/rpc/latest_radar',{method:'POST',body:'{}',access:false,signal:AbortSignal.timeout(7500)});
}
let curated=[],dismissed=[],curationReady=false,lastCounts='',retrying=false;
function publicPool(){
  const games=new Map(allGames().map(w=>[w.id,w]));
  return [...works.filter(w=>w.published),...games.values(),...seriesWorks()];
}
function currentShelf(home=true){
  const fixed=isAdmin()&&curationReady&&!document.body.classList.contains('ug-public-look')?new Set(curated.map(v=>v.id)):null;
  return shelf(highlightsFor(publicPool(),curated,dismissed),artwork,home,fixed,coverAge);
}
function publicCounts(){
  if(!worksLoaded||!gamesLoaded||offline||gamesUnavailable)return lastCounts;
  const owned=works.filter(w=>w.published&&w.collected);
  const groups=[['games-biblioteca','Jogos',titleCount(app.games())],
    ['livros','Livros, HQs e mangás',owned.filter(w=>reading.includes(w.kind)).length],
    ['colecoes','LPs',owned.filter(w=>w.kind==='LP').length],['mesa','Jogos de mesa',owned.filter(w=>w.kind==='Board game').length]];
  return lastCounts=`<section class="ug-counts" aria-label="Acervo público">${groups.map(([hash,title,total])=>`<a href="#${hash}"><strong>${total.toLocaleString('pt-BR')}</strong>${title}</a>`).join('')}</section>`;
}
let columnReady=false;
function updateLetter(){
  $('#carta-grifo').hidden=screen!=='inicio'||!worksLoaded||!gamesLoaded||!columnReady;
}
function refreshFront(){
  updateLetter();
  const failure=offline||gamesUnavailable||worksLoaded&&(!curationReady||!linksReady);
  const notice=failure?`<div class="ug-actions" role="status"><span>Não foi possível atualizar toda a capa.</span>
    <button class="tool" data-retry-home ${retrying?'disabled':''}>${retrying?'Atualizando…':'Tentar de novo'}</button></div>`:'';
  $('#ug-front').innerHTML=screen==='inicio'?notice+currentShelf()+publicCounts():'';
  prepareDrag($('#ug-front'));
}
export function homeChoice(){
  extra?.front();
  refreshFront();
  columnCall(screen==='inicio');
  const box=$('#choice');
  if(screen!=='inicio'){box.replaceChildren();return}
  const shortcut=fromInstagram(location.search,document.referrer,navigator.userAgent)
    ? '<a class="agenda-radar" href="#lancamentos/radar"><strong>No radar</strong><span>Ver os lançamentos do No radar <b aria-hidden="true">→</b></span></a>':'';
  const intro=`${shortcut}<p class="ug-intro">O que o Gryphon anda jogando, lendo, ouvindo e assistindo.</p>`;
  const wait=()=>{box.innerHTML=intro+'<div class="ug-hero gn-wait" role="status" aria-busy="true">Carregando Grifo nosso…</div>'};
  if(!grifo?.settled())return wait();
  if(box.querySelector('[data-gn-retrying]'))return;
  function failure(){
    inaugural(box,intro);
    box.querySelector('.ug-hero').classList.add('gn-fallback');
    grifo.retryNotice(box,'Não consegui carregar o destaque. Mostrando o Grifo inaugural.',()=>show(false));
  }
  async function retry(){
    // Manter a reserva de espaço até terminar a segunda tentativa.
    wait();
    const loading=box.querySelector('.gn-wait');
    loading.dataset.gnRetrying='';
    await grifo.load();
    if(loading.isConnected)show(false);
  }
  function show(allowRetry){
    if(grifo.failed())return allowRetry&&grifo.canRetry()?retry():failure();
    const featured=grifo.feature();
    if(!featured)return inaugural(box,intro);
    if(box.querySelector('[data-gn]')?.dataset.stamp===featured.id+':'+featured.revision)return;
    box.innerHTML=intro+grifo.hero(featured,true);
    const el=box.querySelector('[data-gn]');
    el.dataset.stamp=featured.id+':'+featured.revision;
    grifo.hydrate(el,featured,quick=>allowRetry&&quick?retry():failure());
  }
  show(true);
}
function inaugural(box,intro){
  const pick=picks.find(p=>p.work_id===album.id&&byId(p.work_id)?.published)||initial;
  const w=byId(pick.work_id)||album;
  box.innerHTML=`${intro}<section class="ug-hero ${w.kind==='LP'?'vinyl':''}" aria-label="Grifo nosso">
    ${art(w.cover)?`<img class="ug-haze" alt="" referrerpolicy="no-referrer" src="${art(w.cover)}">`:''}
    <div class="ug-copy">
      <div class="ug-overline"><i></i> Grifo nosso</div>
      <h1>${esc(w.title)}</h1><div class="ug-credit">${esc([w.creator,w.kind==='LP'?'Álbum':w.kind].filter(Boolean).join('  ·  '))}</div>
      <blockquote>“${esc(pick.quote)}” <cite>— Gryphon</cite></blockquote>
      <div class="ug-actions"><button class="ug-white" data-work="${w.id}">${w.id===album.id?'Ver ficha e ouvir':'Ver ficha'} <span>↗</span></button><a href="#escolhas">Arquivo de grifos</a>${shareButton(pageURL(pick.id?'escolhas/'+encodeURIComponent(pick.id):'obra/'+encodeURIComponent(w.id)),'Grifo nosso · '+w.title,'','','pick')}</div>
    </div>
    <button class="ug-sleeve" data-work="${w.id}" aria-label="Abrir ${esc(w.title)}">${artwork(w,false)}</button>
  </section>`;
}
function tabs(items){
  return Object.entries(items).map(([k,v])=>`<a href="#${k}" ${screen===k?'aria-current="page"':''}>${v}</a>`).join('');
}
let requestedWork='',worksLoaded=false,gamesLoaded=false,gamesUnavailable=false;
let archiveWait;
function clearLinkedWork(){
  requestedWork='';
  archiveWait?.abort();archiveWait=null;
}
function openArchiveWork(id){
  clearLinkedWork();
  requestedWork=id;openLinkedWork();
  if(!requestedWork)return;
  app.toast('Carregando a ficha…');
  // Só a escolha ainda atual pode abrir uma ficha quando o acervo chegar.
  archiveWait=new AbortController();
  const options={capture:true,signal:archiveWait.signal};
  for(const event of ['focusin','click','input','change','pagehide'])window.addEventListener(event,clearLinkedWork,options);
  window.addEventListener('keydown',e=>{if(e.key==='Escape')clearLinkedWork()},options);
}
export function finishGameLoad(success){
  gamesLoaded=true;refreshSearch?.();
  gamesUnavailable=!success;
  if(screen==='indica'&&curated.some(v=>v.id.startsWith('game:')))paint();
  else refreshChoices();
  refreshFront();
  openLinkedWork();
}
export function openLinkedWork(){
  const archive=screen==='instagram'&&location.hash==='#instagram';
  if(!requestedWork)return;
  if(!archive&&(archiveWait||!location.hash.startsWith('#obra/')))return;
  if(!archive&&!findWork(requestedWork)){
    const original=legacyItem(requestedWork,[...works.filter(w=>w.published),...allGames()],w=>workInvite(w.id,w.title));
    if(original){
      requestedWork=original.id;
      history.replaceState(history.state,'','#obra/'+encodeURIComponent(original.id));
    }
  }
  const w=findWork(requestedWork);
  if(!w||w.published===false){
    const game=requestedWork.startsWith('game:');
    if(!worksLoaded||game&&!gamesLoaded)return;
    clearLinkedWork();
    const failure=offline||(game&&gamesUnavailable);
    modal(failure?'Não foi possível consultar o acervo':'Esta ficha não está mais disponível',
      '<p>'+(failure?'Tente novamente quando a conexão voltar.':'Você pode buscar outra obra nas coleções.')+'</p><a class="ug-link" href="#colecoes">Ir para as coleções →</a>');
    $('#ug-body a').onclick=close;
    return;
  }
  clearLinkedWork();
  if(archive)return openWork(w.id);
  const background=w.kind==='Game'?'games-biblioteca':w.kind==='Indie'?'games':
    w.kind==='Board game'?'mesa':reading.includes(w.kind)?'livros':w.kind==='LP'?'colecoes':'indica';
  if(screen!==background){
    const current=routeUniverse(background);
    document.documentElement.dataset.section=current.section;
    document.querySelectorAll('.topbar a:not(.brand)').forEach(a=>{
      if(a.hash==='#'+current.nav)a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    });
    $('#library').hidden=current.section!=='biblioteca';
  }
  openWork(w.id);
  const sheet=$('#ug-body');
  sheet.dataset.linkedSection=background==='games-biblioteca'?'biblioteca':background;
  sheet.dataset.linkedRoute=location.hash;
  document.dispatchEvent(new Event('ug-public-page'));
}
export function collectionSnapshot(){
  if(['colecoes','livros','mesa','indica'].includes(screen)){
    return {screen,sharedIds,genresIn,genresOut,typesIn,typesOut,mkFilter,mediaType,viewFilter,provider,query};
  }
}
export function routeUniverse(hash,selection,previous){
  clearLinkedWork();
  if(hash.startsWith('obra/')){
    try{requestedWork=decodeURIComponent(hash.slice(5))}catch{}
    hash=requestedWork.startsWith('game:')?'games-biblioteca':'colecoes';
    queueMicrotask(openLinkedWork);
  }
  const portal=['inicio','noticias','analises','favoritos','lancamentos','ofertas'];
  const pages=['instagram','extras','games','games-biblioteca','biblioteca','colecoes','livros','mesa','sobre','contato','escolhas','indica','comunidade','painel','divulgacao'];
  leaveColumn();
  if(hash.startsWith('divulgacao/'))hash='divulgacao';
  // Entre a lista e a pauta, mantenha a busca e os filtros só na Central aberta.
  if(screen==='divulgacao'&&hash==='divulgacao'&&isAdmin()&&$('#ug-studio')){
    $('#ug-studio').dispatchEvent(new Event('studio-route'));
  }else if(['painel','divulgacao'].includes(screen))$('#universe').replaceChildren();
  document.body.classList.toggle('ug-public-look',hash==='inicio'&&isAdmin()&&showVisitor);
  showVisitor=false;
  $('#return-curation')?.remove();
  if(document.body.classList.contains('ug-public-look')){
    const back=document.createElement('a');back.id='return-curation';back.href='#painel/capa';back.className='tool';
    back.textContent='‹ Sair da prévia de visitante';$('#portal').before(back);
  }
  if(hash.startsWith('extras/'))hash='extras';
  if(hash.startsWith('escolhas/'))hash='escolhas';
  if(hash.startsWith('painel/'))hash='painel';
  screen=/^contraponto(?:\/|$)/.test(hash)?'contraponto':[...pages,...portal].includes(hash)?hash:'inicio';
  const isGames=Object.hasOwn(gameTabs,screen);
  const isCollection=Object.hasOwn(collectionTabs,screen);
  const menu=$('#ug-links');
  menu.hidden=!isGames&&!isCollection;
  menu.innerHTML=menu.hidden?'':tabs(isGames?gameTabs:collectionTabs);
  $('#universe').hidden=portal.includes(screen)||['biblioteca','games-biblioteca'].includes(screen);
  clearTags();mkFilter=viewFilter=provider=mediaType=query=category=listing='';
  if(previous&&previous.screen===screen){
    ({sharedIds,genresIn,genresOut,typesIn,typesOut,mkFilter,mediaType,viewFilter,provider,query}=previous);
  }else if(selection&&screen!=='games-biblioteca'){
    const {types,exceptTypes,include,exclude,market,ids,params}=selection;
    sharedIds=ids;
    genresIn=include;genresOut=exclude;
    if(['livros','indica'].includes(screen)){
      if(types.length===1&&!exceptTypes.length)mediaType=types[0];
      else {typesIn=types;typesOut=exceptTypes}
    }
    if(screen==='indica'){
      viewFilter=params.get('status')||'';
      provider=params.get('servico')||'';
    }else mkFilter=market;
  }
  paint();homeChoice();
  return {portal:portal.includes(screen),section:screen==='games-biblioteca'?'biblioteca':screen,nav:screen==='comunidade'?'indica':isGames?'games':isCollection?'colecoes':screen};
}
function row(w,extra='',classification=''){
  const credit=esc(w.creator||(classification?'':w.kind))+extra;
  return `<article class="ug-row mk-entry">${artwork(w)}
    <span><strong>${esc(w.title)}</strong><button class="mk-open" data-work="${esc(w.id)}" aria-label="Abrir ficha de ${esc(w.title)}"></button>${credit?`<small>${credit}</small>`:''}${classification}</span><b aria-hidden="true">›</b></article>`;
}
const hasSynopsis=w=>(reading.includes(w.kind)||w.kind==='Board game')&&!!w.description?.trim();
function collectionRow(w){
  const tags=w.genres||[];
  const visible=prioritize(tags);
  const labels=visible.slice(0,2);
  if(reading.includes(w.kind))labels.unshift(w.kind);
  const rating=w.rating?(w.creator?' · ':'')+'Gryphon ★ '+w.rating+'/5':'';
  const classification=labels.length?labels.map(label).join(' · '):esc(w.kind);
  const preview=hasSynopsis(w)?`<span class="ug-excerpt" aria-hidden="true">${esc(w.description)}</span>`:'';
  return row(w,rating,`<small class="ug-genres">${classification}</small>${referenceScore(w)}${priceBadge(w)}${preview}${miraButton(w.id)}`);
}
const watchStates=['Já assisti','Ainda não assisti','Assistindo','Quero assistir','Interrompi'];
const onScreen=kind=>['Anime','Filme','Série'].includes(kind);
const watchState=w=>w.watch_status||(w.watched?watchStates[0]:'');
const scoreName=w=>w.score_url?.includes('myanimelist.net/')?'MyAnimeList':w.score_url?.includes('crunchyroll.com/')?'Crunchyroll':'IMDb';
function scores(w,detail=false){
  const result=[];
  if(w.rating)result.push(`Gryphon ★ ${w.rating}/5`);
  if(w.external_score&&w.score_url){
    const name=scoreName(w);
    const s=name+' '+Number(w.external_score).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:2})+(name==='Crunchyroll'?'/5':'/10');
    result.push(detail?link(w.score_url,s):s);
  }
  if(!detail&&reviews(w.id).length)result.push('Comunidade '+communityScore(w.id));
  return result.join(' · ');
}
function serviceLinks(w){
  const services=new Set(w.services||[]);
  if(/^https:\/\/(?:www\.)?crunchyroll\.com\/(?:pt-br\/)?series\//i.test(w.link))services.add('Crunchyroll');
  return Array.from(services,name=>{
    const target=streamingTarget(w,name);
    const note=w.id==='imdb-tt0325710'&&name==='Netflix'&&(!w.services_date||w.services_date<='2026-12-21')?' · indisponível na consulta de 21/12/2026':'';
    const action=target.search?'Buscar':'Abrir';
    return `<a class="ug-service-link" href="${url(target.url)}" target="_blank" rel="noopener noreferrer" aria-label="${action} ${esc(w.title)} · ${esc(name)}">${target.search?'Buscar ':''}${serviceLabel(name)}${note} <span aria-hidden="true">↗</span></a>`;
  }).join('<span class="ug-separator" aria-hidden="true"> · </span>');
}
function sameChoices(a,b){
  return a?.length===b.length&&a.every((v,i)=>v.id===b[i].id&&v.rating===b[i].rating&&v.phrase===b[i].phrase&&v.image===b[i].image&&
    JSON.stringify(v.mark)===JSON.stringify(b[i].mark)&&JSON.stringify(v.frame)===JSON.stringify(b[i].frame));
}
async function saveChoices(escolhas,hidden=dismissed,previous=curated){
  if(!isAdmin()||!curationReady)throw Error();
  const excluded=hidden.filter(id=>!escolhas.some(v=>v.id===id));
  // Jogos da biblioteca e pilhas não têm ficha própria em works.
  const notes=[];
  const selection=escolhas.map(item=>{
    const {id,rating}=item,original=groupNotes[id];
    if(item.phrase==null&&rating===undefined)return item;
    const old=previous.find(v=>v.id===id);
    if(old&&sameChoices([item],[old]))return item;
    if(id.startsWith('series:')||id.startsWith('game:')){
      const value={...original};
      if(item.phrase!=null)Object.assign(value,{personal_note:item.phrase,personal_mark:item.mark??null});
      if(rating!==undefined)value.rating=rating;
      notes.push({id,original,value});
      return {id};
    }
    const w=byId(id);
    if(!w?.published||w.personal_note==null)return item;
    notes.push({id,rating,oldrating:w.rating,phrase:item.phrase??w.personal_note,
      mark:item.phrase!=null?item.mark:w.personal_mark??undefined,before:w.personal_note,oldmark:w.personal_mark??undefined});
    return {id:item.id};
  });
  if(notes.length){
    await request('rpc/ug_mira_notes','POST',{previous,selection,excluded,notes});
    for(const {id,phrase,mark,rating,value} of notes){
      if(value)groupNotes[id]=value;
      else Object.assign(byId(id),{personal_note:phrase,personal_mark:mark??null,...(rating===undefined?{}:{rating})});
    }
  }else await request('ug_mira?id=eq.1','PATCH',{escolhas:selection,dismissed:excluded});
  const [rows,dates]=await Promise.all([request('ug_mira?select=escolhas,dismissed,extras&id=eq.1'),readDates()]);
  if(isAdmin())applyDates(dates);
  if(!sameChoices(rows?.[0]?.escolhas,selection))throw Error();
  curated=rows[0].escolhas;dismissed=rows[0].dismissed||[];groupNotes=rows[0].extras||{};
}
const fixedInMira=id=>curated.some(v=>v.id===id);
const choiceLabel=(pinned,inMira,id)=>pinned?'Editar na Mira':inMira?'Fixar na capa':id.startsWith('series:')?'Fixar série na Mira':'Fixar na Mira';
export function miraButton(id,inMira=false){
  if(!isAdmin())return '';
  const pinned=fixedInMira(id);
  return `<button type="button" class="ug-pin" data-mira-pin="${esc(id)}" aria-pressed="${pinned}" ${curationReady?'':'hidden'}>${choiceLabel(pinned,inMira,id)}</button>`;
}
function groupComment(id){
  const {personal_note,personal_mark,rating}=groupData(id);
  const choice=curated.find(v=>v.id===id);
  const text=choice?.phrase??personal_note;
  return `<div data-group-comment="${esc(id)}">${rating?`<strong>Gryphon ★ ${Number(rating)}/5</strong>`:''}${text?`<p class="ug-public-note">${marked(text,choice?.phrase!=null?choice.mark:personal_mark)}</p>`:''}</div>`;
}
function detailMira(id){
  if(!isAdmin())return '';
  const choice=curationReady&&highlightsFor(publicPool(),curated,dismissed).find(x=>x.work.id===id);
  const inline=!!byId(id);
  const action=inline&&fixedInMira(id)?`<button type="button" class="ug-pin" data-remove-choice="${esc(id)}">Desafixar da Mira</button>`:
    choice?`<button type="button" class="ug-pin" data-mira-edit="${esc(id)}">${inline?'Fixar na Mira':'Editar frase e grifo da Mira'}</button>`:miraButton(id);
  return `<div class="ug-detail-mira" data-detail-mira="${esc(id)}">${action}
</div>`;
}
function syncMiraButtons(){
  for(const box of document.querySelectorAll('dialog[open] [data-group-comment]'))box.outerHTML=groupComment(box.dataset.groupComment);
  for(const box of document.querySelectorAll('dialog[open] [data-detail-mira]'))box.outerHTML=detailMira(box.dataset.detailMira);
  for(const b of document.querySelectorAll('[data-mira-pin]')){
    const pinned=fixedInMira(b.dataset.miraPin);
    b.hidden=!isAdmin()||!curationReady;
    b.textContent=choiceLabel(pinned,b.closest('.ug-pick-row'),b.dataset.miraPin);
    b.setAttribute('aria-pressed',String(pinned));
  }
}
function replacementOptions(list){
  if(list.length<5)return [];
  return list.map(({id})=>{
    const w=findWork(id);
    if(!w?.published&&!w?.game)return {id,title:'Ficha indisponível',kind:'Mira',cover:''};
    return {id,title:w.title,kind:w.kind,cover:artwork(w)};
  });
}
function openChoice(button){
  const fromShelf=button.hasAttribute('data-mira-edit');
  const id=button.dataset.miraEdit||button.dataset.miraPin;
  if(!isAdmin()||!curationReady)return;
  const work=findWork(id);
  if(!work?.published&&!work?.game)return;
  let displayed=curated;
  const saved=displayed.find(v=>v.id===id);
  editChoice(work,saved,async (next,replaceId)=>{
    const rows=await request('ug_mira?select=escolhas,dismissed,extras&id=eq.1');
    const current=rows?.[0]?.escolhas;
    if(!current)throw Error();
    const existing=current.filter(v=>v.id===id);
    if(!sameChoices(existing,next?[next]:[])){
      if(!sameChoices(existing,saved?[saved]:[]))throw Error();
      if(!saved&&(replaceId||current.length>=5)&&!sameChoices(current,displayed)){
        displayed=current;
        if(current.length>=5&&isAdmin()){
          const dates=await readDates();
          if(isAdmin()&&dates?.length)applyDates(dates);
        }
        return replacementOptions(current);
      }
      const target=saved?id:replaceId;
      const list=!next?current.filter(v=>v.id!==id):target?current.map(v=>v.id===target?next:v):[...current,next];
      if(list.length>5||next&&!list.some(v=>v.id===id))throw Error();
      await saveChoices(list,rows[0].dismissed||[],current);
    }else curated=current;
    const anchor=button.closest('.ug-pick-row');
    const top=anchor?.getBoundingClientRect().top;
    const left=button.closest('.mira-list')?.scrollLeft;
    syncMiraButtons();
    const viewing=$('#ug-modal[open] .ug-viewing');
    if(viewing&&$('#ug-body').dataset.work===id){
      const comment=viewing.querySelector('.ug-comment');
      if(next?.rating!==undefined)viewing.elements.rating.value=String(next.rating??'');
      viewing.note={};
      bindPhrase(comment,viewing.note,work,comment.querySelector('[role=status]'));
      viewing.resetProtection?.();
    }
    if(screen==='indica'){
      if(next?.rating!==undefined||replaceId||!next&&!work.recommended)paint();
      else refreshChoices();
    }
    if(next?.rating!==undefined&&['livros','colecoes','mesa'].includes(screen))paint();
    if(anchor?.isConnected)window.scrollBy(0,anchor.getBoundingClientRect().top-top);
    if(screen==='inicio')refreshFront();
    if(fromShelf&&left!=null){
      const rail=$('.mira-list');
      const edit=rail&&[...rail.querySelectorAll('[data-mira-edit]')].find(b=>b.dataset.miraEdit===id);
      if(rail)rail.scrollLeft=left||0;
      if(edit&&!saved)edit.closest('[data-place]').scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    }
    app.toast(!next?'Desafixado. As vagas livres usam as recomendações automáticas.':
      replaceId?'Indicação substituída na Mira.':saved?'Indicação atualizada.':`Fixado na Mira · ${curated.length} de 5`);
  },saved?[]:replacementOptions(displayed),{fromShelf,age:itemId=>coverAge('mira',itemId)});
}
function recommendation(w){
  const genres=w.genres||[];
  const tags=prioritize(genres).slice(0,2);
  const state=watchState(w);
  const year=w.creator?.match(/^\d{4}\b/)?.[0];
  const line=[label(w.kind),year,...tags.map(label)].filter(Boolean);
  if(!year&&w.creator)line.push(esc(w.creator));
  const stats=[state&&label(state),scores(w)].filter(Boolean).join(' · ');
  const service=onScreen(w.kind)?serviceLinks(w):'';
  return `<article class="ug-row ug-pick-row">
    <button class="ug-open-pick" data-work="${esc(w.id)}">
      ${artwork(w)}
      <span class="ug-rec-copy"><strong>${esc(w.title)}</strong>
      <small class="ug-genres">${line.join(' · ')}</small>
      ${w.description?`<span class="ug-synopsis">${esc(w.description)}</span>`:''}
      ${stats?`<small>${stats}</small>`:''}
      ${onScreen(w.kind)&&!service?'<small class="ug-platform">Onde assistir ›</small>':''}</span>
    </button>
    ${service?`<small class="ug-platform">${service}</small>`:''}
    ${miraButton(w.id,true)}</article>`;
}
function streaming(w){
  const search='https://www.justwatch.com/br/busca?q='+encodeURIComponent(w.title.startsWith('Samurai X:')?'Rurouni Kenshin':w.title);
  const catalog=w.watch_url||search;
  const services=serviceLinks(w)||'Sem oferta confirmada para esta versão no Brasil.';
  const updated=w.services_date?`<small>Consulta em ${date(w.services_date+'T12:00:00')}. O catálogo pode mudar.</small>`:'';
  return `<section class="ug-watch"><h3>Onde assistir · Brasil</h3><p>${services}</p>
    <div class="ug-actions">
    ${link(catalog,w.watch_url?'Ver opções no JustWatch':'Buscar no JustWatch')}</div>${updated}</section>`;
}
function viewingFields(w){
  return `<label data-screen>Minha classificação<select name="watch_status"><option value="">Sem classificação</option>${options(watchStates,watchState(w))}</select></label>
    ${stars(w.rating)}
    <div class="ug-comment">${phraseFields}
      <small>O mesmo comentário aparece na ficha e na Mira quando a obra está em destaque.</small>
      <p role="status"></p></div>`;
}
function bindViewing(w,form=$('#ug-body form')){
  const {kind,watch_status:state}=form.elements;
  const comment=form.querySelector('.ug-comment');
  form.note={};
  bindPhrase(comment,form.note,w,comment.querySelector('[role=status]'));
  const update=()=>{
    form.querySelectorAll('[data-screen]').forEach(el=>el.hidden=!onScreen(kind?.value||w.kind));
    tintSelect(state);
  };
  form.querySelector('[data-unrate]').onclick=()=>{form.querySelectorAll('[name=rating]').forEach(el=>el.checked=false)};
  if(kind)kind.onchange=update;
  state.onchange=update;
  update();
}
function viewingData(data,kind,form=$('#ug-body form')){
  const status=onScreen(kind)&&data.watch_status||null;
  return {rating:Number(data.rating)||null,watched:status===watchStates[0],watch_status:status,
    personal_note:data.personal_note,personal_mark:form.note.mark??null};
}
function prioritize(tags){
  return [...tags.filter(g=>genresIn.includes(g)),...tags.filter(g=>!genresIn.includes(g))];
}
function sourceWorks(){
  if(screen==='indica'){
    const list=works.filter(w=>w.published&&(w.recommended||fixedInMira(w.id)));
    list.push(...seriesWorks().filter(w=>fixedInMira(w.id)));
    const wanted=new Set(curated.map(v=>v.id).filter(id=>id.startsWith('game:')));
    if(wanted.size){
      for(const game of app.games()){
        if(wanted.delete(gameKey(game.title)))list.push(gameWork(game));
        if(!wanted.size)break;
      }
    }
    return list;
  }
  const group=screen==='mesa'?['Board game']:screen==='livros'?reading:['LP'];
  return works.filter(w=>w.collected&&w.published&&group.includes(w.kind));
}
function collection(){
  return sourceWorks().filter(w=>(!mediaType||w.kind===mediaType)&&matchesTags([w.kind],typesIn,typesOut));
}
function tagGroups(){
  const items=sourceWorks(),types=[...new Set(items.map(w=>w.kind))].sort();
  const genres=[...new Set(items.flatMap(w=>w.genres||[]))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  return [...(types.length>1||mediaType||typesIn.length||typesOut.length?[{name:'Tipos',values:types,include:mediaType?[mediaType]:typesIn,exclude:typesOut}]:[]),
    {name:screen==='mesa'?'Mecânicas':'Gêneros',values:genres,include:genresIn,exclude:genresOut}];
}
function selectedRows(groups=tagGroups()){
  const needle=norm(query),[types,genres]=[groups.length===2?groups[0]:null,groups.at(-1)];
  return sourceWorks().filter(w=>(!sharedIds||sharedIds.has(w.id))&&(!types||matchesTags([w.kind],types.include,types.exclude))&&
    matchesTags(w.genres||[],genres.include,genres.exclude)&&meets(w,mkFilter)&&
    (!viewFilter||(watchState(w)||'Sem classificação')===viewFilter)&&(!provider||w.services?.includes(provider))&&
    norm([w.title,w.creator,...(w.services||[]),...(w.genres||[]),...(w.editions||[])].join(' ')).includes(needle));
}
function tagSummary(){
  return (sharedIds?'Seleção compartilhada':'')+[...typesIn,...genresIn].map(v=>' + '+v).join('')+[...typesOut,...genresOut].map(v=>' − '+v).join('');
}
function serviceOptions(){
  const names=[...new Set(collection().flatMap(w=>w.services||[]))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  if(provider&&names.length&&!names.includes(provider))provider='';
  return '<option value="">Onde assistir</option>'+options(names,provider);
}
const opened=new Set();
function readingRows(list){
  return shelves(list).map((g,i)=>{
    if(g.work)return collectionRow(g.work);
    const a=g.volumes,first=a[0].work,lowest=cheapestVolume(a),expanded=opened.has(g.key);
    const covers=a.slice(0,3).reverse().map(v=>artwork(v.work)).join('');
    return `<article class="ug-row mk-entry book-stack" data-series="${esc(g.key)}">
      <span class="book-fan" aria-hidden="true">${covers}</span>
      <span><strong>${esc(g.name)}</strong>
        <button class="mk-open" aria-expanded="${expanded}" aria-controls="volumes-${i}" aria-label="${esc(g.name)} · ${a.length} ${g.unit}"></button>
        <small class="ug-genres">${label(first.kind)} · ${a.length} ${g.unit} · ${ranges(a)}</small>
        ${groupData('series:'+g.key).rating?`<small>Gryphon ★ ${groupData('series:'+g.key).rating}/5</small>`:''}
        ${miraButton('series:'+g.key)}
        ${lowest?priceBadge(lowest.work,(g.unit==='boxes'?'Box ':'Vol. ')+lowest.number+' · '):''}
      </span><span class="stack-chevron" aria-hidden="true">⌄</span>
    </article><div class="book-volumes ug-rows" id="volumes-${i}" ${expanded?'':'hidden'}>
      ${a.map(v=>collectionRow(v.work)).join('')}
      <button class="ug-direct" data-fold>Recolher ${g.unit} ↑</button>
    </div>`;
  }).join('');
}
function readingTypes(){
  if(screen==='indica')return choices([['','Tudo'],...[...new Set(sourceWorks().map(w=>w.kind))].sort().map(v=>[v,v])],selectedType(),'data-reading','Tipo de indicação');

  return `<div class="reading-types" role="group" aria-label="Tipo de leitura">${['',...reading].map((kind,i)=>
    `<button data-reading="${kind}" aria-pressed="${kind===selectedType()}">${['Todos','Livros','HQs','Mangás'][i]}</button>`).join('')}</div>`;
}
function selectedType(){return typesIn.length||typesOut.length?null:mediaType}
function filtered(){return sharedIds||mkFilter||query||selectedTags()||mediaType||viewFilter||provider}
function collectionFilters(){
  return `<div class="ug-collection-tools">
    ${isAdmin()&&screen!=='indica'?orderButton('mira'):''}
    ${['livros','indica'].includes(screen)?readingTypes():''}
    ${screen==='indica'?'':marketFilter('ug-market',mkFilter)}
    <button class="tool" id="ug-combine">${screen==='mesa'?'Mecânicas':screen==='colecoes'?'Gêneros':'Combinar filtros'} <span></span>⌄</button>
    ${screen==='indica'?`<select id="ug-state" aria-label="Classificação do Gryphon"><option value="">Todos os status</option>${options([...watchStates,'Sem classificação'],viewFilter)}</select>
    <select id="ug-service" aria-label="Onde assistir no Brasil">${serviceOptions()}</select>`:''}
    ${isAdmin()?'<button class="tool ug-share-list">Compartilhar lista ↗</button>':''}
    <button class="ug-direct" id="ug-clear" ${filtered()?'':'hidden'}>Limpar filtros</button>
    <small class="ug-selected" ${selectedTags()?'':'hidden'}>${esc(tagSummary())}</small></div>`;
}
function entries(){
  const list=selectedRows();
  if(!list.length&&filtered())return '<p role="status">Nenhuma obra encontrada com esses filtros.</p>';
  if(screen==='livros'&&list.length)return `<small class="reading-count" role="status">${list.length} ${list.length===1?'item':'itens'} · ${priceSummary(list)}</small>`+readingRows(list);
  if(screen==='indica')return `<p role="status">${list.length} ${list.length===1?'indicação':'indicações'}</p>`+list.map(recommendation).join('');
  return list.length?`<small class="reading-count" role="status">${list.length} ${list.length===1?'item':'itens'} · ${priceSummary(list)}</small>`+list.map(collectionRow).join(''):`<p>${query?'Nenhuma obra encontrada.':'A coleção está em organização. As fichas aparecem aqui conforme forem confirmadas pelo Gryphon.'}</p><a class="ug-link" href="#comunidade">Indicar uma obra →</a>`;
}
function renderContact(root){
  if(root.querySelector('#ug-contact'))return;
  root.innerHTML=`<section id="ug-contact">
    ${heading('Contato','Fale com o Gryphon')}
    <p>Quer sugerir uma pauta, mostrar seu projeto ou avisar que alguma coisa por aqui não funciona? Escreva pra mim.</p>
    <form class="ug-form" method="post">
      <label>Nome ou apelido (opcional)<input name="name" autocomplete="name" maxlength="70"></label>
      <label>Seu e-mail para resposta<input name="email" type="email" autocomplete="email" maxlength="254" required></label>
      <input hidden type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <label>Mensagem<textarea name="message" required minlength="10" maxlength="2500" rows="5" placeholder="De 10 a 2.500 caracteres"></textarea></label>
      <small>Sua mensagem vai por e-mail diretamente para o Universo Gryphon. O envio é privado, via Brevo. Usamos contadores temporários para limitar spam.</small>
      ${submit('Enviar mensagem')}
    </form></section>`;
  const form=root.querySelector('#ug-contact form');
  form.onsubmit=async event=>{
    event.preventDefault();
    const status=form.querySelector('[role=status]'),button=form.querySelector('button');
    if(button.disabled)return;
    const data=Object.fromEntries(new FormData(form));
    if(data.message.trim().length<10){status.textContent='Escreva pelo menos 10 caracteres na mensagem.';return}
    button.disabled=true;
    status.textContent='Enviando…';
    try{
      const config=window.APP_CONFIG;
      const response=await fetch(config.supabaseUrl+'/functions/v1/ug-contato',{
        method:'POST',referrerPolicy:'no-referrer',headers:{apikey:config.publishableKey,'Content-Type':'application/json'},
        body:JSON.stringify(data),signal:AbortSignal.timeout(25000)
      });
      if(response.status===429){status.textContent='Limite de mensagens atingido. Tente novamente mais tarde.';return}
      if(response.status===400){status.textContent='Confira o endereço de e-mail e o tamanho da mensagem.';return}
      if(!response.ok)throw Error();
      form.reset();
      status.textContent='Mensagem enviada. Obrigado por escrever!';
    }catch{
      status.textContent='Não foi possível confirmar o envio. Seu texto continua aqui. Tente novamente mais tarde.';
    }finally{button.disabled=false}
  };
}
function paint(){
  if(!screen||$('#universe').hidden)return;
  const root=$('#universe');
  if(screen==='painel'&&isAdmin()&&location.hash==='#painel/mira'&&root.querySelector('#cr-mira')&&hasChanges(root))return;
  if(screen==='painel'&&isAdmin()&&location.hash.startsWith('#painel/carta')&&root.querySelector('#cr-carta form'))return;
  if(screen==='painel'&&isAdmin()&&location.hash.startsWith('#painel/links')&&root.querySelector('#ng-form'))return;
  if(screen==='divulgacao'&&isAdmin()){
    if(!root.querySelector('#ug-studio'))mountStudio(root,{igArchive,indexWorks:()=>connectionWorks().filter(w=>w.published),grifo,extra,getAll,modal,close,legacy:()=>picks.filter(p=>byId(p.work_id)?.published).map(p=>({id:p.id,title:byId(p.work_id).title,date:p.picked_at})),convertGrifo:grifo.convert,app,isAdmin,request,esc,related:id=>connectList(id,connections,connectionWorks()),works:()=>works.filter(w=>w.published),storyWorks:()=>isAdmin()?works:[],games:allGames,reference:w=>referenceScore(w,false,true)});
    return;
  }
  if(screen==='instagram')return igArchive.render(root,openArchiveWork);
  if(screen==='extras')return extra.archive();
  if(screen==='contato')return renderContact(root);
  if(screen==='contraponto'){renderColumn();return}
  let html='';
  if(screen==='games'){
    html=channelCall()+heading('Games','Independentes')+works.filter(w=>w.kind==='Indie'&&w.published).map(w=>`<article class="ug-indie">
      ${w.id===indie.id?gallery():artwork(w,false)}<div><span class="ug-overline">${esc(w.creator)}</span><h2>${esc(w.title)}</h2>
      <p>${esc(w.description)}</p>${w.id==='no-dawn'?'<p>Gratuito para jogar · Em desenvolvimento para Windows, macOS, Linux, iOS e Android.</p>':''}
      <div class="ug-actions">${link(w.link,w.id===indie.id?'Beta aberta na Steam':'Lista de desejos na Steam')}${w.id===indie.id?link('https://nodawntcg.com/pt-br','Site oficial'):''}<button class="tool" data-work="${w.id}">Ver ficha</button>${shareButton(pageURL(w.id===indie.id?'games':'obra/'+encodeURIComponent(w.id)),w.title,'Compartilhar')}</div></div></article>${w.id===indie.id?noDawn():''}`).join('');
  }else if(screen==='sobre'){
    html=`<article class="ug-prose">${heading('Sobre o projeto','Universo Gryphon')}<p>Criei o Universo Gryphon para organizar meu acervo, reunir o que acompanho e compartilhar boas descobertas.</p>
      <p>Tudo começou com minha biblioteca de jogos. Aos poucos, o espaço ganhou notícias, vídeos e uma agenda de lançamentos. Agora também tem lugar para um disco que voltei a ouvir, um livro que quero recomendar ou um jogo de mesa que vale reunir os amigos para jogar.</p>
      <p>Quando uma coisa me chama a atenção, eu grifo. Às vezes é uma frase. Às vezes é um disco inteiro.</p><p>Se alguma dessas descobertas render uma boa leitura, uma partida ou uma conversa, o site já cumpriu seu papel.</p><p>— Gryphon</p>${invitationLink}
      <p>${esc(channel.intro)}</p>
      <div class="ug-social">${$('.site-footer .ug-instagram').outerHTML}${channelLink()}</div><p><a class="ug-link" href="#contato">Fale com o Gryphon →</a></p>
      <a class="ug-link" href="#comunidade">Compartilhe uma descoberta →</a>
      <details><summary>Privacidade e acessos</summary>
        <h3>Carta do Grifo</h3>
        <p>O Universo Gryphon usa a Brevo para enviar a confirmação e a Carta gratuita, sem frequência fixa. A lista é independente do Substack. O endereço da inscrição fica na Brevo, que processa os envios. No banco da Carta guardamos identificadores de controle, as datas do pedido e da confirmação e os códigos de confirmação e cancelamento. O link de confirmação contém o endereço cifrado. Não incluímos a lista no backup do acervo. O pedido expira em 48 horas e a limpeza é diária. A inscrição confirmada dura até você clicar em “Cancelar inscrição” no rodapé de qualquer edição. O clique retira você da lista da Carta na Brevo e remove o registro da inscrição no site. O cancelamento não apaga registros de entrega da Brevo nem afeta outras listas.</p>
        <p>Para limitar abusos, guardamos um identificador da rede por 24 horas, com limpeza diária. Por até 90 dias após a semana da edição, mantemos o identificador interno da inscrição e o estado do envio para evitar repetições. O histórico editorial e as contagens gerais não incluem o endereço.</p>
        <h3>Acessos</h3>
        <p>Contamos visitas por horário, origem, país e idioma preferido do navegador, quando disponíveis. Para o idioma, registramos apenas a língua principal, sem a região ou a lista de preferências. Também contamos páginas vistas, aberturas de textos e fichas, estimativas de leitura pelo tempo visível e avanço nos ensaios e no Grifo Extra, cliques no convite para o Substack, cliques nos links do No Dawn e ações de compartilhamento por título público. Os links de divulgação e os compartilhados por leitores usam marcas distintas para contar as visitas de cada origem. Para medir divulgações no WhatsApp, o link pode conter um código de campanha associado a um grupo na curadoria. Não temos acesso a conversas, contatos ou participantes. No Grifo Extra, contamos também a origem das aberturas e das leituras por texto. Os totais diários não incluem nomes, IPs, buscas ou identificadores pessoais. A aba guarda a hora do último acesso para contar uma nova visita depois de 30 minutos de inatividade.</p>
        <label><input type="checkbox" id="ug-opt-out"> Excluir minhas visitas ao Universo Gryphon neste navegador${document.documentElement.dataset.temporaryStorage?" (automático enquanto o armazenamento estiver bloqueado)":""}</label>
        <p>Essa opção não impede a contagem de cliques nos atalhos de nogrifo.com.br. Também respeitamos os sinais de privacidade do navegador, como Não Rastrear e GPC.</p>
      </details></article>`;
  }else if(screen==='escolhas'){
    const published=picks.filter(p=>byId(p.work_id)?.published);
    const first=grifo.settled()&&!grifo.failed()&&!grifo.all().length&&published.length===1;
    html=heading('Arquivo','Grifo nosso')+published.map((p,i)=>`<article class="ug-archive" data-grifo="${esc(p.id)}" tabindex="-1">${row(byId(p.work_id),(i?'':' · Grifo inaugural')+(p.picked_at?' · '+date(p.picked_at):''))}<p>“${esc(p.quote)}”${p.id?shareButton(pageURL('escolhas/'+encodeURIComponent(p.id)),'Grifo nosso · '+byId(p.work_id).title,'','','pick'):''}</p></article>`).join('')+(first?'<p>Este é o primeiro grifo do arquivo.</p>':'');
  }else if(screen==='comunidade'||screen==='indica'){
    const nav=`<div role="navigation" class="ug-subnav" aria-label="Indicações">${tabs({indica:'Minha lista',comunidade:'Da comunidade',escolhas:'Arquivo de grifos'})}</div>`;
    html=nav+(screen==='comunidade'?community():`<div class="ug-between">${heading('Seleção pessoal','Na mira do Grifo')}
      <button id="mira-filter" class="tool" aria-controls="mira-options" aria-expanded="${!!history.state?.miraFilters}">Buscar e filtrar</button></div>
      <div id="mira-choices" ${filtered()?'hidden':''}>${currentShelf(false)}</div>
      <div id="mira-options"><div class="ug-between"><input class="ug-search" aria-label="Buscar indicação"  placeholder="Buscar indicação" type="search" value="${esc(query)}"></div>
      <p>Tem coisa aqui que eu veria de novo hoje. E tem coisa que ainda não consegui ver nem a primeira vez. Se está na lista, por algum motivo me chamou a atenção.</p>
      ${isAdmin()?'<button class="tool" data-edit-work="">Adicionar indicação</button> '+orderButton('mira'):''}
      ${collectionFilters()}</div><div class="ug-rows ug-recs">${entries()}</div>`);
  }
  else if(['painel','divulgacao'].includes(screen))html=app.checkingSession()?
    '<p role="status">Conferindo sua sessão…</p>':isAdmin()?panel():'<button class="tool" data-login>Entrar para acessar a curadoria</button>';
  else{
    html=`<div class="ug-between">${heading('Coleções',collectionTabs[screen])}
      <input class="ug-search" aria-label="Buscar na coleção" placeholder="Buscar na coleção" type="search" value="${esc(query)}"></div>
      ${collectionFilters()}<div class="ug-rows${screen==='livros'?' reading-list':''}">${entries()}</div>`;
  }
  root.innerHTML=(offline?'<p role="status">Sem conexão com o acervo. Alguns itens podem estar indisponíveis.</p>':'')+html;
  if(screen==='indica')prepareDrag(root);
  if(screen==='escolhas')grifo.archive(root);
  if(screen==='escolhas'&&location.hash.startsWith('#escolhas/')){
    let pickId=location.hash.slice('#escolhas/'.length);
    try{pickId=decodeURIComponent(pickId)}catch{}
    if(!picks.some(p=>p.id===pickId)){
      const match=legacyItem(pickId,picks.filter(p=>byId(p.work_id)?.published),p=>'Grifo nosso · '+byId(p.work_id).title);
      if(match){
        pickId=match.id;
        history.replaceState(history.state,'','#escolhas/'+encodeURIComponent(pickId));
      }
    }
    const entry=[...root.querySelectorAll('[data-grifo]')].find(el=>el.dataset.grifo===pickId);
    if(entry){
      entry.dataset.grifoTitle=byId(picks.find(p=>p.id===pickId)?.work_id)?.title||'Grifo nosso';
      requestAnimationFrame(()=>{entry.focus({preventScroll:true});entry.scrollIntoView({block:'center'})});
    }else if(pickId&&worksLoaded&&!offline&&grifo.settled()&&!grifo.failed()&&!grifo.all().some(r=>r.id===pickId)&&!root.querySelector('[role=status]')){
      root.insertAdjacentHTML('afterbegin','<p role="status">Esta edição não está disponível. Confira os outros grifos no arquivo.</p>');
    }
  }
  if($('#curadoria')&&isAdmin()){
    bindPanel(app);extra.panel();grifo.panel();
    const preview=$('#cr-visitor');
    if(preview)preview.onclick=()=>{showVisitor=true;location.hash='inicio'};
    if($('#cr-mira')&&!curationReady)$('#cr-mira').textContent='Não foi possível carregar suas escolhas. Reabra a Curadoria antes de editar.';
    else if($('#cr-mira'))editShelf($('#cr-mira'),publicPool(),curated,saveChoices,coverAge);
    if($('#cr-covers'))coverReview($('#cr-covers'),works,app,coverChoices);
    const cx=$('#cr-connections');
    if(cx)manageConnections(cx,{works:connectionWorks(),links:connections,request,watchStates,reload:saved,failed:connectionError||offline});

  }
  if($('#ug-audience')&&isAdmin())bindAudience($('#ug-audience'),app);
  if($('#ug-opt-out'))privacyControl($('#ug-opt-out'));
  const draftSearch=$('#ug-draft-search');
  if(draftSearch){
    const entries=[...root.querySelectorAll('.ug-review[data-draft],[data-published-work]')].map(el=>{
      const w=byId(el.dataset.draft||el.dataset.publishedWork);
      return {el,published:w.published,key:norm([w.title,w.creator,...(w.editions||[])].join(' '))};
    });
    draftSearch.oninput=()=>{
      draftQuery=draftSearch.value;
      const query=norm(draftQuery);
      let drafts=0,publicCount=0;
      for(const {el,key,published} of entries){
        el.hidden=!key.includes(query);
        if(!el.hidden)published?publicCount++:drafts++;
      }
      $('#ug-count').textContent=(drafts===1?'1 rascunho':drafts+' rascunhos')+' · '+
        (publicCount===1?'1 ficha publicada':publicCount+' fichas publicadas');
      const published=$('#ug-published');
      published.hidden=!publicCount;
      published.open=!!publicCount&&!!(query||listing);
    };
    draftSearch.oninput();
  }
  if(screen==='comunidade'){
    const bar=root.querySelector('.ug-choices');
    bar.onclick=e=>{
      const b=e.target.closest('[data-community]');
      if(!b||category===b.dataset.community)return;
      category=b.dataset.community;
      rearrange(root,paint,'.ug-post');
      const active=root.querySelector('[data-community][aria-pressed=true]');
      active.focus({preventScroll:true});active.scrollIntoView({block:'nearest',inline:'nearest'});
    };
  }
  const search=$('#universe .ug-between .ug-search');
  if(search){
    const tools=$('#universe .ug-collection-tools'),grid=$('#universe .ug-rows');
    if(!tools||!grid)return;
    const share=tools.querySelector('.ug-share-list'),market=$('#ug-market');
    if(market&&screen!=='livros'){
      const tones=['','blue','green','amber','pink','lilac','mint'];
      market.hidden=true;
      market.insertAdjacentHTML('beforebegin',choices(Array.from(market.options,(o,i)=>[o.value,i?o.text:'Todos',tones[i]]),mkFilter,'data-market-choice','Itens do acervo'));
    }
    const publicFilters=()=>({
      tipo:mediaType||typesIn,semTipo:typesOut,genero:genresIn,sem:genresOut,
      itens:mkFilter,status:viewFilter,servico:provider
    });
    const toggle=$('#mira-filter');
    if(toggle){
      // O painel faz parte da página. Não congelar a rolagem como numa
      // janela e não abrir outra entrada ao redesenhar uma busca ativa.
      toggle.onclick=()=>{
        if(history.state?.miraFilters)return history.back();
        history.pushState({...history.state,miraFilters:true},'');
        toggle.setAttribute('aria-expanded','true');
      };
    }
    function syncFilters(){
      if(toggle){
        $('#mira-choices').hidden=!!filtered();
        toggle.textContent=filtered()?'Buscar e filtrar · Ativo':'Buscar e filtrar';
      }
      const publicButton=root.querySelector('.ug-head .ug-public-share');
      publicButton.dataset.publicUrl=collectionURL(selectionLink(screen,publicFilters()));
      if(screen==='livros')publicButton.dataset.shareTitle=reading.includes(mediaType)?mediaType+'s':'Leituras';
      tintSelect($('#ug-state'));tintSelect($('#ug-service'));
      $('#ug-clear').hidden=!filtered();
      const summary=tools.querySelector('.ug-selected');
      summary.hidden=!sharedIds&&!selectedTags();summary.textContent=tagSummary();
      $('#ug-combine span').textContent=selectedTags()?'('+selectedTags()+') ':'';
      tools.querySelectorAll('[data-reading]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.reading===selectedType())));
      tools.querySelectorAll('[data-market-choice]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.marketChoice===mkFilter)));
      if(share)share.disabled=!selectedRows().length;
    }
    const update=()=>{
      query=search.value;
      syncFilters();
      rearrange(grid,()=>{grid.innerHTML=entries()});
    };
    const services=()=>{if($('#ug-service'))$('#ug-service').innerHTML=serviceOptions()};
    tools.sync=syncFilters;
    syncFilters();
    search.oninput=update;
    if(share)share.onclick=()=>{
      if(!isAdmin())return;
      const rows=selectedRows();
      shareList(screen,rows,{
        ...publicFilters(),
        id:selectedIds(rows.map(w=>w.id),query,mkFilter,sharedIds)
      },app.api);
    };
    $('#ug-combine').onclick=()=>selectTags({
      title:screen==='mesa'?'Combinar mecânicas':'Combinar filtros',groups:tagGroups(),
      count:g=>selectedRows(g).length,
      apply:g=>{
        const types=g.length===2?g[0]:null;
        typesIn=types?.include||[];typesOut=types?.exclude||[];
        mediaType=typesIn.length===1&&!typesOut.length?typesIn[0]:'';
        if(mediaType)typesIn=[];
        genresIn=g.at(-1).include;genresOut=g.at(-1).exclude;
        services();update();
      }
    });
    tools.onclick=e=>{
      const btn=e.target.closest('[data-reading],[data-market-choice]');
      if(!btn)return;
      if(btn.hasAttribute('data-reading')){
        if(btn.dataset.reading===selectedType())return;
        mediaType=btn.dataset.reading;typesIn=[];typesOut=[];
        services();
      }else mkFilter=market.value=btn.dataset.marketChoice;
      update();
    };
    if(screen==='livros'){
      grid.onclick=e=>{
        const fold=e.target.closest('[data-fold]');
        const header=fold?fold.parentElement.previousElementSibling:e.target.closest('.book-stack');
        if(!header||e.target.closest('a,[data-mira-pin]'))return;
        const panel=header.nextElementSibling,button=header.querySelector('button');
        const expand=button.getAttribute('aria-expanded')!=='true';
        if(expand)opened.add(header.dataset.series);
        else opened.delete(header.dataset.series);
        button.setAttribute('aria-expanded',String(expand));
        if(fold){button.focus({preventScroll:true});header.scrollIntoView({block:'center',behavior:'instant'})}
        toggleVolumes(panel,expand);
      };
    }
    if($('#ug-state'))$('#ug-state').onchange=e=>{viewFilter=e.target.value;update()};
    if($('#ug-service'))$('#ug-service').onchange=e=>{provider=e.target.value;update()};
    if($('#ug-market'))$('#ug-market').onchange=e=>{mkFilter=e.target.value;update()};
    $('#ug-clear').onclick=()=>{
      clearSelectionLink();clearTags();mkFilter=query=mediaType=viewFilter=provider=search.value='';
      if(market)market.value='';
      if($('#ug-state'))$('#ug-state').value='';
      services();update();
      tools.querySelector('button:not([hidden])')?.focus({preventScroll:true});
    };
  }
}
const tracks=['The Grudge','Eon Blue Apocalypse','The Patient','Mantra','Schism','Parabol','Parabola','Ticks & Leeches','Lateralus','Disposition','Reflection','Triad','Faaip De Oiad'];
function listen(w){
  if(w.kind!=='LP')return '';
  const exact=w.id===album.id;
  const query=encodeURIComponent([w.creator,w.title].filter(Boolean).join(' '));
  const services=[
    ['TIDAL','https://tidal.com/album/lateralus/114330485','https://tidal.com/search?q='],
    ['Spotify','https://open.spotify.com/album/5l5m1hnH4punS1GQXgEi3T','https://open.spotify.com/search/'],
    ['Apple Music','https://music.apple.com/br/album/lateralus/1474185412','https://music.apple.com/br/search?term='],
    ['YouTube Music','https://music.youtube.com/playlist?list=OLAK5uy_lGJLMX42JRmpbF-DFZrUBLL7ymhQ9AiCY','https://music.youtube.com/search?q=']
  ];
  return `<h3>${exact?'Ouvir o álbum':'Buscar o álbum'}</h3><div class="ug-actions">${services.map(([label,href,search])=>link(exact?href:search+query,label)).join('')}</div>
    ${exact?`<details class="ug-tracks"><summary>13 faixas · 2001</summary><ol>${tracks.map(t=>`<li>${esc(t)}</li>`).join('')}</ol></details>`:''}`;
}
let feed=[],offers=[];
export function connectFeed(items,store){
  marketFeed(items,store);
  feed=items;refreshSearch?.();
  offers=(store.games||[]).filter(x=>x.discount>0);
  document.querySelectorAll('dialog[open] .ug-explore,dialog[open] .vg-links').forEach(el=>el.refresh());
}
const worlds=[
  [/\bslay the spire\b/,'Slay the Spire','Slay the Spire','Slay the Spire soundtrack','Slay the Spire'],
  [/\b(duna|dune)\b/,'Duna','Dune Frank Herbert','Dune Hans Zimmer','Dune'],
  [/\b(lord of the rings|senhor dos aneis|hobbit|middle earth)\b/,'Terra-média','Lord of the Rings Tolkien','Lord of the Rings Howard Shore','Lord of the Rings'],
  [/\b(batman|gotham|arkham)\b/,'Batman','Batman','The Batman Michael Giacchino','Batman'],
  [/\b(witcher|bruxo geralt)\b/,'The Witcher','The Witcher Sapkowski','The Witcher soundtrack','The Witcher'],
  [/\b(game of thrones|guerra dos tronos|song of ice and fire)\b/,'Game of Thrones','George R R Martin Game of Thrones','Game of Thrones Ramin Djawadi','Game of Thrones'],
  [/\bthe last of us\b/,'The Last of Us','The Last of Us American Dreams','The Last of Us Gustavo Santaolalla','The Last of Us'],
  [/\bstar wars\b/,'Star Wars','Star Wars','Star Wars John Williams','Star Wars'],
  [/\b(dungeons dragons|baldur s gate)\b/,'Dungeons & Dragons','Dungeons Dragons','Baldurs Gate 3 soundtrack','Dungeons & Dragons']
];
export function collectionLink(title){
  const text=' '+norm(title)+' ';
  const world=worlds.find(([pattern])=>pattern.test(text));
  const valid=works.filter(w=>w.published&&(w.collected||w.kind==='Indie'));
  const match=valid.find(w=>{
    const name=norm(w.title);
    return name.length>=6&&text.includes(' '+name+' ');
  })||world&&valid.find(w=>world[0].test(norm(w.title)));
  return match?`<button data-work="${esc(match.id)}" class="ug-direct">${match.kind==='Indie'?'Independente':'Acervo'} · ${esc(match.title)} ›</button>`:'';
}
function connectionWorks(){
  const games=new Map(allGames().map(g=>[g.id,g]));
  if(!isAdmin())return works.concat(nodes.filter(n=>n.kind==='Contraponto'),
    Array.from(games.values(),g=>({...g,published:true})));
  return works.concat(nodes.map(w=>w.kind==='Game'?{...w,cover:games.get(w.id)?.cover}:w));
}
function linkedRows(id){
  if(!connections.some(c=>c.state==='approved'&&(c.origin===id||c.target===id)))return '';
  return connectList(id,connections,connectionWorks()).map(({work,relation,modality})=>row(work,'',
    `<small>${modeLabel(modality)} · ${esc(work.kind)}</small><small>${esc(relation)}</small>`)).join('');
}
function columnLinks(id){
  const rows=linkedRows(id);
  return rows?'<h2>Conexões</h2>'+rows:'';
}
function explore(id,title){
  const world=worlds.find(([pattern])=>pattern.test(norm(title)));
  const phrase=norm(title);
  const match=name=>world?world[0].test(norm(name)):phrase.length>=4&&(' '+norm(name)+' ').includes(' '+phrase+' ');
  const linked=relatedPosts(igArchive?.posts()||[],id,esc)+linkedRows(id);
  const media=feed.filter(x=>!x.video&&match(x.title)).slice(0,3);
  const deals=offers.filter(x=>match(x.title)&&(!x.until||Date.parse(x.until)>Date.now())).slice(0,3);
  if(!linked&&!world&&!media.length&&!deals.length)return '';
  const search=(label,base,q)=>link(base+encodeURIComponent(q),label);
  return `<h3>Explore também${world?' · '+world[1]:''}</h3>
    ${linked}
    ${media.map(x=>link(x.url,(x.video?'Vídeo':'Notícia')+' · '+x.source+' · '+x.title)).join('')}
    ${deals.map(x=>link(x.url,'Oferta · '+x.shop+' · '+x.title+' · −'+x.discount+'%')).join('')}
    ${world?`<small>Buscar em outros catálogos</small><div class="ug-actions">
      ${search('Livros','https://openlibrary.org/search?q=',world[2])}
      ${search('Tela','https://www.themoviedb.org/search?query=',world[4])}
      ${search('Trilha sonora','https://tidal.com/search?q=',world[3])}
      ${search('Games','https://store.steampowered.com/search/?term=',world[4])}
      ${search('Mesa','https://boardgamegeek.com/geeksearch.php?action=search&objecttype=boardgame&q=',world[4])}
    </div>`:''}`;
}
function readingStack(w){
  if(!w.published||!w.collected)return;
  return shelves(works.filter(x=>x.published&&x.collected&&x.kind===w.kind))
    .find(group=>group.volumes?.some(v=>v.work.id===w.id));
}
function reclassify(w,stack){
  return `<details class="reading-change">
    <summary>Reclassificar</summary>
    <form class="ug-form">
      <label>Tipo de leitura<select name="kind">${options(reading,w.kind)}</select></label>
      ${stack?`<label><input type="checkbox" name="all"> Aplicar aos ${stack.volumes.length} ${stack.unit} de ${esc(stack.name)}</label>`:''}
      ${submit('Salvar classificação')}
    </form>
  </details>`;
}
function bindReadingChange(w,stack){
  const form=$('.reading-change form'),select=form.elements.kind;
  const sync=()=>{
    form.querySelector('button').disabled=select.value===w.kind;
    tintSelect(select);
  };
  select.onchange=sync;
  sync();
  formAction(async ({kind,all})=>{
    if(!reading.includes(kind)||kind===w.kind)return;
    if(!isAdmin()||!await app.ensureSession()||!isAdmin())throw Error('Entre novamente para continuar.');
    const ids=all&&stack?stack.volumes.map(v=>v.work.id):[w.id];
    const result=await app.api('/rest/v1/works?select=id,kind&kind=eq.'+encodeURIComponent(w.kind)+'&id=in.('+ids.join(',')+')',{
      method:'PATCH',access:true,headers:{Prefer:'return=representation'},body:JSON.stringify({kind})
    });
    if(result?.length!==ids.length||!result.every(x=>x.kind===kind)){
      await saved('A classificação mudou em outra sessão. Confira os itens na lista.',true,form);
      return;
    }
    if(all&&stack)opened.delete(stack.key);
    await saved(ids.length>1?ids.length+' '+stack.unit+' reclassificados como '+kind+'.':'Tipo de leitura atualizado para '+kind+'.',true,form);
  });
}
function openWork(id,count=true){
  if(id.startsWith('cp:')){
    $('#info').close();close();
    location.hash='contraponto/ler/'+id.slice(3);
    return;
  }
  const w=findWork(id);
  if(!w)return;
  if(w.volumes){
    modal(w.title,`<p>${esc(w.description)}</p>${groupComment(id)}${isAdmin()?`<button type="button" class="tool" data-rate-series="${esc(w.id)}">Avaliar série</button>`: ''}${detailMira(w.id)}<div class="ug-rows series-detail">${w.volumes.map(v=>collectionRow(v.work)).join('')}</div>`,id);
    return;
  }
  if(w.kind==='Game'){
    const game=w.game||app.games().find(g=>gameKey(w.title)===gameKey(g.title));
    if(game){if($('#info').open)close();app.openGame(game);return}
  }
  const game=w.id===indie.id;
  if(count&&w.published){
    if(game)trackOpen('indie','ficha');
    else if(w.kind==='LP'||reading.includes(w.kind)||['Board game','RPG de mesa'].includes(w.kind))trackOpen('work',w.id);
  }
  const editions=(w.editions||[]).filter(Boolean);
  const canClassify=isAdmin()&&reading.includes(w.kind);
  const stack=canClassify&&readingStack(w);
  modal(w.title,`<div class="ug-detail">${artwork(w,false)}
    <div><span class="ug-overline">${reading.includes(w.kind)||onScreen(w.kind)?label(w.kind):esc(w.kind)}</span>${w.creator?.trim()?`<h3>${esc(w.creator)}</h3>`:''}
    ${hasSynopsis(w)?'':`<p>${esc(w.description)}</p>`}${watchState(w)?label(watchState(w)):''}
    <div>${scores(w,true)}</div>${referenceScore(w,true)}${w.external_score&&w.score_date?`<small>Nota externa de ${date(w.score_date+'T12:00:00')}</small>`:''}</div></div>
    ${w.published&&(w.collected||w.recommended||fixedInMira(w.id))?detailMira(w.id):''}
    ${canClassify?reclassify(w,stack):''}
    ${hasSynopsis(w)?`<section class="ug-summary"><h3>${w.kind==='Board game'?'Como se joga':'Sinopse'}</h3><p>${esc(w.description)}</p></section>`:''}
    ${w.personal_note&&!isAdmin()?`<p class="ug-public-note"><strong>Gryphon</strong> · ${marked(w.personal_note,w.personal_mark)}</p>`:''}
    ${isAdmin()&&byId(id)?`<form class="ug-form ug-viewing">${viewingFields(w)}${submit(onScreen(w.kind)?'Salvar classificação':'Salvar avaliação')}</form>`:''}
    ${onScreen(w.kind)?streaming(w):''}
    ${w.genres?.length?`<p class="ug-genres">${w.genres.map(label).join(' · ')}</p>`:''}
    ${w.kind==='LP'&&w.reference_cover&&!w.cover?'<p><small>Capa de referência do álbum. A arte da prensagem do acervo pode variar.</small></p>':''}
    ${listen(w)}${w.collected?marketDetail(w):""}
    <div class="ug-actions">
    ${game?link('https://nodawntcg.com/pt-br','Site oficial'):''}
    ${onScreen(w.kind)&&(w.link===w.score_url&&w.external_score||w.link?.includes('crunchyroll.com/'))?'':link(w.link,game?'Beta aberta na Steam':w.kind==='Indie'?'Lista de desejos na Steam':w.link?.includes('discogs.com/')?'Discogs':w.link?.includes('ludopedia.com.br/')?'Ludopedia':'Saiba mais')}</div>
    ${game?noDawn():''}
    ${editions.length?`<h3>${editions.every(e=>e.startsWith('Referência · '))?'Edição de referência':'Edições do acervo'}</h3>${editions.map(e=>`<p>${esc(e)}</p>`).join('')}`:''}
    ${isAdmin()?`<div class="ug-actions">${$('#cr-covers')?`<button class="tool" data-edit-work="${esc(w.id)}">Editar capa</button>`:''}<button class="tool" data-edit-work="${esc(w.id)}" data-full-work>Editar ficha</button><button class="tool" data-pick="${w.id}">Grifo nosso</button></div>`:''}`,id);
  if(canClassify)bindReadingChange(w,stack);
  const viewing=$('#ug-body .ug-viewing');
  if(viewing){
    bindViewing(w,viewing);
    const initial=viewingData(Object.fromEntries(new FormData(viewing)),w.kind,viewing);
    formAction(async data=>{
      await patchWork(w,viewingData(data,w.kind,viewing),initial);
      await saved('Avaliação salva.',true,viewing);
    },viewing);
  }
  const canPrepare=reading.includes(w.kind)||onScreen(w.kind)||['LP','Board game','RPG de mesa','Game','Indie'].includes(w.kind);
  discussion($('#ug-body'),w.kind==='Game'?gameKey(w.title):id,w.title,w.kind,canPrepare?{id}:null);
}
const workInvite=(id,title)=>id===indie.id?'Curte jogo de cartas? Dá uma olhada no No Dawn. Encontra lá no Grifo.':title+' · Encontra lá no Grifo.';
async function prepareStory(detail){
  if(!isAdmin()||!mayLeave($('#ug-modal'))||!mayLeave($('#info')))return;
  // Uma ficha pode abrir outra. Só a última janela a fechar consome a entrada do histórico.
  const origin=location.hash;
  const closed=history.state?.ugDialog&&new Promise(resolve=>window.addEventListener('popstate',resolve,{once:true}));
  $('#info').close();
  close();
  if(closed)await closed;
  // Em links diretos o Voltar da janela normaliza #obra/ para a seção da ficha.
  if(!isAdmin()||history.state?.ugDialog||location.hash!==origin&&!origin.startsWith('#obra/'))return;
  window.dispatchEvent(new CustomEvent('ug-prepare-story',{detail}));
}
export function discussion(parent,id,title,kind,story){
  const section=document.createElement('div');
  section.className='ug-talk';
  section.innerHTML=`${kind==='Game'?groupComment(id):''}<h3>Comunidade</h3>${!app.user()&&!window.APP_CONFIG.communityEmail?'<small>Prévia · envios restritos à equipe</small>':''}<p>${communityScore(id)}</p><button class="tool" data-review>Avaliar e comentar</button>
    ${isAdmin()&&kind==='Game'?`<button class="tool" data-game-pick>Grifo nosso</button>${detailMira(id)}`:''}
    ${reviews(id).map(r=>`<article><strong>${esc(r.alias)} · ★ ${r.score}/5</strong><small>${date(r.approved_at)}</small><p>${esc(r.message)}</p></article>`).join('')}`;
  section.querySelector('[data-review]').onclick=()=>{if(mayLeave(parent))contribute({id,title,kind})};
  const pickGame=section.querySelector('[data-game-pick]');
  if(pickGame)pickGame.onclick=()=>{
    const g=allGames().find(g=>g.id===id);
    if(!g)return;
    const existing=works.find(w=>w.published&&w.kind==='Game'&&gameKey(w.title)===id);
    grifo.newFrom(existing||g);
  };
  const extra=document.createElement('section');
  extra.className='ug-explore';
  document.dispatchEvent(new CustomEvent('ug-detail-prices',{detail:kind}));
  extra.refresh=()=>extra.innerHTML=explore(id,title);
  extra.refresh();
  section.prepend(extra);
  igArchive?.load().then(()=>{if(extra.isConnected)extra.refresh()}).catch(()=>{});
  const shareable=findWork(id)?.published||kind==='Game'&&allGames().some(g=>g.id===id);
  const prepare=story&&isAdmin()&&!document.body.classList.contains('ug-public-look');
  parent.querySelector(':scope > .ug-share')?.remove();
  if(shareable||prepare){
    const grifo=picks.find(p=>p.id&&(p.work_id===id||kind==='Game'&&byId(p.work_id)?.kind==='Game'&&gameKey(byId(p.work_id).title)===id));
    const actions=document.createElement('div');
    actions.className='ug-actions ug-share';
    if(shareable)actions.innerHTML=shareButton(pageURL('obra/'+encodeURIComponent(id)),title,'Compartilhar ficha',workInvite(id,title),'work');
    const options=prepare?(Array.isArray(story)?story:[story]):[];
    for(const [index,option] of options.entries()){
      const button=document.createElement('button');
      button.type='button';
      button.className='tool';
      button.dataset.prepareStory='';
      const repeated=options.some(o=>o!==option&&o.label===option.label);
      button.textContent=['Preparar Story',options.length>1&&option.label,repeated&&'Cópia '+(index+1)].filter(Boolean).join(' · ');
      button.onclick=()=>prepareStory(option);
      actions.append(button);
    }
    if(shareable&&grifo){
      const entry=document.createElement('a');
      entry.className='ug-link';entry.href='#escolhas/'+encodeURIComponent(grifo.id);
      entry.textContent='Grifo nosso · '+date(grifo.picked_at)+' →';
      entry.onclick=()=>{$('#info').close();close()};
      actions.append(entry);
    }
    parent.prepend(actions);
  }
  attachVideos(section,{...byId(id),id,title,kind},app,()=>feed);
  section.refresh=()=>{section.remove();discussion(parent,id,title,kind,story)};
  parent.append(section);
}
function community(){
  const list=posts.filter(p=>p.entry==='suggestion'&&p.approved_at&&(!category||category===p.kind));
  const rated=list.filter(p=>summary(p.target).votes>=3).sort((a,b)=>summary(b.target).mean-summary(a.target).mean);
  if(!rated.length)order='recent';
  return `<div class="ug-between">${heading('Comunidade','Indicações')}<button data-suggest class="primary-button">Indicar uma obra</button></div>
  <div class="ug-actions">${choices([['','Tudo'],...kinds.filter(k=>posts.some(p=>p.entry==='suggestion'&&p.approved_at&&p.kind===k)).map(k=>[k,k])],category,'data-community','Tipos de indicação')}
  ${rated.length?`<select aria-label="Ordenar indicações" id="ug-order"><option value="recent">Recentes</option><option value="rating" ${order==='rating'?'selected':''}>Mais bem avaliadas · 3+ votos</option></select>`:''}</div>
  ${!app.user()&&!window.APP_CONFIG.communityEmail?'<p>As indicações e avaliações estão em prévia. Por enquanto, só a equipe recebe o link de acesso por e-mail.</p>':''}
  ${!list.length?'<p>Qual obra merece ser descoberta? Indique um título e conte em uma frase por que vale a pena. As indicações passam pelo Gryphon antes de aparecer aqui.</p>':''}
  ${(order==='rating'?rated:list).map(p=>{
    const w=findWork(p.target);
    return `<article class="ug-post" data-motion-id="${esc(p.id)}">${artwork(w||p)}<div><small>${esc(p.kind)} · ${date(p.approved_at)}</small><h2>${esc(p.title)}</h2>
    <p>“${esc(p.message)}” — ${esc(p.alias)}</p><small>${communityScore(p.target)}</small><div class="ug-actions"><button class="tool" data-post="${p.id}">${w?'Ver ficha':'Ver avaliações'}</button>${link(p.link,'Referência')}</div></div></article>`;
  }).join('')}`;
}
function match(kind,title){
  if(!title)return;
  const same=w=>w.published&&norm(w.title)===norm(title);
  const hits=works.filter(w=>same(w)&&(w.kind===kind||(kind==='Música'&&w.kind==='LP')||(kind==='Game'&&w.kind==='Indie')));
  if(hits.length===1&&kind!=='Game')return hits[0];
  if(kind==='Game')return allGames().find(w=>w.id===gameKey(title))||hits[0];
}
const submit=label=>`<p role="status"></p><button class="primary-button" type="submit">${label}</button>`;
const input=(name,label,value='',attrs='')=>`<label>${label}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;
function contribute(work){
  if(!app.user()){
    localStorage.setItem('ug-return',JSON.stringify({when:Date.now(),screen,work:work||null}));
    $('#account-button').click();return;
  }
  modal(work?'Avaliar e comentar':'Indicar uma obra',`<form class="ug-form">
    ${work?`<strong>${esc(work.title)}</strong><label>Sua nota<select required name="score"><option value="">Escolha de 1 a 5</option>${[5,4,3,2,1].map(n=>`<option value="${n}">${n} de 5</option>`).join('')}</select></label>`:
     `<label>Tema<select name="kind">${options(kinds,category)}</select></label>
      ${input('title','Título','','required maxlength="240"')}<div id="ug-match"></div>
      ${input('link','Link opcional','','type="url" placeholder="https://" maxlength="800" pattern="https://.+"')}`}
    <label>${work?'Seu comentário':'Por que vale a pena?'}<textarea name="message" required minlength="${work?1:8}" maxlength="${work?800:240}" rows="3"></textarea></label>
    ${input('alias','Apelido público (opcional)','','maxlength="36" placeholder="Anônimo" autocomplete="off" pattern="[^@]+"')}
    <small>Sem apelido, a publicação aparece como Anônimo. Seu e-mail fica privado. O Gryphon aprova cada envio antes de publicar.${work?' Uma nova avaliação substitui a anterior após aprovação.':''}</small>
    ${submit('Enviar para aprovação')}</form>`);
  if(!work){
    const form=$('#ug-body form');
    form.oninput=()=>{
      const w=match(form.elements.kind.value,form.elements.title.value);
      $('#ug-match').innerHTML=w?`<div class="ug-row">${artwork(w)}<span>${esc(w.title)}<small>${esc(w.creator||w.kind)} · Ficha encontrada</small></span></div>`:'';
    };
  }
  formAction(async (data,form)=>{
    const title=(work?.title||data.title).trim(),kind=work?.kind||data.kind;
    const target=work?.id||match(kind,title)?.id||'suggest:'+kind+':'+norm(title);
    if(!title||data.message.trim().length<(work?1:8))return $('#ug-body [role=status]').textContent='Confira o título e escreva uma frase completa.';
    await request('contributions','POST',{entry:work?'review':'suggestion',target,title,kind,
      alias:data.alias.trim()||'Anônimo',score:Number(data.score)||null,message:data.message.trim(),link:data.link||''});
    await saved('Enviado para aprovação.',true,form);
  });
}
let showVisitor=false;
function panel(){
  const pending=posts.filter(p=>!p.approved_at);
  const drafts=works.filter(w=>!w.published);
  if(listing&&!works.some(w=>w.kind===listing))listing='';
  const filter=works.filter(w=>!listing||w.kind===listing);
  const approvals=`${pending.length?'':'<p class="cr-empty">Nenhum comentário ou indicação para aprovar.</p>'}
    ${pending.map(p=>`<article class="ug-review"><small>${esc(p.kind)} · ${esc(p.alias)} · ${p.score?'★ '+p.score+'/5':'Indicação'}</small><h3>${esc(p.title)}</h3>
      <p>${esc(p.message)}</p>${p.link?`<p>${esc(p.link)}</p>`:''}
      ${p.entry==='suggestion'?input('art','Capa opcional (URL ou ISBN)',p.cover,`id="cover-${p.id}"`):''}
      <div class="ug-actions"><button class="tool" data-approve="${p.id}">Aprovar</button><button data-discard="${p.id}">Recusar</button></div></article>`).join('')}
    <details><summary>Moderar publicações</summary>${posts.filter(p=>p.approved_at).map(p=>`<p>${esc(p.title)} · ${esc(p.message)} <button data-discard="${p.id}">Remover</button></p>`).join('')}</details>
  `;
  const mediaList=(items,video)=>`<div class="cr-media ${video?'cr-videos':''}">`+addLinkButton(video,items.length>0)+
    (items.map(p=>`<div class="cr-pin"><span>${esc(p.title)}${coverAge(video?'video':'news',p.url)}</span>${newsPin({...p,video},true)}</div>`).join('')||'<p class="cr-empty">Nenhum destaque.</p>')+'</div>';
  const news=mediaList(pins,false),videos=mediaList(pinnedVideos(),true);
  const placement=(path,name,title)=>`<a href="#${path}"><span><strong>${name}</strong><small>${esc(title)}</small></span>›</a>`;
  const cover=`<section class="cr-box"><div class="cr-bar"><h2>Capa do site</h2><button id="cr-visitor">Prévia como visitante</button></div><div class="cr-queue">
    ${placement('painel/extra','Grifo Extra',extra.published().find(x=>x.featured)?.title||'Sem destaque')}
    ${placement('painel/grifos','Grifo nosso',grifo.feature()?.headline||album.title)}
    ${placement('contraponto/curadoria','Contraponto',$('#cp-call')?.querySelector('h2,strong')?.textContent||'Ensaios publicados')}
    ${placement('painel/mira','Na mira do Grifo','Editar as indicações')}
    ${placement('painel/videos','Vídeos indicados',pinnedVideos().length+' na capa')}
    ${placement('painel/noticias','Notícias fixadas',pins.length+' na capa')}
    ${placement('painel/carta','Carta do Grifo','Revisar edição')}</div><a class="ug-link" href="#inicio">Organizar diretamente na capa →</a></section>`;
  const library=`<p><a class="ug-link" href="#painel/capas">Revisar capas ausentes ou indisponíveis →</a></p>${drafts.length?'<h3>Acervo a confirmar</h3>':'<p class="cr-empty">Nenhuma ficha para confirmar.</p>'}
    <div class="cr-search"><select aria-label="Filtrar fichas por tipo" id="ug-listing"><option value="">Todos</option>${options([...new Set(works.map(w=>w.kind))],listing)}</select>
    <input type="search" class="ug-search" id="ug-draft-search" value="${esc(draftQuery)}" placeholder="Título, autoria ou ISBN" aria-label="Buscar rascunhos e fichas publicadas">
    <p id="ug-count" aria-live="polite"></p></div>
    ${filter.filter(w=>!w.published).map(w=>`<article class="ug-review" data-draft="${w.id}"><strong>${esc(w.title)}</strong> · ${esc(w.creator||w.kind)}
      <div class="ug-actions"><button class="tool" data-confirm-work="${w.id}">Confirmar e publicar</button>
      <button data-edit-work="${w.id}">Revisar</button><button data-remove-work="${w.id}">Descartar</button></div></article>`).join('')}
    <details id="ug-published"><summary>Editar fichas publicadas</summary>${filter.filter(w=>w.published).map(w=>`<p data-published-work="${w.id}"><button data-edit-work="${w.id}">${esc(w.title)} · ${esc(w.creator||w.kind)}</button></p>`).join('')}</details>`;
  return layout({approvals,library,news,videos,cover,audiencePanel,count:pins.length});
}
function coverURL(str){
  const code=str.trim().replace(/[- ]/g,'');
  if(/^(?:\d{9}[\dX]|\d{13})$/i.test(code))return 'https://covers.openlibrary.org/b/isbn/'+code+'-L.jpg?default=false';
  if(str.trim()&&!art(str.trim()))throw Error('Capa inválida');
  return str.trim();
}
function edit(w={},full=false){
  if(!w.id&&screen==='indica')w={kind:'Anime',recommended:true,collected:false};
  const coverOnly=!full&&w.id&&!!$('#cr-covers');
  const artFields=`    ${uploadFields}${input('cover','Capa da edição (URL ou ISBN)',w.cover)}
    ${w.kind==='LP'||reading.includes(w.kind)?input('reference_cover','Capa de referência (URL)',w.reference_cover,'type="url" pattern="https://.+"'):''}
    <button type="button" class="tool" id="ug-covers" ${coverOnly&&!reading.includes(w.kind)?'hidden':''}>Buscar título na Open Library</button><div id="ug-cover-results"></div>
`;
  if(coverOnly){
    modal(w.title,`<form class="ug-form ug-edit-art">
      <small>${esc([w.kind,w.creator,...(w.editions||[])].filter(Boolean).join(' · '))}</small>
      ${w.description?`<details><summary>${reading.includes(w.kind)?'Ler sinopse':'Ver descrição'}</summary><p>${esc(w.description)}</p></details>`:''}
      ${artFields}${submit('Salvar capa')}</form>`);
  }else{
  modal(w.id?'Revisar ficha':'Nova ficha',`<form class="ug-form">
    <label>Tipo<select name="kind">${options(['LP','Indie',...kinds].filter(k=>k!=='Game'||!w.id||w.kind==='Game'),w.kind)}</select></label>
    ${input('title','Título',w.title,'required maxlength="240"')}
    ${input('creator','Artista, autor ou estúdio',w.creator)}
    ${input('genres',w.kind==='Board game'?'Mecânicas separadas por vírgula':'Gêneros separados por vírgula',(w.genres||[]).join(', '),'maxlength="240"')}
    ${artFields}
    ${input('link','Link externo',w.link,'type="url" pattern="https://.+"')}
    <label>Descrição<textarea name="description">${esc(w.description)}</textarea></label>
    <label data-screen>Onde assistir no Brasil · separe por vírgulas<input name="services" maxlength="360" value="${esc(w.services?.join(', '))}"></label>
    <label data-screen>Link de disponibilidade no JustWatch<input type="url" pattern="https://www[.]justwatch[.]com/br/.+" name="watch_url" value="${esc(w.watch_url)}"></label>
    <label>Edições · uma por linha<textarea name="editions" placeholder="Ano, editora ou selo, formato, código">${esc(w.editions?.join('\n'))}</textarea></label>
    ${viewingFields(w)}
    <label><input type="checkbox" name="collected" ${w.collected!==false?'checked':''}> Faz parte do acervo</label>
    <label><input type="checkbox" name="recommended" ${w.recommended?'checked':''}> Exibir em Na mira do Grifo</label>
    <label><input type="checkbox" name="published" ${w.published?'checked':''}> Confirmo a ficha para publicação</label>
    ${submit('Salvar ficha')}</form>`);
    bindViewing(w);
  }
  const form=$('#ug-body form');
  if(!w.id){
    const kind=form.elements.kind;
    let previous=kind.value;
    kind.addEventListener('change',()=>{
      if(kind.value!=='Game'){previous=kind.value;return}
      kind.value=previous;kind.onchange();
      if(!mayLeave(form))return;
      close();app.openEditor();
    });
  }
  const saveCover=coverEditor(form,coverURL,app.uploadCover,reading.includes(w.kind));
  const previous='ug-capa-anterior-'+w.id;
  const restore=()=>{try{return w.id&&localStorage.getItem(previous)}catch{return null}};
  if(restore()&&restore()!==w.cover){
    const button=document.createElement('button');
    button.type='button';button.className='tool';button.textContent='Rever capa anterior';
    button.onclick=()=>{const field=button.form.elements.cover;field.value=restore();field.onchange()};
    $('#ug-covers').before(button);
  }
  function keepCover(next){if(w.id&&w.cover&&next!==w.cover)try{localStorage.setItem(previous,w.cover)}catch{}}
  $('#ug-covers').onclick=async e=>{
    const button=e.currentTarget,form=button.form,box=$('#ug-cover-results');
    const title=coverOnly?w.title:form.elements.title.value.trim();
    if(!title)return;
    button.disabled=true;box.textContent='Buscando capas…';
    try{
      const response=await fetch('https://openlibrary.org/search.json?fields=title,author_name,cover_i&limit=8&title='+encodeURIComponent(title),{referrerPolicy:'no-referrer'});
      const hits=(await response.json()).docs.filter(x=>Number.isSafeInteger(x.cover_i));
      box.innerHTML=hits.map(x=>`<button type="button" class="ug-row"><img width="54" alt="" src="https://covers.openlibrary.org/b/id/${x.cover_i}-M.jpg"><span>${esc(x.title)}<small>${esc(x.author_name?.join(', '))}</small></span></button>`).join('')||'Sem capa correspondente. Use uma URL ou ISBN.';
      box.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{
        form.elements.cover.value='https://covers.openlibrary.org/b/id/'+hits[i].cover_i+'-L.jpg';
        form.elements.cover.onchange?.();
        if(!coverOnly&&!form.elements.creator.value)form.elements.creator.value=hits[i].author_name?.join(', ')||'';
        box.textContent='Capa escolhida. Confira a edição antes de salvar.';
      });
    }catch{box.textContent='Busca indisponível. Você pode usar uma URL ou ISBN.'}
    finally{button.disabled=false}
  };
  function values(data,cover){
    if(coverOnly){
      const patch={cover};
      if('reference_cover' in data)patch.reference_cover=data.reference_cover.trim();
      return patch;
    }
    const genres=[...new Set(data.genres.split(',').map(s=>s.trim()).filter(Boolean))];
    const payload={...data,genres,title:data.title.trim(),creator:data.creator.trim(),cover,...viewingData(data,data.kind,form),
      editions:data.editions.split('\n').map(v=>v.trim()).filter(Boolean),published:!!data.published,collected:!!data.collected,recommended:!!data.recommended};
    const services=onScreen(data.kind)?[...new Set(data.services.split(',').map(s=>s.trim()).filter(Boolean))]:[];
    const watch_url=onScreen(data.kind)&&data.watch_url.trim()||null;
    payload.services=services;
    payload.watch_url=watch_url;
    return payload;
  }
  const initial=values(Object.fromEntries(new FormData(form)),form.elements.cover.value);
  formAction(async data=>{
    if(!w.id&&data.kind==='Game')return;
    const payload=values(data,await saveCover(data.cover));
    if(!coverOnly&&(JSON.stringify(payload.services)!==JSON.stringify(initial.services)||payload.watch_url!==initial.watch_url)){
      payload.services_date=payload.services.length||payload.watch_url?new Date().toISOString().slice(0,10):null;
    }
    let published=payload.published;
    if(w.id)published=(await patchWork(w,payload,initial)).published;
    else await request('works','POST',payload);
    keepCover(payload.cover);
    await saved(coverOnly?'Capa atualizada.':published?'Ficha publicada.':'Rascunho privado salvo.',true,form);
  },form);
}
function choose(id){grifo.newFrom(byId(id))}
async function click(button){
  if(button.closest('#ug-body')&&button.matches('[data-edit-work],[data-pick],[data-rating],[data-mira-pin],[data-work],[data-propose]')&&!mayLeave($('#ug-modal')))return;
  const d=button.dataset;
  if(d.retryHome!=null){
    if(retrying)return;
    retrying=true;refreshFront();
    try{await Promise.all([updateUniverse(),gamesUnavailable&&app.retryGames()])}
    finally{retrying=false;refreshFront()}
    return;
  }
  if(d.login!=null)return $('#account-button').click();
  if(d.work)return openWork(d.work);
  if(d.suggest!=null)return contribute();
  if(d.post){
    const p=posts.find(x=>x.id===d.post);
    if(findWork(p.target))return openWork(p.target);
    modal(p.title,`<p>${esc(p.message)} — ${esc(p.alias)}</p>${link(p.link,'Referência')}`);
    return discussion($('#ug-body'),p.target,p.title,p.kind);
  }
  if(!isAdmin())return;
  if(d.editVideo){const v=pinItems.get(d.editVideo);return editVideo(links.some(x=>x.url===v.url)?v:{...v,archive_video:true})}
  if(d.addLink)return addLink(d.addLink==='video');
  if(d.rateSeries){
    const w=findWork(d.rateSeries);
    if(!w?.published||!w.volumes)return;
    return editChoice(w,null,async item=>{
      const patch={};
      if(item.rating!==undefined)patch.rating=item.rating;
      if(item.phrase!=null)Object.assign(patch,{personal_note:item.phrase,personal_mark:item.mark??null});
      if(!Object.keys(patch).length)return;
      await request('rpc/ug_rate_series','POST',{key_id:w.id,previous:groupNotes[w.id]??null,patch});
      await updateUniverse();
      app.toast('Avaliação salva.');
    },[],{rateOnly:true});
  }
  if(d.removeChoice){
    const ids=orderedRows('mira').map(v=>v.id),index=ids.indexOf(d.removeChoice);
    if(index<0||!fixedInMira(d.removeChoice))return;
    const done=await reorder('mira',ids,index,-1);
    return done?.();
  }
  if(d.unpinMedia){
    const ids=mediaRows(d.section).map(x=>x.url);
    const index=ids.indexOf(d.unpinMedia);
    if(index<0)return;
    const done=await reorder(d.section,ids,index,-1);
    return done?.();
  }
  if(d.videoFeature){
    const ids=pinnedVideos().map(v=>v.url);
    const done=await reorder('video',ids,ids.indexOf(d.videoFeature),0);
    return done?.();
  }
  if(d.videoPin||d.pin)return editMedia(pinItems.get(d.videoPin||d.pin)||pins.find(p=>p.url===d.pin));
  if(d.miraPin||d.miraEdit)return openChoice(button);

  if(d.editWork!=null)return edit(byId(d.editWork),d.fullWork!=null);
  if(d.pick!=null)return choose(d.pick);
  if(d.confirmWork)await patchWork(byId(d.confirmWork),{published:true});
  else if(d.removeWork&&confirm('Descartar este rascunho?')){
    const original=byId(d.removeWork);
    if(!original||!await request('rpc/ug_discard_work','POST',{work_id:d.removeWork,expected:original}))
      return app.toast('A ficha mudou. Reabra para conferir antes de descartar.');
  }
  else if(d.discard&&confirm('Excluir esta contribuição?'))await request('contributions?id=eq.'+d.discard,'DELETE');
  else if(d.approve){
    const p=posts.find(x=>x.id===d.approve);
    const target=p.entry==='suggestion'?match(p.kind,p.title)?.id||p.target:p.target;
    await request('contributions?id=eq.'+p.id,'PATCH',{approved_at:new Date().toISOString(),target,cover:coverURL($('#cover-'+p.id)?.value||'')});
  }else return;
  await saved('Alteração salva.');
}
import {signup} from './carta.js?v=ug170';
export function setupUniverse(context){
  window.addEventListener('popstate',()=>{
    if(screen==='indica'&&location.hash.split('?')[0]==='#indica'){
      $('#mira-filter')?.setAttribute('aria-expanded',String(!!history.state?.miraFilters));
    }
  });
  signup(context);
  compactQuotes();
  context.letterPicks=()=>({grifos:grifo.all(),news:pinnedNews(),videos:pinnedVideos().slice(0,4),picks:highlightsFor(publicPool(),curated,dismissed).map(({work,phrase,mark})=>{
    const image=coverChoices(work.volumes?.[0]?.work||work)[0]?.replaceAll('&amp;','&');
    return {id:work.id,title:work.title,phrase,mark,image:image?new URL(image,location.href).href:''};
  })});
  app=context;
  igArchive=instagramArchive(app,esc);
  grifo=setupGrifo({app,request,getAll,retry:()=>{if(screen==='escolhas')paint();refreshSearch?.()},isAdmin,esc,modal,close,works:()=>[...works.filter(w=>w.published),...allGames().filter(g=>!g.game.private)],refresh:()=>{refreshSearch?.();homeChoice()}});
  extra=setupExtra({app,isAdmin,esc,modal,close,refresh:()=>refreshSearch?.()});
  refreshSearch=setupSearch(()=>({
    instagram:igArchive.posts(),owner:isAdmin(),works:works.concat(seriesWorks()),...searchArticles(),extras:extra.published(),grifos:[...grifo.searchable(),...picks.filter(p=>p.id&&byId(p.work_id)?.published).map(p=>({id:p.id,legacy:true,headline:byId(p.work_id).title,subtitle:p.quote}))],connections,
    games:app.games().map(g=>({id:gameKey(g.title),title:g.title,platforms:app.devicesOf(g),notes:isAdmin()?g.notes:'',private:g.private})),
    choices:new Map(curated.map(c=>[c.id,c.phrase])),feed:[{title:channel.name,source:'YouTube',area:channel.handle,url:channel.url,video:true},...links,...pins,...feed]
  }),openWork,isAdmin,app,grifo.searchCards,grifo.openResult,igArchive.search);
  setupBack();
  setupOrder(openOrder,reorder);
  setupGroups(context);
  setupCards({...context,publicComment:route=>{
    if(!route?.startsWith('#obra/'))return '';
    const work=findWork(decodeURIComponent(route.slice(6)));
    return work?.published===false?'':work?.personal_note||'';
  }});
  app.pendingCounts=()=>({
    covers:coverItems(works,app,coverChoices).filter(item=>coverIssue(item)).length,
    catalog:app.triageQueue().length,
    connections:connections.filter(c=>c.state==='pending').length,
    watch:countHits()
  });
  let frame;
  app.refreshCounts=()=>{
    if(!isAdmin()||frame)return;
    frame=requestAnimationFrame(()=>{frame=null;updateCounts(app)});
  };
  document.addEventListener('ug-market',()=>{
    app.refreshCounts();
    if($('#ug-market')&&$('#universe .ug-rows')){
      $('#universe .ug-rows').innerHTML=entries();
      $('#universe .ug-collection-tools')?.sync?.();
    }
  });
  accountSetup();
  setupColumn({...context,isAdmin,getAll,request,openWork,columnLinks,related:id=>connectList(id,connections,connectionWorks())});
  $('#ug-about').onclick=()=>$('#account-dialog').close();
  $('#manage').onclick=()=>{$('#account-dialog').close();location.hash='painel'};
  document.addEventListener('click',e=>{
    const b=e.target.closest('button[data-edit-video],button[data-add-link],button[data-video-pin],button[data-video-feature],button[data-unpin-media],button[data-remove-choice],button[data-rate-series],button[data-mira-pin],button[data-mira-edit],button[data-retry-home],button[data-work],button[data-login],button[data-suggest],button[data-post],button[data-pin],button[data-edit-work],button[data-pick],button[data-confirm-work],button[data-remove-work],button[data-approve],button[data-discard]');
    if(!b)return;
    b.disabled=true;
    click(b).catch(err=>app.toast(errorText(err))).finally(()=>{b.disabled=false});
  });
  document.addEventListener('change',e=>{
    if(e.target.id==='ug-order')order=e.target.value;
    else if(e.target.id==='ug-listing')listing=e.target.value;
    else return;
    if(screen==='comunidade')rearrange($('#universe'),paint,'.ug-post');
    else paint();
  });
  function fallback(img){
    if(!img.matches?.('.ug-art img,.ug-haze'))return;
    if(img.closest('.ug-art'))rememberImage(img,false);
    const next=JSON.parse(img.dataset.next||'[]');
    if(next.length){
      const url=next.shift();
      img.dataset.next=JSON.stringify(next);
      if(url===img.dataset.reference)img.parentElement.insertAdjacentHTML('beforeend','<small class="reference">Referência</small>');
      img.src=url;
    }else img.remove();
  }
  document.addEventListener('error',e=>fallback(e.target),true);
  document.addEventListener('load',e=>{if(e.target.matches?.('.ug-art img,.ug-haze'))usableImage(e.target)?rememberImage(e.target,true):fallback(e.target)},true);
  const tick=()=>{if(!document.hidden&&isAdmin())refreshAges(document)};
  document.addEventListener('visibilitychange',tick);
  setInterval(tick,60000);
  if(!location.hash.includes('access_token'))updateUniverse();
}
export function resumeParticipation(){
  if(returnToColumn())return;
  const raw=localStorage.getItem('ug-return');
  if(!raw||!app.user())return;
  localStorage.removeItem('ug-return');
  try{
    const state=JSON.parse(raw);
    if(Date.now()-state.when>3600000)return;
    if(/^[a-z-]+$/.test(state.screen))location.hash=state.screen;
    contribute(state.work);
  }catch{}
}

// O controle fica fora do botão que abre a ficha da Mira.
function compactQuotes(){
  const root=document.getElementById('portal'),mobile=matchMedia('(max-width:760px)');
  const buttons=new WeakMap();
  let task=0;
  const schedule=()=>{
    if(task)return;
    task=requestAnimationFrame(()=>{
      task=0;
      for(const q of root.querySelectorAll('.mira-list q,.ug-pinned q.editor-quote')){
        let button=buttons.get(q);
        if(!mobile.matches){
          q.classList.remove('quote-full');
          if(button){button.hidden=true;button.setAttribute('aria-expanded','false');button.textContent='Ler mais'}
          continue;
        }
        const overflow=q.scrollHeight>q.clientHeight+1;
        if(!overflow&&!button)continue;
        if(!button){
          button=document.createElement('button');
          button.type='button';button.className='quote-more';button.textContent='Ler mais';
          button.setAttribute('aria-expanded','false');
          button.onclick=e=>{
            e.stopPropagation();
            const expanded=q.classList.toggle('quote-full');
            button.setAttribute('aria-expanded',String(expanded));
            button.textContent=expanded?'Ler menos':'Ler mais';
          };
          (q.closest('button,a')||q).after(button);
          buttons.set(q,button);
        }
        button.hidden=!overflow&&!q.classList.contains('quote-full');
      }
    });
  };
  new MutationObserver(schedule).observe(root,{childList:true,subtree:true});
  window.addEventListener('resize',schedule);
  document.fonts?.ready.then(schedule);
  schedule();
}
