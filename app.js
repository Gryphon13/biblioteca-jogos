import {mergePublic,readGames,syncGames,refreshRefused} from './jogos-sync.js?v=ug167';
import {trackDialog,guardEditors,protectForm,mayLeave,hasChanges} from './edicao.js?v=ug170';
import {pageURL,collectionURL,shareButton} from './compartilhar.js?v=ug174';
import {rearrange} from './leituras.js?v=ios115';
import {gamePriorities,choices,selectionLink,shareList,selectedIds,clearSelectionLink,gameTags,matchesTags,selectTags} from './selecao.js?v=ug174';
import {marketDetail,badge as priceBadge,marketFilter,meets,catalogGames} from './acervo.js?v=ug171';
import {startVisits,trackOpen} from './audiencia.js?v=ug174';
import {label as colorLabel,tintSelect} from './classificacoes.js?v=ios67';
import {gameData,startPortal,libraryState,scores,scoreHtml,detailLinks,recommendations} from './portal.js?v=ug180';
import {setupUniverse, finishGameLoad, openLinkedWork, discussion, updateUniverse, resumeParticipation, gameKey, titleCount, miraButton} from './universo.js?v=ug180';
const STORE_KEY = 'biblioteca-jogos-v1';
const SESSION_KEY = 'biblioteca-jogos-session-v1';
const THEME_KEY = 'biblioteca-jogos-theme-v1';
const THEMES = ['dark', 'original', 'light', 'console'];
const VIEW_KEY = 'biblioteca-jogos-visualizacao-v1';
const GROUP_KEY = 'biblioteca-jogos-agrupar-v1';
const STATUS = {
  nao_classificado: 'Para organizar', a_chegar: 'A chegar', prioridade: 'Quero jogar', jogando: 'Jogando', pausado: 'Pausado',
  zerado: 'Zerado', abandonado: 'Abandonado', nao_jogarei: 'Não jogarei'
};
const config = window.APP_CONFIG || {};
const configured = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(config.supabaseUrl || '') && !!config.publishableKey;
const $ = selector => document.querySelector(selector);
let games = [];
let seedCovers = new Map();
let seedConsoles = new Map();
let trophyData = {};
let currentId = null, editorVersion, editorSession=0;
let rating = 0;
let previewObjectUrl = '';
let session = null;
let ownerAccess = false;
let syncBusy = false;
let syncFailure = '';
let syncAgain = false;
let toastTimer,toastNode;
let syncTimer;
let pendingTimer;
let lastSyncAt = 0;
let triageList = [];
let triageIndex = 0;
const VERSIONS_KEY='biblioteca-jogos-revisoes-v1';
const versions=new Map(JSON.parse(localStorage.getItem(VERSIONS_KEY)||'[]'));
const conflicts=new Map();
let privateGamesReady=false;
const dirty = new Set(JSON.parse(localStorage.getItem('biblioteca-jogos-dirty-v1') || '[]'));

function ts(value) { const t=Date.parse(value||''); return Number.isFinite(t)?t:0; }
function scheduleSync(delay=1500) { if(!session)return; clearTimeout(syncTimer); syncTimer=setTimeout(()=>sync(),delay); }
// Uma aba não confirma nem substitui a edição pendente de outra.
const ownPending=new Map();
function saveCache(){
  const keys=[VERSIONS_KEY,'biblioteca-jogos-dirty-v1',STORE_KEY];
  const previous=keys.map(key=>localStorage.getItem(key));
  const edits=new Map([...versions].filter(([id])=>dirty.has(id)));
  const pending=new Set(dirty),rows=new Map(games.map(g=>[g.id,g]));
  const diskVersions=new Map(JSON.parse(previous[0]||'[]'));
  const diskPending=new Set(JSON.parse(previous[1]||'[]'));
  if(diskPending.size){
    for(const other of JSON.parse(previous[2]||'[]')){
      if(!diskPending.has(other.id)||ownPending.get(other.id)===JSON.stringify(other))continue;
      if(dirty.has(other.id))throw Error('Outra aba tem uma edição pendente deste jogo.');
      rows.set(other.id,other);
      pending.add(other.id);
      if(diskVersions.has(other.id))edits.set(other.id,diskVersions.get(other.id));
    }
  }
  const next=[JSON.stringify([...edits]),JSON.stringify([...pending]),JSON.stringify([...rows.values()])];
  const written=[];
  try{
    keys.forEach((key,i)=>{
      if(previous[i]===next[i])return;
      localStorage.setItem(key,next[i]);
      written.push(i);
    });
  }catch(error){
    for(const i of written.reverse()){
      if(previous[i]===null)localStorage.removeItem(keys[i]);
      else localStorage.setItem(keys[i],previous[i]);
    }
    throw error;
  }
  ownPending.clear();
  for(const id of dirty)ownPending.set(id,JSON.stringify(rows.get(id)));
}
function showSyncStatus(){
  const el=$('#sync-status');
  const message=ownerAccess?syncFailure:'';
  if(ownerAccess&&dirty.size&&!message){
    if(!pendingTimer&&!el.textContent)pendingTimer=setTimeout(()=>{
      pendingTimer=null;
      if(ownerAccess&&dirty.size&&!syncFailure)el.textContent='Sincronização pendente';
    },3000);
    return;
  }
  clearTimeout(pendingTimer);pendingTimer=null;
  if(el.textContent!==message)el.textContent=message;
}
function stamp(game,keepSeed=true){
  const pending=dirty.has(game.id),previousStamp=game.updatedAt;
  if(keepSeed)game.console=consoleFor(game);
  game.updatedAt=new Date().toISOString();
  dirty.add(game.id);
  try{saveCache();showSyncStatus()}
  catch(error){
    game.updatedAt=previousStamp;
    if(!pending)dirty.delete(game.id);
    showToast('Não foi possível salvar neste aparelho. Copie sua alteração e confira o espaço e as outras abas ou recarregue esta página.');
    throw error;
  }
}
const PLATFORMS=['PlayStation','Switch'];
const CONSOLES=['PS5','PS4','PS3','PS Vita','Switch','Switch 2'];
const FORMATS=['digital','fisico','outro'];
const COMPLETIONS=['','zerado','platinado'];
const EXPANSIONS=['','nao_tem','pendentes','jogadas','nao_quero'];
const UUID_RE=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function pick(value, allowed, fallback) { return allowed.includes(value) ? value : fallback; }
function text(value, max) { return String(value ?? '').slice(0, max); }
function count(value) { if(value===''||value==null)return ''; const n=Math.trunc(Number(value)); return Number.isFinite(n)&&n>=0&&n<=100000?n:''; }
function isoDate(value) { return typeof value==='string'&&ts(value)?value.slice(0,40):''; }
// Todo dado (cache local, lista inicial, banco) passa por aqui: campos com valores fora da lista são descartados.
function normalized(game) {
  game = game && typeof game==='object' ? game : {};
  const id = UUID_RE.test(String(game.id||'')) ? String(game.id).toLowerCase() : crypto.randomUUID();
  const platform = pick(game.platform, PLATFORMS, 'PlayStation');
  const score=(v,max)=>v!==''&&v!=null&&Number(v)>=0&&Number(v)<=max?Number(v):null;
  return { id, critic:score(game.critic,100), audience:score(game.audience,10), title: text(game.title, 160), platform, console: pick(game.console, CONSOLES, ''), extraConsoles:extraOf(game), format: pick(game.format, FORMATS, 'digital'), status: pick(game.status, Object.keys(STATUS), 'nao_classificado'), priority: pick(String(game.priority ?? ''), ['','1','2','3'], ''), rating: Math.max(0, Math.min(5, Math.trunc(Number(game.rating)) || 0)), completion: pick(game.completion ?? '', COMPLETIONS, ''), expansions: pick(game.expansions ?? '', EXPANSIONS, ''), disliked: game.disliked===true, returnLater: game.returnLater===true, trophiesEarned: count(game.trophiesEarned), trophiesTotal: count(game.trophiesTotal), trophiesMissing: text(game.trophiesMissing, 300), notes: text(game.notes, 4000), cover: safeCover(text(game.cover, 600)), coverPositionX: coverPosition(game.coverPositionX), coverPositionY: coverPosition(game.coverPositionY), updatedAt: isoDate(game.updatedAt), source: text(game.source || 'manual', 60), deletedAt: isoDate(game.deletedAt) };
}
function coverPosition(value) { return value === '' || value == null || !Number.isFinite(Number(value)) ? 50 : Math.max(0, Math.min(100, Math.round(Number(value)))); }
function escapeHtml(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function safeCover(url) { if (!url) return ''; if (/^covers\/[a-z0-9_./-]+\.(jpg|jpeg|png|webp)$/i.test(url) && !url.includes('..')) return url; if (/^https:\/\//i.test(url)) { try { return new URL(url).protocol==='https:' ? url : ''; } catch { return ''; } } if (/^data:image\/(jpeg|png|webp);base64,/i.test(url)) return url; return ''; }
function trophiesFor(game) { return game.platform==='Switch' ? null : trophyData[game.id] || null; }
function trophyProgress(game) {
  const auto=trophiesFor(game);
  if(auto && Number(auto.total)>0) return { earned:Math.max(0,Number(auto.earned)||0), total:Number(auto.total), auto };
  const earned=Number(game.trophiesEarned), total=Number(game.trophiesTotal);
  return total>0 && Number.isFinite(earned) ? { earned, total, auto:null } : null;
}
function trophyHtml(game, label='') {
  const t=trophyProgress(game); if(!t) return '';
  const pct=Math.round(t.earned/t.total*100);
  const types=t.auto?[['platinum','P'],['gold','O'],['silver','Pr'],['bronze','B']].filter(([k])=>t.auto.totalByType[k]).map(([k,l])=>`<span class="trophy-type ${k}" title="${({platinum:'Platina',gold:'Ouro',silver:'Prata',bronze:'Bronze'})[k]}: ${t.auto.earnedByType[k]} de ${t.auto.totalByType[k]}">${l} ${t.auto.earnedByType[k]}/${t.auto.totalByType[k]}</span>`).join(''):'';
  const plat=t.auto?.earnedByType.platinum>0;
  return `<div class="trophy-row${plat?' has-platinum':''}"><div class="trophy-head"><span>${icon("cup")} ${label?`<em>${colorLabel(label)}</em> `:''}${t.earned}/${t.total} troféus</span><b>${plat?'Platinado':pct+'%'}</b></div><div class="trophy-bar" role="progressbar" aria-label="Progresso dos troféus" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>${types?`<div class="trophy-types">${types}</div>`:''}</div>`;
}
function extraOf(g){
  if(!Array.isArray(g.extraConsoles)||!CONSOLES.includes(g.console))return [];
  return [...new Set(g.extraConsoles.filter(c=>CONSOLES.includes(c)&&c!==g.console))];
}
function devicesOf(g){return [consoleFor(g),...extraOf(g)].filter(Boolean)}
function consoleLabels(g){const values=devicesOf(g);return values.length?values:[g.platform]}
function toggleDevice(values,name){
  if(!CONSOLES.includes(name))return values;
  return values.includes(name)?values.filter(c=>c!==name):[...values,name];
}
function changeDevices(game,name){
  const [primary='',...others]=toggleDevice(devicesOf(game),name);
  game.console=primary;game.extraConsoles=others;

}
function matchesDevice(g,platform,consoleFilter){
  const devices=devicesOf(g);
  if(consoleFilter==='__unknown__')return !devices.length&&(!platform||g.platform===platform);
  if(!devices.length)return !consoleFilter&&(!platform||g.platform===platform);
  return devices.some(c=>(!consoleFilter||c===consoleFilter)&&
    (!platform||platform===(c.startsWith('Switch')?'Switch':'PlayStation')));
}
function consoleFor(game) { return game.console || (!game.updatedAt && seedConsoles.get(game.id)) || ''; }
function initials(title) { return title.split(/\s+/).filter(w => !/^(the|of|a|de|do|da|e)$/i.test(w)).slice(0,2).map(w => w[0]).join('').toUpperCase(); }
function showToast(message,undo) {
  const t=toastNode??= $('#toast');
  clearTimeout(toastTimer);
  const dialog=document.activeElement?.closest('dialog[open]')||Array.from(document.querySelectorAll('dialog[open]')).at(-1);
  const home=()=>{
    if(t.parentElement!==dialog)return;
    t.removeAttribute('popover');
    $('#notices').append(t);
    dialog.removeEventListener('close',home);
  };
  if(dialog){
    // Os avisos e a ação Desfazer precisam estar na janela ativa para aceitar o toque.
    if(t.parentElement!==dialog)dialog.append(t);
    if(t.showPopover){
      t.popover='manual';
      if(!t.matches(':popover-open'))t.showPopover();
    }
    dialog.addEventListener('close',home,{once:true});
  }else if(!t.closest('#notices')){
    t.removeAttribute('popover');
    $('#notices').append(t);
  }
  t.textContent=message;
  if(typeof undo==='function'){
    const button=document.createElement('button');
    button.type='button';
    button.textContent='Desfazer';
    button.onclick=undo;
    t.append(button);
  }
  t.classList.add('show');
  toastTimer=setTimeout(()=>{
    t.classList.remove('show');t.querySelector('button')?.remove();
    if(dialog)home();
    // Manter a região de status na árvore de acessibilidade entre avisos.
    toastTimer=setTimeout(()=>t.replaceChildren(),220);
  },undo?5500:2700);
}
function applyTheme(theme, persist = true) {
  const selected = THEMES.includes(theme) ? theme : 'original';
  document.documentElement.dataset.theme = selected;
  document.querySelectorAll('[data-theme-choice]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.themeChoice === selected));
  });
  const colors = { dark: '#080b13', original: '#0b0f17', light: '#f4f7fb', console: '#07142d' };
  document.querySelector('meta[name="theme-color"]').content = colors[selected];
  if (persist) {
    try { localStorage.setItem(THEME_KEY, selected); } catch { /* A escolha continua ativa nesta página. */ }
  }
}
async function verifyOwner() {
  const active=session;
  let verified=false;
  if(active?.access_token&&active.user){
    try{verified=await api('/rest/v1/rpc/ug_curador',{method:'POST',body:'{}'})}
    catch(err){
      if(session===active){
        retryAccount=![401,403].includes(err.status);
        if(!retryAccount){ownerAccess=false;document.documentElement.dataset.access='visitor';render()}
      }
      return;
    }
  }
  retryAccount=false;
  if(session!==active)return;
  ownerAccess = verified===true;
  document.documentElement.dataset.access = ownerAccess ? 'owner' : 'visitor';
  render();
}
// A importação duplicada pode persistir no cache de instalações antigas.
const archivedImport = '9ccbfeab-2e75-500e-94a9-a734896cd0a2';
function activeGames() { return games.filter(g=>!g.deletedAt && g.id!==archivedImport); }
const CONSOLE_ORDER = ['PS5','PS4','PS3','PS Vita','Switch 2','Switch',''];
function titleKey(title) { return String(title||'').normalize('NFKD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[’']/g,'').replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim(); }
function groupGames(list) {
  const map=new Map(),joined=groupMode();
  for(const g of list){ const key=joined?`${g.platform}|${titleKey(g.title)}`:g.id; if(!map.has(key))map.set(key,[]); map.get(key).push(g); }
  return [...map.values()].map(versions=>{
    versions.sort((a,b)=>CONSOLE_ORDER.indexOf(consoleFor(a))-CONSOLE_ORDER.indexOf(consoleFor(b)));
    const score=g=>(g.status!=='nao_classificado'?4:0)+(trophyProgress(g)?.earned?2:0)+(g.rating?1:0);
    const primary=[...versions].sort((a,b)=>score(b)-score(a)||ts(b.updatedAt)-ts(a.updatedAt))[0];
    return { versions, primary };
  });
}
function groupMode() { if(sharedGrouping!=null)return sharedGrouping; try { return localStorage.getItem(GROUP_KEY)!=='separado'; } catch { return true; } }
function coverOf(g) { return safeCover(g.cover || seedCovers.get(g.id)); }
function formatLabel(g) { return g.format==='fisico'?'Físico':g.format==='digital'?'Digital':'Formato a definir'; }
function groupStat(groups, test) { return titleCount(groups.flatMap(gr=>gr.versions).filter(test)); }
const icons = {
  books:'M3 4h5v16H3zM9 4h4v16H9zM14 5l4-1 4 15-4 1zM4 15h3',
  chat:'M21 11a9 8 0 0 1-9 8l-4-1-5 2 1-5a9 8 0 1 1 17-4ZM8 10h8m-8 4h5',
  stats:'M4 19V9h3v10zM11 19V3h3v16zM18 19v-7h3v7z',
  newspaper:'M4 20a2 2 0 0 1-2-2V6h4M4 20h16a2 2 0 0 0 2-2V4H6v14a2 2 0 0 1-2 2ZM10 8h8m-8 4h3m3 0h2m-8 4h3m3 0h2',
  home:'M3 10 12 3l9 7v10H15v-7H9v7H3z',
  calendar:'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M8 14h1m3 0h1m3 0h1m-9 3h1m3 0h1',
  video:'M6 4h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V7q0-3 3-3zM10 9l5 3-5 3z',
  tag:'M3 3h9l10 10-9 9L3 12zM9 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
bookmark:'M6 3h12v18l-6-4-6 4z',
  pad:'M8 5h8q4 0 5 5l1.5 7q0 5-5 1l-2-2h-7l-2 2q-5 4-5-1L3 10q1-5 5-5ZM6 11h4M8 9v4m7-1h.3m2-2h.3',
  sun:'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  person:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 6 0 0 1 16 0',
  right:'m9 5 7 7-7 7',left:'m15 5-7 7 7 7',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  filter:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  list:'M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13',
  sort:'M7 20V4L3 8m4-4 4 4m6-4v16l4-4m-4 4-4-4',
  cup:'M6 3h12v6a6 6 0 0 1-12 0zM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v5m-4 1h8',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2'
};
const icon = key => `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[key]}"/></svg>`;
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));


let cups=false, selected=0, visibleGroups=[];
const trophyKey=t=>t.exophase||t.psnprofiles;
function hasPlayed(g){
  const t=trophiesFor(g);
  return !!(t?.earned>0||ts(t?.lastPlayed)||/[1-9]/.test(t?.playtime||'')||g.trophiesEarned>0||g.rating||g.completion||['jogando','pausado','zerado','abandonado'].includes(g.status));
}
let fixed=localStorage.getItem('gg-fixed')??(matchMedia('(prefers-reduced-motion: reduce)').matches?'first':'');
let timer;
function rankedGames(active){
  const candidates=active.filter(g=>safeCover(trophiesFor(g)?.banner));
  const latest=Math.max(...candidates.map(g=>ts(trophiesFor(g).lastPlayed)));
  const max=Math.max(1,...candidates.map(g=>trophiesFor(g).earned));
  function weight(g){
    const t=trophiesFor(g);
    return .6*Math.exp((ts(t.lastPlayed)-latest)/(60*864e5))+.4*t.earned/max;
  }
  candidates.sort((a,b)=>weight(b)-weight(a));
  const pin=candidates.find(g=>g.id===fixed);
  if(pin&&candidates.indexOf(pin)>=6)candidates.splice(5,0,pin);
  const seen=new Set();
  return candidates.filter(g=>{
    const key=trophyKey(trophiesFor(g));
    if(seen.has(key))return false;
    seen.add(key);
    return true;
  }).slice(0,6);
}
function bannerImage(url,thumbnail=false){
  const path=safeCover(url);
  return /^covers\/banner-[\w-]+\.jpg$/.test(path)
    ?path.replace(/\.jpg$/,thumbnail?'.thumb.webp':'.webp'):path;
}
function spotlight(active){
  clearInterval(timer);
  if($('#library').hidden)return;
  if($('#library').getAttribute('aria-busy')==='true')return;
  const picks=rankedGames(active);
  if(fixed)selected=Math.max(0,picks.findIndex(g=>g.id===fixed));
  const control=$('#rotation');
  control.onclick=()=>{
    fixed=fixed?'':picks[selected].id;
    localStorage.setItem('gg-fixed',fixed);
    spotlight(active);
  };
  control.textContent=fixed?'Retomar rotação':'Fixar jogo';
  control.setAttribute('aria-pressed',!!fixed);
  $('#feature').hidden=cups||!picks.length;
  if(!picks.length||cups)return;
  const strip=$('#picks');
  const focused=Array.from(strip.children).indexOf(document.activeElement);
  const choose=index=>{
    selected=(index+picks.length)%picks.length;
    const g=picks[selected], t=trophiesFor(g);
    const src=bannerImage(t.banner);
    $('#scenery').hidden=!src;
    $('#scenery').classList.toggle('mirror',t.exophase==='vampire-crawlers-psn');
    if(src && $('#scenery').getAttribute('src')!==src){
      $('#scenery').src=src;
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('#scenery').animate([{opacity:.25},{opacity:1}],{duration:350});
    }
    $('#feature-title').textContent=g.title;
    $('#feature-meta').innerHTML=`<b>${consoleLabels(g).map(colorLabel).join(' / ')}</b>${t?.playtime?icon('clock')+escapeHtml(t.playtime):''}${t?icon('cup')+t.earned+'/'+t.total+' troféus':''}`;
    clearInterval(timer);
    if(fixed){fixed=g.id;localStorage.setItem('gg-fixed',fixed)}
    else timer=setInterval(()=>{if(!document.hidden&&!$('#library').hidden&&!$('dialog[open]'))choose(selected+1)},5000);
    if(t.lastPlayed)$('#feature-meta').append(' · '+t.lastPlayed.split('-').reverse().join('/'));
    $('#details').onclick=()=>showDetails({primary:g,versions:active.filter(v=>v.platform===g.platform&&titleKey(v.title)===titleKey(g.title))});
    Array.from(strip.children).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===selected)));
  };
  strip.replaceChildren(...picks.map((g,i)=>{
    const b=document.createElement('button');
    b.title=g.title;
    b.setAttribute('aria-label',g.title);
    b.innerHTML=`<img alt="${escapeHtml(g.title)}" src="${escapeHtml(bannerImage(trophiesFor(g).banner,true)||coverOf(g))}">`;
    b.onclick=()=>choose(i);
    return b;
  }));
  $('#previous').onclick=()=>choose(selected-1);
  $('#next').onclick=()=>choose(selected+1);
  strip.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    choose(selected+(e.key==='ArrowRight'?1:-1));
    strip.children[selected].focus();
  };
  choose(selected);
  if(focused>=0)strip.children[focused]?.focus({preventScroll:true});
}
function showDetails({primary,versions},refresh=false){
  const info=$('#info'),top=refresh?info.scrollTop:0;
  info.refreshGame=()=>{
    const active=activeGames().filter(v=>versions.some(old=>old.id===v.id));
    if(!active.length)return info.close();
    showDetails({primary:active.find(g=>g.id===primary.id)||active[0],versions:active},true);
  };
  $('#info-title').textContent=primary.title;
  const cover=coverOf(primary)||coverOf(versions.find(coverOf)||primary);
  $('#info-body').innerHTML=(cover?`<img src="${escapeHtml(cover)}" alt="">`:'')+versions.map(v=>{
    const t=trophiesFor(v);
    const meta=[formatLabel(v),STATUS[v.status],t?.playtime,v.rating?'Gryphon ★ '+v.rating+'/5':''].filter(Boolean);
    return `<section><strong>${consoleLabels(v).map(colorLabel).join(' / ')} · ${escapeHtml(meta.join(' · '))}</strong>${scoreHtml(v,true)}${trophyHtml(v)}${ownerAccess&&v.notes?`<p>${escapeHtml(v.notes)}</p>`:''}${ownerAccess?`<button class="ghost-button" data-edit="${v.id}">Editar ${consoleFor(v)||'jogo'}</button>`:''}</section>`;
  }).join('');
  $('#info-body').insertAdjacentHTML('beforeend',detailLinks(primary)+marketDetail(primary));
  const id=gameKey(primary.title);
  discussion($('#info-body'),id,primary.title,'Game',versions.map(v=>({
    id:gameKey(v.title),gameId:v.id,label:[consoleLabels(v).join(' / '),formatLabel(v)].filter(Boolean).join(' · ')
  })));
  if(!info.open){info.showModal();trackDialog(info)}
  if(!refresh)trackOpen('game',primary.id);
  info.scrollTop=top;
}
function summary(active){
  const lists=new Map();
  for(const g of active){
    const t=trophiesFor(g);
    if(t)lists.set(trophyKey(t),t);
  }
  const sum=k=>[...lists.values()].reduce((n,t)=>n+(k?t.earnedByType[k]:t.earned),0).toLocaleString('pt-BR');
  $('#summary').innerHTML=`<h1>${sum()} troféus</h1>`+['platinum','gold','silver','bronze'].map((k,i)=>`<span class="${k}">${icon('cup')} ${sum(k)} ${['platinas','ouros','pratas','bronzes'][i]}</span>`).join('');
}
function setView(list){
  $('#game-grid').classList.toggle('compact',list);
  $('#tiles').setAttribute('aria-pressed',String(!list));
  $('#rows').setAttribute('aria-pressed',String(list));
}
$('#filters').insertAdjacentHTML('afterbegin',marketFilter('market-filter',''));
$('#category').parentElement.insertAdjacentHTML('beforeend',shareButton(pageURL('games-biblioteca'),'Biblioteca de jogos'));
const platformSelect=$('#platform-filter');
platformSelect.hidden=true;
$('.controls').insertAdjacentHTML('afterend',`<div class="ug-library-tools">${choices(Array.from(platformSelect.options,o=>[o.value,o.value||'Todas']), '', 'data-platform-choice','Plataforma')}<button id="ug-game-genres" class="tool" hidden>Gêneros ⌄</button><button type="button" class="tool" id="add-button" hidden>+ Adicionar jogo</button><button id="order-games" class="tool" data-arrange="mira" hidden>Ordenar na capa</button><button id="share-games" class="tool" hidden>Compartilhar lista ↗</button></div>`);
$('.ug-library-tools').onclick=e=>{
  const b=e.target.closest('[data-platform-choice]');
  if(!b||platformSelect.value===b.dataset.platformChoice)return;
  platformSelect.value=b.dataset.platformChoice;
  platformSelect.dispatchEvent(new Event('change'));
};
$('#share-games').onclick=()=>{
  if(!ownerAccess||!session?.user)return;
  const market=$('#market-filter').value;
  const titles=new Map();
  for(const {primary,versions} of visibleGroups){
    const key=gameKey(primary.title);
    if(!titles.has(key))titles.set(key,{title:primary.title,cover:coverOf(primary),devices:new Set()});
    const {devices}=titles.get(key);
    for(const device of versions.flatMap(consoleLabels))devices.add(device);
  }
  const list=Array.from(titles.values(),({title,cover,devices})=>({title,cover,platform:[...devices].join(' / ')}));
  shareList('games-biblioteca',list,{
      ...gameFilters(),
      id:selectedIds(visibleGroups.flatMap(gr=>gr.versions.map(g=>g.id)),$('#search').value,market,sharedGames)
    },api);
};
const priorityHues={'1':'red','2':'amber','3':'blue'};
const priorityFilter=$('#priority-filter');
const priorityBar=$('#game-priorities');
const priorityChoices=Object.entries(gamePriorities).map(([value,name])=>[value,name,priorityHues[value]]);
priorityBar.innerHTML=`<span>Prioridade</span>${choices([['','Todas'],...priorityChoices,['sem','Sem prioridade']],'','data-priority-choice','Prioridade para jogar')}`;
const priorityButtons=priorityBar.querySelectorAll('[data-priority-choice]');
for(const button of priorityButtons)button.append(document.createElement('b'));
priorityBar.onclick=e=>{
  const button=e.target.closest('[data-priority-choice]');
  if(!button)return;
  const value=button.dataset.priorityChoice;
  const next=priorityFilter.value===value?'':value;
  if(priorityFilter.value===next)return;
  priorityFilter.value=next;
  priorityFilter.dispatchEvent(new Event('change'));
};
const gameFields={plataforma:'platform',console:'console',midia:'format',status:'status',prioridade:'priority',ordem:'sort'};
let sharedGames=null,sharedGrouping=null;
let gameMix={include:[],exclude:[]};
function gameFilters(){
  const options=Object.fromEntries(Object.entries(gameFields).map(([key,id])=>[key,$('#'+id+'-filter').value]));
  return {...options,genero:gameMix.include,sem:gameMix.exclude,itens:$('#market-filter').value,
    trofeus:cups?'sim':'',versoes:groupMode()?'juntas':'separadas'};
}
const genresFor=g=>gameTags(gameData(g).genres);
$('#ug-game-genres').onclick=()=>{
  const active=activeGames();
  const values=[...new Set(active.flatMap(genresFor))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  selectTags({title:'Combinar gêneros',groups:[{name:'Gêneros dos jogos',values,...gameMix}],
    count:([mix])=>countTitles(priorityGroups(matchingGames(active,mix),priorityFilter.value)),
    apply:([mix])=>{gameMix=mix;render(true)}});
};
const filters=Array.from(document.querySelectorAll('#filters select'));
function librarySnapshot(){
  return {
    params:new URLSearchParams(gameFilters()),ids:sharedGames,sharedGrouping,
    include:[...gameMix.include],exclude:[...gameMix.exclude],
    market:$('#market-filter').value,search:$('#search').value,shown:$('#game-grid').childElementCount
  };
}
function libraryRoute(selection,previous){
  if(previous)selection=previous;
  if(!selection&&sharedGrouping==null){spotlight(activeGames());return}
  const params=selection?.params;
  sharedGames=selection?.ids||null;
  sharedGrouping=previous?previous.sharedGrouping:selection?params.get('versoes')!=='separadas':null;
  gameMix={include:selection?.include||[],exclude:selection?.exclude||[]};
  $('#search').value=previous?.search||'';
  $('#market-filter').value=selection?.market||'';
  for(const [key,id] of Object.entries(gameFields)){
    const select=$('#'+id+'-filter'),value=params?.get(key);
    select.value=Array.from(select.options).find(o=>o.value===value)?.value||select.options[0].value;
  }
  setTab(params?.get('trofeus')==='sim');
  if(games.length)render(false,false,previous?.shown);
}
function resetFilters(){
  if(sharedGrouping!=null){
    clearSelectionLink();
    libraryRoute(null);
    return;
  }
  sharedGames=null;
  gameMix={include:[],exclude:[]};
  for(const el of filters)el.value='';
  $('#search').value='';
  render(true);
}
function setTab(value){
  cups=value;
  $('#summary').hidden=!cups;
  $('#category').textContent=cups?'Jogos com troféus':'Meus jogos';
  $('#cups-tab').setAttribute('aria-pressed',String(cups));
  $('#games-tab').setAttribute('aria-pressed',String(!cups));
}
function switchTab(value){
  if(sharedGrouping!=null){clearSelectionLink();libraryRoute(null)}
  setTab(value);
  resetFilters();
  window.scrollTo(0,0);
}
function updateControls(){
  const selectedFilters=filters.filter(el=>el.value);
  $('#filter-text').textContent='Filtros'+(selectedFilters.length?' ('+selectedFilters.length+')':'');
  const tags=[...gameMix.include,...gameMix.exclude.map(v=>'Sem '+v)];
  const shared=sharedGames?['Seleção compartilhada']:[];
  $('#ug-game-genres').textContent='Gêneros'+(tags.length?' ('+tags.length+')':'')+' ⌄';
  $('#refine').hidden=!shared.length&&!selectedFilters.length&&!$('#search').value&&!tags.length;
  $('#refine span').textContent=[...shared,...selectedFilters.map(el=>el.selectedOptions[0].text),...tags].join(' · ');
}
function wireLibrary(){
  $('#scenery').onerror=()=>{$('#scenery').hidden=true};
  $('#games-tab').onclick=()=>switchTab(false);
  $('#cups-tab').onclick=()=>switchTab(true);
  $('#stats-open').onclick=()=>{
    const box=$('#stats-extra'),active=activeGames();
    box.innerHTML='<p>'+groupStat(groupGames(active),hasPlayed)+' jogos com atividade</p>'+recommendations();
    box.onclick=e=>{
      const g=active.find(g=>g.id===e.target.closest('[data-game]')?.dataset.game);
      if(g)showDetails({primary:g,versions:[g]});
    };
    $('#numbers').showModal();
  };
  $('#appearance').onclick=()=>$('#look').showModal();
  $('#info-body').onclick=e=>{
    if(e.target.dataset.edit)openEditor(e.target.dataset.edit);
  };
  try{setView(localStorage.getItem(VIEW_KEY)==='lista')}catch{setView(false)}
  function chooseView(list){
    setView(list);
    try{localStorage.setItem(VIEW_KEY,list?'lista':'grade')}catch{}
  }
  $('#tiles').onclick=()=>chooseView(false);
  $('#rows').onclick=()=>chooseView(true);
  $('#filters-toggle').onclick=()=>{
    if(mobile.matches)return openSheet('library');
    const panel=$('#filters');
    panel.hidden=!panel.hidden;
    $('#filters-toggle').setAttribute('aria-expanded',String(!panel.hidden));
  };
  document.querySelectorAll('.reset').forEach(b=>b.onclick=resetFilters);
  for(const el of [$('#search'),...filters,$('#sort-filter')]){
    el.addEventListener(el.id==='search'?'input':'change',()=>{
      render(true);
      if(window.scrollY>$('.game-grid').offsetTop-$('.controls').offsetHeight)window.scrollTo(0,$('.game-grid').offsetTop-$('.controls').offsetHeight);
    });
  }
  $('#game-grid').onclick=e=>{
    const pick=e.target.closest('[data-quick-field="console"]');
    if(pick&&canEditGames()){
      const id=pick.closest('[data-devices]').dataset.devices;
      const game=activeGames().find(g=>g.id===id);
      if(!game)return;
      changeDevices(game,pick.dataset.value);stamp(game,false);scheduleSync();render(false,true);
      const menu=$('#game-grid [data-devices="'+id+'"]');
      if(menu){
        menu.open=true;
        menu.querySelector('[data-value="'+pick.dataset.value+'"]')?.focus({preventScroll:true});
      }
      return;
    }
    const priority=e.target.closest('[data-quick-priority]');
    if(priority){
      const value=priority.dataset.quickPriority;
      if(!ownerAccess||!Object.hasOwn(gamePriorities,value))return;
      const row=priority.closest('[data-priority-game]');
      const group=visibleGroups[priority.closest('.game-card').querySelector('[data-details]').dataset.details];
      if(!group)return;
      const targets=row.hasAttribute('data-all-versions')?group.priorityVersions:
        group.versions.filter(g=>g.id===row.dataset.priorityGame);
      if(!targets?.length)return;
      const next=targets.every(g=>g.priority===value)?'':value;
      const changes=targets.filter(g=>g.priority!==next).map(g=>({id:g.id,from:g.priority,to:next}));
      setCardPriorities(changes,targets.length);
      return;
    }
    const edit=e.target.closest('[data-edit]');
    if(edit&&ownerAccess)return openEditor(edit.dataset.edit);
    const card=e.target.closest('[data-details]');
    if(card)showDetails(visibleGroups[card.dataset.details]);
  };
  document.addEventListener('keydown',e=>{
    if($('dialog[open]'))return;
    if(e.key==='/'&&!$('#library').hidden&&!e.target.matches('input,select,textarea')){
      e.preventDefault();$('#search').focus();$('.controls').scrollIntoView();
    }
    if(e.key==='Escape'&&!$('#filters').hidden)$('#filters-toggle').click();
  });
}
function matchingGames(active,mix){
  const search=titleKey($('#search').value);
  const platform=$('#platform-filter').value, consoleFilter=$('#console-filter').value, formatFilter=$('#format-filter').value, status=$('#status-filter').value;
  return active.filter(g=>(!sharedGames||sharedGames.has(g.id))&&(!(mix.include.length||mix.exclude.length)||matchesTags(genresFor(g),mix.include,mix.exclude))&&(!cups||trophyProgress(g))&&(!search||titleKey(g.title+' '+(ownerAccess?g.notes:'')).includes(search))&&matchesDevice(g,platform,consoleFilter)&&(!formatFilter||g.format===formatFilter)&&(!status||g.status===status));
}
// Filtrar antes de agrupar permite que versões do mesmo jogo tenham prioridades diferentes.
function priorityGroups(list,priority){
  const market=$('#market-filter').value;
  const value=priority==='sem'?'':priority;
  const groups=groupGames(priority?list.filter(g=>g.priority===value):list);
  return market?groups.filter(gr=>meets(gr.primary,market)):groups;
}
const countTitles=groups=>titleCount(groups.flatMap(g=>g.versions));
function updatePriorities(list){
  let selected;
  for(const button of priorityButtons){
    const value=button.dataset.priorityChoice;
    const groups=priorityGroups(list,value);
    const pressed=value===priorityFilter.value;
    if(pressed)selected=groups;
    button.setAttribute('aria-pressed',String(pressed));
    button.querySelector('b').textContent=countTitles(groups);
  }
  return selected;
}
// Usar a mesma identidade da ficha, incluindo os consoles fora do filtro atual.
function attachPriorityVersions(groups,active){
  const byTitle=new Map();
  for(const game of active){
    const key=gameKey(game.title);
    if(key==='game:')continue;
    if(!byTitle.has(key))byTitle.set(key,[]);
    byTitle.get(key).push(game);
  }
  for(const group of groups){
    const versions=byTitle.get(gameKey(group.primary.title));
    if(versions?.length>1&&group.versions.every(g=>versions.includes(g)))group.priorityVersions=versions;
  }
}
function render(animate=false,keepLoaded=false,restoreCount) {
  if(location.hash.startsWith("#obra/"))queueMicrotask(openLinkedWork);
  const active=activeGames();
  catalogGames(active);
  $("#curadoria")?.refreshGames?.();
  $("#curadoria")?.refreshCounts?.();
  libraryState(active,hasPlayed,g=>showDetails({primary:g,versions:[g]}));
  updateControls();
  spotlight(active);
  if(cups)summary(active);
  const allGroups=groupGames(active);
  $('#stat-total').textContent=titleCount(active);
  $('#stat-playing').textContent=groupStat(allGroups,g=>g.status==='jogando');
  $('#stat-finished').textContent=groupStat(allGroups,g=>g.completion==='zerado'||g.completion==='platinado'||g.status==='zerado');
  $('#stat-priority').textContent=groupStat(allGroups,g=>g.priority==='1');
  $('#stat-platinum').textContent=groupStat(allGroups,g=>trophiesFor(g)?.earnedByType.platinum>0||g.completion==='platinado');
  tintSelect($('#console-filter'));
  if(priorityHues[priorityFilter.value])priorityFilter.dataset.hue=priorityHues[priorityFilter.value];
  else delete priorityFilter.dataset.hue;
  const platform=platformSelect.value;
  $('#ug-game-genres').hidden=!active.some(g=>gameData(g).genres);
  const groups=updatePriorities(matchingGames(active,gameMix));
  if(ownerAccess)attachPriorityVersions(groups,active);
  const sort=$('#sort-filter').value, byTitle=(a,b)=>a.primary.title.localeCompare(b.primary.title,'pt-BR');
  const best=(gr,f)=>Math.max(...gr.versions.map(f));
  const progress=g=>{const t=trophyProgress(g);return t?t.earned/t.total:-1};
  groups.sort((a,b)=>sort==='updated'?best(b,g=>ts(g.updatedAt))-best(a,g=>ts(g.updatedAt))||byTitle(a,b):sort==='priority'?best(b,g=>-Number(g.priority||9))-best(a,g=>-Number(g.priority||9))||byTitle(a,b):sort==='rating'?best(b,g=>g.rating)-best(a,g=>g.rating)||byTitle(a,b):sort==='trophies'?best(b,progress)-best(a,progress)||byTitle(a,b):byTitle(a,b));
  const total=countTitles(groups);
  if($('#sheet-body #filters'))$('#sheet-done').textContent='Ver '+total+(total===1?' jogo':' jogos');
  $('#shown-count').textContent=String(total);
  $('#shown-count').title='Títulos distintos, incluindo todas as versões selecionadas';
  $('#empty-state').hidden=groups.length>0;
  $('#group-toggle').textContent=groupMode()?'Versões juntas':'Versões separadas';
  $('#group-toggle').setAttribute('aria-pressed',String(groupMode()));
  const unchanged=groups.length===visibleGroups.length&&groups.every((g,i)=>g.primary.id===visibleGroups[i].primary.id);
  const previousSize=restoreCount??(unchanged||keepLoaded?$('#game-grid').childElementCount:0);
  const focused=document.activeElement?.closest('[data-quick-priority]');
  const focusGame=focused?.closest('[data-priority-game]').dataset.priorityGame;
  const focusIndex=focused?.closest('.game-card').querySelector('[data-details]').dataset.details;
  visibleGroups=groups;
  const grid=$('#game-grid');
  const fill=()=>{grid.replaceChildren();appendGames(Math.max(36,previousSize))};
  if(animate===true&&!$('#library').hidden)rearrange(grid,fill,'.game-card');
  else fill();
  if(focused&&ownerAccess){
    const selector=`[data-quick-priority="${focused.dataset.quickPriority}"]`;
    const same=grid.querySelector(`[data-priority-game="${focusGame}"] ${selector}`);
    const next=grid.children[Math.min(Number(focusIndex),grid.childElementCount-1)];
    (same||next?.querySelector(selector)||priorityBar.querySelector('[aria-pressed=true]'))?.focus({preventScroll:true});
  }
  document.querySelectorAll('[data-platform-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.platformChoice===platform)));
  const publicFilters=gameFilters();
  if(publicFilters.ordem==='title')delete publicFilters.ordem;
  if(publicFilters.versoes==='juntas')delete publicFilters.versoes;
  $('.controls .ug-public-share').dataset.publicUrl=collectionURL(selectionLink('games-biblioteca',publicFilters));
  $('#order-games').hidden=!ownerAccess;
  $('#share-games').hidden=!ownerAccess;
  $('#share-games').disabled=!groups.length;
  showSyncStatus();
  $('#account-label').textContent=session?'Minha conta':'Entrar';
  $('#account-button').setAttribute('aria-label',$('#account-label').textContent+($('#account-button').dataset.pending?' · '+$('#account-button').dataset.pending+($('#account-button').dataset.pending==='1'?' pendência':' pendências'):''));
  $('#add-button').hidden=!ownerAccess;
  $('#triage-button').hidden=!ownerAccess;
  $('#triage-button').textContent=`Classificar rapidamente (${triageQueue().length})`;
 }
function appendGames(size=36){
  const grid=$('#game-grid'),start=grid.childElementCount;
  const end=mobile.matches?start+size:visibleGroups.length;
  grid.insertAdjacentHTML('beforeend',visibleGroups.slice(start,end).map((group,i)=>renderCard(group,start+i)).join(''));
  $('#more-games').hidden=end>=visibleGroups.length;
}
function cardPriorityButtons(game,version='',all=null){
  const current=all&&!all.every(g=>g.priority===game.priority)?'':game.priority;
  const name=escapeHtml([game.title,version].filter(Boolean).join(' · '));
  return `<div class="card-priorities" role="group" aria-label="Prioridade de ${name}" data-priority-game="${all?'all-':''}${game.id}"${all?' data-all-versions':''}>
    ${priorityChoices.map(([value,label,hue])=>`<button type="button" data-quick-priority="${value}" data-hue="${hue}"
      aria-pressed="${current===value}" title="${current===value?'Remover prioridade':'Prioridade '+label.toLowerCase()}${all?' em todas as versões':''}">${label}</button>`).join('')}
  </div>`;
}
function allVersionControls(game,all,visible){
  const consoles=[...new Set(all.flatMap(consoleLabels))].join(' · ');
  const other=all.length-visible;
  const label=`Todas as versões (${all.length})`;
  return `<div class="all-versions"><strong>${label}</strong>
    <small>${escapeHtml(consoles)}${other?` · ${other} fora deste card`:''}</small>
    ${cardPriorityButtons(game,label+' · '+consoles,all)}</div>`;
}
function versionControls(game,index){
  const version=`${consoleLabels(game).join(' / ')} · ${formatLabel(game)}`;
  return `<div class="card-version"><button type="button" data-edit="${game.id}">Editar ${escapeHtml(version)}</button>
    ${quickDevices(game)}${cardPriorityButtons(game,version+' · versão '+(index+1))}</div>`;
}
function priceTargets(g){
  const consoleFilter=$('#console-filter').value;
  const devices=devicesOf(g);
  if(devices.includes(consoleFilter))return [consoleFilter];
  const family=platformSelect.value;
  if(!family)return devices;
  return devices.filter(name=>(family==='Switch')===name.startsWith('Switch'));
}
function renderCard({versions, primary:g, priorityVersions}, index) {
  const multi=versions.length>1;
  const coverGame=versions.find(v=>v===g&&coverOf(v))||versions.find(coverOf)||g, cover=coverOf(coverGame);
  const generation=devicesOf(g).join(' / ');
  const platforms=[...new Set(versions.flatMap(consoleLabels))].map(colorLabel).join(' / ');
  const progress=trophyProgress(g);
  const seen=new Set();
  const rows=cups?versions.map(v=>{
    const t=trophiesFor(v), key=t?trophyKey(t):v.id;
    if(seen.has(key))return '';
    seen.add(key);
    return trophyHtml(v,multi?(t?.platforms||consoleFor(v)):'');
  }).join(''):'';
  const meta=[g.status!=='nao_classificado'?STATUS[g.status]:'',g.rating?'★ '+g.rating:''].filter(Boolean);
  const bulk=ownerAccess&&priorityVersions?allVersionControls(g,priorityVersions,versions.length):'';
  const footer=!ownerAccess?'':multi
    ? `<div class="card-footer versions-footer">${bulk||`<span>${versions.length} versões</span>`}${versions.map(versionControls).join('')}</div>`
    : `<div class="card-footer">${bulk}${bulk?`<small class="single-version">Só ${escapeHtml(generation||g.platform)} · ${formatLabel(g)}</small>`:''}${cardPriorityButtons(g)}${quickDevices(g)}<select data-status="${escapeHtml(g.id)}" aria-label="Status de ${escapeHtml(g.title)}">${Object.entries(STATUS).map(([v,l])=>`<option value="${v}" ${g.status===v?'selected':''}>${l}</option>`).join('')}</select><button type="button" data-edit="${escapeHtml(g.id)}">Editar</button></div>`;
  return `<article class="game-card" data-motion-id="${escapeHtml(g.id)}">
    <div class="card-main mk-entry">
      <div class="card-visual">
        ${cover?`<img src="${escapeHtml(cover)}" alt="" loading="lazy" style="object-position:${coverPosition(coverGame.coverPositionX)}% ${coverPosition(coverGame.coverPositionY)}%">`:''}
        <span class="placeholder" style="${cover?'display:none':''}">${escapeHtml(initials(g.title))}</span>
        ${g.priority?`<span class="priority-pill" data-hue="${priorityHues[g.priority]}" title="Prioridade para jogar">${gamePriorities[g.priority]}</span>`:''}
      </div>
      <div class="card-body">
        <h3>${escapeHtml(g.title)}</h3><button class="mk-open" data-details="${index}" aria-label="Abrir ficha de ${escapeHtml(g.title)}"></button>
        <div class="card-meta"><span>${platforms}${meta.length?' · '+escapeHtml(meta.join(' · ')):''}</span>${progress&&!cups?`<span>${icon('cup')}${progress.earned}/${progress.total}</span>`:''}</div>
        ${scoreHtml(g)}${priceBadge(g,'',priceTargets(g))}
        ${rows}
        ${ownerAccess&&!cups?miraButton(gameKey(g.title)):''}
      </div>
    </div>${footer}</article>`;
}
function quickDevices(g){
  return `<details class="quick-devices" data-devices="${g.id}"><summary>${escapeHtml(devicesOf(g).join(' / ')||'Definir consoles')}</summary>
    ${chipGroupHtml(choiceFields(g.platform)[0],devicesOf(g),'quick')}</details>`;
}
function needsTriage(g) { return !consoleFor(g) || g.format==='outro' || g.status==='nao_classificado'; }
let triageMode='all';
function pendingGame(g,mode){
  return mode==='console'?!consoleFor(g):mode==='format'?g.format==='outro':mode==='status'?g.status==='nao_classificado':mode==='every'?true:needsTriage(g);
}
function triageQueue(mode='all') { return activeGames().filter(g=>pendingGame(g,mode)).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR')||CONSOLE_ORDER.indexOf(consoleFor(a))-CONSOLE_ORDER.indexOf(consoleFor(b))); }
const COMPLETION_OPTIONS=[['zerado','Zerei'],['platinado','Zerei e platinei']];
const EXPANSION_OPTIONS=[['nao_tem','Não tem expansões'],['pendentes','Zerei, faltam expansões'],['jogadas','Joguei as expansões'],['nao_quero','Não pretendo jogar']];
// Campos de escolha usados no editor e na classificação rápida. Tocar na opção já marcada desmarca (volta para "empty").
function choiceFields(platform) {
  const sw=platform==='Switch';
  return [
    {name:'console',label:'Consoles · marque todos que tiver',empty:'',options:CONSOLES.map(c=>[c,c])},
    {name:'format',label:'Formato',empty:'outro',options:[['digital','Digital'],['fisico','Físico']]},
    {name:'status',label:'Status',empty:'nao_classificado',options:Object.entries(STATUS).filter(([v])=>v!=='nao_classificado')},
    {name:'priority',label:'Prioridade para jogar',empty:'',options:Object.entries(gamePriorities)},
    {name:'completion',label:'Campanha',empty:'',options:sw?COMPLETION_OPTIONS.slice(0,1):COMPLETION_OPTIONS},
    {name:'expansions',label:'Expansões',empty:'',options:EXPANSION_OPTIONS}
  ];
}
function chipGroupHtml(def,current,scope) {
  const selected=value=>Array.isArray(current)?current.includes(value):current===value;
  const hue=value=>def.name==='priority'?` data-hue="${priorityHues[value]}"`:'';
  return `<div class="chip-field" data-chip-field="${def.name}"><span class="chip-label">${escapeHtml(def.label)}</span><div class="chip-row">${def.options.map(([v,l])=>`<button type="button" class="chip${selected(v)?' selected':''}" data-${scope}-field="${def.name}"${hue(v)} data-value="${escapeHtml(v)}" aria-pressed="${selected(v)}">${escapeHtml(l)}</button>`).join('')}</div></div>`;
}
function starsHtml(value,scope) {
  return `<div class="chip-field"><span class="chip-label">Minha nota</span><div class="chip-row stars-row" role="group" aria-label="Nota de 1 a 5">${[1,2,3,4,5].map(n=>`<button type="button" class="star${n<=value?' active':''}" data-${scope}-star="${n}" aria-pressed="${value===n}" aria-label="${n} de 5 estrelas">★</button>`).join('')}<span class="star-hint">${value?`${value} de 5 · toque de novo para limpar`:'Sem nota'}</span></div></div>`;
}
function impressionsHtml(disliked,returnLater,scope) {
  const chip=(name,on,label)=>`<button type="button" class="chip${on?' selected':''}" data-${scope}-flag="${name}" aria-pressed="${on}">${label}</button>`;
  return `<div class="chip-field"><span class="chip-label">Impressões</span><div class="chip-row">${chip('disliked',disliked,'Joguei e não gostei')}${chip('returnLater',returnLater,'Pretendo voltar')}</div></div>`;
}
function toggled(def,current,value) { return current===value ? def.empty : value; }
function fixForPlatform(obj) {
  if(!CONSOLES.includes(obj.console))obj.console='';
  if(obj.platform==='Switch' && obj.completion==='platinado') obj.completion='zerado';
}
function canEditGames(){
  if(!ownerAccess)return false;
  if(privateGamesReady)return true;
  showToast('Aguarde a sincronização do acervo antes de editar.');
  sync();
  return false;
}
function openTriage(mode='all') {
  if(!canEditGames())return;
  triageMode=mode;triageList=triageQueue(mode).map(g=>g.id); triageIndex=0;
  if(!triageList.length){ showToast('Nada pendente: todos os jogos já têm console, formato e status'); return; }
  renderTriage(); $('#triage-dialog').showModal();
}
function triageGame() { return games.find(x=>x.id===triageList[triageIndex]); }
function renderTriage() {
  const g=triageGame();
  if(!g){ $('#triage-dialog').close(); render(); return; }
  const cover=coverOf(g), pending=triageList.filter(id=>{const x=games.find(y=>y.id===id);return x&&pendingGame(x,triageMode)}).length;
  $('#triage-progress').textContent=`${triageIndex+1} de ${triageList.length}`+(triageMode==='every'?' · revisão':` · ${pending} pendentes`);
  $('#triage-game').innerHTML=`<div class="triage-cover">${cover?`<img src="${escapeHtml(cover)}" alt="">`:`<span>${escapeHtml(initials(g.title))}</span>`}</div><div><span class="eyebrow">${g.platform==='Switch'?'NINTENDO':'PLAYSTATION'}</span><h3>${escapeHtml(g.title)}</h3>${trophyHtml(g)}</div>`;
  renderTriageChoices();
  const notes=$('#triage-notes'); notes.value=g.notes||''; notes.dataset.id=g.id;triageOriginal=notes.value;triageBase=g.notes||'';
  $('#triage-prev').disabled=triageIndex===0;
  $('#triage-next').textContent=triageIndex===triageList.length-1?'Concluir':'Próximo →';
}
function renderTriageChoices() {
  const g=triageGame(); if(!g)return;
  const values={...g,console:devicesOf(g)};
  const defs=choiceFields(g.platform);
  $('#triage-main').innerHTML=defs.slice(0,4).map(d=>chipGroupHtml(d,values[d.name],'tri')).join('');
  $('#triage-extra').innerHTML=starsHtml(g.rating,'tri')+defs.slice(4).map(d=>chipGroupHtml(d,values[d.name],'tri')).join('')+impressionsHtml(g.disliked,g.returnLater,'tri');
}
function saveTriage(g,keepSeed=true) { stamp(g,keepSeed); scheduleSync(4000); renderTriageChoices(); }
function onTriageClick(e) {
  const g=triageGame(); if(!g||!ownerAccess)return;
  const field=e.target.closest('[data-tri-field]'), star=e.target.closest('[data-tri-star]'), flag=e.target.closest('[data-tri-flag]');
  if(field){ const def=choiceFields(g.platform).find(d=>d.name===field.dataset.triField); if(!def)return; if(def.name==='console')changeDevices(g,field.dataset.value);
    else g[def.name]=toggled(def,g[def.name],field.dataset.value);
    saveTriage(g,def.name!=='console'); }
  else if(star){ const n=Number(star.dataset.triStar); g.rating=g.rating===n?0:n; saveTriage(g); }
  else if(flag){ const k=flag.dataset.triFlag; if(k==='disliked'||k==='returnLater'){ g[k]=!g[k]; saveTriage(g); } }
}
// O campo conserva espaços durante a digitação. A base é a nota efetivamente gravada.
let triageNotesTimer,triageOriginal='',triageBase='';
function onTriageNotes() {
  clearTimeout(triageNotesTimer);
  if($('#triage-notes').validity.valid)triageNotesTimer=setTimeout(flushTriageNotes,500);
}
function flushTriageNotes() {
  const box=$('#triage-notes'); const g=games.find(x=>x.id===box.dataset.id);
  clearTimeout(triageNotesTimer);
  if(!box.validity.valid)return false;
  if(box.value===triageOriginal)return true;
  if(!g||!ownerAccess||!privateGamesReady||g.deletedAt){
    showToast('A anotação não foi salva. Copie o texto antes de sair.');return false;
  }
  if((g.notes||'')!==box.value.trim()){
    const previous={...g};
    // Um refresh pode ter trazido outra anotação durante a digitação.
    const diverged=(g.notes||'')!==triageBase;
    const version=versions.get(g.id);
    if(diverged)versions.set(g.id,'conflito');
    g.notes=box.value.trim();
    try{stamp(g)}catch{
      Object.assign(g,previous);
      if(diverged){
        if(version===undefined)versions.delete(g.id);else versions.set(g.id,version);
      }
      return false;
    }
    if(diverged)conflicts.set(g.id,{data:previous,updated_at:version});
    scheduleSync(2000);
  }
  triageBase=g.notes||'';
  triageOriginal=box.value;
  return true;
}
function moveTriage(step) {
  if(!flushTriageNotes())return $('#triage-notes').reportValidity();
  triageIndex+=step;
  if(triageIndex>=triageList.length){ $('#triage-dialog').close(); render(); showToast('Classificação concluída'); return; }
  triageIndex=Math.max(0,triageIndex); renderTriage();
}
function downloadFile(name,content,type) {
  const url=URL.createObjectURL(new Blob([content],{type})); const a=document.createElement('a');
  a.href=url; a.download=name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function backupName(ext) { return `biblioteca-jogos-${new Date().toISOString().slice(0,10)}.${ext}`; }
function exportJson() {
  downloadFile(backupName('json'),JSON.stringify({exportedAt:new Date().toISOString(),games:games.map(normalized)},null,2),'application/json');
}
function exportCsv() {
  const cols=[['Título',g=>g.title],['Plataforma',g=>g.platform],['Consoles',g=>devicesOf(g).join(' / ')],['Formato',formatLabel],['Status',g=>STATUS[g.status]||g.status],['Prioridade',g=>gamePriorities[g.priority]||''],['Nota',g=>g.rating||''],['Campanha',g=>g.completion],['Expansões',g=>g.expansions],['Não gostei',g=>g.disliked?'sim':''],['Pretendo voltar',g=>g.returnLater?'sim':''],['Troféus obtidos',g=>trophyProgress(g)?.earned??''],['Troféus total',g=>trophyProgress(g)?.total??''],['Platina',g=>trophiesFor(g)?.earnedByType.platinum??''],['Ouro',g=>trophiesFor(g)?.earnedByType.gold??''],['Prata',g=>trophiesFor(g)?.earnedByType.silver??''],['Bronze',g=>trophiesFor(g)?.earnedByType.bronze??''],['Anotações',g=>g.notes],['Excluído em',g=>g.deletedAt],['Atualizado em',g=>g.updatedAt]];
  const cell=v=>{const t=String(v??'');return /[";\n\r]/.test(t)?`"${t.replace(/"/g,'""')}"`:t;};
  const rows=[cols.map(c=>c[0]).join(';'),...[...games].sort((a,b)=>a.title.localeCompare(b.title,'pt-BR')).map(g=>cols.map(c=>cell(c[1](g))).join(';'))];
  downloadFile(backupName('csv'),'﻿'+rows.join('\r\n'),'text/csv;charset=utf-8');
}
function openEditor(id=null) {
  if (!canEditGames()) return;
  clearPreviewObjectUrl();
  currentId=id; const g=id?games.find(x=>x.id===id):null; const f=$('#editor-form'); f.reset();
  editorSession++;
  editorVersion=g?.updatedAt;
  $('#editor-title').textContent=g?'Editar jogo':'Adicionar jogo';
  $('#delete-button').hidden=!g;
  $('#duplicate-button').hidden=!g;
  $('#editor-error').hidden=true; $('#editor-error').classList.remove('info');
  for(const name of ['title','platform','console','format','status','priority','completion','expansions','trophiesEarned','trophiesTotal','trophiesMissing','critic','audience','notes','cover']) f.elements[name].value=(name==='cover' ? (g?.cover || seedCovers.get(g?.id) || '') : name==='console' ? (g ? consoleFor(g) : '') : g?.[name])??(name==='platform'?'PlayStation':name==='format'?'digital':name==='status'?'nao_classificado':'');
  f.elements.disliked.value=g?.disliked?'1':''; f.elements.returnLater.value=g?.returnLater?'1':'';
  editorDevices=g?devicesOf(g):[];
  rating=g?.rating||0; updatePlatformFields();
  const auto=g?trophiesFor(g):null;
  $('#trophy-auto').hidden=!auto;
  if(auto)$('#trophy-auto').textContent=`Importado do perfil público: ${auto.earned}/${auto.total} · Platina ${auto.earnedByType.platinum}/${auto.totalByType.platinum} · Ouro ${auto.earnedByType.gold}/${auto.totalByType.gold} · Prata ${auto.earnedByType.silver}/${auto.totalByType.silver} · Bronze ${auto.earnedByType.bronze}/${auto.totalByType.bronze}${auto.lastPlayed?` · jogado em ${auto.lastPlayed.split('-').reverse().join('/')}`:''}${auto.playtime?` · ${auto.playtime}`:''}. Esses números aparecem no card; os campos abaixo são para anotações manuais.`;
  $('#cover-position-x').value=coverPosition(g?.coverPositionX);
  $('#cover-position-y').value=coverPosition(g?.coverPositionY);
  updateCoverPreview();
  protectForm(f,()=>[rating,editorDevices,currentId]);
  $('#editor-dialog').showModal();trackDialog($('#editor-dialog'));
}
function duplicateCurrent() {
  const g=games.find(x=>x.id===currentId); if(!g||!ownerAccess)return;
  const f=$('#editor-form');
  currentId=null;
  $('#editor-title').textContent=`Nova versão de ${g.title}`;
  $('#delete-button').hidden=true; $('#duplicate-button').hidden=true; $('#trophy-auto').hidden=true;
  for(const name of ['console','priority','completion','expansions','trophiesEarned','trophiesTotal','trophiesMissing','critic','audience','notes']) f.elements[name].value='';
  f.elements.status.value='nao_classificado'; f.elements.format.value='outro'; f.elements.disliked.value=''; f.elements.returnLater.value='';
  editorDevices=[];
  rating=0; updatePlatformFields();
  $('#editor-error').textContent='Mesmo título e capa copiados. Escolha o console (ou a plataforma) desta versão e salve.';
  $('#editor-error').hidden=false; $('#editor-error').classList.add('info');
  $('#editor-chips [data-ed-field=console]')?.focus();
}
function clearPreviewObjectUrl() { if(previewObjectUrl) URL.revokeObjectURL(previewObjectUrl); previewObjectUrl=''; }
function updateCoverPreview() {
  const file=$('#cover-file').files[0];
  clearPreviewObjectUrl();
  const source=file ? (previewObjectUrl=URL.createObjectURL(file)) : safeCover($('#editor-form').elements.cover.value.trim());
  const image=$('#cover-preview-image');
  image.hidden=!source;
  $('#cover-preview-empty').hidden=!!source;
  if(source) image.src=source; else image.removeAttribute('src');
  updateCoverPosition();
}
function updateCoverPosition() {
  $('#cover-preview-image').style.objectPosition=`${$('#cover-position-x').value}% ${$('#cover-position-y').value}%`;
}
function dragCover(event) {
  if(event.button!==0 && event.pointerType==='mouse') return;
  const image=$('#cover-preview-image'), frame=$('#cover-preview');
  if(image.hidden || !image.naturalWidth || !image.naturalHeight) return;
  const scale=Math.max(frame.clientWidth/image.naturalWidth,frame.clientHeight/image.naturalHeight);
  const overflowX=image.naturalWidth*scale-frame.clientWidth;
  const overflowY=image.naturalHeight*scale-frame.clientHeight;
  const startX=event.clientX, startY=event.clientY;
  const initialX=Number($('#cover-position-x').value), initialY=Number($('#cover-position-y').value);
  frame.setPointerCapture(event.pointerId);
  frame.onpointermove=move=>{
    if(move.pointerId!==event.pointerId)return;
    if(overflowX>0.5)$('#cover-position-x').value=coverPosition(initialX-(move.clientX-startX)/overflowX*100);
    if(overflowY>0.5)$('#cover-position-y').value=coverPosition(initialY-(move.clientY-startY)/overflowY*100);
    updateCoverPosition();
  };
  const finish=()=>{frame.onpointermove=null;frame.onpointerup=null;frame.onpointercancel=null;};
  frame.onpointerup=finish;
  frame.onpointercancel=finish;
}
let editorDevices=[];
function renderEditorChips() {
  const f=$('#editor-form'), platform=f.elements.platform.value, el=f.elements;
  const v=name=>name==='console'?editorDevices:el[name].value;
  const defs=choiceFields(platform);
  $('#editor-chips').innerHTML=defs.slice(0,4).map(d=>chipGroupHtml(d,v(d.name),'ed')).join('')+starsHtml(rating,'ed')+defs.slice(4).map(d=>chipGroupHtml(d,v(d.name),'ed')).join('')+impressionsHtml(v('disliked')==='1',v('returnLater')==='1','ed');
}
function updatePlatformFields() {
  const f=$('#editor-form'), el=f.elements;
  const obj={platform:el.platform.value,console:el.console.value,completion:el.completion.value};
  fixForPlatform(obj); el.console.value=obj.console; el.completion.value=obj.completion;
  $('#trophy-fields').hidden=obj.platform==='Switch';
  renderEditorChips();
}
function onEditorChipClick(e) {
  const f=$('#editor-form'), el=f.elements;
  const field=e.target.closest('[data-ed-field]'), star=e.target.closest('[data-ed-star]'), flag=e.target.closest('[data-ed-flag]');
  if(field){ const def=choiceFields(el.platform.value).find(d=>d.name===field.dataset.edField); if(!def)return; if(def.name==='console'){
      editorDevices=toggleDevice(editorDevices,field.dataset.value);
      el.console.value=editorDevices[0]||'';
    }else el[def.name].value=toggled(def,el[def.name].value,field.dataset.value); }
  else if(star){ const n=Number(star.dataset.edStar); rating=rating===n?0:n; }
  else if(flag){ const k=flag.dataset.edFlag; if(k==='disliked'||k==='returnLater') el[k].value=el[k].value==='1'?'':'1'; }
  else return;
  renderEditorChips();
}
async function saveEditor(event) {
  event.preventDefault();
  const f=$('#editor-form'),opened=editorSession;
  const error=message=>{
    if(opened!==editorSession||!$('#editor-dialog').open)return;
    $('#editor-error').textContent=message;
    $('#editor-error').hidden=false;
  };
  const expired='A sessão terminou. Copie suas alterações e entre novamente para salvar.';
  if(!ownerAccess)return error(expired);
  if(!f.elements.title.value.trim()||f.dataset.uploading===String(opened))return;
  const editing=currentId,version=editorVersion;
  const picker=$('#cover-file'),file=picker.files[0];
  let cover=f.elements.cover.value.trim();
  if(file){
    f.dataset.uploading=String(opened);
    try{cover=await uploadCover(file,currentId||crypto.randomUUID())}
    catch(err){return error(ownerAccess?err.message:expired)}
    finally{if(opened===editorSession)delete f.dataset.uploading}
  }
  if(!$('#editor-dialog').open||opened!==editorSession||editing!==currentId)return;
  if(!ownerAccess)return error(expired);
  if(file!==picker.files[0])return error('A capa mudou. Confira a imagem e salve novamente.');
  const title=f.elements.title.value.trim();
  if(!title)return error('Preencha o título antes de salvar.');
  const existing=editing?games.find(x=>x.id===editing):null;
  if(editing&&(!existing||version!==existing.updatedAt||existing.deletedAt)){
    $('#editor-error').textContent='O jogo mudou desde a abertura. Copie suas anotações e reabra a ficha antes de salvar.';
    $('#editor-error').hidden=false;
    return;
  }
  if(cover&&!safeCover(cover)){ $('#editor-error').textContent='Use uma URL https ou um arquivo dentro de covers/.';$('#editor-error').hidden=false;return; }
  const game=normalized({...existing,id:existing?.id||crypto.randomUUID(),title,critic:f.elements.critic.value,audience:f.elements.audience.value,platform:f.elements.platform.value,console:f.elements.console.value,extraConsoles:editorDevices.slice(1),format:f.elements.format.value,status:f.elements.status.value,priority:f.elements.priority.value,rating,completion:f.elements.completion.value,expansions:f.elements.expansions.value,disliked:f.elements.disliked.value==='1',returnLater:f.elements.returnLater.value==='1',trophiesEarned:f.elements.platform.value==='Switch'?'':f.elements.trophiesEarned.value,trophiesTotal:f.elements.platform.value==='Switch'?'':f.elements.trophiesTotal.value,trophiesMissing:f.elements.platform.value==='Switch'?'':f.elements.trophiesMissing.value.trim(),notes:f.elements.notes.value.trim(),cover,coverPositionX:$('#cover-position-x').value,coverPositionY:$('#cover-position-y').value,source:existing?.source||'manual'});
  const before=existing&&{...existing};
  if(existing)Object.assign(existing,game);else games.push(game);
  try{stamp(existing||game,false)}
  catch{
    if(existing)Object.assign(existing,before);else games.pop();
    $('#editor-error').textContent='Não consegui salvar neste aparelho. Copie seu texto, confira o espaço e as outras abas ou recarregue esta página.';
    $('#editor-error').hidden=false;return;
  }
  $('#editor-dialog').close(); clearPreviewObjectUrl(); render(); showToast('Jogo salvo'); scheduleSync();
}
function changeDeletion(game,deletedAt){
  const previous={deletedAt:game.deletedAt,updatedAt:game.updatedAt};
  const pending=dirty.has(game.id);
  game.deletedAt=deletedAt;
  try{stamp(game,false)}
  catch{
    Object.assign(game,previous);
    if(!pending)dirty.delete(game.id);
    return false;
  }
  scheduleSync();
  return true;
}
function gameTrash(){
  if(!ownerAccess||!privateGamesReady)return [];
  return games.filter(g=>g.deletedAt&&g.title&&g.id!==archivedImport)
    .sort((a,b)=>ts(b.deletedAt)-ts(a.deletedAt));
}
function restoreGame(id,stamp){
  if(!canEditGames())return;
  const game=gameTrash().find(g=>g.id===id);
  if(!game||game.updatedAt!==stamp)return showToast('O jogo mudou. Confira a lixeira de novo.');
  if(!confirm('Restaurar '+game.title+' na biblioteca?'))return;
  if(!changeDeletion(game,''))return showToast('Não foi possível restaurar o jogo neste aparelho.');
  render(false,true);
  showToast('Jogo restaurado');
}
function gameFieldLabel(game,key){
  if(key==='status')return STATUS[game.status];
  if(key==='format')return formatLabel(game);
  if(key==='deletedAt'&&game[key])return new Date(game[key]).toLocaleString('pt-BR');
  if(key==='extraConsoles')return game[key]?.join(' / ');
  const option=choiceFields(game.platform).find(c=>c.name===key)?.options.find(([id])=>id===game[key]);
  return option?.[1]??game[key];
}
function gameConflicts(){
  if(!ownerAccess||!privateGamesReady)return [];
  return [...conflicts].map(([id,row])=>({id,stamp:row.updated_at,site:normalized(row.data),local:games.find(g=>g.id===id)}));
}
function resolveGame(id,revision,which){
  if(!canEditGames())return;
  const item=gameConflicts().find(g=>g.id===id);
  if(!item||item.stamp!==revision||syncBusy)return showToast('Aguarde a sincronização e confira as versões.');
  const keepLocal=which==='local';
  if(!confirm(keepLocal?'Substituir a ficha do site pela versão deste aparelho?':'Descartar a edição deste aparelho e usar a ficha do site?'))return;
  const before={...item.local},previous=versions.get(id);
  versions.set(id,revision);
  try{
    if(keepLocal)stamp(item.local,false);
    else{
      Object.assign(item.local,item.site);
      dirty.delete(id);
      saveCache();showSyncStatus();
    }
  }catch{
    Object.assign(item.local,before);
    if(previous===undefined)versions.delete(id);else versions.set(id,previous);
    dirty.add(id);
    showToast('O conflito continua aberto. Confira o espaço e as outras abas ou recarregue esta página.');
    return;
  }
  conflicts.delete(id);
  render(false,true);
  sync();
}
function deleteGame(){
  if(!ownerAccess||!currentId)return;
  const id=currentId,game=games.find(x=>x.id===id);
  if(!game||game.deletedAt||!confirm(`Excluir ${game.title} da biblioteca?`))return;
  const removedAt=new Date().toISOString();
  if(!changeDeletion(game,removedAt)){
    $('#editor-error').textContent='Não foi possível salvar a exclusão neste aparelho.';
    $('#editor-error').hidden=false;
    return;
  }
  // A ficha excluída não deve bloquear o acesso ao aviso.
  for(const dialog of ['#editor-dialog','#info','#triage-dialog'])$(dialog).close();
  render(false,true);
  showToast('Jogo excluído',()=>{
    const current=games.find(g=>g.id===id);
    if(!ownerAccess||current?.deletedAt!==removedAt)return showToast('A ficha mudou. Confira a biblioteca.');
    if(!changeDeletion(current,''))return showToast('Não foi possível restaurar o jogo neste aparelho.');
    render(false,true);
    showToast('Jogo restaurado');
  });
}
function setCardPriorities(changes,total,undoing=false){
  if(!canEditGames()||!session?.access_token||!changes.length)return;
  const targets=changes.map(change=>games.find(g=>g.id===change.id));
  if(targets.some((g,i)=>!g||g.deletedAt||g.priority!==changes[i].from)){
    showToast('A classificação mudou. Confira as versões do jogo.');
    return;
  }
  const before=targets.map(g=>({priority:g.priority,console:g.console,updatedAt:g.updatedAt}));
  const pending=new Set(dirty);
  const now=new Date().toISOString();
  for(const [i,game] of targets.entries()){
    // A primeira edição desativa a consulta ao console da lista inicial.
    game.console=consoleFor(game);
    game.priority=changes[i].to;
    game.updatedAt=now;
    dirty.add(game.id);
  }
  try{
    saveCache();
    showSyncStatus();
  }catch{
    targets.forEach((g,i)=>{
      Object.assign(g,before[i]);
      if(!pending.has(g.id))dirty.delete(g.id);
    });
    showToast('Não foi possível salvar a prioridade neste aparelho.');
    return;
  }
  scheduleSync();
  render(true,true);
  if(undoing)return showToast('Alteração desfeita');
  const value=changes[0].to;
  const message=value?'Prioridade '+gamePriorities[value].toLowerCase():'Prioridade removida';
  showToast(message+(total>1?` · ${total} versões`:''),()=>{
    setCardPriorities(changes.map(({id,from,to})=>({id,from:to,to:from})),total,true);
  });
}
function setQuickStatus(id,status){
  if(!canEditGames())return;
  const game=games.find(x=>x.id===id);
  if(!game)return;
  const previous={...game};
  game.status=status;
  try{stamp(game)}catch{
    Object.assign(game,previous);
    render();
    return;
  }
  render();showToast('Status atualizado');scheduleSync();
}

function apiHeaders(access=true){const h={'apikey':config.publishableKey,'Content-Type':'application/json'};if(access&&session?.access_token)h.Authorization=`Bearer ${session.access_token}`;return h;}
async function api(path,options={}){const response=await fetch(config.supabaseUrl+path,{...options,headers:{...apiHeaders(options.access!==false),...(options.headers||{})}});const text=await response.text();let data;try{data=text?JSON.parse(text):null}catch{data=text}if(!response.ok)throw Object.assign(new Error(data?.msg||data?.error_description||data?.message||`Erro ${response.status}`),{status:response.status,code:data?.error_code||data?.code||data?.error});return data;}
function savedSession(){try{return JSON.parse(localStorage.getItem(SESSION_KEY)||'null')}catch{return null}}
window.addEventListener('storage',e=>{
  if((e.key!==SESSION_KEY&&e.key!==null)||!session)return;
  const latest=savedSession();
  if(latest){
    if(latest.user?.id===session.user?.id)session=latest;
    return;
  }
  session=null;ownerAccess=false;privateGamesReady=false;document.documentElement.dataset.access='visitor';
  document.dispatchEvent(new Event('ug-session'));
  if(hasChanges()||$('#triage-dialog').open&&$('#triage-notes').value!==triageOriginal){
    showToast('A sessão terminou em outra aba. Copie seu texto antes de entrar de novo.');
    return;
  }
  $('#info').close();$('#ug-modal').close();
  render();updateUniverse();loadPublic();
});
function saveSession(value){
  document.dispatchEvent(new Event('ug-session'));
  session=value;ownerAccess=false;privateGamesReady=false;
  document.documentElement.dataset.access='visitor';
  if(value)localStorage.setItem(SESSION_KEY,JSON.stringify(value));
  else localStorage.removeItem(SESSION_KEY);
  render();
}
let refreshing,retryAccount=false;
async function renewSession(active){
  try{
    const data=await api('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:JSON.stringify({refresh_token:active.refresh_token}),access:false});
    if(session!==active)return false;
    if(!data?.access_token||!data.user||active.user&&active.user.id!==data.user.id)return false;
    session={...data,expires_at:Math.floor(Date.now()/1000)+data.expires_in};
    localStorage.setItem(SESSION_KEY,JSON.stringify(session));
    await verifyOwner();
    return !!session;
  }catch(error){
    if(session===active&&refreshRefused(error)){
      const latest=savedSession();
      if(latest?.user?.id===active.user?.id&&latest?.refresh_token&&latest.refresh_token!==active.refresh_token){
        session=latest;
        return Date.now()<(session.expires_at||0)*1000;
      }
      saveSession(null);
    }
    return false;
  }
}
async function ensureSession(){
  if(!session)return false;
  if(Date.now()<(session.expires_at||0)*1000-60000)return true;
  if(!refreshing)refreshing=renewSession(session).finally(()=>{refreshing=null});
  return refreshing;
}
async function checkAccount(){
  if(!session)return;
  if(!await ensureSession()){retryAccount=!!session;return}
  const active=session;
  try{
    const user=await api('/auth/v1/user');
    if(session!==active)return;
    active.user=user;
    await verifyOwner();
  }catch{retryAccount=true}
}
async function reconnect(){
  if(!session)return;
  if(retryAccount){
    await checkAccount();
    if(!retryAccount&&!hasChanges())updateUniverse();
  }
  if(ownerAccess)sync();
}
function showCodeForm(on){
  $('#login-form').hidden=on||!!session||!configured;
  $('#otp-form').hidden=!on;
  $('#login-otp').value='';
}
async function sendMagicLink(event){
  event.preventDefault();
  if(!configured)return;
  const email=$('#login-email').value.trim(),submit=$('#login-form button'),message=$('#account-message');
  submit.disabled=true;message.textContent='Enviando link…';
  try{
    const redirect=encodeURIComponent(location.origin+location.pathname);
    await api(`/auth/v1/otp?redirect_to=${redirect}`,{method:'POST',body:JSON.stringify({email,create_user:!!config.communityEmail}),access:false});
    showCodeForm(true);
    message.textContent=`Confira ${email}. Abra o link ou digite o código desta mensagem. Confira também o spam.`;
  }catch(err){
    message.textContent=/rate|seconds|too many|429/i.test(err.message)?'Aguarde um pouco antes de pedir outro e-mail.':'Não foi possível enviar o acesso. Confira o endereço e tente novamente em alguns minutos.';
  }finally{submit.disabled=false}
}
async function confirmCode(event){
  event.preventDefault();
  const submit=$('#otp-form button'),message=$('#account-message');
  submit.disabled=true;message.textContent='Confirmando…';
  try{
    const data=await api('/auth/v1/verify',{method:'POST',access:false,body:JSON.stringify({
      type:'email',email:$('#login-email').value.trim(),token:$('#login-otp').value.trim()
    })});
    if(!data?.user||!data.access_token)throw Error();
    saveSession({...data,expires_at:Math.floor(Date.now()/1000)+data.expires_in});
    await verifyOwner();
    $('#account-dialog').close();
    showCodeForm(false);
    if(ownerAccess)sync();
    await updateUniverse();resumeParticipation();showToast('E-mail confirmado');
  }catch{message.textContent='O código não foi confirmado. Confira se usou o último e-mail e tente novamente.'}
  finally{submit.disabled=false}
}
async function handleAuthRedirect(){const hash=new URLSearchParams(location.hash.replace(/^#/,''));if(hash.has('error')){history.replaceState({},'',location.pathname);showToast('Link inválido ou expirado. Solicite outro em Entrar.');return}if(!hash.has('access_token'))return;const access_token=hash.get('access_token'),refresh_token=hash.get('refresh_token'),expires_in=Number(hash.get('expires_in')||3600);if(access_token&&refresh_token){const user=await api('/auth/v1/user',{headers:{Authorization:`Bearer ${access_token}`}}).catch(()=>null);saveSession({access_token,refresh_token,expires_at:Math.floor(Date.now()/1000)+expires_in,user});await verifyOwner();history.replaceState({},'',location.pathname+location.search);showToast('Conta conectada');}}
function refreshGameList(){
  render();
  const info=$('#info');
  if(info.open&&!hasChanges(info))info.refreshGame?.();
  finishGameLoad(true);
}
async function sync(){
  if(!configured||!session||!ownerAccess)return;
  if(syncBusy){syncAgain=true;return}
  syncBusy=true;
  try{
    if(!await ensureSession()||!ownerAccess)throw Error('Acesso pendente');
    const owner=session.user.id;
    const current=()=>ownerAccess&&session?.user?.id===owner;
    await syncGames({api,owner,current,games,pending:dirty,versions,conflicts,normalize:normalized});
    if(!current())return;
    privateGamesReady=true;
    saveCache();
    syncFailure=conflicts.size?'Confira as versões em Acervo → Catalogar jogos.':'';
    showSyncStatus();
    lastSyncAt=Date.now();
    refreshGameList();
  }catch(err){
    finishGameLoad(false);
    syncFailure='Não foi possível sincronizar';
    if(dirty.size&&!(err instanceof DOMException)&&!document.documentElement.dataset.temporaryStorage){
      syncFailure=!navigator.onLine||err instanceof TypeError?'Sem conexão · salvo aqui':'Falha na sincronização · salvo aqui';
    }
    showSyncStatus();
    console.error(err);
  }finally{syncBusy=false;if(syncAgain){syncAgain=false;queueMicrotask(sync)}}
}
async function loadPublic(){
  if(!configured||ownerAccess)return;
  try{
    const rows=await readGames(api,'game_cards');
    if(ownerAccess)return;
    games=mergePublic(games,rows,dirty,normalized);
    refreshGameList();
  }catch(err){
    if(!ownerAccess)finishGameLoad(false);
    console.error(err);
  }
}
async function uploadCover(file,id,main){if(!ownerAccess||!configured||!session)throw new Error('Entre na sua conta para enviar uma capa.');if(!await ensureSession())throw new Error('Sua sessão expirou. Entre novamente.');if(file.size>5*1024*1024)throw new Error('A capa deve ter até 5 MB.');if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('Para enviar pelo site, use JPG, PNG ou WebP.');const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';const name=main?session.user.id+'/'+main.split('/').pop().replace(/\.webp$/,'-mini.webp'):`${session.user.id}/${id}-${Date.now()}.${ext}`;const response=await fetch(`${config.supabaseUrl}/storage/v1/object/covers/${name}`,{method:'POST',headers:{apikey:config.publishableKey,Authorization:`Bearer ${session.access_token}`,'Content-Type':file.type,'x-upsert':'false'},body:file});if(!response.ok){const result=await response.json().catch(()=>({}));throw new Error(result.message||'Não foi possível enviar a capa.')}return `${config.supabaseUrl}/storage/v1/object/public/covers/${name}`;}
async function boot(){
  const returning=location.hash.includes('access_token=');
  const hadSession=configured&&!!savedSession();
  let checkingSession=hadSession||(configured&&returning);
  setupUniverse({api,checkingSession:()=>checkingSession,sessionUntil:()=>1000*(session?.expires_at||0),retryGames:()=>ownerAccess?sync():loadPublic(),uploadCover,ensureSession,owner:()=>ownerAccess,user:()=>session?.user,toast:showToast,
    gameTrash,restoreGame,gameConflicts,gameFieldLabel,resolveGame,
    games:activeGames,scores,consoleFor,devicesOf,openEditor,openTriage,triageQueue,syncState:()=>({pending:dirty.size,last:lastSyncAt,busy:syncBusy}),coverOf,openGame:g=>showDetails({primary:g,versions:activeGames().filter(v=>gameKey(v.title)===gameKey(g.title))})});
  document.addEventListener('ug-market',()=>{if(!$('#library').hidden)render()});
  for(const [value,label] of Object.entries(STATUS)){$('#status-filter').add(new Option(label,value));}
  startPortal(()=>{if(games.length)render()},libraryRoute,librarySnapshot);
  const seed=await fetch('data/games.json',{cache:'no-cache'}).then(r=>r.json()).catch(()=>[]);
  seedCovers=new Map(seed.filter(g=>g.cover).map(g=>[g.id,g.cover]));
  seedConsoles=new Map(seed.filter(g=>g.console).map(g=>[g.id,g.console]));
  trophyData=await fetch('data/trophies.json?v=20261217b',{cache:'no-cache'}).then(r=>r.ok?r.json():{}).then(d=>d.games||{}).catch(()=>({}));
  const cached=JSON.parse(localStorage.getItem(STORE_KEY)||'null');games=Array.isArray(cached)?cached.map(normalized):seed.map(normalized);
  if(Array.isArray(cached)){for(const row of cached)if(dirty.has(row.id))ownPending.set(row.id,JSON.stringify(row));const known=new Set(games.map(g=>g.id));for(const g of seed)if(!known.has(g.id))games.push(normalized(g));}
  try{saveCache()}catch{showToast('Não foi possível guardar o acervo neste aparelho.')}
  $('#cover-file').closest('label').insertAdjacentHTML('afterend',`<div class="span-2 cover-framing"><strong>Enquadramento da capa</strong><p>Arraste a imagem para escolher o que aparece no card. A proporção original é preservada.</p><div id="cover-preview" class="cover-preview"><img id="cover-preview-image" alt="Prévia da capa" draggable="false" hidden><span id="cover-preview-empty">Escolha uma capa para ajustar o enquadramento</span></div><div class="cover-position-controls"><label>Horizontal<input id="cover-position-x" type="range" min="0" max="100" value="50"></label><label>Vertical<input id="cover-position-y" type="range" min="0" max="100" value="50"></label></div></div>`);
  $('#add-button').onclick=()=>openEditor();$('#cancel-editor').onclick=()=>$('#editor-dialog').close();
  $('#close-editor').onclick=()=>{for(const id of ['editor-dialog','triage-dialog','info','ug-modal'])$('#'+id).close()};$('#editor-form').onsubmit=saveEditor;$('#delete-button').onclick=deleteGame;$('#duplicate-button').onclick=duplicateCurrent;$('#editor-form').elements.platform.onchange=updatePlatformFields;
  $('#editor-dialog').addEventListener('close',()=>{
    clearPreviewObjectUrl();
    if($('#triage-dialog').open)renderTriage();
    if($('#info').open)$('#info').refreshGame?.();
  });
  $('#cover-file').addEventListener('change',()=>{if($('#cover-file').files[0]){$('#cover-position-x').value=50;$('#cover-position-y').value=50;}updateCoverPreview()});
  $('#editor-form').elements.cover.addEventListener('input',()=>{if(!$('#cover-file').files.length)updateCoverPreview()});
  $('#cover-preview-image').addEventListener('error',()=>{$('#cover-preview-image').hidden=true;$('#cover-preview-empty').hidden=false;$('#cover-preview-empty').textContent='Não foi possível mostrar esta capa';});
  $('#cover-preview-image').addEventListener('load',()=>{$('#cover-preview-empty').textContent='Escolha uma capa para ajustar o enquadramento';});
  for(const id of ['cover-position-x','cover-position-y'])$('#'+id).addEventListener('input',updateCoverPosition);
  $('#cover-preview').addEventListener('pointerdown',dragCover);
  $('#editor-chips').addEventListener('click',onEditorChipClick);
  wireLibrary();
  $('#more-games').onclick=()=>appendGames();
  $('#game-grid').onchange=e=>{const statusSelect=e.target.closest('[data-status]');if(statusSelect)setQuickStatus(statusSelect.dataset.status,statusSelect.value)};
  document.addEventListener('error',e=>{const img=e.target;if(img instanceof HTMLImageElement&&img.closest('.card-visual')){img.style.display='none';const ph=img.nextElementSibling;if(ph)ph.style.display='block';}},true);
  $('#group-toggle').onclick=()=>{if(sharedGrouping!=null){sharedGrouping=!sharedGrouping;render(true);return}try{localStorage.setItem(GROUP_KEY,groupMode()?'separado':'junto')}catch{}render(true)};
  $('#triage-button').onclick=()=>{$('#sheet').close();openTriage()};
  const canCloseTriage=()=>flushTriageNotes()||confirm('A anotação não foi salva. Sair e descartar a alteração?');
  $('#close-triage').onclick=()=>{if(canCloseTriage())$('#triage-dialog').close()};
  $('#triage-dialog').addEventListener('cancel',e=>{if(!canCloseTriage())e.preventDefault()});
  $('#triage-dialog').addEventListener('close',()=>{clearTimeout(triageNotesTimer);render()});
  $('#triage-dialog').addEventListener('click',onTriageClick);
  $('#triage-notes').addEventListener('input',onTriageNotes);
  $('#triage-prev').onclick=()=>moveTriage(-1);$('#triage-next').onclick=()=>moveTriage(1);
  $('#triage-edit').onclick=()=>{if(!flushTriageNotes())return $('#triage-notes').reportValidity();openEditor(triageList[triageIndex])};
  $('#export-all').onclick=async e=>{
    if(!ownerAccess)return;
    const button=e.currentTarget,status=$('#export-status');
    button.disabled=true;
    status.textContent='Preparando arquivo privado…';
    try{
      if(!await ensureSession()||!ownerAccess)throw Error();
      const r=await fetch(config.supabaseUrl+'/functions/v1/ug-backup',{
        method:'POST',headers:apiHeaders(),cache:'no-store',redirect:'error',body:'{}',signal:AbortSignal.timeout(100000)
      });
      if(!r.ok||!r.headers.get('content-type')?.startsWith('application/zip'))throw Error();
      const blob=await r.blob();
      if(!ownerAccess||!blob.size)throw Error();
      const date=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
      downloadFile('universo-gryphon-'+date+'.zip',blob,'application/zip');
      status.textContent='Download iniciado. O arquivo contém dados privados.';
    }catch{status.textContent='Falha ao preparar a cópia. Verifique a conexão e entre novamente.'}
    finally{button.disabled=false}
  };
  $('#export-json').onclick=exportJson;$('#export-csv').onclick=exportCsv;
  $('#otp-form').onsubmit=confirmCode;
  $('#change-email').onclick=()=>{showCodeForm(false);$('#account-message').textContent='';$('#login-email').focus()};
  $('#account-button').onclick=()=>{$('#export-status').textContent='';$('#manage').hidden=$('#backup-actions').hidden=!ownerAccess;const text=ownerAccess?`Conectado como ${session.user?.email||'Gryphon'}`:session?'E-mail confirmado. Você pode avaliar obras e enviar indicações.':!config.communityEmail?'O acesso por e-mail está em prévia e disponível apenas para a equipe. As fichas, notícias e coleções estão abertas para leitura.':'Receba um link por e-mail para avaliar obras e fazer indicações. Você escolhe se quer exibir um apelido ou aparecer como anônimo.';$('#account-explanation').textContent=text;showCodeForm(false);$('#logout-button').hidden=!session;$('#account-message').textContent='';$('#account-dialog').showModal()};
  $('#close-account').onclick=()=>$('#account-dialog').close();$('#login-form').onsubmit=sendMagicLink;$('#logout-button').onclick=async()=>{if(!mayLeave())return;const token=session?.access_token;if(token)fetch(config.supabaseUrl+'/auth/v1/logout?scope=global',{method:'POST',headers:{apikey:config.publishableKey,Authorization:`Bearer ${token}`}}).catch(()=>{});saveSession(null);updateUniverse();loadPublic();$('#account-dialog').close();showToast('Você saiu da conta')};
  $('#library').removeAttribute('aria-busy');
  render();if(configured){session=savedSession();await handleAuthRedirect();if(session){await checkAccount();if(ownerAccess)sync()}else await verifyOwner();
  checkingSession=false;
  startVisits({api,owner:()=>ownerAccess});
  render();if(session||returning||hadSession)await updateUniverse();if(returning)resumeParticipation();if(!ownerAccess)await loadPublic();}window.addEventListener('online',reconnect);window.addEventListener('focus',()=>{if(retryAccount||Date.now()-lastSyncAt>60000)reconnect()});
}
applyTheme(document.documentElement.dataset.theme, false);
document.querySelector('.theme-options').addEventListener('click', event => {
  const button = event.target.closest('[data-theme-choice]');
  if (button) {applyTheme(button.dataset.themeChoice);$('#look').close();}
});
const mobile=matchMedia('(max-width: 760px), (max-height: 500px) and (pointer: coarse)');
function openSheet(mode){
  const sheet=$('#sheet'),body=$('#sheet-body'),panel=$('#filters');
  const library=mode==='library';
  const trigger=library?$('#filters-toggle'):$('#news-filter');
  $('#sheet-title').textContent=library?'Filtrar jogos':'Filtrar notícias';
  body.replaceChildren();
  if(library){
    body.append(panel);
    panel.hidden=false;
    const count=countTitles(visibleGroups);
    $('#sheet-done').textContent='Ver '+count+(count===1?' jogo':' jogos');
  }else{
    $('#sheet-title').textContent='Filtrar '+$('#news-tools .toolrow :is(h1,h2)').textContent.toLowerCase();
    for(const original of document.querySelectorAll('.ug-filters select')){
      const copy=original.cloneNode(true),label=document.createElement('label');
      copy.id='mobile-'+original.id;
      copy.value=original.value;
      label.textContent=original.getAttribute('aria-label');
      label.append(copy);
      body.append(label);
      copy.onchange=()=>{
        const input=$('#'+original.id);
        input.value=copy.value;
        input.dispatchEvent(new Event('change'));
        if(input.dataset.hue)copy.dataset.hue=input.dataset.hue;
        else delete copy.dataset.hue;
      };
    }
    $('#sheet-done').textContent='Ver resultados';
  }
  trigger.setAttribute('aria-expanded','true');
  sheet.onclose=()=>{
    trigger.setAttribute('aria-expanded','false');
    if(library){panel.hidden=true;$('.controls').append(panel)}
    body.replaceChildren();
  };
  sheet.showModal();
  trackDialog(sheet);
}
$('#sheet-done').onclick=()=>$('#sheet').close();
$('#sheet').onclick=e=>{if(e.target===$('#sheet')&&e.clientY<e.target.getBoundingClientRect().top)e.target.close()};
$('#news-tools').addEventListener('click',e=>{if(e.target.closest('#news-filter'))openSheet('news')});
mobile.addEventListener('change',()=>{
  $('#sheet').close();
  $('#filters').hidden=true;
  $('#filters-toggle').setAttribute('aria-expanded','false');
  if(visibleGroups.length)render();
});
window.addEventListener('hashchange',()=>$('#sheet').close());

$('nav').addEventListener('click',event=>{
  if(event.target.closest('[aria-current="page"]'))window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
});
function swipe(el,step,down=false){
  let start;
  el.addEventListener('touchstart',e=>{
    const t=e.touches[0];
    start=e.touches.length===1&&t.clientX>24&&t.clientX<innerWidth-24?t:null;
  },{passive:true});
  el.addEventListener('touchcancel',()=>{start=null});
  el.addEventListener('touchend',e=>{
    if(!start)return;
    const t=e.changedTouches[0],dx=t.clientX-start.clientX,dy=t.clientY-start.clientY;
    start=null;
    if(down){
      if(dy>60&&dy>1.6*Math.abs(dx))step();
      return;
    }
    if(Math.abs(dx)<45||Math.abs(dx)<1.6*Math.abs(dy))return;
    if(e.cancelable)e.preventDefault();
    step(dx<0?1:-1);
  },{passive:false});
}
swipe($('#sheet .dialog-head'),()=>$('#sheet').close(),true);
swipe($('#feature'),dir=>$(dir>0?'#next':'#previous').click());
swipe($('#lead'),dir=>$('#lead [data-step="'+dir+'"]')?.click());
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(console.warn);
guardEditors();
boot();
