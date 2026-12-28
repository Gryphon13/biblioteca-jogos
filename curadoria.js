import {volumeNames} from './supabase/functions/ug-monitor/volume-names.js?v=ug158';
import {review} from './carta.js?v=ug170';
import {privateMarket} from './acervo.js?v=ug170';
import {managePress,newsFailures} from './noticias.js?v=ios70';
import {manageChannels,videoFailures} from './canais.js?v=ios70';
import {manageLinks,loadLinks,linkState} from './links.js?v=ug167';
const paths={pulse:'M2 12h5l3-9 4 18 3-9h5',home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',chart:'M4 20V11 M12 20V4 M20 20V8',books:'M3 4h4v16H3zM10 4v16M14 5l4-1 4 15-4 1z',book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',send:'M22 2 2 10l9 3 3 9zM11 13 22 2',feather:'M4 20 16 8 M7 17l1-6 7-7a4 4 0 0 1 6 6l-7 7zM12 12h6',chat:'M6 18 3 21V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2zM7 9h10M7 13h6',person:'M5 21a7 7 0 0 1 14 0M8 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0',sun:'M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1 1m14 14 1 1M4 20l1-1M19 5l1-1',plus:'M4 12h16M12 4v16',x:'M6 6l12 12M6 18 18 6',star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',camera:'M8 2h8q6 0 6 6v8q0 6-6 6H8q-6 0-6-6V8q0-6 6-6M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0M17 7h.1',check:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M7 12l3 3 7-7',exit:'M10 4H4v16h6M9 12h13m-5-5 5 5-5 5',info:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M12 11v6M12 7h.1',down:'M12 2v13m-5-5 5 5 5-5M4 17v4h16v-4',mail:'M2 5h20v14H2zM2 5l10 8L22 5',calendar:'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18',alert:'M12 2 1 21h22zM12 9v5m0 3h.1',tag:'M2 3h10l10 10-9 9L2 11zM7 7h.1'};
paths.chain='M10 13a5 5 0 0 0 7 0l3-3a5 5 0 1 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 1 0 7 7l2-2';
paths.play='M3 5h18v14H3zM10 9l5 3-5 3z';
paths.pin='M9 3h9l-1 5 4 5-1 1H5l-1-1 4-5zM12 14v8';
paths.refresh='M21 11a9 9 0 1 0-2 7M21 4v7h-7';
paths.clock='M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M12 6v6l4 2';
const $=id=>document.getElementById(id);
const icon=name=>`<svg class="cr-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]||paths.info}"/></svg>`;
const tile=(name,hue)=>`<span class="cr-tile cr-${hue}">${icon(name)}</span>`;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=value=>value?new Date(value).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'Sem registro';
const sizeKey='ug-curadoria-letra',sizes=['Normal','Grande','Extra grande'];
function scale(n){
  document.documentElement.dataset.letters=String(n);
  document.querySelectorAll('[data-letter]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.letter===n)));
}
export function accountSetup(){
  let n=0;
  try{n=+localStorage.getItem(sizeKey)}catch{}
  scale(sizes[n]?n:0);
  document.querySelectorAll('#account-dialog [data-draw]').forEach(el=>el.innerHTML=icon(el.dataset.draw));
}
const links=[
  ['','Visão geral','home','blue'],['integracoes','Integrações','pulse','mint','issues'],
  ['acessos','Acessos ao site','chart','purple'],['aprovacoes','Comunidade','chat','amber','community'],
  ['catalogar','Catalogar jogos','books','blue','catalog'],['de-olho','De olho','star','mint','watch'],
  ['mira','Na mira do Grifo','star','amber'],['acervo','Acervo','books','purple','works'],['capas','Revisar capas','books','amber','covers'],['noticias','Notícias fixadas','pin','blue'],
  ['conexoes','Conexões','books','amber','connections'],['fontes','Fontes de notícias','book','blue','press'],
  ['canais','Canais de vídeo','play','mint','channels'],
  ['links','Central de links','chain','mint','links'],
  ['grifos','Grifo nosso','star','blue'],
  ['extra','Grifo Extra','feather','amber'],
  ['carta','Carta do Grifo','send','mint'],
  ['capa','Capa do site','pin','blue'],['videos','Vídeos indicados','play','mint'],['#contraponto/comentarios','Comentários do Contraponto','chat','rose','comments'],['#divulgacao','Central editorial','send','blue','studio'],
  ['#contraponto/curadoria','Contraponto','feather','rose','texts']
];
const destination=k=>k.startsWith('#')?k:'#painel'+(k?'/'+k:'');
const current=()=>location.hash.split('/')[1]||'';
const label={ok:'Em dia',warn:'Atenção',error:'Falha',manual:'Manual',unknown:'Sem dados',waiting:'Aguardando',busy:'Em andamento'};
const tone={ok:'mint',warn:'amber',error:'rose',busy:'blue',manual:'purple',unknown:'muted',waiting:'muted'};
const symbols={ok:'check',warn:'alert',error:'alert',busy:'refresh',manual:'book',unknown:'info',waiting:'clock'};
function badge(state,text=label[state]){
  return `<span class="cr-status cr-${tone[state]}">${icon(symbols[state])}${esc(text)}</span>`;
}
function link([key,title,glyph,hue,qty],tab){
  return `<a href="${destination(key)}" ${key===tab?'aria-current="page"':''}>${tile(glyph,hue)}<span>${title}</span>${qty?`<b data-qty="${qty}" hidden></b>`:''}</a>`;
}
const areas=[
  ['','Visão geral',['']],
  ['#divulgacao','Central editorial',['#divulgacao','grifos','extra','#contraponto/curadoria','carta'],'editorial'],
  ['capa','Capa do site',['capa','mira','videos','noticias']],
  ['acervo','Acervo',['acervo','catalogar','capas','conexoes','de-olho'],'collection'],
  ['aprovacoes','Comunidade',['aprovacoes','#contraponto/comentarios'],'discussion'],
  ['acessos','Audiência e links',['acessos','links']],
  ['integracoes','Integrações',['integracoes','fontes','canais'],'issues']
];
export function navigation(tab){
  return '<aside class="cr-side cr-box" aria-label="Seções da curadoria"><div class="cr-nav" role="navigation" aria-label="Curadoria">'+
    areas.map(([key,name,children,qty])=>{
      const [, ,glyph,hue]=links.find(([k])=>k===key);
      return `<a href="${destination(key)}" ${children.includes(tab)?'aria-current="page"':''}>${tile(glyph,hue)}<span>${name}</span>${qty?`<b data-qty="${qty}" hidden></b>`:''}</a>`;
    }).join('')+'</div></aside>';
}
export function secondary(tab){
  const group=areas.find(a=>a[2].includes(tab));
  if(!group||!tab)return '';
  return '<div class="cr-sub">'+group[2].map(k=>link(links.find(l=>l[0]===k),tab)).join('')+'</div>';
}
function card(title,content){return `<section class="cr-box"><h2>${title}</h2>${content}</section>`}
function sizePicker(){
  return `<div class="cr-scale" role="group" aria-label="Tamanho do texto da curadoria">${sizes.map((s,i)=>`<button type="button" title="${s}" aria-label="${s}" data-letter="${i}" aria-pressed="${String(i)===document.documentElement.dataset.letters}">A</button>`).join('')}</div>`;
}
export function panelHeader(){
  return `<div class="cr-title"><div><div class="eyebrow">ÁREA PRIVADA</div><h1>Curadoria</h1></div>${sizePicker()}</div>`;
}
export function layout({approvals,library,news,audiencePanel,count,videos,cover}){
  const tab=links.some(([k])=>!k.startsWith('#')&&k===current())?current():'',home=!tab;
  const tools=`<div class="cr-tools"><button data-edit-work="">${icon('plus')}Nova ficha</button><button data-pick="">${icon('star')}Novo grifo</button></div>`;
  const pins=card('Notícias fixadas <span class="cr-count">'+count+'</span>',news);
  const sections={
    '':`<div id="cr-summary" class="cr-box" aria-live="polite">Conferindo as pendências…</div><div id="cr-recent" class="cr-box" hidden></div>${tools}`,
    capa:cover,videos:card("Vídeos indicados",videos),
    integracoes:`<div class="cr-bar"><div><h2>Integrações</h2><small id="cr-stamp">Horário de Brasília</small></div><button data-check="verify">${icon('refresh')}Verificar agora</button></div>
      <div role="status" id="cr-result"></div><div id="cr-monitor">Consultando os registros…</div><div class="cr-box" id="cr-prices"></div>`,
    mira:card('Na mira do Grifo','<div id="cr-mira"></div>'),
    capas:card('Revisar capas','<div id="cr-covers"></div>'),
    catalogar:card('Catalogação rápida de jogos','<div id="cr-games" class="mk"></div>'),
    'de-olho':'<div class="cr-box" id="cr-watch"></div>',
    aprovacoes:card('Comunidade',approvals),acervo:tools+card('Acervo',library),
    conexoes:'<section id="cr-connections" class="cr-box"></section>',fontes:'<section id="cr-press" class="cr-box"></section>',
    grifos:card('Grifo nosso','<div id="cr-grifos"></div>'),
    extra:card('Grifo Extra','<div id="cr-extra"></div>'),
    carta:'<section id="cr-carta" class="cr-box"></section>',
    links:'<div id="ng-links">Consultando seus links…</div>',
    canais:'<section id="cr-sources" class="cr-box"></section>',noticias:pins,acessos:audiencePanel
  };
  return `<div id="curadoria" class="${home?'cr-home':'cr-inner'}">
   ${panelHeader()}
   <div class="cr-layout">${navigation(tab)}
   <div class="cr-main">${home?'':'<a class="cr-back" href="#painel">‹ Todas as seções</a>'}${secondary(tab)}${sections[tab]||sections['']}</div></div></div>`;
}
async function request(app,action,section){
  if(!app.owner()||!await app.ensureSession()||!app.owner())throw Error('Sessão indisponível');
  const res=await app.api('/functions/v1/ug-monitor',{method:'POST',body:JSON.stringify({action,section}),signal:AbortSignal.timeout(38000)});
  if(!app.owner()||!res?.tasks)throw Error('Sem acesso');
  return res;
}
let latest=null,brokenLinks=0,linksChecked=0;
export function queueCounts(data,extra){
  const t=data?.tasks||{community:0,works:0,studio:0,essays:0,comments:0,conflicts:0};
  const issues=data?.issues||0,column=t.essays+t.comments+t.conflicts;
  // Source and shortcut warnings are details of Integrations. Price hits are alerts.
  const texts=t.essays+t.conflicts,editorial=t.studio+texts,discussion=t.community+t.comments;
  const collection=t.works+extra.covers+extra.connections;
  return {...t,issues,column,...extra,texts,editorial,discussion,collection,total:editorial+discussion+collection+issues};
}
export function updateCounts(app,data){
  if(!app.owner())return;
  if(data)latest=data;
  const map=queueCounts(latest,{...app.pendingCounts(),press:newsFailures(),channels:videoFailures(),links:brokenLinks});
  const {total}=map;
  if($('cr-summary')&&latest)$('cr-summary').innerHTML=overview(latest,map);
  const btn=$('account-button');
  if(total)btn.dataset.pending=String(total);else delete btn.dataset.pending;
  btn.setAttribute('aria-label',$('account-label').textContent+(total?' · '+total+(total===1?' pendência':' pendências'):''));
  $('manage-count').hidden=!total;
  $('manage-count').textContent=total||'';
  for(const b of document.querySelectorAll('[data-qty]')){
    const n=map[b.dataset.qty];b.hidden=!n;b.textContent=n||'';
  }
}
let flight,seq=0;
const receipts=new Map();
export function verificationText(data,section){
  const item=data.items.find(i=>i.id===section);
  const message=data.message?.replace(/\s*Confira os detalhes abaixo\.?/gi,'').trim();
  if(!item)return message||'Consulta concluída.';
  if(['news','video'].includes(section)){
    const failed=item.more?.find(t=>t.startsWith('Falharam'));
    if(item.detail==='Coleta atrasada'){
      return 'A última edição tem mais de quatro horas. A próxima coleta depende do agendador do GitHub. O site mantém a edição anterior.'+
        (failed?' '+failed:' Nenhuma fonte registrou falha na última edição.');
    }
    if(failed)return failed+'. Os itens anteriores foram mantidos. A próxima coleta tentará novamente.';
    if(item.state==='ok')return 'Em dia. '+item.detail+'. Nenhuma falha registrada.';
    return item.detail+'. '+(item.more?.find(t=>t.startsWith('Mostrando'))||'A próxima coleta é automática.');
  }
  if(['xbox','psn'].includes(section)){
    const when=item.at?' de '+fmt(item.at)+' (Brasília)':'';
    if(item.detail.startsWith('Cobertura parcial'))return item.detail+'. '+(item.more?.find(t=>t.startsWith('Produtos únicos'))||'A loja não entregou todos os produtos anunciados.');
    return item.state==='ok'?'Catálogo atualizado. '+item.detail+' na edição'+when+'.':
      'Consulta do registro'+when+'. '+(item.state==='waiting'?'A primeira coleta está pendente.':'O último catálogo válido continua no site.')+
      ' Este botão consulta o registro. A coleta é feita automaticamente pelo agendador.';
  }
  return message||item.detail||'Consulta concluída.';
}
export async function refreshBadge(app){
  if(!app.owner()){
    seq++;flight=null;receipts.clear();latest=null;brokenLinks=linksChecked=0;
    delete $('account-button').dataset.pending;
    $('manage-count').hidden=true;
    $('manage-count').textContent='';
    $('account-button').setAttribute('aria-label',$('account-label').textContent);
    $('curadoria')?.remove();
    return;
  }
  if(flight)return flight;
  const id=++seq;
  flight=request(app,'badge').then(data=>{if(seq===id)updateCounts(app,data);return data}).catch(()=>null).finally(()=>{if(seq===id)flight=null});
  return flight;
}
function overview(data,map){
  if(!data)return '<a href="#painel/integracoes">Conexão indisponível · Verificar integrações →</a>';
  const {tasks:t,issues}=data;
  const rows=[
    ['#painel/aprovacoes','Contribuições da comunidade',t.community],
    ['#contraponto/comentarios','Comentários do Contraponto',t.comments],
    ['#contraponto/curadoria','Textos em revisão',t.essays],
    ['#contraponto/curadoria','Conflitos com o Obsidian',t.conflicts],
    ['#painel/acervo','Fichas para confirmar',t.works],
    ['#painel/capas','Capas para revisar',map.covers],
    ['#painel/catalogar','Jogos a completar',map.catalog],
    ['#painel/conexoes','Conexões sugeridas',map.connections],
    ['#painel/links','Atalhos para revisar',map.links],
    ['#painel/fontes','Fontes com falha',map.press],
    ['#painel/canais','Canais com falha',map.channels],
    ['#painel/de-olho','Metas de preço atingidas',map.watch],
    ['#divulgacao','Rascunhos de divulgação',t.studio]
  ].filter(x=>x[2]);
  return `<a class="cr-over" href="#painel/integracoes">${tile('pulse',issues?'amber':'mint')}<div><h2>Integrações</h2><small>${issues?issues===1?'1 item pede atenção':issues+' itens pedem atenção':'Nenhuma falha sinalizada'}</small></div><span aria-hidden="true">›</span></a>
    <div class="cr-queue"><h3>Para revisar</h3>${rows.map(([href,title,n])=>`<a href="${href}">${title}<b>${n}</b></a>`).join('')||'<p class="cr-empty">Nenhuma aprovação pendente.</p>'}</div>`;
}
const groups=[
  ['Instagram e textos','feather','rose',['ig','feed','cp','import','mac','substack']],
  ['Conteúdo do site','book','blue',['news','video','agenda','garimpo','connections','editions','scores']],
  ['Ofertas','tag','amber',['Steam','PS Store','psn','Xbox','xbox','Nintendo','Humble']],
  ['Serviços','pulse','mint',['db','backup','mail','links','monitor']]
];
function operation(i){
  if(i.id==='import'&&i.state==='error')return '<button data-check="import">Tentar importar novamente</button>';
  const route={links:['painel/links','Abrir Central de links'],connections:['painel/conexoes','Revisar conexões'],ig:['divulgacao','Central editorial'],feed:['divulgacao','Ver histórico de envios'],mac:['contraponto/curadoria','Conferir versões'],substack:['contraponto/curadoria','Revisar links'],cp:['contraponto/curadoria','Ver textos'],garimpo:['divulgacao','Revisar seleção'],scores:['biblioteca','Abrir biblioteca']};
  if(['news','video'].includes(i.id))return '<button data-check="verify">Consultar última coleta</button>';
  if(i.id==='links')return '<a href="#painel/links">Abrir Central de links →</a> <button data-check="verify">Verificar novamente</button>';
  if(route[i.id])return `<a href="#${route[i.id][0]}">${route[i.id][1]} →</a>`;
  if(['xbox','psn'].includes(i.id))return '<button data-check="verify">Consultar último registro</button>';
  if(['error','warn'].includes(i.state))return '<button data-check="verify">Verificar novamente</button>';
  return '';
}
export function backupReview(r){
  if(!r?.stamp||!r.counts)return '';
  const changes=Object.entries(r.alerts||{});
  const cards=changes.map(([group,a])=>{
    const label=volumeNames[group]||group;
    const text=group==='setup'?'Falta o histórico de comparação. Peça ajuda antes de reconhecer os totais.':
      'Referência '+a.before+' · menor total '+a.low+' · agora '+a.current;
    return `<div class="cr-volume"><div><strong>${esc(label)}</strong><p>${esc(text)}</p></div>
      <button type="button" data-accept-volume="${esc(group)}" data-stamp="${esc(r.stamp)}" data-event="${esc(a.id)}" data-info="${esc(label+' · '+text)}">Reconhecer alteração</button></div>`;
  }).join('');
  const totals=Object.entries(r.counts).map(([group,n])=>`<div><dt>${esc(volumeNames[group]||group)}</dt><dd>${esc(String(n))}</dd></div>`).join('');
  return `<section class="cr-volume-report"><strong>Cópia de ${esc(fmt(r.stamp))} · Brasília</strong>
    ${cards?'<p>Compare com a última cópia boa. Se não esperava a mudança, preserve os dois arquivos e investigue antes de reconhecer.</p>'+cards:''}
    <details><summary>Conferir todos os totais</summary><dl>${totals}</dl></details></section>`;
}
function line(i){
  const notes=i.more.map(t=>t.replace('Sem itens válidos na consulta ·','Sem itens para publicar nesta edição (isso não indica falha) ·'));
  if(i.detail==='Coleta atrasada'&&['news','video'].includes(i.id))notes.unshift('O GitHub ainda não entregou uma nova edição. Consultar este registro não inicia a coleta.');
  const at=i.at?'<small>'+fmt(i.at)+'</small>':'';
  return `<details data-integration="${esc(i.id)}" class="cr-item" ${i.state==='error'?'open':''}><summary><div><strong>${esc(i.title)}</strong><small>${esc(i.detail)}</small></div>${badge(i.state)}${at}</summary>
    <div class="cr-note">${notes.map(t=>'<p>'+esc(t)+'</p>').join('')||'<p>O histórico aparecerá quando a coleta enviar os primeiros dados.</p>'}${i.id==='backup'?backupReview(i.review):''}${operation(i)}<p role="status" class="cr-feedback"></p></div></details>`;
}
function history(records){
  const days=new Map(records.map(r=>[r.day,r]));
  const now=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
  const cells=Array.from({length:30},(_,n)=>{
    const day=new Date(Date.parse(now+'T12:00Z')-(29-n)*86400000).toISOString().slice(0,10);
    const r=days.get(day),date=day.slice(5).split('-').reverse().join('/');
    const text=!r?'Sem registro':r.errors.length?'Falhas · '+r.errors.join(', '):r.warnings.length?'Atenção · '+r.warnings.join(', '):'Sem falha registrada';
    return `<button type="button" class="cr-${!r?'muted':r.errors.length?'rose':r.warnings.length?'amber':'mint'}" data-day="${esc(date+' · '+text)}" aria-label="${esc(date+' · '+text)}" aria-pressed="${n===29}">${day.slice(-2)}</button>`;
  });
  return `<section class="cr-box"><h3>Histórico · 30 dias</h3><div class="cr-days">${cells.join('')}</div><small id="cr-day" aria-live="polite"></small><small>Os dias em cinza não têm registro. Toque em uma data para consultar.</small></section>`;
}
function monitor(data,app){
  const {items,history:days}=data;
  const games=app.games(),missing=games.filter(g=>{const s=app.scores(g);return s.critic==null||s.user==null});
  items.push({id:'scores',title:'Metacritic',state:'manual',at:null,detail:missing.length+' de '+games.length+' fichas sem uma ou ambas as notas',
    more:['Catálogo local atualizado em 18/12/2026. A base de notas do Garimpo foi importada em 19/12/2026. Não há consulta em tempo real ao Metacritic.',missing.slice(0,6).map(g=>g.title).join(' · ')].filter(Boolean)});
  const db=items.find(i=>i.id==='db'),sync=app.syncState();
  if(db)db.more.push('Neste aparelho · '+(sync.busy?'sincronizando':sync.pending?sync.pending+' alterações pendentes':sync.last?'última sincronização às '+fmt(sync.last):'aguardando sincronização'));
  $('cr-stamp').textContent='Última verificação · '+fmt(data.at)+' · Brasília';
  const issues=items.filter(i=>i.state==='error'||i.state==='warn');
  const html=groups.map(([title,name,hue,ids])=>{
    const rows=ids.map(k=>items.find(i=>i.id===k)).filter(Boolean);
    return card(tile(name,hue)+title,rows.map(line).join(''));
  });
  return `<div class="cr-overview">${badge(issues.length?'warn':'ok',issues.length?'A conferir · '+issues.length:'Sem falhas sinalizadas')}<span>${esc(issues.map(i=>i.title).join(' · '))}</span></div>`+
    history(days)+html.join('');
}
// Keep the bottom of the menu reachable even before its sticky top is reached.
let pendingMenu=0,menuEvents;
export function fitMenu(root){
  const menu=root.querySelector('.cr-side'),layout=root.querySelector('.cr-layout');
  menuEvents?.abort();
  cancelAnimationFrame(pendingMenu);
  const events=menuEvents=new AbortController();
  let reveal=true;
  function fit(){
    pendingMenu=0;
    if(!menu.isConnected)return events.abort();
    if(!matchMedia('(min-width:921px)').matches){reveal=true;return}
    const top=Math.max(18,Math.ceil(layout.getBoundingClientRect().top));
    menu.style.setProperty('--cr-top',top+'px');
    if(!reveal)return;
    reveal=false;
    const active=menu.querySelector('[aria-current]');
    if(active)menu.scrollTop=Math.max(0,active.offsetTop-(menu.clientHeight-active.offsetHeight)/2);
  }
  function schedule(){
    if(!pendingMenu)pendingMenu=requestAnimationFrame(fit);
  }
  const opts={passive:true,signal:events.signal};
  window.addEventListener('scroll',schedule,opts);
  window.addEventListener('resize',schedule,opts);
  root.querySelector('.cr-scale')?.addEventListener('click',e=>{
    const b=e.target.closest('[data-letter]');if(!b)return;
    scale(+b.dataset.letter);
    try{localStorage.setItem(sizeKey,b.dataset.letter)}catch{}
    reveal=true;schedule();
  },opts);
  schedule();
}
export function bindPanel(app){
  const root=$('curadoria'),out=$('cr-monitor'),msg=$('cr-result');
  root.refreshCounts=app.refreshCounts;
  app.linkCounts=rows=>{
    if(!app.owner())return;
    linksChecked=Date.now();
    brokenLinks=rows.filter(r=>linkState(r)==='Revisar').length;
    app.refreshCounts();
  };
  if(!$('ng-links')&&Date.now()-linksChecked>60000){
    const last=linksChecked;
    loadLinks(app).then(d=>{if(last===linksChecked)app.linkCounts(d.links)}).catch(()=>{});
  }
  updateCounts(app);
  fitMenu(root);
  privateMarket(app);
  const games=$('cr-games');
  if(games){
    const queues=[['all','Tudo que falta'],['console','Definir consoles'],['format','Definir mídia'],['status','Definir status'],['every','Revisar todos']];
    const refresh=()=>{
      if(!games.isConnected||!app.owner())return;
      const expanded=new Set([...games.querySelectorAll('[data-conflict][open]')].map(el=>el.dataset.conflict));
      const showTrash=games.querySelector('[data-trash]')?.open;
      const trash=app.gameTrash(),conflicts=app.gameConflicts();
      const issues=conflicts.map(({id,local,site,stamp})=>{
        const labels={title:'Título',platform:'Plataforma',console:'Console',extraConsoles:'Outros consoles',format:'Mídia',status:'Situação',priority:'Prioridade',rating:'Nota',completion:'Campanha',expansions:'Expansões',disliked:'Não gostei',returnLater:'Pretendo voltar',trophiesEarned:'Troféus obtidos',trophiesTotal:'Troféus totais',trophiesMissing:'Troféus faltantes',critic:'Crítica',audience:'Público',notes:'Anotações',cover:'Capa',coverPositionX:'Enquadramento horizontal',coverPositionY:'Enquadramento vertical',deletedAt:'Exclusão'};
        const keys=Object.keys(labels).filter(k=>String(local[k])!==String(site[k]));
        const value=v=>esc(typeof v==='boolean'?v?'Sim':'Não':v==null||String(v)===''?'—':v);
        const diff=game=>keys.map(k=>'<p>'+labels[k]+' · '+value(app.gameFieldLabel(game,k))+'</p>').join('');
        return `<details class="cr-queue" ${expanded.has(id)?'open':''} data-conflict="${esc(id)}" data-stamp="${esc(stamp)}" style="overflow-wrap:anywhere">
          <summary>Comparar versões de ${esc(local.title)}</summary>
          <h3>Neste aparelho</h3>${diff(local)}
          <h3>No site</h3>${diff(site)}
          <p>A escolha vale para a ficha inteira. Copie antes o que quiser preservar da outra versão.</p>
          <div class="mk-grid"><button data-version="local">Usar a deste aparelho</button><button data-version="site">Usar a do site</button></div>
        </details>`;
      }).join('');
      games.innerHTML=issues+'<p>Escolha uma fila. Marque todos os consoles em que você tem o jogo. Toque de novo para desmarcar. Cada mudança é salva ao tocar na opção.</p><div class="mk-grid">'+queues.map(([key,title])=>{
        const count=app.triageQueue(key).length;
        return `<button data-queue="${key}" ${count?'':'disabled'}>${title} · ${count}</button>`;
      }).join('')+'<button data-new-game>Novo jogo +</button></div>'+
        `<details class="cr-queue" data-trash ${showTrash?'open':''}><summary>Lixeira de jogos · ${trash.length}</summary>
        ${trash.length?trash.map(g=>`<div class="cr-pin"><span>${esc(g.title)} · ${esc(app.consoleFor(g)||g.platform)}<small>Excluído em ${fmt(g.deletedAt)}</small></span><button data-restore-game="${esc(g.id)}" data-stamp="${esc(g.updatedAt)}">Restaurar</button></div>`).join(''):'<p>Nenhum jogo excluído.</p>'}</details>`;
    };
    games.onclick=e=>{
      if(!app.owner())return;
      if(e.target.hasAttribute('data-new-game'))app.openEditor();
      else if(e.target.dataset.restoreGame)app.restoreGame(e.target.dataset.restoreGame,e.target.dataset.stamp);
      else if(e.target.dataset.version){
        const row=e.target.closest('[data-conflict]').dataset;
        app.resolveGame(row.conflict,row.stamp,e.target.dataset.version);
      }
      else if(e.target.dataset.queue)app.openTriage(e.target.dataset.queue);
    };
    root.refreshGames=refresh;refresh();
  }
  const recent=$('cr-recent');
  if(recent&&app.owner())app.api('/rest/v1/ug_divulgacao?select=id,title:content->>headline,lembrete:content->>reminderAt&status=eq.draft&order=updated_at.desc&limit=4').then(rows=>{
    if(!recent.isConnected||!app.owner()||!rows.length)return;
    recent.innerHTML='<h2>Continuar editando</h2><div class="cr-queue">'+rows.map(r=>'<a href="#divulgacao/'+encodeURIComponent(r.id)+'">'+esc(r.title||r.id)+(r.lembrete?'<small>'+fmt(r.lembrete)+'</small>':'')+'</a>').join('')+'<a href="#divulgacao">Pautas e lembretes de hoje →</a></div>';
    recent.hidden=false;
  }).catch(()=>{});
  if($('cr-carta'))review($('cr-carta'),app);
  if($('ng-links'))manageLinks($('ng-links'),app);
  if($('cr-press'))managePress($('cr-press'),app);
  if($('cr-sources'))manageChannels($('cr-sources'),app);
  if($('ug-audience'))$('ug-audience').open=true;
  const selectDay=b=>{
    root.querySelectorAll('[data-day]').forEach(e=>e.setAttribute('aria-pressed',String(e===b)));
    $('cr-day').textContent=b.dataset.day;
  };
  async function check(action,trigger){
    if(!out||out.getAttribute('aria-busy')==='true')return;
    if(action==='verify')privateMarket(app);
    out.setAttribute('aria-busy','true');
    root.querySelectorAll('[data-check]').forEach(b=>b.disabled=true);
    const item=trigger?.closest('[data-integration]'),section=item?.dataset.integration;
    const report=(text,scope)=>{
      if(!scope){msg.textContent=text;return}
      const row=[...out.querySelectorAll('[data-integration]')].find(el=>el.dataset.integration===scope);
      if(!row){msg.textContent=text;return}
      row.open=true;row.querySelector('.cr-feedback').textContent=text;
    };
    const opened=[...out.querySelectorAll('details[open]')].map(el=>el.dataset.integration);
    msg.textContent='';
    if(action!=='read')report('Verificando…',section);
    try{
      const data=await request(app,action,section);
      if(!root.isConnected)return;
      updateCounts(app,data);
      out.innerHTML=monitor(data,app);
      selectDay(out.querySelector('[data-day][aria-pressed=true]'));
      for(const row of out.querySelectorAll('[data-integration]'))if(opened.includes(row.dataset.integration))row.open=true;
      if(action!=='read'){
        const text=verificationText(data,section);
        receipts.set(section,{text,at:data.items.find(i=>i.id===section)?.at,stamp:fmt(Date.now())});
      }
      for(const [key,prev] of receipts){
        const latest=data.items.find(i=>i.id===key);
        if(key&&latest?.at!==prev.at)receipts.delete(key);
        else report('Consulta de '+prev.stamp+' · '+prev.text,key);
      }
    }catch{
      if(root.isConnected){receipts.delete(section);report('Não foi possível atualizar. Confira a conexão e tente novamente.',section);if(!out.children.length)out.textContent='';}
    }finally{
      out.setAttribute('aria-busy','false');
      root.querySelectorAll('[data-check]').forEach(b=>b.disabled=false);
    }
  }
  root.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.acceptVolume){
      if(out.getAttribute('aria-busy')==='true'||b.disabled)return;
      const {acceptVolume:group,stamp,event:id,info}=b.dataset;
      const question=group==='setup'?'Você conferiu todos os totais com uma cópia confiável e ajuda técnica?':'Usar o total atual deste grupo como referência?';
      if(!confirm(info+'\nCópia de '+fmt(stamp)+'. '+question+'\nSó este aviso será encerrado. Depois do último aviso, a próxima cópia sem alerta substituirá a última cópia boa. Os ZIPs datados serão mantidos.'))return;
      const note=b.closest('.cr-note').querySelector('.cr-feedback');
      b.disabled=true;
      note.textContent='Registrando…';
      (async()=>{
        if(!app.owner()||!await app.ensureSession()||!app.owner())throw Error();
        const res=await app.api('/functions/v1/ug-backup',{method:'POST',body:JSON.stringify({action:'accept',group,stamp,id}),signal:AbortSignal.timeout(15000)});
        if(!res?.accepted)throw Error();
        if(!root.isConnected)return;
        const restore=b===document.activeElement||document.activeElement===document.body;
        receipts.delete('backup');
        await check('read');
        if(root.isConnected){
          const feedback=out.querySelector('[data-integration="backup"] .cr-feedback');
          if(feedback&&!feedback.textContent)feedback.textContent='Alteração reconhecida. A próxima cópia usará a nova referência.';
          if(feedback&&restore&&document.activeElement===document.body){
            feedback.tabIndex=-1;feedback.focus();
          }
        }
      })().catch(()=>{
        note.textContent='Não foi possível confirmar. Atualize Integrações e confira se chegou uma cópia mais recente.';
        b.disabled=false;
      });
      return;
    }
    if(b.dataset.day)selectDay(b);
    if(b.dataset.check)check(b.dataset.check,b);
  };
  if(out)check('read');
  else refreshBadge(app).then(data=>{if(!data&&root.isConnected&&$('cr-summary')&&!latest)$('cr-summary').innerHTML=overview(null)});
}
