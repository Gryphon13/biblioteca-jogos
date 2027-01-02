import {indexEditor,thumbnail,pendingLinks,maxArchiveWorks} from './instagram.js?v=ug181';
import {mountStory,storyCollection,storyDraft,storyItem,storyEdition} from './story-acervo.js?v=ug175';
import {comments,continuationWarning,tagHint} from './supabase/functions/ug-instagram/continuacao.js?v=ug165';
import {navigation,secondary,fitMenu,panelHeader} from './curadoria.js?v=ug171';
import {library,summaries,reminderOnly,readStory,writeStory,checkPost,feedDifferences} from './central.js?v=ug175';
import {needsPostLink,publishedLink,postLink} from './supabase/functions/ug-instagram/story-link.js?v=ug175';
import {takePost,extraWarning,restoredContent} from './extra-post.js?v=ug155';
import {editionText,saveEditionLink,editionMessage,essayCaption,essayWhatsApp,editionIssue,clearEditionIssue,dateGuard,conflict,touchesEditionLink,hasSingleEditionLink} from './edicao-link.js?v=ug174';
import {publicEdition} from './edicoes.js?v=ios135';
import {protect,discard} from './edicao.js?v=ug170';
import {libraryTools} from './cartoes.js?v=ug167';
import {pageURL,preferredLink,essayPreview} from './compartilhar.js?v=ug174';
import {themeDraft,pauta,chosenDraft,collectionShows,replaceMissingPhotos,musicMode,musicQuery,musicURL,hashtagCount,suggestedCaption,storyCaption,oneLine,fullSentence} from './pauta.js?v=ug171';
import {studioLink} from './links.js?v=ug167';
import {campaign,taggedLink} from './audiencia.js?v=ug174';
import {rankEditor,freshRanking,rankingMessage,withoutRankShortcut,registeredRankShortcut} from './ranking.js?v=ug163';
import {paint,checkRank,entries} from './ranking-art.js?v=ug163';
import {money,shortDate,deadline} from './arte.js?v=ug163';
const today=()=>new Date(Date.now()-10800000).toISOString().slice(0,10);
const week=()=>Math.floor((Date.parse(today())-4*86400000)/604800000);
const fresh=date=>date&&date>=new Date(Date.now()-86400000).toISOString().slice(0,10);
const statusNames={draft:'Rascunho',approved:'Aprovado',archived:'Arquivado',idea:'Sugestão'};
const external=url=>/^https:\/\/[^\s]+$/i.test(url||'');
async function edition(name){
  if(['portal','releases','store'].includes(name))return publicEdition(name);
  for(const base of ['https://raw.githubusercontent.com/Gryphon13/biblioteca-jogos/edicoes/','']){
    try{
      const res=await fetch(base+'data/'+name+'.json',{cache:'no-cache',credentials:'omit',signal:AbortSignal.timeout(11000)});
      if(res.ok)return await res.json();
    }catch{/* Tentar a edição incluída no site */}
  }
  return null;
}
function catalog(base,psn,xbox){
  const result=new Map();
  for(const source of [base,psn,xbox]){
    if(!source)continue;
    for(const row of source.games){
      const checked=source===base?source.checked?.[row.shop]:source.checked;
      if(!fresh(checked)||row.member||!row.discount||!row.price||(row.until&&Date.parse(row.until)<=Date.now()))continue;
      const history=source.history?.[row.id]||[];
      const low=history.length>1&&history.some(([,p])=>p>row.price)&&history.every(([,p])=>p>=row.price);
      const {title,shop,id,url,price,discount,currency,until}=row;
      result.set(id,{title,shop,id,url,price,discount,currency,until,low});
    }
  }
  return result;
}
function offerCaption(item){
  return item.title+' — '+money(item)+' · '+[item.shop,item.platform,item.discount&&item.discount+'% de desconto'].filter(Boolean).join(' · ');
}
const keyOf=t=>t.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')||t;
export function suggestions(ctx,prices,releases,news,articles,stats,assets,saved,jobs,rules){
  const ideas=[],date=today(),w=week();
  function add(key,kind,headline,subtitle,section,items,copy,until=''){
    if(!items.length)return;
    const body=copy+'\n\n'+items.map(offerCaption).join('\n')+
      (until?'\n\nAté '+deadline(until)+' (Brasília).' :'');
    const caption=suggestedCaption(body,'\n\nLink na bio. #UniversoGryphon'+(key.startsWith('garimpo')?' #GarimpoDoGryphon':''));
    ideas.push({id:key+'-'+(key==='noticias'||key==='agenda'||key.startsWith('garimpo-')?date:w),status:'idea',content:{kind,headline,subtitle,section,date,items,caption,until,montage:true}});
  }
  const cutoff=Date.now()-28*86400000;
  const recent=new Set(saved.filter(x=>jobs.some(j=>j.post===x.id&&['sent','queued'].includes(j.state)&&Date.parse(j.updated)>cutoff)).flatMap(x=>[x.content.headline,x.content.workId,...x.content.items.map(i=>i.title)].filter(Boolean)));
  const usedOffers=new Set([...recent].map(keyOf));
  const pool=(assets?.entries||[]).map(x=>({...prices.get(x.id),...x,line:fullSentence(x.line,148)})).filter(x=>x.line&&x.shop&&!usedOffers.has(keyOf(x.title)));
  const half=new Date(date+'T12:00Z').getUTCDay();
  const slot=w*2+Number(half===0||half>=4);
  function editionOf(key,shop,entries,title,note){
    const seen=new Set();
    const items=entries.filter(x=>!seen.has(keyOf(x.title))&&seen.add(keyOf(x.title))).slice(0,5);
    if(items.length!==5)return;
    const until=items.every(r=>r.until)?items.map(r=>r.until).sort()[0]:'';
    const destination=key.match(/^garimpo-(psn|steam|xbox|nintendo|humble)$/)?.[1];
    add(key,'Garimpo do Gryphon',title,shop==='Humble'?'Humble · preços em dólar americano':shop+' · preços em reais',destination?'#ofertas/'+destination:'#ofertas',items,note,until);
    const idea=ideas.at(-1);
    idea.id=key+'-'+(key==='garimpo-extra'?date:slot);
    idea.content.theme=(slot+ideas.length)%4;
    idea.content.caption=idea.content.caption.replace('Link na bio.', 'Notas da crítica por plataforma e do público geral no Metacritic.\n\nQuer ver o que mais entrou em promoção? Encontra lá no Grifo. Link na bio.');
  }
  const offers=pool.filter(x=>x.currency==='BRL');
  const special=offers.filter(x=>x.low&&x.discount>=75&&x.score>=80);
  if(special.length)editionOf('garimpo-extra','Especial',[...special,...offers],'Garimpo extra','Um dos menores preços que já apareceram por aqui me fez voltar às ofertas. Olha o que mais encontrei.');
  const mix=offers.slice().sort((a,b)=>Number(b.low)-Number(a.low)||b.score+b.discount*.45+b.audience*2-a.score-a.discount*.45-a.audience*2);
  const rotated=mix.slice(slot%5).concat(mix.slice(0,slot%5));
  editionOf('garimpo-semana','Várias lojas',rotated,'5 achados da semana','Cinco jogos em promoção. Qual deles você começaria hoje?');
  for(const [key,shop] of Object.entries({psn:'PS Store',steam:'Steam',xbox:'Xbox',nintendo:'Nintendo',humble:'Humble'})){
    const rows=pool.filter(x=>x.shop===shop);
    const offset=(slot%2)*Math.max(0,rows.length-5);
    editionOf('garimpo-'+key,shop,rows.slice(offset).concat(rows.slice(0,offset)),shop+' em oferta','Cinco ofertas da '+shop+'. Qual delas vale o fim de semana?');
  }
  function pick(metric,rows){
    const top=(stats?.items||[]).filter(s=>s.metric===metric).sort((a,b)=>b.hits-a.hits).map(s=>rows.find(r=>s.label===r.title)).find(Boolean);
    return top||rows[w%rows.length];
  }
  // Para os quadros do acervo, uma escolha recente já salva também conta, mesmo antes do registro no Instagram.
  for(const {content:c,updated_at,status} of saved){
    if(status==='archived'||!collectionShows.some(([,kind])=>kind===c.kind)||!(Date.parse(updated_at||c.date)>cutoff))continue;
    if(c.workId)recent.add(c.workId);
    recent.add(c.headline);
  }
  const games=ctx.games().map(w=>{
    const shot=pool.find(i=>keyOf(i.title)===keyOf(w.title));
    return {...w,line:shot?.line,shot,cover:shot?.scene||w.cover};
  });
  ideas.push(...pauta({reference:ctx.reference,works:ctx.works(),games,articles,news:news?.items||[],releases:releases||[],
    rules:Object.fromEntries(rules.map(r=>[r.name,r])),date,week:w,pick,recent,saved}));
  for(const {content:c} of ideas)if(c.section?.startsWith('#contraponto/ler/'))essayCaption(c,pageURL(c.section.slice(1)));
  return ideas;
}
function warning(data,prices){
  if(data.rankingVersion)return checkRank(data);
  if(data.until&&Date.parse(data.until)<=Date.now()||data.items.some(i=>i.until&&Date.parse(i.until)<=Date.now()))return 'O prazo desta seleção acabou.';
  if(['#inicio','#noticias'].includes(data.section)&&data.date!==today())return 'As notícias são de outra data. Confira a pauta de hoje.';
  if(data.section==='#lancamentos'&&data.items.some(x=>x.date<today()))return 'A agenda mudou. Escolha novas datas.';
  if(data.items.some(i=>i.price!=null)){
    if(!data.until&&!fresh(data.date))return 'Seleção antiga. Prepare um novo Garimpo com os valores atuais.';
    if(!prices)return 'Conferindo os preços…';
    const changed=data.items.find(i=>prices.get(i.id)?.price!==i.price||prices.get(i.id)?.currency!==i.currency);
    if(changed)return 'Preço alterado ou indisponível para '+changed.title+'. Atualize a seleção.';
  }
  return '';
}
// A passagem da ficha à Central fica só na memória da aba, inclusive na prévia privada.
let pendingStory=null;
if(typeof window!=='undefined')window.addEventListener('ug-prepare-story',({detail})=>{
  const studio=document.querySelector('#ug-studio');
  if(studio&&/^#divulgacao(?:\/|$)/.test(location.hash)){
    const event=new CustomEvent('studio-prepare',{detail,cancelable:true});
    if(!studio.dispatchEvent(event))return;
  }
  pendingStory=detail;
  location.hash='divulgacao';
});
export async function mountStudio(root,ctx){
  const {app,request,esc,isAdmin}=ctx;
  root.innerHTML=`<div id="curadoria" class="cr-inner ce-root">${panelHeader()}<div class="cr-layout">${navigation('#divulgacao')}
  <div id="ce-opening" role="status"></div>
  <section id="ug-studio">
    <button class="ug-link" id="ce-back" hidden>‹ Central editorial</button>
    <div id="ce-library">
      <a class="cr-back" href="#painel">‹ Todas as seções</a>
      ${secondary('#divulgacao')}
      <div class="ce-row"><h2>Central editorial</h2><button class="tool ce-main" id="ce-create">＋ Criar</button></div>
      <p id="ce-notice" role="status"></p>
      <details id="ia-pending" hidden></details>
      <div id="ce-index"></div>
      <p id="studio-reminders" hidden></p><small id="studio-info" role="status">Conferindo as pautas…</small>
      <details id="ce-agenda"><summary>Agenda e sugestões</summary>
    <small id="ce-suggestions"></small>
    <details id="ig-week"><summary>Programação editorial sugerida</summary>
    <p>Segunda · No radar e Garimpo<br>Terça · Garimpo por loja<br>Quarta · Da minha estante<br>Quinta · Na vitrola e Garimpo<br>Sexta · Jogos à mesa e o que jogar no fim de semana?<br>Sábado · Vale o play?<br>Domingo · Contraponto</p>
    <small>Independentes e edições extras entram quando houver novidades. A pauta não agenda publicações sozinha.</small></details>
    <div class="ce-suggest"><label for="studio-essay">Tema da semana</label>
    <select id="studio-essay" disabled><option>Buscando ensaios publicados…</option></select>
    <button class="tool" type="button" id="studio-compose" disabled>Preparar para revisão</button>
    <button type="button" id="new-rank" class="tool">Criar ranking</button></div></details>
    <section id="studio-cards" class="cr-box"></section>
    </div><div class="studio-layout"><label for="studio-list" hidden>Sua pauta</label>
    <select id="studio-list" hidden disabled><option>Buscando rascunhos…</option></select>

    <div id="studio-editor"></div><details id="ig-history"></details></div></section></div></div>`;
  libraryTools(root.querySelector('#studio-cards')).catch(()=>{});
  fitMenu(root.querySelector("#curadoria"));
  app.refreshCounts();
  const box=root.querySelector("#ug-studio"),$=q=>box.querySelector(q),select=$('#studio-list'),editor=$('#studio-editor');
  let saved=[],ideas=[],current,prices,story=false,dirty=false,busy=false,file=null;
  const active=()=>isAdmin()&&box.isConnected;
  let feedConflict,storyConflict;
  const source=()=>feedConflict?.base||saved.find(r=>r.id===current?.id)||ideas.find(r=>r.id===current?.id);
  const pending=()=>ideas.filter(r=>!saved.some(s=>s.id===r.id));
  const storyTexts=new Map(),storyEdits=new Map(),unavailableStories=new Set();
  const storyReady=id=>!unavailableStories.has(id)&&storyTexts.get(id)!==undefined&&!storyConflict;
  const storyUnavailable='Não consegui conferir a legenda do Story. Tente novamente antes de editar ou enviar.';
  let saving=null;
  function unsaved(destination){
    if($('#ia-editor')?.hasEdits?.()||$('#ig-check input')?.value.trim())return true;
    // Apenas o retorno à lista aguarda a gravação. Fechar a aba ainda pede confirmação.
    if(saving&&destination==='#divulgacao')return saving.story?dirty:storyEdits.size>0;
    return dirty||storyEdits.size>0;
  }
  protect(box,unsaved);
  let jobs=[],peak=19,reserves=[],kits=[],storyKits=[],historyReady=false;
  let opening=0,listTop=0,fromList=false,ideasReady=false,routePending=false;
  const routeId=()=>{
    const id=location.hash.slice('#divulgacao/'.length);
    try{return decodeURIComponent(id)}catch{return id}
  };
  const openingNotice=root.querySelector('#ce-opening');
  function openingPost(value){
    openingNotice.textContent=value?'Abrindo pauta…':'';
    if(value)box.setAttribute('aria-busy','true');else box.removeAttribute('aria-busy');
  }
  const rankShortcuts=new Map();
  async function openEntry(id,original=false){
    if(busy||!active())return;
    const seq=++opening;
    const reopening=current?.id===id&&(!!feedConflict||current.content.storyOnly);
    if(reopening)editor.inert=true;
    const post=saved.find(row=>row.id===id);
    if(post){
      openingPost(true);
      try{
        const [[row],caption]=await Promise.all([
          request('ug_divulgacao?select=*&id=eq.'+encodeURIComponent(id)),
          readStory(request,id).catch(()=>undefined),history().catch(()=>{})
        ]);
        if(!active()||seq!==opening)return;
        if(!row&&!current)return missingEntry();
        if(!row)throw Error();
        if(row.id!==id||!row.content)throw Error();
        const slug=await registeredRankShortcut(request,row).catch(()=>null);
        if(!active()||seq!==opening)return;
        rankShortcuts.set(id,slug);
        saved=saved.map(p=>p.id===id?row:p);
        if(!storyEdits.has(id)){
          unavailableStories.delete(id);
          storyTexts.set(id,caption);
          storyConflict=null;
        }
      }catch{if(active()&&seq===opening)app.toast('Não consegui carregar esta pauta. Tente novamente.');return}
      finally{if(reopening)editor.inert=false;if(seq===opening)openingPost(false)}
    }
    if(!active()||busy||seq!==opening)return;
    feedConflict=null;
    edit(id,null,0,original);
    if(original&&!current?.content.storyOnly)format('content');
  }
  const shelf=library($('#ce-index'),ctx,openEntry,filter=>{
    const note=$('#studio-reminders');
    note.hidden=filter==='archived'||!note.textContent;
  });
  let mode='feed',editing=false;
  function returnList(message=''){
    opening++;editor.inert=false;openingPost(false);
    feedConflict=storyConflict=null;
    clearTimeout(autosave);dirty=false;storyEdits.clear();loading++;batch=null;current=null;
    editor.onclick=null;editor.replaceChildren();editor.hidden=true;
    $('#ce-library').hidden=false;$('#ce-back').hidden=true;$('#ig-history').hidden=false;
    $('#ce-notice').textContent=message||(!historyReady?'Histórico indisponível. Tentando reconectar…':'');
    list();shelf.refresh();
    requestAnimationFrame(()=>{if(active()&&!current)window.scrollTo({top:message?0:listTop,behavior:'instant'})});
  }
  function missingEntry(){
    window.history.replaceState(null,'','#divulgacao');
    returnList('Pauta não encontrada. Confira o endereço ou escolha outra pauta.');
  }
  function beginSave(story=false){
    saving={story,url:location.href,state:window.history.state,top:scrollY};
    busy=true;select.disabled=true;if($('fieldset'))$('fieldset').disabled=true;
    controls();
  }
  function finishBusy(message='',failed=false){
    busy=false;select.disabled=false;
    if($('fieldset'))$('fieldset').disabled=false;
    const attempt=saving;saving=null;
    if(!routePending||!active())return;
    routePending=false;
    if(attempt&&failed&&!routeId()){
      window.history.pushState(attempt.state,'',attempt.url);
      requestAnimationFrame(()=>{if(active()&&location.href===attempt.url)window.scrollTo({top:attempt.top,behavior:'instant'})});
    }else if(message&&!routeId())returnList(message);
    else queueMicrotask(routeStudio);
  }
  function routeStudio(){
    if(!active())return;
    // O gesto de voltar também pode chegar durante uma gravação.
    if(busy){routePending=true;return}
    const id=routeId();
    if(!id)return returnList();
    if(id===current?.id)return;
    if(current)returnList();
    if(saved.some(r=>r.id===id)||ideas.some(r=>r.id===id))return openEntry(id,!!window.history.state?.ugOriginal);
    if(ideasReady)missingEntry();
  }
  $('#ce-back').onclick=()=>{
    if(routePending||window.history.state?.ugDialog)return;
    // O guardião de editores já pede confirmação no hashchange do Voltar.
    if(fromList)return window.history.back();
    if(unsaved('#divulgacao')&&!confirm(discard))return;
    window.history.replaceState(null,'','#divulgacao');
    routeStudio();
  };
  async function afterClosing(button,open){
    button.disabled=true;
    const url=location.href;
    // O fechamento consome uma entrada própria do histórico. Só crie a próxima depois do Voltar.
    const closed=window.history.state?.ugDialog&&new Promise(resolve=>window.addEventListener('popstate',resolve,{once:true}));
    ctx.close();
    if(closed)await closed;
    if(active()&&location.href===url&&!current&&!busy)open();
  }
  function fromSheet(via){
    if(!active())return;
    if(busy||routePending)return app.toast('Aguarde a operação atual e tente novamente.');
    const work=storyCollection(ctx).find(w=>w.id===via.id&&(!via.gameId||w.game?.id===via.gameId));
    if(!work)return app.toast('Reabra a ficha para preparar o Story.');
    if(unsaved()&&!confirm(discard))return;
    if(current||box.hasAttribute('aria-busy'))returnList();
    prepareStory(work);
  }
  function prepareStory(work){
    if(!work)return app.toast('Reabra a ficha para preparar o Story.');
    const draft=storyDraft([storyItem(work)]);
    ideas.unshift(draft);list();openEntry(draft.id);
  }
  function chooseWork(vertical=false){
    ctx.modal(vertical?'Story do acervo':'Escolher do acervo',`<div class="ce-create ce-choose">
      <label>Quadro<select>${collectionShows.map(([key,kind,,kinds])=>`<option value="${key}">${kind} · ${kinds.join(', ')}</option>`).join('')}</select></label>
      <label>Buscar por título ou autor<input type="search"></label>
      <small>Toque na obra para preparar uma nova pauta. Confira os cartões e salve como rascunho.</small>
      <div class="ce-list"></div><button class="tool" data-more>Mostrar mais</button></div>`);
    const panel=document.querySelector('#ug-body .ce-choose');
    const query=panel.querySelector('input'),selectShow=panel.querySelector('select');
    const results=panel.querySelector('.ce-list'),more=panel.querySelector('[data-more]');
    let limit=20;
    function draw(){
      const key=selectShow.value,kinds=collectionShows.find(s=>s[0]===key)[3];
      const search=keyOf(query.value.trim());
      const pool=vertical?storyCollection(ctx).filter(w=>storyItem(w).key===key):key==='game'?ctx.games().filter(w=>!w.private&&!w.game?.private):ctx.works().filter(w=>w.published&&kinds.includes(w.kind));
      const works=pool.filter(w=>w.title&&keyOf(w.title+' '+(w.creator||'')).includes(search))
        .sort((a,b)=>a.title.localeCompare(b.title,'pt-BR',{numeric:true}));
      results.replaceChildren();
      if(!works.length)results.textContent='Nenhuma obra encontrada neste quadro.';
      for(const work of works.slice(0,limit)){
        const button=document.createElement('button');
        const label=[work.title,work.game?storyEdition(work):work.creator].filter(Boolean);
        button.textContent=label.join(' · ');
        button.onclick=()=>afterClosing(button,()=>{
          if(vertical)return prepareStory(work);
          const draft=chosenDraft(work,today(),ctx.reference);
          ideas.unshift(draft);list();openEntry(draft.id);
        });
        results.append(button);
      }
      more.hidden=works.length<=limit;
    }
    query.oninput=selectShow.onchange=()=>{limit=20;draw()};
    more.onclick=()=>{limit+=20;draw()};
    draw();selectShow.focus({preventScroll:true});
  }
  $('#ce-create').onclick=()=>{
    ctx.modal('Criar pauta',`<div class="ce-create">
      <a class="tool" href="#painel/grifos">Grifo nosso</a><a class="tool" href="#painel/extra">Grifo Extra</a>
      <a class="tool" href="#contraponto/editar/novo">Contraponto</a><a class="tool" href="#painel/carta">Carta do Grifo</a>
      <button class="tool" data-story-work>Story do acervo</button>
      <button class="tool" data-choose-work>Escolher do acervo</button>
      <button class="tool" data-ranking-new>Criar ranking</button>
      <button class="tool" data-agenda>Outros quadros e tema da semana</button></div>`);
    document.querySelector('[data-choose-work]').onclick=()=>chooseWork();
    document.querySelector('[data-story-work]').onclick=()=>chooseWork(true);
    document.querySelector('[data-ranking-new]').onclick=e=>afterClosing(e.currentTarget,()=>$('#new-rank').click());
    document.querySelector('[data-agenda]').onclick=()=>{ctx.close();$('[data-filter=idea]').click();$('#ce-agenda').open=true};
  };
  box.addEventListener('source-saved',async()=>{
    shelf.refresh();
    if(current?.content.grifoId)readGrifo?.();
    if(current?.content.extraId){
      const target=current,base=source();
      extraSource=null;controls();
      // Ao salvar o original, o banco invalida o material. Só avançamos a revisão
      // local se a única diferença for a marca automática de revisão pendente.
      try{
        const [row]=await request('ug_divulgacao?select=*&id=eq.'+encodeURIComponent(target.id));
        if(current!==target||!active())return;
        const original=c=>JSON.stringify({...c,extraStale:undefined});
        if(row?.id===target.id&&row.revision===base.revision+1&&row.status==='draft'&&
          row.content.extraStale===true&&original(row.content)===original(base.content)){
          current.revision=row.revision;current.updated_at=row.updated_at;current.status=row.status;current.content.extraStale=true;
          saved=saved.map(r=>r.id===row.id?row:r);list();
        }
      }catch{app.toast('Confira a versão da divulgação antes de salvar.')}
      if(current===target&&active()){
        $('#extra-review pre').textContent='';
        loadPictures();controls();
      }
    }
  });
  const links=pendingLinks(app.user()?.id);
  const jobFor=id=>jobs.find(j=>j.post===id);
  const waitingHistory=id=>!historyReady&&current?.id===id&&current.status==='approved';
  const locked=id=>waitingHistory(id)||['queued','running','sending','sent','uncertain'].includes(jobFor(id)?.state);
  const dateTime=d=>new Date(d).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  const attemptTime=d=>new Date(d).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit'});
  const schedule=()=>{
    let next=Date.parse(today()+'T'+String(peak).padStart(2,'0')+':00:00-03:00');
    if(next<Date.now()+900000)next+=86400000;
    while(jobs.some(j=>j.state==='queued'&&Math.abs(Date.parse(j.due)-next)<3600000))next+=3600000;
    return next;
  };
  async function instagram(body){
    if(!await app.ensureSession()||!active())throw Object.assign(Error('Entre novamente.'),{status:401,beforeRequest:true});
    return app.api('/functions/v1/ug-instagram',{method:'POST',body:JSON.stringify(body)});
  }
  const collabLabels={solo:'Só @universo.gryphon',pending:'Convite pendente',confirmed:'Colaboração confirmada'};
  const collabOptions=Object.entries(collabLabels).map(([v,label])=>`<option value="${v}">${label}</option>`).join('');
  const collabInfo=j=>j.state==='sent'?collabLabels[j.collaboration]||'Sem registro':
    j.collaboration==='pending'&&['queued','running','sending'].includes(j.state)?'Com convite a @fabiosouza.psi':'';
  function changedCover(c){
    // O Grifo nosso usa a foto da própria pauta. O Extra depende da foto atual do site.
    return c.extraId&&(sourceError||extraWarning(c,extraSource));
  }
  function coverForIndex(){
    const c=current.content;
    if(changedCover(c)||c.extraId&&!pictures.extraCover)return null;
    try{return !dirty&&!loadingPhotos&&!coverError?thumbnail(current.content,coverPictures,customImage):null}
    catch{return null}
  }
  function openSelections(){
    if(mode!=='feed')format('feed');
    const node=$('#ia-editor');
    if(!node||node.hidden)return;
    $('#ce-options').hidden=false;node.open=true;refreshEditor();
    (node.querySelector('[data-recover]')||node.querySelector('summary')).focus();
  }
  function differentSelection(options,ids){
    return options.some(t=>JSON.stringify(t.ids)!==JSON.stringify(ids));
  }
  function checkSelections(ids,options=links.choices(current,jobFor(current.id)),revision=false){
    if(!differentSelection(options,ids))return true;
    const warning=revision?
      'A nova versão deixará para trás uma seleção de fichas diferente. Cancelar permite conferir e recuperar as fichas sem perder a edição. OK continua sem levar essa seleção para a nova versão.':
      (options.some(t=>!t.stored)?'Há uma seleção local':'Há uma seleção guardada')+' diferente das fichas desta tela. Confira o histórico e o perfil para evitar repetir o envio. Cancelar abre as seleções para conferir ou recuperar. OK mantém as fichas da tela e avança para a confirmação.';
    if(confirm(warning))return true;
    prepareIndex(jobFor(current.id));openSelections();return false;
  }
  function prepareIndex(j){
    const node=$('#ia-editor');
    if(!node)return;
    const sent=j?.state==='sent',c=current.content;
    const options=links.choices(current,j);
    const frozen=!historyReady||locked(current.id);
    node.hidden=story||(sent?(!historyReady||j.revision!==current.revision||current.status!=='approved'):frozen&&!options.length);
    const shortcut=$('#ia-choices');
    shortcut.hidden=mode!=='feed'||node.hidden||!options.length;
    const stored=options.filter(t=>t.stored).length;
    shortcut.textContent=stored===options.length?'Ver seleções guardadas ('+stored+')':
      stored?'Ver seleções ('+stored+' guardadas e '+(options.length-stored)+' só nesta aba)':
      'Ver seleções só nesta aba ('+options.length+')';
    shortcut.onclick=openSelections;
    const warning=$('#ia-revision');
    function updateWarning(){
      warning.hidden=!dirty||onlyDate||!differentSelection(options,node.selected?.());
    }
    node.onSelectionChange=updateWarning;
    updateWarning();
    if(node.hidden||(sent&&busy))return;
    function renderChoices(){
      node.showCopies(options.map(t=>({...t,time:t.at?attemptTime(t.at):'horário indisponível'})),!sent&&frozen,(option,discard)=>{
        if(!active()||busy||!node.isConnected)return false;
        const available=links.choices(current,jobFor(current.id)).some(t=>t.key===option.key);
        if(!available||discard&&!links.discard(option)){
          app.toast('Não consegui acessar essa cópia. Confira as seleções disponíveis.');
          prepareIndex(jobFor(current.id));return false;
        }
        if(discard){
          const message=$('#ig-message');
          if(message.selection===JSON.stringify(option.ids)&&/Seleção guardada neste aparelho|Não foi possível guardar a seleção/.test(message.textContent)){
            message.textContent='Cópia descartada. Confira o histórico antes de repetir qualquer pedido.';
            delete message.selection;
            $('#ia-local')?.remove();
          }
          prepareIndex(jobFor(current.id));
        }
        return true;
      });
    }
    if(node.dataset.mode===(sent?'sent':'new')){
      if(sent&&j.index_version&&!j.index_review)node.compareSaved?.(j.index_ids);
      if(sent&&missingThumbs)node.updateThumbnail?.(missingThumbs.has(j.post),j.index_waived);
      renderChoices();
      return;
    }
    // A releitura pode trazer um registro feito por outra aba. Conserve
    // as marcas locais sem substituir os vínculos do arquivo automaticamente.
    const wasChoosing=sent&&node.dataset.mode==='new';
    node.dataset.mode=sent?'sent':'new';
    const target=current;
    const review=sent&&(!j.index_version||j.index_review);
    const recovered=sent?links.recover(j):null;
    // Se os relógios divergirem, não invente uma correspondência. Preserve a
    // escolha que ainda está aberta, sem importá-la em outra aba ou revisão.
    const unmatched=review&&!recovered&&node.awaiting&&!options.some(t=>t.key===node.awaiting&&t.matched);
    const local=wasChoosing&&(node.hasEdits?.()||unmatched||node.awaiting&&!review)?node.selected():null;
    delete node.awaiting;
    const job=sent?{link:j.link,ids:review?recovered:j.index_ids,recovered:!!recovered,review,
      volatile:!!recovered&&!links.persisted(j,recovered),
      saved:review?null:j.index_ids,
      missing:missingThumbs?.has(j.post)||j.hasPhoto===false||!!j.index_waived,waived:j.index_waived}:null;
    let previous=j?.index_version||0;
    node.selected=indexEditor(node,ctx,c,job,async(ids,url,photoOnly,waive)=>{
      if(target!==current||!active()||busy||dirty)throw Error('Reabra a publicação salva.');
      let photo=waive?'':job.waived&&!photoOnly?null:coverForIndex();
      if(photoOnly){
        if(!waive){
          if(loadingPhotos)throw Error('Aguarde o carregamento da capa e tente novamente.');
          if(changedCover(c))throw Error('O Extra mudou ou saiu do ar. '+(job.missing?'Você pode manter o cartão sem miniatura.':'A imagem anterior foi mantida.'));
          if(!photo)throw Error(photoIssue||'No Feed, toque em Editar cartão e em Recarregar cenas.');
        }
        ids=null;url=null;
      }
      // A versão pertence ao formulário aberto, mesmo se o histórico mudar.
      const write=()=>request('rpc/ug_index_instagram','POST',{item:target.id,rev:target.revision,
        previous,permalink:url,ids,photo,attempt:j.due});
      let version,stale=false;
      try{version=await write()}
      catch(e){
        if(!photo||!e.message?.includes('A imagem original mudou'))throw e;
        if(photoOnly)throw Error('A imagem original mudou ou saiu do ar. Reabra a pauta para conferir.');
        // Recusa explícita da imagem. Gravar só as referências com a mesma trava.
        stale=true;photo=null;version=await write();
      }
      if(version!==previous+1)throw Error('Não consegui confirmar a gravação. Confira o arquivo antes de tentar de novo.');
      previous=version;
      if(!photoOnly){
        job.review=false;
        links.resolved(j,ids);
        if(active()&&target===current){
          $('#ia-local')?.remove();
          $('#ig-message').textContent='Fichas salvas no arquivo. Nenhum envio ao Instagram.';
        }
      }
      const live=jobFor(target.id);
      if(live&&live.revision===target.revision&&!(live.index_version>version)){
        Object.assign(live,{link:url||live.link,index_ids:ids??live.index_ids,index_version:version,index_review:job.review});
        if(waive||photo)live.index_waived=waive;
        if(photo){live.hasPhoto=true;missingThumbs?.delete(target.id)}
      }
      ctx.igArchive?.invalidate();
      if(active()){archiveNotices();if(target===current)controls()}
      return photo?true:stale||changedCover(c)?'stale':coverError?'unavailable':false;
    },ids=>{
      if(target!==current||busy)return;
      if(['draft','idea'].includes(current.status)){
        c.archiveWorks=ids;
        editor.markArchive?.();
      }
      node.onSelectionChange?.();
    },sent?local:editor.pendingPicks);
    updateWarning();
    renderChoices();
    if(local&&node.hasEdits?.())$('#ig-message').textContent+=' Mantive as escolhas desta aba. Confira as fichas antes de salvar no arquivo.';
    editor.pendingPicks=null;
  }
  async function indexRegistered(item,rev,ids,photo,ticket,attempt=null){
    const pending={post:item,revision:rev,due:attempt,manual:!attempt};
    links.remember(pending,ids,ticket);
    const form=$('#ia-editor');
    try{
      if(!attempt){
        const [manual]=await request('ug_envios?select=due&manual=eq.true&post=eq.'+encodeURIComponent(item)+'&revision=eq.'+rev);
        if(!manual?.due)throw Error();
        attempt=pending.due=manual.due;
        links.remember(pending,ids,ticket);
      }
      const version=await request('rpc/ug_index_instagram','POST',{item,rev,previous:0,permalink:null,ids,photo,attempt});
      if(version!==1)throw Error('Gravação sem confirmação.');
      links.finish(ticket);
      links.resolved(pending,ids);
      form?.markSaved?.(ids);
      if(active()&&current?.id===item)$('#ia-local')?.remove();
      const live=jobFor(item);
      if(live?.manual&&live.revision===rev){
        Object.assign(live,{index_ids:ids,index_version:version,due:attempt,hasPhoto:!!photo});
        if(photo)missingThumbs?.delete(item);else missingThumbs?.add(item);
      }
      ctx.igArchive?.invalidate();
      return ' Fichas salvas no arquivo.'+(photo?'':' Confira a miniatura em No Instagram.');
    }catch{
      const safe=links.persisted(pending,ids)||links.stored(ticket.key,ids);
      if(safe)form?.markSaved?.(ids,picks=>links.persisted(pending,picks)||links.stored(ticket.key,picks));
      return ' Confira as fichas em No Instagram. '+selectionNotice(safe,ids);
    }
  }
  function selectionNotice(stored,ids){
    if(active())$('#ig-message').selection=JSON.stringify(ids);
    // Mesmo sem histórico, as obras precisam continuar disponíveis para anotar.
    if(!stored&&active()){
      $('#ia-local')?.remove();
      const panel=document.createElement('details'),summary=document.createElement('summary');
      panel.id='ia-local';summary.textContent=ids.length?'Ver fichas desta aba ('+ids.length+')':'Seleção vazia nesta aba';
      panel.append(summary);
      const names=new Map(ctx.indexWorks().map(w=>[w.id,[w.title,w.kind,w.creator].filter(Boolean).join(' · ')]));
      for(const id of ids){
        const line=document.createElement('div');
        line.textContent=names.get(id)||'Ficha indisponível';panel.append(line);
      }
      $('#ig-message').after(panel);
    }
    return (stored?'Seleção guardada neste aparelho. Gravação no arquivo sem confirmação.':'Não foi possível guardar a seleção neste aparelho. Anote as fichas antes de sair.')+' Não repita o envio.';
  }
  function lostReceipt(error,ticket,form,ids){
    if(!ticket)return error.message;
    // A função também devolve 400 se perdeu a resposta do banco após gravar.
    const unknown=error.status===400&&error.message==='Não foi possível concluir a operação. Confira o histórico.';
    if(!unknown&&error.status>=400&&error.status<500&&error.status!==408){
      if(error.beforeRequest)links.finish(ticket);
      else links.refused(ticket);
      return error.message;
    }
    const safe=links.stored(ticket.key,ids);
    form.awaiting=ticket.key;
    if(safe)form.markSaved?.(ids,picks=>links.stored(ticket.key,picks));
    return 'Pedido sem confirmação. Confira o histórico e o perfil antes de continuar. '+selectionNotice(safe,ids);
  }
  function renderCheck(j){
    const panel=$('#ig-check');
    if(!panel)return;
    panel.hidden=mode!=='feed'||j?.state!=='uncertain'||j.revision!==current.revision;
    if(panel.hidden&&j?.state==='uncertain'&&panel.dataset.attempt===j.due)return;
    if(panel.hidden){panel.replaceChildren();delete panel.dataset.attempt;return}
    if(panel.dataset.attempt!==j.due){
      panel.dataset.attempt=j.due;
      panel.innerHTML=`<b>A conferir · ${attemptTime(j.due)}</b>
        <strong>O post apareceu no Instagram?</strong>
        <span>Abra o perfil e confira antes de responder.</span>
        <a class="ug-link" target="_blank" rel="noopener noreferrer" href="https://www.instagram.com/universo.gryphon/">Abrir @universo.gryphon ↗</a>
        <div class="ug-actions"><button class="tool" type="button" data-yes>Sim, foi publicado</button>
          <button class="tool" type="button" data-no>Não foi publicado</button></div>
        <small data-delay></small>
        <div data-proof hidden><label>Link da publicação<input type="url" autocomplete="off" placeholder="https://www.instagram.com/p/…"></label>
          <button type="button" class="tool" data-confirm>Confirmar registro</button></div>`;
      const input=panel.querySelector('input');
      panel.querySelector('[data-yes]').onclick=()=>{panel.querySelector('[data-proof]').hidden=false;input.focus()};
      panel.querySelector('[data-no]').onclick=()=>resolveCheck(j,false);
      panel.querySelector('[data-confirm]').onclick=()=>resolveCheck(j,true,input);
      input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();panel.querySelector('[data-confirm]').click()}};
      const delay=Date.parse(j.updated)+600000-Date.now();
      if(delay>0){
        const no=panel.querySelector('[data-no]'),note=panel.querySelector('[data-delay]');
        no.disabled=true;
        note.textContent='A Meta ainda pode terminar o envio. Aguarde até '+dateTime(Date.parse(j.updated)+600000)+' para responder “Não”.';
        setTimeout(()=>{no.disabled=false;note.textContent=''},Math.min(delay+1000,2147483647));
      }
    }
    panel.inert=busy||!historyReady;
  }
  async function resolveCheck(j,published,input){
    if(!active()||!historyReady||busy||current?.id!==j.post||jobFor(j.post)?.due!==j.due)return;
    const msg=$('#ig-message'),permalink=published?postLink(input.value):null;
    if(published&&!permalink){msg.textContent='Cole o link do post ou Reel publicado.';input.focus();return}
    if(!confirm(published?'Registrar esta publicação no arquivo do site? Nada será reenviado.':
      'Você conferiu o perfil e o post não apareceu? Se o post estiver no ar, um novo envio vai repeti-lo. Nada será enviado agora.'))return;
    busy=true;controls();
    msg.textContent='Conferindo o registro…';
    let result,error,live;
    try{
      const clean=await instagram({action:'cleanupUncertain',id:j.post,revision:j.revision,attempt:j.due});
      if(!clean?.ok)throw Error('Não consegui conferir as artes da tentativa.');
      result=await request('rpc/ug_resolver_envio','POST',{item:j.post,rev:j.revision,attempt:j.due,published,permalink});
    }catch(e){error=e}
    // Nunca repetir uma gravação incerta. Uma nova leitura pode comprovar a resposta.
    ctx.igArchive.invalidate();
    try{await history();live=jobFor(j.post)}catch{}
    const same=live?.due===j.due&&live?.revision===j.revision;
    const state=published?'sent':'canceled';
    const confirmed=result===state||(!error?.status&&same&&live.state===state&&(!published||live.link===permalink));
    // Uma resposta definitiva não depende de uma segunda leitura bem-sucedida.
    if(result===state&&!live){
      const local=jobFor(j.post);
      if(local?.state==='uncertain'&&local.revision===j.revision&&local.due===j.due){
        Object.assign(local,{state,link:permalink,updated:published?j.due:new Date().toISOString(),
          result:published?'Publicação conferida por você no Instagram.':'Você conferiu que o post não foi publicado.'});
        if(active()){drawHistory();archiveNotices();controls()}
      }
    }
    const feedback=confirmed?(published?'Publicação registrada. Nada foi reenviado.':'Envio cancelado. Nada foi enviado.'):
      !same||live.state!=='uncertain'?'O histórico mudou ou não pôde ser consultado. Reabra a pauta antes de continuar.':
      error?.status?error.message:'Não consegui confirmar o registro. Reabra a pauta e confira o histórico.';
    finishBusy(feedback);
    if(!active()||current?.id!==j.post)return;
    if(confirmed&&!published&&jobFor(j.post)?.state==='canceled'&&current.content.extraId&&!dirty){
      const rows=await request('ug_divulgacao?select=*&id=eq.'+encodeURIComponent(j.post)).catch(()=>[]);
      if(!active()||current?.id!==j.post)return;
      if(rows[0]&&!dirty&&rows[0].revision!==current.revision){
        saved=saved.map(p=>p.id===j.post?rows[0]:p);edit(j.post);list();
      }
    }
    $('#ig-message').textContent=feedback;
    controls();
  }
  function refreshPublish(){
    const j=jobFor(current.id),block=locked(current.id);
    renderCheck(j);
    const states={queued:'Agendado para',running:'Preparando na Meta',sending:'Enviando',sent:j?.manual?'Publicado pelo celular':'Publicado',uncertain:'A conferir',failed:'Falha',canceled:'Cancelado'};
    $('#ig-receipt').innerHTML=j?`<b>${states[j.state]} · ${dateTime(j.state==='queued'?j.due:j.updated)}</b> ${esc(j.result||'')} ${esc(collabInfo(j))}
      ${/^https:\/\/(www\.)?instagram\.com\//.test(j.link)?`<a class="ug-link" href="${esc(j.link)}" target="_blank" rel="noopener">Ver publicação ↗</a>`:''}`:'';
    if(block)$('#ig-swap').hidden=true;
    $('#ig-cancel').hidden=!historyReady||busy||j?.state!=='queued';
    const c=current.content,music=musicMode(c),track=c.music||{};
    const savedPost=!dirty&&['draft','approved'].includes(current.status);
    const unavailable=block||story||!historyReady||!savedPost;
    const problem=!!$('#studio-alert').textContent||!!(c.extraId||c.grifoId)&&current.status!=='approved';
    $('#ig-delivery-box').hidden=story||j?.state==='sent';
    $('#ig-delivery').disabled=block||busy||!historyReady||current.status==='archived';
    $('#ig-invite').disabled=$('#ig-delivery').disabled;
    $('#ig-invite-hint').textContent=c.inviteProfessional===true?
      (music||c.delivery!=='automatic'?'No iPhone, convide @fabiosouza.psi ao publicar.':'Ao publicar, a Central enviará o convite a @fabiosouza.psi.')+' Aceite pelo perfil profissional e confirme no histórico.':
      'A publicação fica apenas em @universo.gryphon.';
    prepareIndex(j);
    $('#ig-collab-record').hidden=story||j?.state!=='sent';
    if(j?.state==='sent'&&$('#ig-outcome').dataset.saved!==j.collaboration){
      $('#ig-outcome').value=j.collaboration;
      $('#ig-outcome').dataset.saved=j.collaboration;
    }
    $('#ig-update').disabled=busy||!historyReady||!j||$('#ig-outcome').value===j.collaboration;
    $('#ig-music').hidden=!music;
    for(const input of box.querySelectorAll('[data-music]'))input.readOnly=$('#ig-delivery').disabled;
    $('#ig-track-copy').disabled=!track.title?.trim();
    const listen=$('#ig-listen');
    listen.hidden=!musicQuery(track)&&!track.url;
    listen.href=musicURL(track);
    listen.textContent=musicURL(track)===track.url?'Ouvir referência ↗':'Buscar gravação ↗';
    const excessTags=hashtagCount(c.caption)>5;
    $('#ig-form').hidden=current.status!=='approved'||c.delivery!=='automatic'||music||unavailable||problem||excessTags;
    $('#ig-phone').hidden=block||story||current.status==='archived';
    $('#studio-story-tools').hidden=!story||current.status==='archived';
    for(const group of editor.querySelectorAll('[data-feed-only]'))group.hidden=story;
    $('#ig-history').hidden=story;
    $('#story-save').hidden=!storyEdits.has(current.id)||current.status==='idea';
    $('#studio-copy').hidden=story;
    const post=publishedLink(j,current.id,current.revision);
    if(c.rankingVersion&&needsPostLink(c)){
      const field=$('#studio-wa');
      if(field.dataset.post!==(post||'')){
        field.value=rankingMessage(c.whatsapp,post,c.manualRankLink?undefined:rankShortcuts.get(current.id));
        field.dataset.post=post||'';
      }
      const hint=$('#studio-wa-hint');
      const unchecked=rankShortcuts.get(current.id)===null&&!c.manualRankLink;
      hint.hidden=!!post&&!unchecked;
      hint.textContent=unchecked?'Não consegui conferir o atalho antigo. Mantive o texto. Confira os links antes de copiar.':
        'O link entra depois da publicação, quando você registrar o endereço do post no Instagram.';
      if(!field.value.trim())$('#studio-copy-wa').disabled=true;
    }
    const showLink=!!post||(c.grifoId?!!grifoLink:c.extraId?!!extraSource?.published_at&&!extraWarning(c,extraSource):!needsPostLink(c));
    $('#studio-link').hidden=!showLink;
    $('#studio-link').textContent=post?'Copiar link da publicação':'Copiar link do Story';
    $('#story-sticker-name').parentElement.hidden=!showLink;
    $('#story-sticker-name').textContent=post?'Ver publicação':$('#story-sticker-name').dataset.label;
    $('#story-sticker').hidden=!showLink;
    $('#studio-files p').hidden=story||!showLink;
    const longStory=$('#story-text').value.length>90;
    const ready=storyReady(current.id)&&!waitingHistory(current.id);
    $('#story-copy').disabled=!oneLine($('#story-text').value);
    $('#story-save').disabled=busy||!ready||current.status==='idea'||longStory||!oneLine($('#story-text').value)||!storyEdits.has(current.id);
    $('#story-text').readOnly=busy||!ready;
    $('#story-email').disabled=!ready||current.status!=='approved'||!story||!savedPost||busy||problem||longStory||!file;
    const storySent=storyKits.find(k=>k.post===current.id&&k.revision===current.revision)?.accepted;
    $('#story-hint').textContent=!savedPost?'Volte ao Feed e salve o rascunho para enviar o Story.':
      problem?($('#studio-alert').textContent?'':'Conclua a revisão no Feed para enviar a arte.'):storySent?'Story enviado em '+dateTime(storySent)+' (Brasília).':
      post?'O e-mail inclui o link da publicação no Instagram.':
      showLink?'Você recebe a arte, a legenda curta e o endereço para a figurinha de link. A publicação fica com você.':
      'Você recebe a arte e a legenda do Story.';
    for(const b of box.querySelectorAll('[data-format]'))b.disabled=busy;
    $('#ig-email').disabled=current.status!=='approved'||unavailable||busy||problem||excessTags||music&&!track.title?.trim();
    $('#ig-record').hidden=story||block||!['draft','approved'].includes(current.status);
    // Registrar um post feito pelo autor é diferente de enviar de novo uma adaptação desatualizada.
    const changedGrifo=!!c.grifoId&&!!grifoSource&&grifoSource.revision!==c.grifoRevision&&!sourceError;
    $('#ig-manual').disabled=!savedPost||!historyReady||busy||block||!!(c.extraId||c.grifoId)&&problem&&!changedGrifo;
    $('#ig-record-hint').textContent=dirty?'Salve as alterações para registrar o post.':changedGrifo?
      'O Grifo nosso mudou. Registre apenas se esta versão já foi publicada no Instagram. Nada será enviado.':
      'O registro com link inclui a publicação aprovada em No Instagram. A postagem não será repetida.';
    const sent=kits.find(k=>k.post===current.id&&k.revision===current.revision)?.accepted;
    $('#ig-hint').textContent=!savedPost?'Salve o rascunho para enviar a versão atual ao seu e-mail.':
      music&&!track.title?.trim()?'Informe a faixa antes de enviar por e-mail.':
      sent?'Enviado ao seu e-mail em '+dateTime(sent)+' (Brasília).':'O envio para seu e-mail mantém o estado da pauta.';
    if(block){
      for(const id of ['studio-reset','studio-approve','studio-archive','studio-save'])$('#'+id).hidden=true;
    }
    for(const input of box.querySelectorAll('#studio-head,#studio-text,#studio-comment,#studio-wa,#studio-line,#studio-slide,#studio-tag'))input.readOnly=block||busy||current.status==='archived';
    for(const input of box.querySelectorAll('#studio-photo,#studio-theme,#studio-restore,#studio-type'))input.disabled=block||busy||current.status==='archived';
    const ranking=$('#ranking-panel');
    if(ranking)ranking.inert=ranking.disabled=block||busy||current.status==='archived';
    for(const v of box.querySelectorAll('#rank-score,#rank-award'))v.disabled=block||busy||current.status==='archived';
    $('#ig-reminder').hidden=block||story||current.status==='archived';
    $('#ig-slot').textContent=c.reminderAt?'Lembrete para '+dateTime(c.reminderAt)+' (Brasília). Não publica sozinho.':'Só aparece na Central. Salve a pauta para guardar o lembrete.';
    $('#ig-clear-date').hidden=!c.reminderAt;
    $('#ig-send').textContent='Publicar agora';
  }
  let historyRequest=0,poll,missingThumbs,latestHistory;
  function archiveNotices(){
    const node=$('#ia-pending'),buttons=[];
    const codes=new Set();
    for(const j of jobs){
      const row=saved.find(p=>p.id===j.post);
      const uncertain=j.state==='uncertain';
      if(!row||(!uncertain&&(j.state!=='sent'||row.status!=='approved'))||j.revision!==row.revision||row.content.storyOnly)continue;
      const gaps=[],code=postLink(j.link)?.split?.('/')[4];
      if(!code)gaps.push('sem link');
      else if(j.link!==postLink(j.link))gaps.push('conferir link');
      else if(codes.has(code))gaps.push('link repetido');
      else codes.add(code);
      if(missingThumbs?.has(j.post)&&!j.index_waived)gaps.push('sem miniatura');
      if(!j.index_version||j.index_review)gaps.push('conferir fichas');
      if(uncertain)gaps.splice(0,gaps.length,'Conferir publicação no Instagram');
      if(!gaps.length)continue;
      const button=document.createElement('button');
      button.type='button';button.className='ug-link';
      if(uncertain)button.classList.add('ia-urgent');
      button.textContent=row.content.headline+' · '+gaps.join(' e ');
      button.onclick=async()=>{
        await openEntry(j.post);
        if(!active()||current?.id!==j.post||current.content.storyOnly)return;
        format('feed');
        if(uncertain){$('#ig-check a')?.focus();return}
        const section=$('#ia-editor');
        if(!section||section.hidden)return;
        $('#ce-options').hidden=false;section.open=true;refreshEditor();section.querySelector('summary').focus();
      };
      if(uncertain)buttons.unshift(button);else buttons.push(button);
    }
    node.hidden=!buttons.length&&!!missingThumbs;
    const summary=document.createElement('summary');
    summary.textContent='No Instagram · '+buttons.length+(buttons.length===1?' pendência':' pendências');
    node.replaceChildren(summary,...buttons);
    if(!missingThumbs)node.append('Não foi possível conferir as miniaturas.');
  }
  function drawHistory(){
    $('#ig-history').innerHTML=jobs.length?`<summary>Histórico de envios · ${jobs.length}</summary>`+jobs.map(j=>`<p><button class="ug-link" data-history="${esc(j.post)}">${esc(saved.find(s=>s.id===j.post)?.content.headline||j.post)}</button> · ${attemptTime(j.due)} · ${{queued:'Agendado',running:'Preparando',sending:'Enviando',sent:j?.manual?'Publicado pelo celular':'Publicado',uncertain:'A conferir',failed:'Falha',canceled:'Cancelado'}[j.state]} ${esc(collabInfo(j))}</p>`).join(''):'';
    box.querySelectorAll('[data-history]').forEach(b=>b.onclick=()=>{if(!busy&&(!unsaved()||confirm(discard))&&saved.some(s=>s.id===b.dataset.history))openEntry(b.dataset.history)});
  }
  let failures=0;
  function retryHistory(){
    window.removeEventListener('online',retryHistory);
    if(active())history().catch(()=>{});
  }
  function history(){
    clearTimeout(poll);
    window.removeEventListener('online',retryHistory);
    const seq=++historyRequest;
    latestHistory=readHistory(seq).catch(error=>{
      if(seq!==historyRequest)return latestHistory;
      historyReady=false;
      if(active()){
        $('#ce-notice').textContent='Histórico indisponível. Tentando reconectar… Você pode consultar as pautas.';
        // Apenas leitura. Um envio ou uma resposta do dono jamais entra nesta rotina.
        poll=setTimeout(retryHistory,Math.min(60000,5000*2**Math.min(failures++,4)));
        window.addEventListener('online',retryHistory,{once:true});
        controls();
      }
      throw error;
    });
    return latestHistory;
  }
  async function readHistory(seq){
    const deadline=()=>AbortSignal.timeout(15000);
    const [rows,missing]=await Promise.all([ctx.getAll('ug_envios?select=post,revision,state,due,updated,result,link,manual,collaboration,index_ids:archive->works,index_version:archive->version,index_review:archive->reviewWorks,index_waived:archive->noThumb&order=updated.desc,post',deadline),
      ctx.getAll('ug_envios?select=post&state=eq.sent&archive->>thumb=is.null&order=post',deadline).catch(()=>null)]);
    if(seq!==historyRequest)return latestHistory;
    missingThumbs=missing&&new Set(missing.map(j=>j.post));
    // Uma leitura iniciada antes de Salvar não pode devolver o link antigo ao Story.
    if(!active())return;
    links.observe(rows,saved);
    for(const row of rows){
      const live=jobFor(row.post);
      if(live?.due===row.due&&live?.revision===row.revision&&live.index_version>(row.index_version||0)){
        Object.assign(row,{index_version:live.index_version,index_ids:live.index_ids,index_review:live.index_review,index_waived:live.index_waived,link:live.link});
        if(live.hasPhoto)missingThumbs?.delete(row.post);
      }
    }
    jobs=rows;
    clearTimeout(poll);
    if(!active())return;
    if(missing)failures=0;
    historyReady=true;
    if($('#ce-notice').textContent.startsWith('Histórico indisponível'))$('#ce-notice').textContent='';
    drawHistory();
    list();
    controls();
    if(jobs.some(j=>['running','sending'].includes(j.state)||j.state==='queued'&&Date.parse(j.due)<Date.now()))poll=setTimeout(retryHistory,12000);
    else if(!missing)poll=setTimeout(retryHistory,Math.min(60000,5000*2**Math.min(failures++,4)));
  }
  function feedImages(content){
    const images=[],canvas=document.createElement('canvas');
    for(let i=0;i<=pictures.length;i++){
      paint(canvas,content,false,i,pictures,customImage);
      images.push(canvas.toDataURL('image/jpeg',.92).split(',')[1]);
    }
    if(images.length>20)throw Error('O limite é de 20 imagens, contando a capa.');
    return images;
  }
  async function updateCollab(){
    const job=jobFor(current.id),collaboration=$('#ig-outcome').value;
    if(!active()||busy||story||job?.state!=='sent'||job.collaboration===collaboration)return;
    if(!confirm('Registrar “'+collabLabels[collaboration]+'” para “'+current.content.headline+'”? Isso só altera o histórico e as estatísticas do site.'))return;
    const msg=$('#ig-message');
    busy=true;select.disabled=true;if($('fieldset'))$('fieldset').disabled=true;
    try{
      const result=await instagram({action:'collaboration',id:job.post,revision:job.revision,previous:job.collaboration,collaboration});
      job.collaboration=result.collaboration;
      msg.textContent='Histórico atualizado. Nenhum envio ao Instagram.';
      await history().catch(()=>{});
    }catch(e){msg.textContent=e.message||'Não foi possível atualizar o histórico.'}
    finally{finishBusy();controls()}
  }
  function tooManyWorks(ids){
    if(!(ids?.length>maxArchiveWorks))return false;
    app.toast('Mantenha até '+maxArchiveWorks+' fichas em No Instagram.');
    return true;
  }
  async function phone(action){
    const {id,content,revision}=current;
    if(!active()||busy||dirty||locked(id)||$('#ig-'+action).disabled)return;
    if(action!=='manual'||$('#ig-record').hidden)return;
    const link=$('#ig-permalink').value.trim();
    const code=postLink(link)?.split?.('/')[4];
    if(code&&jobs.some(j=>j.state==='sent'&&j.post!==id&&postLink(j.link)?.split?.('/')[4]===code)){
      $('#ig-message').textContent='Este link já está no histórico de outra pauta. Confira o post.';return;
    }
    const collaboration=$('#ig-actual').value;
    const form=$('#ia-editor'),ids=form.selected?.()||[],photo=coverForIndex();
    if(tooManyWorks(ids)||!checkSelections(ids))return;
    if(!confirm('Você já publicou “'+content.headline+'” no Instagram? '+collabLabels[collaboration]+'. O registro bloqueará novos envios desta pauta.'+(link&&(!content.grifoId||current.status==='approved')?' O post aparecerá no arquivo público No Instagram.':'')))return;
    busy=true;select.disabled=true;if($('fieldset'))$('fieldset').disabled=true;controls();
    const msg=$('#ig-message');
    msg.textContent='Registrando no histórico…';
    const skipIndex=content.grifoId&&current.status!=='approved';
    const ticket=skipIndex?null:links.start({post:id,revision:revision+(current.status==='draft'?1:0),
      from:revision,manual:true,link,due:jobFor(id)?.due},ids);
    try{
      const result=await instagram({action,id,revision,link,collaboration});
      if(!Number.isInteger(result?.revision)||result.revision<1)throw Error('Confira o histórico.');
      if(!content.grifoId)current.status='approved';
      current.revision=result.revision;
      saved=saved.map(row=>row.id===id?structuredClone(current):row);
      jobs.unshift({post:id,revision:result.revision,link:postLink(link),manual:true,collaboration,state:'sent',updated:new Date().toISOString(),result:'Publicação manual confirmada por você.'});
      const notice=skipIndex?
        ' Esta versão do Grifo nosso não foi aprovada e fica fora do arquivo público.':await indexRegistered(id,result.revision,ids,photo,ticket);
      msg.textContent='Publicação registrada no histórico. Nenhum novo envio ao Instagram.'+notice;
      await history().catch(()=>{});
    }catch(e){
      msg.textContent=lostReceipt(e,ticket,form,ids)||'Não foi possível concluir. Confira o histórico e o e-mail antes de tentar novamente.';
      if(active())await history().catch(()=>{});
    }
    finally{
      finishBusy();
      if(active()){list();controls()}
    }
  }
  async function enqueue(cancel=false){
    if(!active()||busy||dirty||!historyReady)return;
    const {id,content}=current;
    const revision=current.revision;
    if(!cancel){
      if(locked(id)||story||$('#ig-form').hidden)return;
      if([content.until,...content.items.map(i=>i.until)].some(v=>v&&Date.parse(v)<=Date.now()))return app.toast('A promoção termina antes deste horário.');
    }
    if(!cancel&&(content.delivery!=='automatic'||current.status!=='approved'))return;
    const form=$('#ia-editor'),ids=form.selected?.()||[];
    if(!cancel&&(tooManyWorks(ids)||!checkSelections(ids)))return;
    if(!confirm(cancel?'Cancelar o envio agendado?':`Publicar “${content.headline}” com ${pictures.length+1} ${pictures.length?'imagens':'imagem'} no feed de @universo.gryphon agora${content.inviteProfessional===true?', convidando @fabiosouza.psi como colaborador':', sem colaboração'}?`))return;
    busy=true;select.disabled=true;if($('fieldset'))$('fieldset').disabled=true;
    const msg=$('#ig-message');msg.textContent=cancel?'Cancelando…':'Conferindo o perfil e preparando o envio…';
    const photo=cancel?null:coverForIndex();
    let notice='',ticket;
    try{
      if(cancel)await instagram({action:'cancel',id,revision,attempt:jobFor(id)?.due});
      else{
        await instagram({action:'status'});
        const images=feedImages(content);
        ticket=links.start({post:id,revision,manual:false,due:jobFor(id)?.due},ids);
        const reservation=await instagram({action:'queue',id,revision,inviteProfessional:content.inviteProfessional===true,pages:images});
        if(typeof reservation?.attempt!=='string'||!Number.isFinite(Date.parse(reservation.attempt)))throw Error('Confira o histórico.');
        notice=await indexRegistered(id,revision,ids,photo,ticket,reservation.attempt);
      }
      msg.textContent=cancel?'Agendamento cancelado.':'Envio registrado. Acompanhe a confirmação no histórico.'+notice;
    }catch(e){msg.textContent=lostReceipt(e,ticket,form,ids)||'Falha ao registrar o envio.'}
    finally{
      finishBusy();
      if(active()){list();await history().catch(()=>{});controls()}
    }
  }
  function list(){
    const suggestions=pending(),rows=[...saved,...suggestions];
    $('#ce-suggestions').textContent=suggestions.length+(suggestions.length===1?' sugestão':' sugestões')+' · Garimpo na segunda e na quinta, com extras para quedas de preço.';
    const reminders=saved.filter(r=>r.content.reminderAt&&r.status!=='archived'&&!locked(r.id))
      .sort((a,b)=>Date.parse(a.content.reminderAt)-Date.parse(b.content.reminderAt));
    const note=$('#studio-reminders');
    note.textContent=reminders.length?'Lembretes em Brasília · '+reminders.map(r=>dateTime(r.content.reminderAt)+' · '+r.content.headline).join(' / '):'';
    shelf.update(rows,jobs);
    if(historyReady)archiveNotices();
    const groupOf=row=>jobFor(row.id)?.state==='sent'?'sent':row.status;
    select.innerHTML=['draft','idea','approved','sent','archived'].map((state,i)=>{
      const group=rows.filter(r=>groupOf(r)===state);
      return !group.length?'':`<optgroup label="${['Para revisar','Sugestões da semana','Aprovados','Publicados no Instagram','Arquivo'][i]}">${group.map(({id,content:c})=>`<option value="${esc(id)}">${esc(c.kind)} · ${esc(c.headline)} · ${shortDate(c.date)}</option>`).join('')}</optgroup>`;
    }).join('');
    select.disabled=busy||!rows.length;
    if(current)select.value=current.id;
    else editor.hidden=true;
  }
  let grifoSource,grifoLink,grifoPending,sourceError,extraSource,customImage,rankingTools,autosave,writing=Promise.resolve();
  let grifoFailed=false,onlyDate=false;
  let page=0,pages=[],pictures=[],batch=null;
  function replacement(){
    const rows=current.content.items,prior=rows[page-1];
    if(!prior?.audience)return;
    return reserves.find(i=>i.shop===prior.shop&&i.currency===prior.currency&&!rows.some(r=>keyOf(r.title)===keyOf(i.title)));
  }
  function preview(){
    const canvas=$('.studio-art canvas'),content=current.content;
    $('#studio-pager').hidden=story||!pictures.length;
    const n=story?0:page;
    for(const b of box.querySelectorAll('button[data-page]'))b.setAttribute('aria-pressed',String(+b.dataset.page===n));
    for(const b of box.querySelectorAll('[data-format]'))b.setAttribute('aria-pressed',String(b.dataset.format===mode));
    $('#studio-size').textContent=story?'1080 × 1920 · Story':pictures.length?'1080 × 1350 · '+(n+1)+' de '+(pictures.length+1):'1080 × 1350 · Feed';
    $('#studio-phrase').hidden=!n;
    $('#studio-tools').hidden=story||!content.editorial;
    $('#studio-slide-field').hidden=!n;
    const item=!n&&content.albumCover?content.albumCover:content.items[n?n-1:0];
    if(content.rankingVersion){
      $('#studio-tools details').hidden=!n||!!item.question;
      $('#studio-type').hidden=true;
      $('#rank-score-wrap').hidden=!n||!!item.question;
      $('#rank-score').value=item.score??'';
      $('#rank-award').value=item.award||'';
    }
    if(content.editorial){
      $('#studio-restore').hidden=!item.originalScene;
      if($('#studio-slide').value!==item.title)$('#studio-slide').value=item.title;
      $('#studio-tag-name').textContent=n?'Referência da página':'Subtítulo da capa';
      const tag=(n?item.tag:content.subtitle)||'';
      if($('#studio-tag').value!==tag)$('#studio-tag').value=tag;
      if(content.extraId||content.montage)$('#studio-tools details').hidden=!n;
      $('#studio-picture').textContent=content.montage&&!n?'Montagem com as fotos das páginas':content.albumCover?(n?'Foto da página '+n:'Foto da capa'):content.extraId?'Imagem deste cartão':content.rankingVersion?'Imagem deste item':n<=1?'A capa e a página 1 usam a mesma foto.':'Foto da página '+n;
    }
    $('#ig-swap').hidden=!n||!replacement()||locked(current.id)||current.status==='archived'||busy;
    if(n){
      $('#studio-phrase b').textContent=content.items[n-1].title;
      if($('#studio-line').value!==content.items[n-1].line)$('#studio-line').value=content.items[n-1].line;
    }
    paint(canvas,content,story,n,pictures,customImage);
    file=null;pages=[];
    const token=batch={},name=current.id;
    const blob=(node,suffix)=>new Promise(resolve=>node.toBlob(buffer=>resolve(buffer&&new File([buffer],name+'-'+suffix+'.png',{type:'image/png'}))));
    const suffix=i=>String(i+1).padStart(2,'0');
    blob(canvas,story?'story':suffix(n)).then(result=>{
      if(batch!==token||!active())return;
      file=result;
      controls();
    });
    if(pictures.length&&!story&&(current.status==='approved'||content.rankingVersion&&current.status==='draft')&&!dirty&&!loadingPhotos&&!pictureError&&!checkRank(content)){
      const make=async()=>{
        const files=[],offscreen=document.createElement('canvas');
        for(let index=0;index<=pictures.length;index++){
          if(batch!==token||!active())return;
          paint(offscreen,content,false,index,pictures,customImage);
          const part=await blob(offscreen,suffix(index));
          if(!part)return;
          files.push(part);
        }
        if(batch===token){pages=files;controls()}
      };
      make();
    }
  }
  const scenes=new Map();let loading=0;
  let pictureError=false,loadingPhotos=false,coverError=false,coverPictures=[],photoIssue='';
  function loadPictures(){
    pictureError=coverError=false;coverPictures=[];photoIssue='';
    const slides=current.content.rankingVersion?[...current.content.items]:current.content.items.filter(i=>i.scene);
    const custom=current.content.albumCover?.scene||(!current.content.montage&&current.content.rankingVersion&&current.content.layout==='custom'&&current.content.coverPhoto);
    if(custom)slides.push({scene:custom});
    customImage=null;
    const target=current,seq=++loading;
    const c=target.content;
    loadingPhotos=!!slides.length||!!c.extraId;
    if(!loadingPhotos){controls();return}
    if(c.extraId){extraSource=null;sourceError='';controls()}
    const original=c.extraId?request('ug_extra?select=id,title,body,published_at,updated_at,jpeg&id=eq.'+encodeURIComponent(c.extraId)).then(async ([row])=>{
      if(!row)return null;
      if(!row.jpeg)return {row,img:null};
      const img=new Image();img.src='data:image/jpeg;base64,'+row.jpeg;await img.decode();
      return {row,img};
    }):null;
    const loadImage=async item=>{
      if(c.extraId&&item.scene==='extra:'+c.extraId)return (await original)?.img;
      if(!item.scene||item.scene.startsWith('tipo:'))return null;
      const photo=item.scene.match(/^cp:([\w-]+)(?::(\d+))?$/);
      if(photo){
        const [data]=await app.api('/rest/v1/cp_images?select=jpeg&position=eq.'+(photo[2]||0)+'&article=eq.'+photo[1],{access:false});
        if(!data)throw Error('Ensaio indisponível');
        const img=new Image();img.src='data:image/jpeg;base64,'+data.jpeg;await img.decode();return img;
      }
      if(item.scene.startsWith('data:image/jpeg;base64,')){
        const img=new Image();img.src=item.scene;await img.decode();return img;
      }
      if(external(item.scene)){
        if(scenes.has(item.scene))return scenes.get(item.scene);
        const img=new Image();
        const isbn=item.scene.match(/^https:\/\/covers\.openlibrary\.org\/b\/isbn\/(\d{9}[0-9X])-L\.jpg/i)?.[1];
        const {src}=await instagram({action:'scene',url:item.scene}).catch(err=>{
          if(!isbn)throw err;
          return instagram({action:'scene',url:'https://images-na.ssl-images-amazon.com/images/P/'+isbn+'.01.L.jpg'});
        });
        if(!src)throw Error("Imagem indisponível");
        img.src=src;await img.decode();
        if(scenes.size>=10)scenes.delete(scenes.keys().next().value);
        scenes.set(item.scene,img);
        return img;
      }
      if(!/^covers\/[a-z0-9._ ()%-]+\.(jpe?g|png|webp)$/i.test(item.scene))throw Error();
      const img=new Image();img.src=item.scene;
      await img.decode();return img;
    };
    Promise.allSettled([...slides.map(loadImage),original]).then(async images=>{
      const sourceImage=images.pop();
      if(seq!==loading||target!==current||!active())return;
      extraSource=sourceImage.value?.row;
      if(c.extraId&&extraSource){
        if(!extraSource.published_at)syncCaption(null);
        else if(c.editionLink||!c.caption.includes('https://nogrifo.com.br/')){
          preferredLink(pageURL('extras/'+c.extraId),'extra',Date.parse(extraSource.updated_at)).then(link=>{
            if(seq===loading&&target===current&&active())syncCaption(link);
          });
        }
      }
      if(c.extraId&&!extraSource){
        sourceError=sourceImage.status==='rejected'?
          'Não foi possível conferir o Grifo Extra. Divulgação bloqueada. Reabra a pauta para tentar de novo.':
          'Original do Grifo Extra não encontrado. Divulgação bloqueada.';
        loadingPhotos=false;controls();return;
      }
      const valid=()=>seq===loading&&target===current&&active()&&!busy&&!dirty&&source()?.status==='idea';
      const replacement=await replaceMissingPhotos(target,images,loadImage,valid);
      if(replacement&&valid()){
        const idea=source();
        idea.content=replacement;
        idea.alternates=[];
        edit(idea.id);
        return;
      }
      if(seq!==loading||target!==current||!active())return;
      loadingPhotos=false;
      const failed=images.flatMap((v,i)=>v.status==='rejected'?[i+1]:[]);
      pictureError=failed.length?failed.join(', '):false;
      if(images.some(v=>v.reason?.message==='Ensaio indisponível'))photoIssue='O ensaio saiu do ar ou não está disponível. Confira a publicação antes de recarregar as cenas.';
      if(custom)customImage=images.pop().value||null;
      coverPictures=images.map(v=>v.value||null);
      if(c.extraId)coverPictures.extraCover=sourceImage.value?.img;
      coverError=custom?!customImage:c.extraId?!coverPictures.extraCover:
        !c.montage&&c.rankingVersion&&c.layout==='single'?!coverPictures[Math.min(entries(c).length-1,c.single||0)]:
        c.montage||c.rankingVersion?!!failed.length:images[0]?.status==='rejected';
      pictures=failed.length&&!target.content.editorial?[]:images.map(v=>v.value||null);
      if(c.extraId)pictures.extraCover=sourceImage.value?.img;
      rankingTools?.framing();preview();controls();
    }).catch(()=>{if(seq===loading&&target===current&&active()){loadingPhotos=false;pictureError=coverError=true;if(target.content.editorial){pictures=Array(slides.length).fill(null);preview()}controls()}});
  }
  // O carrossel reutiliza os campos. Confira também as páginas fora da tela.
  function needsTrack(c){
    return musicMode(c)&&!c.music?.title?.trim()&&(c.kind==='Na vitrola'||c.delivery==='music');
  }
  function excess(c){
    if((c.rankingVersion||c.grifoId)&&new Blob([JSON.stringify(c)]).size>2195000)return 'As fotos ultrapassam o espaço disponível. Use imagens menores.';
    const missing=continuationWarning(c);
    if(missing)return missing;
    if(c.caption.length>2200)return 'Encurte a legenda do feed.';
    if(c.headline.length>(c.extraId?180:64))return 'Encurte o título da arte.';
    if(c.whatsapp?.length>2000)return 'Encurte a mensagem para WhatsApp.';
    if(c.editorial&&c.subtitle?.length>72)return 'Encurte o subtítulo da capa para até 72 caracteres.';
    if(c.storyHeadline?.length>64)return 'Encurte o título do Story para até 64 caracteres.';
    if(c.storySubtitle?.length>72)return 'Encurte o subtítulo do Story para até 72 caracteres.';
    const index=c.items.findIndex(i=>i.line?.length>(c.extraId?550:c.editorial?180:148)||
      c.editorial&&(i.title?.length>104||i.tag?.length>72));
    if(index>=0)return 'Confira o limite de texto na página '+(index+1)+' do carrossel.';
    for(const input of box.querySelectorAll('[data-music]')){
      if(input.value.length>Number(input.dataset.limit??input.maxLength))return 'Confira o limite nos dados da trilha sonora.';
    }
    return '';
  }
  function controls(){
    if(!current||current.content.storyOnly||!active())return;
    const c=current.content;
    const published=jobFor(current.id)?.state==='sent';
    const grifoNote=c.grifoId&&(!grifoSource?'Conferindo a edição do Grifo nosso…':grifoSource.revision!==c.grifoRevision?'Grifo nosso alterado. Confira a revisão antes de aprovar.':'');
    const sourceNote=sourceError||grifoNote||(c.extraId&&!extraSource?'Conferindo o Grifo Extra…':'');
    const note=sourceNote||photoIssue||(pictureError?'Falha na imagem da página '+pictureError+'. No Feed, toque em Editar cartão e em Recarregar cenas.':
      c.items.some(i=>i.scene)&&(loadingPhotos||pictures.length!==c.items.length)?'Carregando cenas…':
      c.extraId?extraWarning(c,extraSource):published?'':warning(c,prices));
    if(c.extraId){
      const boxReview=$('#extra-review');
      boxReview.hidden=loadingPhotos||!extraSource?.published_at||!extraWarning(c,extraSource)||locked(current.id)||current.status==='archived';
      if(!boxReview.hidden&&!boxReview.querySelector('pre').textContent)boxReview.querySelector('pre').textContent=extraSource.title+'\n\n'+extraSource.body;
    }
    $('#ig-retry').hidden=!pictureError;
    const approved=current.status==='approved'&&!dirty;
    const archived=current.status==='archived';
    $('#studio-state').textContent=published?'Publicado no Instagram':dirty?'Alterações não salvas':statusNames[current.status];
    const overflow=excess(c);
    const issue=feedConflict?'Confira as duas versões da pauta.':sourceError||overflow||note||(dirty&&current.status==='approved'&&!onlyDate?'Salvar esta alteração devolve o post à revisão.':'');
    $('#studio-alert').textContent=[!historyReady&&'Histórico indisponível. Tentando reconectar…',issue].filter(Boolean).join(' ');
    const tags=hashtagCount(c.caption);
    $('#studio-hashtags').textContent=tags+' / 5 hashtags';
    $('#ig-tags').textContent=tags>5&&!locked(current.id)&&!archived?'Use até 5 hashtags antes de enviar ou publicar a legenda do feed.':'';
    const valid=!overflow&&c.items.every(i=>!i.scene||i.line?.trim()&&i.title?.trim())&&c.caption.trim()&&c.headline.trim();
    $('#studio-save').hidden=archived||(!dirty&&current.status!=='idea');
    $('#studio-save').disabled=c.rankingVersion?!!overflow||!c.headline.trim():!valid;
    $('#studio-approve').hidden=archived||current.status!=='draft'||dirty;
    $('#studio-approve').disabled=!valid||!!note||tags>5||needsTrack(c);
    if($('#studio-copy-wa'))$('#studio-copy-wa').disabled=busy||dirty||grifoPending||grifoFailed||!!essayState||!!sourceNote||!!(c.extraId&&extraWarning(c,extraSource))||(!approved&&!c.rankingVersion&&!c.grifoId)||!$('#studio-wa').value.trim();
    $('#studio-files').hidden=!(approved||c.rankingVersion&&current.status==='draft'&&!dirty)||!!note||!!overflow||!file;
    const blocked=!!(c.extraId||c.grifoId)&&(!approved||!!note||!!overflow);
    $('#studio-zip').hidden=blocked||!pages.length;
    $('#studio-all').hidden=blocked||!pages.length||!navigator.canShare?.({files:pages});
    $('#studio-download').textContent=story?'Salvar Story':pictures.length?'Salvar página '+(page+1):'Salvar arte';
    $('#studio-share').hidden=blocked||!file||!navigator.canShare?.({files:[file]});
    $('#studio-reset').hidden=dirty||!(approved||archived);
    $('#studio-archive').hidden=archived||dirty;
    refreshPublish();
    $('#studio-replace').hidden=!(note&&prices&&c.items.some(r=>r.price!=null)&&!dirty&&!archived&&ideas.some(x=>x.content.items[0]?.shop===c.items[0].shop));
    refreshEditor();
  }
  async function syncCaption(link){
    const row=current,c=row.content;
    if(row.status!=='draft'||locked(row.id)||busy||feedConflict||!c.caption)return;
    const next=editionText(c,link);
    const warning=$('#ce-link-warning');
    warning.textContent='';
    if(next.caption===c.caption&&next.manualEditionLink===c.manualEditionLink)return;
    if(next.caption.length>2200){
      warning.dataset.link=link;
      warning.textContent='Encurte a legenda para incluir o link do site sem ultrapassar 2.200 caracteres.';return;
    }
    // Não salve outras edições automaticamente. Se há alterações locais,
    // o endereço entra no próximo salvamento do autor.
    if(!dirty&&!links.choices(row,jobFor(row.id)).length){
      beginSave();
      try{
        let result;
        try{result=await saveEditionLink(app,row,link)}
        catch(err){
          const found=await checkPost(request,row.id,'draft',next).catch(()=>null);
          if(!found?.matched){
            if(err.message===conflict||found&&(found.row.revision!==row.revision||found.row.updated_at!==row.updated_at))
              return changedFeed(row,found?.row);
            throw err;
          }
          clearEditionIssue(row.id);
          result=found.row;
        }
        if(!active()||current!==row||!result)return;
        saved=saved.map(r=>r.id===row.id?{...result,content:next}:r);
        row.revision=result.revision;row.updated_at=result.updated_at;
      }catch(err){
        warning.textContent=err.message;
        return;
      }finally{finishBusy();controls()}
    }
    if(!active()||current!==row)return;
    c.caption=next.caption;
    if(next.editionLink)c.editionLink=next.editionLink;else delete c.editionLink;
    if(next.manualEditionLink)c.manualEditionLink=next.manualEditionLink;
    $('#studio-text').value=c.caption;
    $('#studio-text').dispatchEvent(new Event('input',{bubbles:true}));
    controls();
  }
  function format(name){
    if(!active()||busy||!current)return;
    mode=name;story=name==='story';editing=false;$('#ce-options').hidden=true;
    if(name==='wa')readEssay?.();
    if((name==='wa'||name==='feed')&&(grifoPending||grifoFailed))readGrifo?.();
    preview();controls();
  }
  function arrange(reload){
    const c=current.content,linked=c.grifoId||c.extraId;
    const header=document.createElement('header');
    header.className='ce-toolbar';
    header.innerHTML=`<div class="ce-row"><h2></h2><button id="ce-more" class="tool" aria-label="Mais opções">•••</button><button id="ce-action" class="tool ce-main"></button></div>
      <button id="ia-revision" type="button" class="ug-link" hidden>Salvar cria uma nova versão e deixa de fora uma seleção de fichas. Conferir antes de salvar</button>
      <div class="ce-tabs" role="group" aria-label="Edição">
        ${linked?'<button data-format="content">Conteúdo</button><button data-format="site">Site</button>':''}
        <button data-format="feed">Feed</button><button data-format="story">Story</button>
        ${$('#studio-wa')?'<button data-format="wa">WhatsApp</button>':''}
      </div><div id="ce-options" hidden></div>
      <button class="tool" id="ce-edit"></button>`;
    $('.studio-switch').remove();
    editor.prepend(header);
    $('#ia-revision').onclick=openSelections;
    header.querySelector('h2').after($('#studio-state'));
    header.querySelectorAll('[data-format]').forEach(b=>b.onclick=()=>format(b.dataset.format));
    const panel=document.createElement('div');
    panel.id='ce-source';
    panel.innerHTML='<div class="ce-row"><b></b><a class="ug-link"></a></div><div class="ce-preview"></div><div class="ce-placement"></div>';
    editor.append(panel);
    if(linked){
      const a=panel.querySelector('a');
      a.href=c.grifoId?'#painel/grifos':'#painel/extra';
      a.textContent='Todas as edições ›';
    }
    const fields=$('fieldset'),options=$('#ce-options');
    $('#ce-more').onclick=()=>{options.hidden=!options.hidden;refreshEditor()};
    $('#ce-edit').onclick=()=>{editing=!editing;refreshEditor()};
    const fold=(title,...nodes)=>{
      const d=document.createElement('details');
      d.innerHTML='<summary>'+title+'</summary>';
      nodes[0].before(d);d.append(...nodes);return d;
    };
    const trackWarning=document.createElement('p');
    trackWarning.id='ce-track-warning';
    trackWarning.setAttribute('role','status');
    trackWarning.innerHTML='Antes de revisar, informe a faixa em <button class="ug-link" type="button">Música e colaboração</button> ou escolha publicar sem trilha.';
    trackWarning.querySelector('button').onclick=()=>{
      editing=true;refreshEditor();$('#ce-music').open=true;
      $('[data-music=title]').focus();
    };
    const choices=document.createElement('button');
    choices.type='button';choices.id='ia-choices';choices.className='ug-link';choices.hidden=true;
    header.append(trackWarning,$('#studio-alert'),$('#ig-message'),choices);
    header.insertAdjacentHTML('beforeend','<section id="ig-check" aria-label="Conferir publicação" hidden></section>');
    const warning=document.createElement('p');
    warning.id='ce-link-warning';warning.setAttribute('role','status');
    if(current.status==='draft')warning.textContent=editionIssue(current.id);
    header.append(warning);
    header.insertAdjacentHTML('beforeend',`<p id="ce-lookup" role="status" hidden>Não foi possível consultar o link do site. Você pode continuar a revisão ou tentar de novo. <button class="tool">Tentar novamente</button></p>
      <p id="story-unavailable" role="status" hidden>${storyUnavailable} <button class="tool" id="story-retry">Tentar novamente</button></p>`);
    $('#ce-lookup button').onclick=()=>readGrifo?.();
    $('#story-retry').onclick=reloadStory;
    for(const key of ['ce','story']){
      const vertical=key==='story';
      header.insertAdjacentHTML('beforeend',`<div class="ce-conflict" id="${key}-conflict" hidden>
        <div role="alert">${vertical?'A legenda do Story mudou em outra aba. Copie o que escreveu antes de reabrir.':conflict}</div>
        ${vertical?'':'<p>Copiar meus textos não inclui fotos. Para guardar os textos e as fotos desta aba, duplique a pauta antes de reabrir.</p><button class="tool" id="ce-save-copy">Duplicar como rascunho</button><small role="status" id="ce-copy-result"></small>'}
        <details><summary id="${key}-compare">Comparar versões</summary><p class="ce-differences"></p><div class="ce-versions">
        <label>Nesta aba<textarea readonly></textarea></label><label>Versão salva<textarea readonly></textarea></label></div></details>
        <button class="tool" id="${key}-copy-local">Copiar ${vertical?'minha legenda':'meus textos'}</button>
        <button class="tool" id="${key}-reopen">Reabrir ${vertical?'legenda':'pauta'}</button></div>`);
      const panel=$('#'+key+'-conflict');
      $('#'+key+'-copy-local').onclick=async()=>{
        const field=panel.querySelector('textarea');
        try{await navigator.clipboard.writeText(field.value);app.toast('Texto copiado.')}
        catch{panel.querySelector('details').open=true;field.focus();field.select();app.toast('Texto selecionado. Toque em Copiar.')}
      };
      $('#'+key+'-reopen').onclick=()=>{
        if(busy||((vertical?storyEdits.has(current.id):dirty)&&!confirm(vertical?'Descartar a legenda desta aba e abrir a versão salva?':'Descartar as alterações da pauta nesta aba e abrir a versão salva?')))return;
        if(vertical)return reloadStory();
        openEntry(current.id);
      };
    }
    if($('#studio-wa')){
      const wa=document.createElement('div');wa.id='ce-wa';
      wa.append(...[$('#studio-wa').parentElement,$('#studio-wa-hint'),$('#studio-copy-wa')].filter(Boolean));
      wa.querySelector('#studio-copy-wa').classList.add('ce-proxy');
      wa.insertAdjacentHTML('beforeend','<small id="ce-wa-note" role="status"></small><button class="tool" id="ce-retry-link" hidden>Tentar novamente</button>');
      wa.querySelector('#ce-retry-link').onclick=()=>readEssay?readEssay():readGrifo?.();
      fields.prepend(wa);
    }
    const caption=fold('Legenda do post <small></small>',$('#feed-caption'),$('#studio-count'),$('#ig-tags'));
    caption.id='ce-caption';
    if($('#ce-comment'))caption.append($('#ce-comment'));
    fold('Música e colaboração <small></small>',$('#ig-delivery-box'),$('#ig-form')).id='ce-music';
    if($('#ranking-panel')){
      fold('Ranking e versões',$('#ranking-panel'));
      for(const name of ['storyHeadline','storySubtitle'])$('#ranking-panel [data-key='+name+']').parentElement.hidden=true;
    }
    const tools=$('#studio-tools');
    const extra=tools.querySelector('details');
    extra.before($('#studio-phrase'));
    tools.before($('#studio-head').parentElement);
    tools.append($('#studio-theme').parentElement);
    fold('Paleta',$('#studio-theme').parentElement);
    if(!c.editorial)tools.before($("#studio-phrase"));
    const label=document.createElement('div');
    label.className='ce-row ce-card-title';
    label.innerHTML='<b></b><button id="ce-original" class="ug-link">Usar original</button>';
    $('#studio-head').parentElement.before(label);
    $('#ce-original').onclick=()=>{
      const src=grifoSource?.content;
      if(!src||busy||locked(current.id)||current.status==='archived'||!confirm('Substituir só este cartão do Feed pelo original do site?'))return;
      if(page)c.items[page-1]=structuredClone(src.items[page-1]);
      else{
        c.albumCover=structuredClone(src.albumCover);
        $('#studio-head').value=src.headline;
        c.subtitle=src.subtitle;
      }
      reload();
    };
    const record=fold('Registrar publicação',$('#ig-record'));record.id='ce-record';
    const sources=$('#ce-music + details');
    const more=document.createElement('div');more.id='ce-feed-more';
    options.append(more,$('#studio-files'));
    const archive=document.createElement('details');archive.id='ia-editor';archive.hidden=true;
    more.append($('#ig-reminder'),record,archive,$('#ig-phone'),$('#studio-save').parentElement,$('#ng-story'));
    if(sources)more.append(sources);
    if($('#gn-convert'))more.append($('#gn-convert'));
    if($('#gn-review'))$('.gn-actions a').remove();
    const clone=document.createElement('button');
    clone.id='ce-duplicate';clone.className='tool';clone.textContent='Duplicar como rascunho';more.append(clone);
    clone.onclick=$('#ce-save-copy').onclick=duplicatePost;
    const art=$('.studio-art'),canvas=art.querySelector('canvas'),frame=document.createElement('div');
    frame.className='ce-frame';
    canvas.before(frame);
    frame.innerHTML='<button aria-label="Cartão anterior">‹</button><button aria-label="Próximo cartão">›</button>';
    frame.firstChild.after(canvas);
    frame.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{
      $('#studio-pager [data-page="'+(page+(i?1:-1))+'"]')?.click();
    });
    for(const b of art.querySelectorAll('button[data-page]')){
      const n=+b.dataset.page;
      b.textContent=n+1;
      if(!n)b.setAttribute('aria-label','Capa');
    }
    $('#story-save').classList.add('ce-proxy');
    $('#story-email').classList.add('ce-proxy');
    $('#studio-approve').classList.add('ce-proxy');
    $('#studio-save').classList.add('ce-proxy');
  }
  async function duplicatePost(){
    if(!active()||busy||!current)return;
    const issue=excess(current.content);
    if(issue)return app.toast(issue);
    if(!confirm('Criar um rascunho independente com os textos e as fotos desta aba? A legenda do Story e o lembrete ficam na pauta original.'))return;
    const id='copia-'+crypto.randomUUID(),content=structuredClone(current.content);
    delete content.reminderAt;
    if(feedConflict&&content.extraId)content.extraStale=true;
    if(content.rankingVersion){
      content.categoryCover=true;
      if(!content.manualRankLink)content.whatsapp=withoutRankShortcut(content.whatsapp,rankShortcuts.get(current.id));
    }
    const keep=!!feedConflict||unsaved()||storyConflict;
    let message;
    busy=true;$('fieldset').disabled=true;controls();
    try{
      if(!await app.ensureSession()||!active())throw Error();
      let row;
      try{
        [row]=await app.api('/rest/v1/ug_divulgacao',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({id,content})});
        if(row?.id!==id||row.status!=='draft')throw Error();
      }catch{
        const result=await checkPost(request,id,'draft',content);
        if(!result.matched)throw Error();
        row=result.row;
      }
      if(!active())return;
      saved.unshift(row);storyTexts.set(id,null);list();
      if(!keep)edit(id);
      message='Cópia salva em Rascunhos com os textos e as fotos.'+(keep?' A pauta original continua aberta.':'');
    }catch{message='Não consegui confirmar a cópia. Confira Rascunhos antes de repetir.'}
    finally{
      finishBusy();controls();
      if(active()&&message){
        if(feedConflict)$('#ce-copy-result').textContent=message;
        app.toast(message);
      }
    }
  }
  function postText({content:c,status,revision}){
    return [(revision==null?'':'Versão '+revision+' · ')+statusNames[status],c.reminderAt?'Lembrete em Brasília · '+dateTime(c.reminderAt):'Sem lembrete',
      c.kind,c.headline,c.subtitle,c.caption,c.firstComment,c.whatsapp,c.storyHeadline,c.storySubtitle,...Object.values(c.music||{}),
      ...(c.sources||[]),...c.items.map((item,i)=>[i+1,item.title,item.line,item.tag,item.score,item.award].filter(v=>v!=null&&v!=='').join(' · '))].filter(Boolean).join('\n\n');
  }
  function compare(key,state,local){
    const panel=$('#'+key+'-conflict');
    panel.hidden=!state;
    if(!state)return;
    const [mine,theirs]=panel.querySelectorAll('textarea');
    mine.value=local();theirs.value=state.remote;
    panel.querySelector('.ce-differences').textContent=key==='story'?'A legenda do Story mudou.':
      !state.row?'Não foi possível ler a versão salva.':
      'Diferenças entre as versões · '+(feedDifferences(current,state.row).join(', ')||'Número da revisão');
    panel.querySelector('button:last-child').disabled=busy;
  }
  function changedFeed(target,row){
    const base=source(),id=target.id;
    if(!active()||current!==target)return;
    feedConflict={base,row,remote:row?postText(row):'Versão indisponível. Tente reabrir a pauta.'};
    if(row){saved=[row,...saved.filter(r=>r.id!==id)];list()}
    controls();$('#ce-conflict').scrollIntoView({block:'nearest'});
  }
  async function reloadStory(){
    if(busy||!current||!active())return;
    const target=current,{id}=target;
    busy=true;controls();
    try{
      const value=await readStory(request,id);
      if(!active()||current!==target)return;
      unavailableStories.delete(id);
      if(storyEdits.has(id)&&!storyConflict&&value!==oneLine(storyEdits.get(id))){
        if(value===storyTexts.get(id)){
          $('#story-status').textContent='Conexão recuperada. Sua edição continua aqui para salvar.';
          return;
        }
        storyConflict={remote:value??'Sem legenda salva.'};
        $('#story-status').textContent='';
        return;
      }
      storyTexts.set(id,value);storyEdits.delete(id);storyConflict=null;
      const msg=$('#ig-message');
      if(msg.dataset.storyWarning){
        msg.textContent=msg.dataset.previous||'';
        delete msg.dataset.storyWarning;delete msg.dataset.previous;
      }
      const field=$('#story-text');
      field.value=value??storyCaption(target.content);
      field.dispatchEvent(new Event('input',{bubbles:true}));
      $('#story-status').textContent=value===null?'Ainda sem legenda salva. Esta é uma sugestão.':'Legenda atualizada.';
    }catch{app.toast(storyUnavailable)}
    finally{finishBusy();controls()}
  }
  async function checkStory(id){
    const live=await readStory(request,id).catch(()=>undefined);
    if(!active()||current?.id!==id)return false;
    if(live===undefined){
      unavailableStories.add(id);
      if(!storyEdits.has(id))$('#story-text').value='';
      return false;
    }
    unavailableStories.delete(id);
    if(live===storyTexts.get(id))return true;
    if(storyEdits.has(id)&&live===oneLine(storyEdits.get(id))){
      storyTexts.set(id,live);storyEdits.delete(id);
      return true;
    }
    storyConflict={remote:live??'Sem legenda salva.'};
    $('#story-status').textContent='';
    controls();$('#story-conflict').scrollIntoView({block:'nearest'});
    return false;
  }
  function refreshEditor(){
    const action=$('#ce-action');
    if(!action)return;
    const {content:c,id,status,revision}=current;
    const linked=c.grifoId||c.extraId,original=mode==='site'||mode==='content';
    const feed=mode==='feed',wa=mode==='wa',approved=status==='approved';
    const sent=jobFor(id)?.state==='sent',archived=status==='archived';
    for(const input of editor.querySelectorAll('[data-vertical]')){
      input.readOnly=locked(id)||busy||archived;
      const value=c[input.dataset.vertical]||'';
      if(input.value!==value)input.value=value;
    }
    $('#ce-options').inert=busy;
    $('#ce-save-copy').disabled=$('#ce-duplicate').disabled=busy;
    const received=kits.some(k=>k.post===id&&k.revision===revision&&k.accepted);
    editor.dataset.mode=mode;editor.dataset.editing=String(editing);
    $('.ce-toolbar h2').textContent=c.headline||c.kind;
    $('#ce-edit').textContent=editing?'Ver prévia':story?'Editar Story':'Editar cartão';
    $('#ce-edit').hidden=!feed&&!story;
    $('#ce-more').hidden=!feed&&!story;
    $('#ce-more').setAttribute('aria-expanded',String(!$('#ce-options').hidden));
    $('#ce-feed-more').hidden=!feed;
    if(!feed&&!story)$('#ce-options').hidden=true;
    $('#ce-record').hidden=$('#ig-record').hidden;
    $('#ig-history').hidden=true;
    $('#ce-source').hidden=!original;
    $('#ce-link-warning').hidden=!feed;
    $('#ce-lookup').hidden=!feed||!grifoFailed;
    $('#ce-lookup button').disabled=busy;
    $('#story-unavailable').hidden=!story||storyReady(id)||!!storyConflict;
    $('#story-retry').disabled=busy;
    compare('ce',feedConflict,()=>postText(current));
    compare('story',storyConflict,()=>$('#story-text').value);
    if($('#ce-wa')){
      $('#ce-wa').hidden=!wa;
      $('#ce-retry-link').hidden=!grifoFailed&&!grifoPending&&essayState!=='waiting';
      $('#ce-retry-link').disabled=busy;
      $('#ce-wa-note').textContent=essayState==='loading'?'Conferindo a prévia do ensaio…':essayState==='waiting'?'A prévia do ensaio ainda não está disponível. Tente novamente em alguns minutos.':
        c.grifoId&&!grifoSource?'':grifoFailed?'Não foi possível consultar o link. Confira a conexão e tente novamente.':grifoPending?'Prévia com a capa em preparação. Volte à aba WhatsApp em alguns minutos.':c.grifoId&&!grifoLink?
        'Sem link público para esta revisão. O endereço da edição ainda não abre. '+(publishedLink(jobFor(id),id,revision)?'Confira o endereço antes de compartilhar.':'O texto será copiado como está.'):
        c.grifoId&&grifoLink?'Link disponível · '+grifoLink:'';
    }
    $('.studio-art').hidden=original||wa;
    $('fieldset').hidden=original;
    editor.querySelectorAll('[data-feed-only]').forEach(el=>el.hidden=!feed);
    $('#studio-head').parentElement.hidden=!!page;
    $('.ce-card-title b').textContent=page?'Cartão '+(page+1):'Capa';
    $('#ce-original').hidden=!grifoSource||locked(id)||archived||!!page&&!grifoSource.content.items[page-1];
    const pieces=c.kind==='Contraponto'?comments(c.firstComment):[];
    $('#ce-caption summary small').textContent=c.caption.length+' caracteres · '+hashtagCount(c.caption)+' hashtags'+(pieces.length?' · '+pieces.length+(pieces.length===1?' comentário':' comentários'):'');
    if($('#ce-comment-note'))$('#ce-comment-note').textContent=tagHint(c.firstComment)||(pieces.length>1?'O e-mail separa a continuação em '+pieces.length+' comentários.':
      pieces.length?'Depois de postar, publique e fixe o primeiro comentário.':c.firstComment==null?'Versão anterior. Confira se a legenda traz o ensaio completo antes de enviar.':'Deixe em branco se a legenda já estiver completa.');
    $('#ce-music summary small').textContent=[musicMode(c)&&c.music?.title,c.inviteProfessional?'Com colaboração':'Só @universo.gryphon'].filter(Boolean).join(' · ');
    $('#ce-music').hidden=sent;
    $('#ce-track-warning').hidden=!feed||archived||locked(id)||!needsTrack(c);
    const arrows=$('.ce-frame').querySelectorAll('button');
    arrows.forEach((b,i)=>{b.hidden=story||!pictures.length;b.disabled=busy||(i?page>=pictures.length:!page)});
    for(const b of editor.querySelectorAll('button[data-page]')){
      const n=+b.dataset.page;
      const src=(n?pictures[n-1]:customImage||pictures[0])?.src;
      if(src&&b.querySelector('img')?.getAttribute('src')!==src){
        const img=document.createElement('img');img.alt='';img.src=src;
        b.replaceChildren(img,String(n+1));
      }else if(!src&&b.firstElementChild)b.textContent=n+1;
    }
    if(feed){
      const pager=$('#studio-pager'),chosen=pager.querySelector('[aria-pressed=true]');
      if(chosen&&pager.offsetWidth&&pager.dataset.centered!==String(page)){
        pager.dataset.centered=page;
        pager.scrollLeft+=chosen.getBoundingClientRect().left-pager.getBoundingClientRect().left-(pager.clientWidth-chosen.offsetWidth)/2;
      }
    }
    const show=(text,fn,disabled=false)=>{
      action.textContent=text;action.hidden=!text;action.disabled=busy||disabled;
      action.onclick=fn;
    };
    const via=(text,button)=>show(text,()=>button.click(),button.disabled);
    if(feedConflict||story&&storyConflict)return show('Comparar versões',()=>{
      const title=$('#'+(story&&storyConflict?'story':'ce')+'-compare');
      title.parentElement.open=true;title.focus({preventScroll:true});title.scrollIntoView({block:'center'});
    });
    if(story&&!storyReady(id))return show('Conferir legenda',reloadStory);
    if(original){
      const src=c.grifoId?grifoSource:extraSource,target=$('.ce-preview');
      $('#studio-state').textContent=sourceError?'Divulgação bloqueada':c.grifoId?
        (ctx.grifo.all().some(r=>r.id===linked&&r.revision===src?.revision)?'No site':'Rascunho privado'):
        (src?.published_at?'No site':'Rascunho privado');
      $('#ce-source b').textContent=(mode==='site'?'Prévia do site':'Conteúdo original')+(src?.revision?' · v'+src.revision:'');
      const placement=$('.ce-placement');
      placement.hidden=mode!=='site'||!src;
      if(src&&mode==='site'&&placement.source!==src){
        placement.source=src;
        ctx[c.grifoId?'grifo':'extra'].panel(placement,linked);
      }
      if(!src||target.source!==src||target.index!==page||!target.hasChildNodes()){
        target.index=page;
        target.source=src;
        if(!src)target.textContent=sourceError||'Conferindo o original…';
        else if(c.grifoId)ctx.grifo.preview(target,src.content,Math.min(page,src.content.items.length));
        else ctx.extra.preview(target,src);
      }
      if(mode==='site')return show('Opções de publicação',()=>placement.scrollIntoView({block:'center'}),!src);
      return show('Editar original',async()=>{
        const idx=[...target.querySelectorAll('.gn-page article')].findIndex(a=>a.getAttribute('aria-hidden')==='false');
        try{await ctx[c.grifoId?'grifo':'extra'].open(linked,Math.max(0,idx))}
        catch{app.toast('Não consegui abrir o original. Reabra a pauta.')}
      },!src);
    }
    if(waitingHistory(id)&&!(wa&&!dirty&&!needsPostLink(c)))return show('Tentando reconectar…',null,true);
    if(story&&storyEdits.has(id)&&!archived&&status!=='idea')return via('Salvar legenda',$('#story-save'));
    if(dirty||status==='idea')return via(onlyDate?'Salvar lembrete':'Salvar rascunho',$('#studio-save'));
    if(wa)return via('Copiar texto',$('#studio-copy-wa'));
    if(feed&&jobFor(id)?.state==='uncertain')return show('Conferir publicação',()=>$('#ig-check a')?.focus());
    if(sent&&feed)return show('Ver registro',()=>{editing=true;refreshEditor();$('#ig-receipt').scrollIntoView({block:'center'})});
    if(archived||locked(id)&&!sent)return show('',null);
    if(feed&&c.extraId&&!$('#extra-review').hidden)return show('Revisar material',()=>{
      editing=true;refreshEditor();
      const review=$('#extra-review');review.open=true;
      const target=review.querySelector('summary');
      target.focus({preventScroll:true});target.scrollIntoView({block:'start',behavior:'instant'});
    });
    if(!approved)return story?show('Revisar no Feed',()=>format('feed')):via('Revisar post →',$('#studio-approve'));
    if(story)return via('Receber Story',$('#story-email'));
    if(received)return show('Já publiquei',()=>{
      $('#ce-options').hidden=false;$('#ce-record').open=true;refreshEditor();$('#ig-permalink').focus();
    });
    via('Receber no iPhone',$('#ig-email'));
  }
  function reviewPost(){
    const target=current,c=current.content;
    if(!active()||busy||dirty||feedConflict||locked(target.id)||$('#studio-approve').disabled||target.status!=='draft')return;
    ctx.modal('Revisar post',`<div class="ce-review">
      <canvas aria-label="Prévia do Feed"></canvas>
      <div class="ce-row"><button class="tool" data-prev>‹ Anterior</button><span></span><button class="tool" data-next>Próximo ›</button></div>
      <details><summary>Legenda e publicação</summary><p>${esc(c.caption)}</p>
      ${c.kind==='Contraponto'?comments(c.firstComment).map((text,i)=>`<strong>${i?'Comentário '+(i+1):'Primeiro comentário para fixar'}</strong><p>${esc(text)}</p>`).join(''):''}
      <p>${esc($('#ce-music summary small').textContent)}</p></details>
      ${grifoFailed?'<small>Não foi possível consultar o link do site. Confira a legenda antes de aprovar.</small>':''}
      <small>A aprovação libera a exportação. A publicação é uma etapa separada.</small>
      <button class="tool ce-main" data-approve>Concluir revisão</button></div>`);
    const node=document.querySelector('#ug-body .ce-review');
    let i=0;
    function draw(){
      paint(node.querySelector('canvas'),c,false,i,pictures,customImage);
      node.querySelector('span').textContent=(i+1)+' de '+(pictures.length+1);
      node.querySelector('[data-prev]').disabled=!i;
      node.querySelector('[data-next]').disabled=i===pictures.length;
    }
    node.querySelector('[data-prev]').onclick=()=>{i--;draw()};
    node.querySelector('[data-next]').onclick=()=>{i++;draw()};
    node.querySelector('[data-approve]').onclick=()=>{
      if(!active()||target!==current||busy||dirty||$('#studio-approve').disabled||locked(target.id))return;
      ctx.close();persist('approved');
    };
    draw();
  }
  function prepareMail(vertical){
    const target=current,{id,revision,content}=target;
    if(!active()||busy||dirty||target.status!=='approved'||!historyReady||$('#studio-alert').textContent)return;
    const sent=bag=>{
      const receipt=bag.find(k=>k.post===id&&k.revision<=revision&&k.accepted);
      if(!receipt)return 'sem envio registrado nesta revisão';
      const version=receipt.revision===revision?'nesta revisão':'na revisão '+receipt.revision+' (atual '+revision+')';
      return 'envio aceito '+version+' em '+dateTime(receipt.accepted);
    };
    const feedAllowed=!locked(id)&&hashtagCount(content.caption)<=5&&(!musicMode(content)||content.music?.title?.trim());
    const storyAllowed=storyReady(id)&&!storyEdits.has(id)&&$('#story-text').value.length<=90;
    const opt=(name,title,when,ok,on)=>`<label><input type="checkbox" name="${name}" ${ok?'':'disabled'} ${ok&&on?'checked':''}> ${title} · ${esc(when)}</label>`;
    ctx.modal('Receber no iPhone',`<div class="ce-review">${opt('feed','Feed',sent(kits),feedAllowed,!vertical)}
      ${opt('story','Story',sent(storyKits),storyAllowed,vertical)}
      <small>${storyAllowed?'Um e-mail por formato selecionado.':'Confira e salve a legenda na aba Story antes de enviar.'} A postagem no Instagram fica com você.</small>
      <button class="tool ce-main">Confirmar envio</button></div>`);
    const form=document.querySelector('#ug-body .ce-review');
    form.querySelector('button').onclick=async()=>{
      const feed=form.querySelector('[name=feed]').checked&&feedAllowed;
      const vertical=form.querySelector('[name=story]').checked&&storyAllowed;
      if(!feed&&!vertical||!active()||target!==current||busy||dirty||$('#studio-alert').textContent)return;
      ctx.close();
      const msg=$('#ig-message'),reports=[];
      delete msg.dataset.storyWarning;delete msg.dataset.previous;
      busy=true;select.disabled=true;if($('fieldset'))$('fieldset').disabled=true;controls();
      msg.textContent='Preparando as artes…';
      try{
        if(vertical&&!await checkStory(id)){
          msg.dataset.storyWarning='true';
          reports.push('Nada foi enviado. '+(storyConflict?'A legenda mudou. Compare as versões antes de enviar.':storyUnavailable));
          return;
        }
        for(const action of [feed&&'email',vertical&&'story'].filter(Boolean)){
          if(!active()||target!==current||dirty||current.revision!==revision||$('#studio-alert').textContent)break;
          const name=action==='email'?'Feed':'Story';
          try{
            const body={action,id,revision};
            if(action==='email'){
              if(locked(id))throw Error('Confira o histórico.');
              body.pages=feedImages(content);
              if(body.pages.reduce((n,s)=>n+s.length,0)>18000000)throw Error('Baixe o ZIP da versão aprovada. O arquivo ultrapassa o limite do e-mail.');
            }else{
              const canvas=document.createElement('canvas');
              paint(canvas,content,true,0,pictures,customImage);
              body.pages=[canvas.toDataURL('image/jpeg',.92).split(',')[1]];
              body.storyCaption=oneLine($('#story-text').value);
              body.storyBase=storyTexts.get(id);
              body.sticker=$('#story-sticker-name').textContent;
            }
            const {accepted}=await instagram(body);
            (action==='email'?kits:storyKits).unshift({post:id,revision,accepted});
            reports.push(name+' · envio aceito pela Brevo.');
          }catch(e){
            if(action==='story'&&!await checkStory(id)){
              msg.dataset.storyWarning='true';
              msg.dataset.previous=reports.join(' ');
            }
            reports.push(name+' · '+(e.message||'Confira o e-mail antes de repetir.'));
          }
        }
      }finally{
        msg.textContent=reports.join(' ');
        finishBusy(msg.textContent);controls();
      }
    };
  }
  let readGrifo,readEssay,essayState;
  function edit(id,working=null,start=0,original=false,pendingPicks=null){
    editor.pendingPicks=pendingPicks;
    opening++;editor.inert=false;openingPost(false);
    const entering=current?.id!==id;
    if(entering){
      feedConflict=storyConflict=null;
      if(!current&&!routeId())listTop=window.scrollY;
      if(!routePending&&routeId()!==id){
        const push=!routeId();
        fromList=push||fromList;
        window.history[push?'pushState':'replaceState']({ugOriginal:original},'','#divulgacao/'+encodeURIComponent(id));
      }
      $('#ce-notice').textContent='';
      mode='feed';editing=false;
      requestAnimationFrame(()=>{if(active()&&current?.id===id)box.scrollIntoView({block:'start'})});
    }
    $('#ce-library').hidden=true;$('#ce-back').hidden=false;editor.hidden=false;readGrifo=null;
    readEssay=null;essayState='';
    clearTimeout(autosave);
    current=structuredClone(feedConflict?.base||[...saved,...ideas].find(r=>r.id===id));
    if(current.status==='idea')storyTexts.set(id,null);
    if(working)current.content=working;
    grifoSource=null;grifoLink='';grifoPending=false;sourceError='';extraSource=null;rankingTools=null;customImage=null;
    grifoFailed=false;onlyDate=false;
    const c=current.content;
    dirty=!!working;page=start;pictures=[];pages=[];story=mode==='story';pictureError=false;
    select.value=id;
    editor.onclick=null;
    if(c.storyOnly){
      $('#ig-history').hidden=true;
      const target=current;
      const live=()=>active()&&current===target;
      return mountStory(editor,current,{
        ctx,instagram,active:live,mounted:()=>box.isConnected&&current===target,posted:jobFor(id)?.state==='sent',
        receipt:storyKits.find(k=>k.post===id&&k.revision===current.revision)?.accepted,
        change:value=>{dirty=value},
        start:saving=>{if(saving)beginSave();else{busy=true;select.disabled=true}},
        end:finishBusy,
        update:row=>{
          saved=[row,...saved.filter(r=>r.id!==row.id)];
          ideas=ideas.filter(r=>r.id!==row.id);
          list();app.refreshCounts();
        },
        open:row=>{
          if(row.status==='idea')ideas.unshift(row);
          dirty=false;list();edit(row.id);
          if(row.status==='idea')dirty=true;
        },
        refresh:()=>openEntry(id),
        received:(r,accepted)=>{storyKits=[{post:r.id,revision:r.revision,accepted},...storyKits.filter(k=>k.post!==r.id)]},
        registered:async revision=>{
          await history();
          return jobs.some(j=>j.post===id&&j.revision===revision&&j.state==='sent');
        }
      });
    }
    const readonly=current.status==='archived'?'readonly':'';
    const sticker=c.kind==='Contraponto'?(c.music?.title?'Ler com música':'Ler o ensaio'):c.section?.startsWith('#ofertas')?'Ver ofertas':
      c.section==='#games'||c.workId==='no-dawn'?'Conhecer No Dawn':c.section==='#lancamentos'?'Ver agenda':c.workId?'Abrir ficha':'Ver no site';
    editor.innerHTML=`<div class="studio-art">
        <div class="studio-switch"><button data-format="feed">Feed · 4:5</button><button data-format="story">Story · 9:16</button></div>
        <canvas aria-label="Prévia de ${esc(c.headline)}"></canvas>
        <div id="studio-pager" class="studio-switch" role="group" aria-label="Páginas do carrossel" hidden>
        <button data-page="0">Capa</button>${c.items.map((item,i)=>`<button aria-label="${esc(item.title)}" data-page="${i+1}">${i+1}</button>`).join('')}</div>
        <small id="studio-size"></small>
      </div>
      <fieldset><strong id="studio-state"></strong>
        <div id="studio-story-tools" hidden>
          <label>Legenda do Story<textarea id="story-text" rows="2" maxlength="90" data-counter="story-length" aria-describedby="story-count" placeholder="Uma frase curta"></textarea></label>
          <small id="story-count"><span class="char-count" id="story-length"></span>Uma linha, sem parágrafos</small>
          <button type="button" class="tool" id="story-copy">Copiar legenda</button>
          <button type="button" class="tool" id="story-save">Salvar legenda</button>
          <small id="story-status" role="status"></small>
          <button type="button" class="tool" id="story-email" disabled>Enviar Story por e-mail</button>
          <small>Adesivo de link · <strong id="story-sticker-name" data-label="${sticker}">${sticker}</strong></small>
          <button type="button" class="tool" id="story-sticker">Copiar texto do adesivo</button>
          <small id="story-hint"></small>
          <small id="story-message" role="status"></small>
        </div>
        <div class="studio-feed" data-feed-only>
        <button class="tool" id="ig-swap" hidden>Trocar este jogo</button>
        <div id="studio-tools" hidden>
          ${c.rankingVersion?'<div id="rank-score-wrap"><label>Nota<input type="number" id="rank-score" min="0" step="any"></label><label>Prêmio ou destaque<input id="rank-award" maxlength="40"></label></div>':''}
          <label id="studio-slide-field">Título da página<input id="studio-slide" maxlength="104"></label>
          <label><span id="studio-tag-name"></span><input id="studio-tag" maxlength="72"></label>
          <label>Paleta<select id="studio-theme"><option value="azul">Azul</option><option value="vinho">Bordô</option><option value="bosque">Verde</option><option value="ocre">Cobre</option></select></label>
          <details><summary>Trocar foto</summary><small id="studio-picture"></small>
          <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Escolher foto" id="studio-photo">
          <button type="button" id="studio-type" class="tool">Usar só texto</button> <button type="button" id="studio-restore" class="tool">Restaurar imagem</button></details>
        </div>
        <label id="studio-phrase" hidden>Frase · <b></b><textarea id="studio-line" rows="3" maxlength="${c.extraId?550:c.editorial?180:148}" ${readonly}></textarea></label>
      <div id="ig-receipt"></div><div id="ng-story">Salve a pauta para gerar um atalho.</div>
      <label>Título da arte<input maxlength="${c.extraId?180:64}" id="studio-head" value="${esc(c.headline)}" ${readonly}></label>
      ${c.rankingVersion?'<fieldset id="ranking-panel"></fieldset>':''}
      <label id="feed-caption">Legenda do feed<textarea id="studio-text" aria-describedby="studio-count ig-tags" data-counter="studio-length" maxlength="2200" rows="10" ${readonly}>${esc(c.caption)}</textarea></label>
      <small id="studio-count"><span class="char-count" id="studio-length"></span><span id="studio-hashtags"></span></small>
      <small id="ig-tags" role="status"></small>
      ${c.kind==='Contraponto'?`<label id="ce-comment">Primeiro comentário para fixar<textarea id="studio-comment" rows="8" aria-describedby="ce-comment-note" ${readonly}>${esc(c.firstComment||'')}</textarea><small id="ce-comment-note"></small></label>`:''}
      ${typeof c.whatsapp==='string'||c.rankingVersion?`<label>Mensagem para WhatsApp<textarea id="studio-wa" rows="5" maxlength="2000" ${readonly}>${esc(c.whatsapp||'')}</textarea></label>
      ${c.rankingVersion?'<small id="studio-wa-hint"></small>':''}
      <button class="tool" id="studio-copy-wa" type="button">${c.rankingVersion?'Copiar mensagem':'Copiar mensagem aprovada'}</button>`:''}
      <div id="ig-delivery-box">
        <label>Como publicar<select id="ig-delivery"><option value="manual">Manual · iPhone</option><option value="automatic">Pelo site · confirmar na hora</option><option value="music">Com trilha sonora · iPhone</option></select></label>
        <label>Colaboração no feed<select id="ig-invite" aria-describedby="ig-invite-hint">
          <option value="solo">Só @universo.gryphon</option>
          <option value="invite">Convidar @fabiosouza.psi</option>
        </select></label>
        <small id="ig-invite-hint"></small>
        <small>Quer música no carrossel? Escolha a opção com trilha e adicione a faixa no iPhone antes de publicar.</small>
        <div id="ig-music" hidden>
          <small>Você adiciona a música no Instagram antes de compartilhar. Estes dados vão no e-mail. Revise à parte as menções à música nas artes e na legenda.</small>
          <label>Nome da faixa<input data-music="title" maxlength="200" placeholder="Escolha uma faixa"></label>
          <div class="ig-credits"><label>Compositor<input data-music="composer" maxlength="160"></label>
          <label>Intérprete<input data-music="artist" maxlength="160"></label></div>
          <label>Link da gravação (opcional)<input type="url" data-music="url" maxlength="600" placeholder="YouTube, Spotify, Apple Music ou Tidal"></label>
          <div class="ug-actions"><button class="tool" id="ig-track-copy">Copiar faixa para buscar</button><a class="ug-link" id="ig-listen" target="_blank" rel="noopener noreferrer"></a></div>
        </div>
      </div>
      <details><summary>Conferir seleção e fontes</summary>
      <p>Seleção de ${shortDate(c.date)}${c.until?' · até '+deadline(c.until)+' (Brasília)':''}</p>
      ${c.items.map(i=>`<p>${external(i.url)?`<a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer">${esc(i.title)} ↗</a>`:esc(i.title)} ${i.price!=null?money(i):''} ${i.low?'· Menor preço observado no site':''}
      ${i.audience?`<br>Metacritic · ${esc(i.platform)} · ${i.score}/100 · Público geral ${i.audience}/10 · base histórica<br><a href="${esc(i.source)}" target="_blank" rel="noopener">Fonte da cena e do resumo ↗</a>`:''}
      ${external(i.meta)?`<br><a href="${esc(i.meta)}" target="_blank" rel="noopener noreferrer">Metacritic · ${esc(i.platform)} · ${esc(i.score)}/100 ↗</a>`:''}</p>`).join('')}
      <a ${c.grifoId||!c.section?'hidden':''} class="ug-link" href="${esc(c.section||'')}" target="_blank" rel="noopener">Abrir seção ↗</a></details>
      ${c.extraId?'<details hidden id="extra-review"><summary>Revisar com o texto publicado</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere;font:inherit"></pre><button type="button" class="tool">Conferi o texto e as artes</button></details>':''}
      </div>
      <div data-feed-only class="gn-actions">${c.grifoId?'<a href="#painel/grifos" class="ug-link">Grifo nosso · Abrir Curadoria</a><button class="tool" id="gn-review" hidden>Comparar revisões</button>':'<button class="tool" id="gn-convert">Criar Grifo nosso com esta pauta</button>'}</div>
      <p id="studio-alert" role="status"></p><button id="ig-retry" class="tool" hidden>Recarregar cenas</button>
      <div class="studio-feed" data-feed-only>
      <div class="ug-actions">
        <button id="studio-save" class="tool">Salvar rascunho</button>
        <button id="studio-approve" class="tool">Aprovar só para exportar</button>
        <button id="studio-replace" class="tool">Preparar nova seleção</button>
        <button id="studio-reset" class="tool">Voltar a rascunho</button>
        <button id="studio-archive" class="tool">Arquivar</button></div>
      <div id="ig-record" hidden>
        <label>Como publicou no Instagram?<select id="ig-actual">${collabOptions}</select></label>
        <small>Confirme só quando @universo.gryphon e @fabiosouza.psi aparecerem juntos no post.</small>
        <label>Link do post para o arquivo público e o Story (opcional)<input type="url" id="ig-permalink" placeholder="https://www.instagram.com/p/…"></label>
        <button type="button" class="tool" id="ig-manual" aria-describedby="ig-record-hint">Já publiquei no Instagram</button>
        <small id="ig-record-hint"></small>
      </div>
      <div id="ig-collab-record" hidden>
        <label>Colaboração com @fabiosouza.psi<select id="ig-outcome">${collabOptions}</select></label>
        <small>Confira os dois nomes no Instagram antes de confirmar. Este registro não altera a publicação.</small>
        <button type="button" class="tool" id="ig-update" disabled>Atualizar colaboração no histórico</button>
      </div>
      <button class="tool" id="ig-cancel" hidden>Cancelar agendamento</button>
      <div id="ig-reminder">
        <label>Lembrete na Central · horário de Brasília<input type="datetime-local" id="ig-date"></label>
        <div class="ug-actions"><button type="button" class="tool" id="ig-suggest">Sugerir horário</button>
        <button type="button" class="tool" id="ig-clear-date">Retirar lembrete</button></div>
        <small id="ig-slot"></small>
      </div>
      <div id="ig-form" hidden>
        <button type="button" class="tool" id="ig-send">Aprovar e publicar</button>
      </div>
      <div id="ig-phone" hidden>
        <button class="tool" id="ig-email">Enviar artes e legenda por e-mail</button>
        <small id="ig-hint"></small>
      </div>
      </div>
      <small role="status" id="ig-message"></small>
      <div id="studio-files" hidden><p data-feed-only>Para publicar manualmente, salve os arquivos. No Story, cole o endereço no adesivo de link.</p>
      <div class="ug-actions"><button class="tool" id="studio-download">Salvar arte</button>
      <button class="tool" id="studio-zip">Baixar carrossel (.zip)</button><button class="tool" id="studio-all">Compartilhar carrossel</button><button class="tool" id="studio-share">Compartilhar arte</button>
      <button class="tool" id="studio-copy">Copiar legenda do feed</button>
      <button class="tool" id="studio-link">Copiar link do Story</button></div></div>
      </fieldset>`;
    if(c.extraId)$('#extra-review button').onclick=()=>{
      if(!extraSource?.published_at||busy||locked(id))return;
      c.extraStamp=extraSource.updated_at;delete c.extraStale;
      change();preview();
      $('#ce-action').focus({preventScroll:true});$('.ce-toolbar').scrollIntoView({block:'start',behavior:'instant'});
    };
    $('#story-email').onclick=()=>prepareMail(true);
    const field=$('#story-text'),feedback=$('#story-status');
    field.value=storyEdits.get(id)??(storyTexts.get(id)===null?storyCaption(c):storyTexts.get(id)??'');
    field.oninput=()=>{
      field.value=field.value.replace(/[\r\n]+/g,' ');
      if(field.value===(storyTexts.get(id)??storyCaption(c)))storyEdits.delete(id);else storyEdits.set(id,field.value);
      controls();
      feedback.textContent=current.status==='idea'?'Salve a pauta primeiro para guardar esta legenda.':'Alteração só no Story. Salve para usar em outro aparelho.';
    };
    $('#story-save').onclick=async()=>{
      const caption=oneLine(field.value);
      if(!caption||busy||!storyReady(id)||current.status==='idea'||!field.reportValidity())return;
      beginSave(true);
      let failed=true;
      try{
        if(!await app.ensureSession()||!active())throw Error();
        await writeStory(app,id,storyTexts.get(id),caption);
        storyTexts.set(id,caption);
        if(oneLine(storyEdits.get(id))===caption)storyEdits.delete(id);
        failed=false;
        feedback.textContent='Legenda do Story salva. O feed continua igual.';
      }catch{
        const checked=await checkStory(id);
        failed=!(checked&&storyTexts.get(id)===caption);
        feedback.textContent=failed?'Não consegui salvar. O texto continua aqui para você copiar.':'Legenda do Story salva. O feed continua igual.';
      }
      finally{finishBusy('',failed);if(field.isConnected)controls()}
    };
    async function storyCopy(text,caption=false){
      if(!text)return;
      try{await navigator.clipboard.writeText(text);feedback.textContent=caption?'Legenda do Story copiada.':'Texto do adesivo copiado.'}
      catch{
        if(!caption)return prompt('Copie o texto do adesivo',text);
        field.focus();field.select();field.setSelectionRange(0,field.value.length);
        feedback.textContent='Texto selecionado. Toque em Copiar.';
      }
    }
    $('#story-copy').onclick=()=>storyCopy(oneLine(field.value),true);
    $('#story-sticker').onclick=()=>storyCopy($('#story-sticker-name').textContent);

    editor.markArchive=change;
    function change(){
      $('#ig-message').textContent='';
      delete $('#ig-message').dataset.storyWarning;delete $('#ig-message').dataset.previous;
      $('#story-message').textContent='';
      c.headline=$('#studio-head').value;
      c.caption=$('#studio-text').value;
      dirty=JSON.stringify(c)!==JSON.stringify(source().content);
      onlyDate=dirty&&reminderOnly(current,source());
      clearTimeout(autosave);
      if(c.rankingVersion&&dirty&&!onlyDate&&!locked(id)&&current.status!=='archived'){
        const note=$('[data-auto]');
        note.textContent='Alterações em andamento…';
        autosave=setTimeout(()=>{
          const body=JSON.stringify({post:id,revision:0,content:c,saved_at:new Date().toISOString()});
          writing=writing.then(async()=>{
            if(!active()||!await app.ensureSession())return;
            await app.api('/rest/v1/ug_rank_versions?on_conflict=post,revision',{method:'POST',headers:{Prefer:'resolution=merge-duplicates'},body});
            note.textContent='Cópia automática salva. Salve o rascunho para confirmar.';
          }).catch(()=>{note.textContent='Sem cópia automática. Salve o rascunho.'});
        },1400);
      }
      controls();
    }
    if(c.rankingVersion){
      $('#rank-score').oninput=e=>{
        if(!page)return;
        c.items[page-1].score=e.target.value===''?null:Number(e.target.value);
        change();rankingTools.sequence();preview();
      };
      $('#rank-award').oninput=e=>{if(page){c.items[page-1].award=e.target.value;change();preview()}};
      // Recriar as miniaturas não deve fechar o painel nem deslocar a lista.
      const resetRank=(start=0,focus)=>{
        const panel=$('#ranking-panel');
        const anchor=panel.querySelector('.rank-sequence').getBoundingClientRect().top;
        const opened=[...panel.querySelectorAll('details')].map(d=>d.open);
        const show=panel.parentElement.open;
        const picks=$('#ia-editor');
        edit(id,c,start,false,picks?.hasEdits?.()?picks.selected():null);
        const next=$('#ranking-panel');
        next.parentElement.open=show;
        next.querySelectorAll('details').forEach((d,i)=>d.open=opened[i]);
        window.scrollBy({top:next.querySelector('.rank-sequence').getBoundingClientRect().top-anchor,behavior:'instant'});
        if(focus){
          const row=next.querySelector('[data-row="'+focus.row+'"]');
          const button=row.querySelector('[data-'+focus.action+']:enabled')||row.querySelector('[data-go]');
          button.focus({preventScroll:true});
          button.scrollIntoView({block:'nearest',behavior:'instant'});
        }
      };
      rankingTools=rankEditor($('#ranking-panel'),c,{id,esc,request,toast:app.toast,change,preview,photo:rankPhoto,
        reset:resetRank,restore:data=>edit(id,structuredClone(data)),goto:i=>{
          mode='feed';editing=true;story=false;page=i;preview();controls();
          const title=$('#studio-slide');
          title.focus({preventScroll:true});
          title.scrollIntoView({block:'center',behavior:'instant'});
        },
        pics:()=>pictures,custom:()=>customImage,saveCopy:newRanking});
      if(working)change();
    }
    $('#ig-invite').value=c.inviteProfessional===true?'invite':'solo';
    $('#ig-actual').value=c.inviteProfessional===true?'pending':'solo';
    $('#ig-invite').onchange=e=>{
      c.inviteProfessional=e.target.value==='invite';
      $('#ig-actual').value=c.inviteProfessional?'pending':'solo';
      change();
    };
    $('#ig-outcome').onchange=controls;
    $('#ig-update').onclick=updateCollab;
    $('#ig-delivery').value=musicMode(c)?'music':c.delivery==='automatic'?'automatic':'manual';
    $('#ig-delivery').onchange=e=>{c.delivery=e.target.value;change()};
    for(const input of box.querySelectorAll('[data-music]')){
      const key=input.dataset.music;
      input.value=c.music?.[key]||'';
      input.oninput=()=>{c.music={...c.music,[key]:input.value.trim()};change()};
    }
    $('#ig-track-copy').onclick=async()=>{
      const query=musicQuery(c.music);
      try{await navigator.clipboard.writeText(query);app.toast('Faixa copiada para buscar no Instagram.')}
      catch{prompt('Copie para buscar no Instagram',query)}
    };
    $('#ig-email').onclick=()=>prepareMail(false);
    $('#ig-manual').onclick=()=>phone('manual');
    for(const btn of box.querySelectorAll('button[data-page]'))btn.onclick=()=>{page=Number(btn.dataset.page);preview();controls()};
    $('#studio-theme').value=c.palette||'azul';
    $('#studio-theme').onchange=e=>{c.palette=e.target.value;change();preview()};
    $('#studio-slide').oninput=e=>{if(page){c.items[page-1].title=e.target.value;rankingTools?.sequence();change();preview()}};
    let sameLongSubtitle=c.kind==='Contraponto'&&c.subtitle?.length>72&&c.storySubtitle===c.subtitle;
    $('#studio-tag').oninput=e=>{
      if(page)c.items[page-1].tag=e.target.value;
      else{
        c.subtitle=e.target.value;
        if(sameLongSubtitle)c.storySubtitle=c.subtitle;
      }
      change();preview();
    };
    const reloadScene=()=>{pictures=Array(c.items.length).fill(null);change();loadPictures();preview();controls()};
    const photoItem=()=>!page&&c.albumCover?c.albumCover:c.items[Math.max(page-1,0)];
    $('#studio-type').onclick=()=>{
      const item=photoItem();
      item.originalScene??=item.scene;item.scene='tipo:frase';reloadScene();
    };
    $('#studio-restore').onclick=()=>{
      const item=photoItem();
      if(item.originalScene){item.scene=item.originalScene;delete item.originalScene;reloadScene()}
    };
    $('#studio-photo').onchange=async e=>{
      const photo=e.target.files[0],item=photoItem();
      if(!photo||busy||locked(id)||current.status==='archived')return;
      e.target.value='';
      try{
        if(c.rankingVersion){
          const jpeg=await rankPhoto(photo);
          if(current.content!==c||busy||locked(id))return;
          item.originalScene??=item.scene;item.scene=jpeg;reloadScene();return;
        }
        const img=await createImageBitmap(photo);
        const canvas=document.createElement('canvas'),scale=Math.min(1,1350/Math.max(img.width,img.height));
        canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);
        canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);img.close();
        let jpeg=canvas.toDataURL('image/jpeg',.87);
        for(const quality of [.78,.66,.52,.38])if(jpeg.length>385000)jpeg=canvas.toDataURL('image/jpeg',quality);
        if(jpeg.length>385000||jpeg.length<100)throw Error();
        if(current.content!==c||busy||locked(id))return;
        item.originalScene??=item.scene;item.scene=jpeg;reloadScene();
      }catch{app.toast('Não consegui abrir essa foto. Tente uma imagem menor em JPEG ou PNG.')}
    };
    $('#studio-line').oninput=e=>{
      if(!page||busy)return;
      c.items[page-1].line=e.target.value;
      change();preview();
    };
    $('#ig-swap').onclick=()=>{
      const old=c.items[page-1],next=replacement();
      if(!next||busy||locked(current.id)||!confirm('Trocar '+old.title+' por '+next.title+'? Confira a legenda e o prazo antes de aprovar.'))return;
      c.items[page-1]=next;
      const until=c.items.every(i=>i.until)?c.items.map(i=>i.until).sort()[0]:'';
      const text=$('#studio-text');
      if(c.montage)text.value=text.value.replace(offerCaption(old),()=>offerCaption(next));
      else text.value=text.value.replace(old.title+' — '+money(old),()=>next.title+' — '+money(next));
      if(c.until)text.value=text.value.replace('Até '+deadline(c.until)+' (Brasília).',until?'Até '+deadline(until)+' (Brasília).':'');
      c.until=until;
      pictures=[];page=0;change();preview();loadPictures();
    };
    $('#ig-retry').onclick=()=>{loadPictures();controls()};
    const reminder=$('#ig-date');
    const localDate=t=>new Date(t-10800000).toISOString().slice(0,16);
    if(c.reminderAt)reminder.value=localDate(Date.parse(c.reminderAt));
    reminder.onchange=()=>{
      if(reminder.value)c.reminderAt=new Date(reminder.value+'-03:00').toISOString();
      else delete c.reminderAt;
      change();
    };
    $('#ig-suggest').onclick=()=>{reminder.value=localDate(schedule());reminder.onchange()};
    $('#ig-clear-date').onclick=()=>{reminder.value='';reminder.onchange()};
    $('#ig-send').onclick=()=>enqueue();
    $('#ig-cancel').onclick=()=>enqueue(true);
    $('#studio-head').oninput=()=>{change();preview()};
    let selectedLink=false;
    if($('#studio-comment'))$('#studio-comment').oninput=e=>{
      c.firstComment=e.target.value;
      change();
    };
    $('#studio-text').onbeforeinput=e=>{
      selectedLink=touchesEditionLink(e.target,c.editionLink,e.inputType);
    };
    $('#studio-text').oninput=e=>{
      // Se o autor tirar o endereço e depois o digitar de novo, ele passa a ser manual.
      if(c.editionLink&&(selectedLink||!hasSingleEditionLink(e.target.value,c.editionLink)||!hasSingleEditionLink(c.caption,c.editionLink))){
        c.manualEditionLink=c.editionLink;delete c.editionLink;
      }
      selectedLink=false;
      change();
      const warning=$('#ce-link-warning');
      if(warning.dataset.link&&editionText(c,warning.dataset.link).caption.length<=2200)warning.textContent='';
      if(!dirty)preview();
    };
    $('#studio-save').onclick=()=>persist('draft');
    $('#studio-archive').onclick=()=>{if(confirm('Mover esta pauta para Arquivados?'))persist('archived')};
    $('#studio-reset').onclick=()=>persist('draft');
    $('#studio-approve').onclick=reviewPost;
    $('#studio-replace').onclick=()=>{
      const idea=ideas.find(x=>x.content.items[0]?.shop===c.items[0].shop);
      if(idea&&confirm('Preparar outro rascunho com os descontos atuais? Esta versão continua salva.')){
        const copy={...idea,id:idea.id+'-'+Date.now()};
        ideas.unshift(copy);list();edit(copy.id);
      }
    };
    function download(file){
      if(!ready())return;
      const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    };
    $('#studio-download').onclick=()=>download(file);
    $('#studio-zip').onclick=async()=>{
      const group=pages;
      if(!ready()||!group.length)return;
      const result=await bundle(group,current.id);
      if(group===pages)download(result);
    };
    async function share(files){
      if(!ready())return;
      try{await navigator.share({files})}
      catch(e){if(e.name!=='AbortError')app.toast('Salve a arte para publicar pelo Instagram.')}
    };
    $('#studio-share').onclick=()=>share([file]);
    $('#studio-all').onclick=()=>share(pages);
    async function copy(text){
      if(mode==='wa'?(!active()||busy||dirty||$('#studio-copy-wa').disabled):!ready())return;
      try{await navigator.clipboard.writeText(text);app.toast('Copiado.')}
      catch{prompt('Copie o texto',text)}
    }
    if($('#studio-wa')){
      const message=$('#studio-wa');
      const originalMessage=c.whatsapp;
      let displayed=message.value;
      if(c.kind==='Contraponto'&&c.section?.startsWith('#contraponto/ler/')){
        // Resolver no momento do uso, inclusive em pautas antigas. Não alterar a
        // revisão salva só porque a prévia pública ficou disponível.
        readEssay=async()=>{
          if(essayState==='loading'||c.whatsapp!==originalMessage)return;
          essayState='loading';
          controls();
          const preview=await essayPreview(c.section).catch(()=>null);
          if(!active()||!message.isConnected||current?.content!==c||c.whatsapp!==originalMessage)return;
          const text=essayWhatsApp(c,preview);
          essayState=text===null?'waiting':'';
          if(text!==null){
            message.value=text;
            displayed=message.value;
          }
          controls();
        };
        if(mode==='wa')queueMicrotask(()=>{if(message.isConnected)readEssay?.()});
      }
      $('#studio-wa').oninput=e=>{
        const restored=readEssay&&e.target.value===displayed;
        c.whatsapp=restored?originalMessage:e.target.value;
        if(readEssay){
          if(!restored)essayState='';
          else if(displayed===originalMessage)readEssay();
        }
        if(c.rankingVersion&&c.whatsapp.includes('nogrifo.com.br/post-'))c.manualRankLink=true;
        change();
      };
      $('#studio-copy-wa').onclick=()=>copy(c.rankingVersion&&needsPostLink(c)?
        rankingMessage(c.whatsapp,publishedLink(jobFor(id),id,current.revision),c.manualRankLink?undefined:rankShortcuts.get(id)):
        c.grifoId?editionMessage(c,grifoLink,publishedLink(jobFor(id),id,current.revision)):message.value);
    }
    $('#studio-copy').onclick=()=>story?storyCopy(oneLine(field.value),true):copy(c.caption);
    if(!c.grifoId){
      $('#gn-convert').onclick=()=>ctx.convertGrifo(current).catch(()=>app.toast('Não consegui abrir a edição.'));
    }
    if(c.grifoId){
      const info=$('#ng-story');
      info.textContent='Conferindo a edição…';
      const gid=encodeURIComponent(c.grifoId);
      let check=0;
      readGrifo=async()=>{
        const seq=++check;
        const review=$('#gn-review');
        grifoSource=null;grifoLink='';grifoFailed=false;grifoPending=false;sourceError='';review.hidden=true;
        controls();
        let row,failed=false;
        try{[row]=await request('ug_grifo_desk?id=eq.'+gid+'&select=revision,content')}
        catch{failed=true}
        if(seq!==check||!info.isConnected||!active()||current?.content!==c)return;
        if(!row){
          sourceError=failed?'Não foi possível conferir o Grifo nosso. Divulgação bloqueada. Reabra a pauta para tentar de novo.':
            'Original do Grifo nosso não encontrado. Divulgação bloqueada.';
          info.textContent=sourceError;controls();return;
        }
        grifoSource=row;
        await checkLink();
        if(seq!==check||!info.isConnected||!active()||current?.content!==c)return;
        review.hidden=row.revision===c.grifoRevision||locked(id)||current.status==='archived';
        review.onclick=()=>{
          const parts=row.content;
          if(!confirm('Versão atual do site em revisão · '+parts.headline+'\n'+parts.subtitle+'\n\n'+parts.items.map(i=>i.title+'\n'+i.line).join('\n\n')+
            '\n\nManter os textos e as fotos desta adaptação para Instagram? Para copiar um cartão, volte ao Feed e toque em Usar original.'))return;
          c.grifoRevision=row.revision;review.hidden=true;checkLink();change();
        };
        controls();
      };
      readGrifo();
      async function checkLink(){
        const expected=c.grifoRevision,seq=check;
        const valid=()=>seq===check&&info.isConnected&&active()&&current?.content===c&&expected===c.grifoRevision;
        grifoLink='';grifoPending=true;grifoFailed=false;controls();
        try{
          const [live]=await request('ug_grifos?id=eq.'+gid+'&select=updated_at,revision');
          if(!valid())return;
          if(!live||live.revision!==expected){
            grifoPending=false;
            info.textContent='Sem link do site para esta revisão. Você pode publicar primeiro no Instagram.';
            controls();await syncCaption(null);return;
          }
          const link=await preferredLink(pageURL('escolhas/'+c.grifoId),'pick',Date.parse(live.updated_at));
          if(!valid())return;
          grifoPending=!!new URL(link).hash;
          grifoLink=grifoPending?'':link;
          info.textContent=grifoPending?'Prévia com a capa em preparação.':'Link da edição · '+link;
          controls();await syncCaption(link);
        }catch{
          if(!valid())return;
          grifoPending=false;grifoFailed=true;
          info.textContent='Não foi possível consultar o link. Tente novamente na aba WhatsApp.';
          controls();
        }
      }
    }
    else if(needsPostLink(c))$('#ng-story').hidden=true;
    else if(c.extraId){
      const storyLink=$('#ng-story');
      storyLink.hidden=true;
      const direct='https://www.universogryphon.com.br/#extras/'+c.extraId;
      preferredLink(direct,'extra',Date.parse(c.extraStamp)).then(address=>{
        if(storyLink.isConnected&&address!==direct)storyLink.dataset.share=address+'?via=ig';
      });
    }
    else if(current.status!=='idea')studioLink($('#ng-story'),app,current.id,async url=>{
      try{await navigator.clipboard.writeText(url);app.toast('Link copiado.')}catch{prompt('Copie o link',url)}
    });
    $('#studio-link').onclick=()=>{
      const post=publishedLink(jobFor(id),id,current.revision);
      if(post)return copy(post);
      if(c.grifoId)return grifoLink&&copy(taggedLink(grifoLink,'ig'));
      if(!needsPostLink(c))return copy($('#ng-story').dataset.share||campaign('ig-gryphon',c.section));
    };
    if(c.editorial||c.rankingVersion){
      const storyFields=$('#studio-story-tools');
      for(const [key,title,max,base] of [['storySubtitle','Subtítulo',72,'subtitle'],['storyHeadline','Título na arte',64,'headline']]){
        const l=document.createElement('label'),input=document.createElement('input');
        l.textContent=title;input.maxLength=max;input.value=c[key]||'';input.dataset.vertical=key;
        input.placeholder=c[base]||'Mesmo do Feed';l.append(input);storyFields.prepend(l);
        input.oninput=()=>{
          if(key==='storySubtitle')sameLongSubtitle=false;
          const rank=$('#ranking-panel [data-key="'+key+'"]');
          if(rank)rank.value=input.value;
          if(input.value)c[key]=input.value;else delete c[key];
          change();preview();
        };
      }
    }
    arrange(reloadScene);preview();controls();loadPictures();
  }
  function ready(){
    controls();
    return active()&&!busy&&!$('#studio-files').hidden;
  }
  async function persist(status){
    if(!active()||busy||feedConflict||excess(current.content)||status==='approved'&&(dirty||needsTrack(current.content)||warning(current.content,prices)))return;
    if(waitingHistory(current.id))return;
    const reminder=status==='draft'&&onlyDate&&reminderOnly(current,source());
    const chosen=$('#ia-editor');
    const options=reminder?[]:links.choices(current,jobFor(current.id));
    const carry=chosen?.dataset.mode==='new'&&(chosen.hasEdits?.()||options.length&&status==='draft');
    const ids=carry?chosen.selected():current.content.archiveWorks??[current.content.workId].filter(Boolean);
    if(!checkSelections(ids,options,true))return;
    if(!reminder&&carry){
      current.content.archiveWorks=chosen.selected();
      dirty=true;
    }
    beginSave();
    let failed=true;
    try{
      if(!await app.ensureSession()||!active())throw Error();
      clearTimeout(autosave);
      if(status==='approved'){
        if(tooManyWorks(current.content.archiveWorks))return;
        const ids=[...new Set([current.content.workId,...(current.content.archiveWorks||[])].filter(Boolean))];
        for(let i=0;i<ids.length;i+=15){
          const batch=ids.slice(i,i+15);
          const filter=batch.length===1?'eq.'+encodeURIComponent(batch[0]) :
            'in.'+encodeURIComponent('('+batch.map(id=>JSON.stringify(id)).join(',')+')');
          const visible=await request('ug_linkable?select=id&id='+filter+'&limit='+batch.length).catch(()=>null);
          if(!active())return;
          if(!batch.every(id=>visible?.some(w=>w.id===id))){
            const origin=current.content.workId;
            app.toast(!visible?'Não consegui conferir as fichas. Tente aprovar novamente.':
              batch.includes(origin)&&!visible.some(w=>w.id===origin)?
                'A obra que originou esta pauta saiu do ar. Volte a publicá-la ou crie outra pauta.':
                'Uma ficha deixou de ser pública. Confira as fichas relacionadas antes de aprovar.');
            return;
          }
        }
      }
      async function write(row,next){
        const insert=row.status==='idea';
        const path=insert?'':'?id=eq.'+encodeURIComponent(row.id)+'&revision=eq.'+row.revision+dateGuard(row);
        const body=insert?{id:row.id,content:row.content}:reminder?{content:row.content}:{content:restoredContent(row,next,extraSource),status:next};
        let stale=false;
        try{
          const rows=await app.api('/rest/v1/ug_divulgacao'+path,{method:insert?'POST':'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(body)});
          stale=!insert&&Array.isArray(rows)&&!rows.length;
          if(rows?.length!==1||rows[0]?.id!==row.id)throw Error();
          return rows[0];
        }catch(err){
          if(!active())throw err;
          const found=await checkPost(request,row.id,insert?'draft':reminder?row.status:next,body.content).catch(()=>null);
          if(found?.matched)return found.row;
          if(stale||found&&(insert||found.row.revision!==row.revision||found.row.updated_at!==row.updated_at)){
            changedFeed(current,found?.row);
            return null;
          }
          throw err;
        }
      }
      let row=await write(current,status);
      if(!row||!active())return;
      if(current.status==='idea'&&status==='archived'&&row.status!=='archived')row=await write(row,status);
      if(!row||!active())return;
      saved=[row,...saved.filter(s=>s.id!==row.id)];
      failed=false;
      const keepStory=story;
      const picks=reminder&&$('#ia-editor')?.hasEdits?.()?$('#ia-editor').selected():null;
      edit(row.id,null,page,false,picks);list();
      if(keepStory){story=true;preview();controls()}
      app.toast(reminder?(row.content.reminderAt?'Lembrete salvo.':'Lembrete removido.'):status==='approved'?'Aprovado. Você já pode salvar a arte.':status==='archived'?'Arquivado.':'Rascunho salvo.');
    }catch{
      if(active())app.toast('Não foi possível salvar. O texto continua aqui. Confira a conexão e tente novamente.');
    }
    finally{finishBusy('',failed);controls()}
  }
  async function rankPhoto(file){
    const img=await createImageBitmap(file);
    const cv=document.createElement('canvas'),f=Math.min(1,1000/Math.max(img.width,img.height));
    cv.width=img.width*f;cv.height=img.height*f;
    cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);img.close();
    for(let q=.93;q>.25;q-=.05){
      const data=cv.toDataURL('image/jpeg',q);
      if(data.length<99000&&data.length>100)return data;
    }
    throw Error();
  }
  async function newRanking(content,model=false){
    if(!active()||busy||$('#new-rank').disabled||dirty&&content!==current?.content&&!model&&!confirm(discard))return;
    const id='ranking-'+crypto.randomUUID(),copy=structuredClone(content);
    copy.date=today();copy.delivery='manual';copy.categoryCover=true;
    if(model)copy.headline='Modelo · '+copy.kind;
    copy.whatsapp=withoutRankShortcut(copy.whatsapp,copy.manualRankLink?undefined:rankShortcuts.get(current?.id));
    $('#new-rank').disabled=$('#ce-create').disabled=true;
    try{
      if(!await app.ensureSession())throw Error();
      const [row]=await app.api('/rest/v1/ug_divulgacao',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({id,content:copy})});
      if(!active()||!row?.id)return;
      saved.unshift(row);storyTexts.set(row.id,null);list();
      if(model)app.toast('Modelo salvo na pauta. Duplique para usar.');else edit(row.id);
    }catch{app.toast('Não foi possível criar o rascunho.')}
    finally{$('#new-rank').disabled=$('#ce-create').disabled=false}
  }
  $('#new-rank').onclick=()=>newRanking(freshRanking(today()));
  select.onchange=()=>{
    if(unsaved()&&!confirm(discard))select.value=current.id;
    else openEntry(select.value);
  };
  try{
    saved=await summaries(ctx.getAll);
    if(!active())return;
    [kits,storyKits]=await Promise.all(['ug_kit_email','ug_story_email'].map(table=>request(table+'?select=post,revision,accepted').catch(()=>[])));
    if(!active())return;
    await history().catch(()=>{});
    if(!active())return;
    const requested=takePost();
    box.addEventListener('studio-route',routeStudio);
    list();
    const via=pendingStory;pendingStory=null;
    box.addEventListener('studio-prepare',event=>{
      event.preventDefault();
      fromSheet(event.detail);
    });
    if(via&&!routeId())fromSheet(via);
    else if(requested&&saved.some(x=>x.id===requested))await openEntry(requested);
    else if(routeId())await routeStudio();
    if(!active())return;
    const [base,psn,xbox,releases,news,assets,articles,stats,rules]=await Promise.all([
      ...['store','psn','xbox','releases','portal','garimpo'].map(edition),
      request('cp_articles?select=id,content,status&status=eq.published&order=published_at.desc').catch(()=>[]),
      request('rpc/ug_dashboard','POST',{days:30}).catch(()=>null),request('ug_news_sources?select=*').catch(()=>[])
    ]);
    if(!active())return;
    prices=catalog(base,psn,xbox);
    const hours=stats?.items?.filter(i=>i.metric==='hour'&&+i.label>=9&&+i.label<=22&&i.hits>=5).sort((a,b)=>b.hits-a.hits);
    if(hours?.length)peak=Number(hours[0].label);
    reserves=(assets?.entries||[]).map(i=>({...prices.get(i.id),...i,line:fullSentence(i.line,148)})).filter(i=>i.shop&&i.line);
    ideas.push(...suggestions(ctx,prices,releases,news,articles,stats,assets,saved,jobs,rules));
    ideasReady=true;
    const essay=$('#studio-essay'),compose=$('#studio-compose');
    essay.replaceChildren(...articles.map(a=>new Option(a.content.title,a.id)));
    essay.disabled=compose.disabled=!articles.length;
    if(!articles.length)essay.add(new Option('Sem ensaios disponíveis',''));
    compose.onclick=async()=>{
      if(!active()||busy||!essay.value||dirty&&!confirm(discard))return;
      const row=articles.find(a=>a.id===essay.value);
      const route='contraponto/ler/'+row.id;
      const preview=await essayPreview('#'+route);
      const url=taggedLink(preview?.url||pageURL(route),'wa');
      if(!active()||busy||essay.value!==row.id)return;
      const draft=themeDraft(row,ctx.related('cp:'+row.id),today(),week(),url);
      essayCaption(draft.content,url);
      if(!saved.some(r=>r.id===draft.id))ideas=[draft,...ideas.filter(i=>i.id!==draft.id)];
      list();openEntry(draft.id);
    };
    list();controls();
    if(!current&&routeId()&&!box.hasAttribute('aria-busy'))routeStudio();
    $('#studio-info').textContent='';
  }catch{
    if(!active())return;
    $('#studio-info').innerHTML='Não foi possível carregar toda a pauta. <button class="ug-link">Tentar de novo</button>';
    $('#studio-info button').onclick=()=>{if(!unsaved()||confirm(discard))mountStudio(root,ctx)};
  }
}

// ZIP sem recomprimir os PNGs. Nomes ASCII e arquivos pequenos gerados pela Central.
async function bundle(files,name){
  const body=[],directory=[];
  let offset=0,size=0;
  for(const file of files){
    const bytes=new Uint8Array(await file.arrayBuffer());
    const filename=new TextEncoder().encode(file.name);
    let crc=-1;
    for(const byte of bytes){
      crc^=byte;
      for(let b=0;b<8;b++)crc=crc&1?(crc>>>1)^0xedb88320:crc>>>1;
    }
    const header=new Uint8Array(30+filename.length),v=new DataView(header.buffer);
    v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);
    v.setUint16(12,33,true);v.setUint32(14,~crc,true);
    v.setUint32(18,bytes.length,true);v.setUint32(22,bytes.length,true);
    v.setUint16(26,filename.length,true);header.set(filename,30);
    const entry=new Uint8Array(46+filename.length),d=new DataView(entry.buffer);
    d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);
    entry.set(header.subarray(4,30),6);d.setUint32(42,offset,true);entry.set(filename,46);
    body.push(header,bytes);directory.push(entry);
    size+=entry.length;offset+=header.length+bytes.length;
  }
  const end=new Uint8Array(22),v=new DataView(end.buffer);
  v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);
  v.setUint32(12,size,true);v.setUint32(16,offset,true);
  return new File([...body,...directory,end],name+'.zip',{type:'application/zip'});
}
