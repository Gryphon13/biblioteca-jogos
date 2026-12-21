import {shelves,ranges} from './leituras.js?v=ios65';
import {label,toneFor} from './classificacoes.js?v=ios65';

const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function choices(values,current,attribute,title){
  return `<div class="ug-choices" role="group" aria-label="${esc(title)}">${values.map(([value,name,hue])=>{
    const tone=hue||toneFor(value);
    return `<button type="button" ${attribute}="${esc(value)}" aria-pressed="${value===current}" ${tone?'data-hue="'+tone+'"':''}>${esc(name)}</button>`;
  }).join('')}</div>`;
}
export function matchesTags(tags=[],include=[],exclude=[]){
  return !exclude.some(v=>tags.includes(v))&&(!include.length||include.some(v=>tags.includes(v)));
}
function sheet(title,html){
  const dialog=document.createElement('dialog');
  dialog.className='account-dialog ug-selection';
  dialog.setAttribute('aria-label',title);
  dialog.innerHTML=`<header><h2>${esc(title)}</h2><button aria-label="Fechar" type="button">×</button></header>${html}`;
  dialog.querySelector('header button').onclick=()=>dialog.close();
  document.body.append(dialog);
  dialog.onclose=()=>dialog.remove();
  dialog.showModal();
  return dialog;
}
export function selectTags({title,groups,count,apply}){
  const copy=groups.map(g=>({...g,include:[...g.include],exclude:[...g.exclude]}));
  const dialog=sheet(title,`<p>Combine opções da mesma lista. Para ver tudo menos uma delas, toque só em Excluir. A exclusão tem prioridade.</p>
    ${copy.some(g=>g.values.length>16)?'<input type="search" aria-label="Buscar filtro" placeholder="Buscar filtro">':''}
    <div class="ug-scroll">${copy.map((group,i)=>`<section><h3>${esc(group.name)}</h3>${group.values.map((v,j)=>`
      <div class="ug-option" data-group="${i}" data-index="${j}">${label(v)}
        <button aria-label="Incluir ${esc(v)}" data-action="include">Incluir</button>
        <button aria-label="Excluir ${esc(v)}" data-action="exclude">Excluir</button></div>`).join('')}</section>`).join('')}</div>
    <footer><button class="tool" data-reset>Limpar</button><button class="primary-button" data-apply></button></footer>`);
  const confirm=dialog.querySelector('[data-apply]');
  const search=dialog.querySelector('input');
  if(search)search.oninput=()=>{
    const norm=v=>v.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
    const term=norm(search.value);
    for(const section of dialog.querySelectorAll('section')){
      for(const row of section.querySelectorAll('.ug-option'))row.hidden=!norm(row.firstElementChild.textContent).includes(term);
      section.hidden=!section.querySelector('.ug-option:not([hidden])');
    }
  };
  function refresh(){
    for(const row of dialog.querySelectorAll('.ug-option')){
      const g=copy[row.dataset.group],v=g.values[row.dataset.index];
      for(const button of row.querySelectorAll('button'))button.setAttribute('aria-pressed',String(g[button.dataset.action].includes(v)));
    }
    const n=count(copy);
    confirm.textContent='Ver '+n+(n===1?' item':' itens');
  }
  dialog.onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b===confirm){dialog.close();apply(copy);return}
    if(b.hasAttribute('data-reset')){
      for(const g of copy){g.include=[];g.exclude=[]}
      if(search){search.value='';search.oninput()}
    }
    if(b.dataset.action){
      const row=b.parentNode,g=copy[row.dataset.group],v=g.values[row.dataset.index],action=b.dataset.action;
      const add=!g[action].includes(v);
      for(const k of ['include','exclude'])g[k]=g[k].filter(t=>t!==v);
      if(add)g[action].push(v);
    }
    refresh();
  };
  refresh();
}

const plain=s=>String(s||'').replace(/\s+/g,' ').trim();
const names={colecoes:'Meus LPs',mesa:'Meus jogos de mesa',livros:'Minhas leituras',indica:'Na mira do Grifo','games-biblioteca':'Meus jogos'};
// Endereço público. Filtros pessoais e buscas livres viram uma lista de obras,
// sem consultar favoritos, metas ou anotações de quem abre o link.
const fields=['tipo','semTipo','genero','sem','itens','status','servico','plataforma','console','midia','prioridade','ordem','versoes','trofeus','id'];
const publicMarkets=['Com preço','Em promoção','Menor preço registrado','Com vídeos'];
export function selectionLink(page,filters={}){
  const params=new URLSearchParams();
  for(const key of fields){
    for(const v of [filters[key]].flat()){
      if(v&&(key!=='itens'||publicMarkets.includes(v)))params.append(key,v);
    }
  }
  return 'https://www.universogryphon.com.br/#'+page+(params.size?'?'+params:'');
}
export function selectionRoute(raw){
  const page=raw.split('?',1)[0];
  if(page===raw||!Object.hasOwn(names,page))return {page:raw};
  const params=new URLSearchParams(raw.slice(page.length+1));
  const all=k=>[...new Set(params.getAll(k).filter(Boolean))];
  const items=params.get('itens');
  return {page,selection:{
    types:all('tipo'),exceptTypes:all('semTipo'),include:all('genero'),exclude:all('sem'),
    market:publicMarkets.includes(items)?items:'',
    ids:params.has('id')?new Set(all('id')):null,params
  }};
}
export function selectedIds(ids,query,market,shared){
  if(shared||query.trim()||['Favoritos','De olho'].includes(market))return ids;
}
export function clearSelectionLink(){
  const {page,selection}=selectionRoute(location.hash.slice(1));
  if(selection)history.replaceState(history.state,'','#'+page);
}
export function listText(page,list,url=selectionLink(page)){
  // Somente campos públicos. Nunca incluir anotações, metas, texto da busca ou dados de conta.
  const lines=[];
  if(page==='games-biblioteca'){
    for(const game of list)lines.push('• '+plain(game.title)+(game.platform?' — '+plain(game.platform):''));
  }else{
    const types=[...new Set(list.map(w=>w.kind))];
    for(const kind of types){
      if(['livros','indica'].includes(page))lines.push('\n*'+({Livro:'Livros',HQ:'HQs','Mangá':'Mangás',Filme:'Filmes',Anime:'Animes','Série':'Séries'}[kind]||plain(kind))+'*');
      const rows=list.filter(w=>w.kind===kind);
      if(page==='colecoes')rows.sort((a,b)=>plain(a.creator).localeCompare(plain(b.creator),'pt-BR')||a.title.localeCompare(b.title,'pt-BR'));
      for(const g of (page==='livros'?shelves(rows):rows.map(work=>({work})))){
        if(g.volumes){lines.push('• '+plain(g.name)+' — vols. '+ranges(g.volumes));continue}
        const {title,creator}=g.work;
        const credit=plain(creator);
        lines.push('• '+(page==='colecoes'&&credit?credit+' — '+plain(title):plain(title)+(credit?' — '+credit:'')));
      }
    }
  }
  return ['*'+names[page]+'* · '+list.length+(list.length===1?' item':' itens'),url,'',...lines].join('\n');
}
export function parts(text){
  // Margem para o endereço de compartilhamento, incluindo acentos após codificação.
  const result=[];
  let part='';
  for(const line of text.split('\n')){
    if(part&&encodeURIComponent(part+'\n'+line).length>1700){result.push(part);part=''}
    part=part?part+'\n'+line:line;
  }
  if(part)result.push(part);
  return result.length===1?result:result.map((p,i)=>'*Universo Gryphon · '+(i+1)+'/'+result.length+'*\n'+p);
}
export function shareList(page,list,filters){
  if(!list.length)return;
  const url=selectionLink(page,filters),text=listText(page,list,url);
  const longLink=encodeURIComponent(url).length>1500;
  const chunks=parts(longLink?text.replace(url+'\n',''):text);
  const dialog=sheet('Compartilhar lista',`
    <p>Seleção atual · ${list.length} ${list.length===1?'item':'itens'}. O link abre esta seleção no site. Quem receber pode limpar os filtros e ver o restante do acervo.</p>
    <div class="ug-send"><input readonly aria-label="Link da seleção" type="text"><button class="tool" data-link>Copiar link</button></div>
    <textarea readonly aria-label="Prévia da lista" spellcheck="false"></textarea>
    <div class="ug-send"><button class="tool" data-copy>Copiar tudo</button><button class="tool" data-file>Salvar TXT</button>
      ${navigator.share?'<button class="tool" data-send>Compartilhar…</button>':''}</div>
    <div class="ug-send">${chunks.length>1?'<label>WhatsApp por partes <select aria-label="Parte da lista">'+chunks.map((_,i)=>'<option value="'+i+'">'+(i+1)+' de '+chunks.length+'</option>').join('')+'</select></label>':''}
    <a target="_blank" rel="noopener noreferrer" class="tool" data-wa>Abrir WhatsApp ↗</a></div>
    <small role="status"></small>`);
  const get=s=>dialog.querySelector(s),box=get('textarea'),status=get('[role=status]'),choose=get('select');
  box.value=text;
  const link=get('input');
  link.value=url;
  get('[data-link]').onclick=async()=>{
    try{await navigator.clipboard.writeText(url);status.textContent='Link da seleção copiado.'}
    catch{link.focus();link.select();status.textContent='Link selecionado. Use Copiar no menu.'}
  };
  get('[data-copy]').onclick=async()=>{
    try{await navigator.clipboard.writeText(text);status.textContent='Lista completa copiada.'}
    catch{box.focus();box.select();status.textContent='Texto selecionado. Use Copiar no menu.'}
  };
  get('[data-file]').onclick=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
    a.download='Universo-Gryphon-'+page+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
  if(navigator.share)get('[data-send]').onclick=async()=>{
    try{await navigator.share({text})}catch(err){if(err.name!=='AbortError')status.textContent='Use Copiar tudo ou salve o TXT.'}
  };
  const update=()=>{
    const i=Number(choose?.value||0);
    get('[data-wa]').href='https://wa.me/?text='+encodeURIComponent(chunks[i]);
    if(longLink)status.textContent='O link é longo. O WhatsApp vai abrir só a lista. Use Copiar link para enviá-lo separadamente.';
    else if(choose)status.textContent='O WhatsApp abre só a parte escolhida. Selecione a próxima ao voltar.';
  };
  if(choose)choose.onchange=update;
  update();
}

const genresPT={
  Action:'Ação',Adventure:'Aventura','Third-Person':'Terceira pessoa','Role-Playing':'RPG',Shooter:'Tiro',
  Platform:'Plataforma','First-Person':'Primeira pessoa','Open World':'Mundo aberto',Side:'Visão lateral',
  Puzzle:'Quebra-cabeça',Survival:'Sobrevivência',Simulation:'Simulação',Horror:'Terror','Turn-Based':'Por turnos',
  'Top-Down':'Visão superior','Real-Time':'Tempo real',Racing:'Corrida',Driving:'Direção',Fighting:'Luta',
  Sports:'Esportes','Strategy/Tactical':'Estratégia e tática',Scrolling:'Rolagem',Stealth:'Furtividade',
  Isometric:'Isométrico','Virtual Reality':'Realidade virtual','Music/Rhythm':'Música e ritmo',
  Multidirectional:'Multidirecional','Vehicular Combat':'Combate veicular',Management:'Gestão',
  'Card Game':'Cartas','Point-And-Click':'Apontar e clicar',Flight:'Voo','Board Game':'Jogos de mesa',
  Strategy:'Estratégia',Party:'Festa','Interactive Art':'Arte interativa','On-Rails':'Percurso guiado',
  'Visual Novel':'Romance visual','Tower Defense':'Defesa de torres','City-Building':'Construção de cidades',
  'Full Motion Video (Fmv)':'Vídeo interativo'
};
export function gameTags(raw){
  const tags=(raw||'').split(',').map(v=>v.trim()).filter(Boolean).map(v=>genresPT[v]||v);
  return tags.length?tags:['Sem gênero informado'];
}
