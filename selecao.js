import {trackDialog} from './edicao.js?v=ios136';
import {listCovers,cardTools} from './cartoes.js?v=ios142';
import {groupLink,groupPicker} from './grupos.js?v=ios137';
import {taggedLink} from './audiencia.js?v=ios144';
import {shortURL,slugify} from './links.js?v=ios142';
import {shelves,ranges} from './leituras.js?v=ios115';
import {label,toneFor} from './classificacoes.js?v=ios67';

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
  trackDialog(dialog);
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
    for(const v of [...new Set([filters[key]].flat())].sort()){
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
        if(g.volumes){lines.push('• '+plain(g.name)+(g.unit==='boxes'?' — boxes ':' — vols. ')+ranges(g.volumes));continue}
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
export const gamePriorities={'1':'Alta','2':'Normal','3':'Baixa'};
const prefixes={colecoes:'lps',mesa:'mesa',livros:'livros',indica:'indica','games-biblioteca':'jogos'};
export function describeList(page,filters){
  const dest=new URL(selectionLink(page,filters)).hash;
  const params=new URLSearchParams(dest.split('?')[1]);
  const hints=[];
  for(const [key,value] of params){
    if(key==='id'||key==='ordem'&&value==='title'||key==='versoes'&&value==='juntas')continue;
    if(key==='prioridade'&&value==='sem'){hints.push('Sem prioridade');continue}
    const prefix={sem:'Sem ',semTipo:'Sem ',prioridade:'Prioridade ',ordem:'Ordem ',versoes:'Versões ',trofeus:'Troféus '}[key]||'';
    const priority=key==='prioridade'&&Object.hasOwn(gamePriorities,value);
    hints.push(prefix+(priority?gamePriorities[value].toLowerCase():value));
  }
  const privateSet=params.has('id');
  const caption=[names[page],...hints,...(privateSet?['Seleção']:[])].join(' · ');
  let slug=slugify([prefixes[page],...hints].join(' '));
  if(slug==='livros-manga')slug='mangas';
  if(slug==='livros-hq')slug='hqs';
  const suggested=privateSet||hints.length>4||slug.length>42?null:slug;
  return {dest,caption,suggested};
}
export async function shareList(page,list,filters,api){
  if(!list.length)return;
  const spec=describeList(page,filters),direct=selectionLink(page,filters);
  const request=async name=>api('/rest/v1/rpc/ng_list',{method:'POST',signal:AbortSignal.timeout(7500),
    body:JSON.stringify({...spec,...(name?{suggested:name,manual:true}:{})})});
  let url,text,chunks,currentSlug,group='';
  const dialog=sheet('Compartilhar lista',`
    <p>Seleção atual · ${list.length} ${list.length===1?'item':'itens'}. O link abre esta seleção no site. Quem receber pode limpar os filtros e ver o restante do acervo.</p>
    <small data-info role="status">Preparando o link do No Grifo…</small>
    <div class="ug-send"><input readonly aria-label="Link da seleção" type="text"><button class="tool" data-link>Copiar link</button></div>
    <details><summary>Personalizar endereço</summary>
      <p>O novo atalho fica salvo para esta seleção. Os anteriores continuam funcionando.</p>
      <form class="ug-send"><input aria-label="Nome do atalho" placeholder="meus-discos" maxlength="60" autocapitalize="none" required><button class="tool">Salvar atalho</button></form></details>
    <div data-list-cards></div><textarea readonly aria-label="Prévia da lista" spellcheck="false"></textarea>
    <div class="ug-send"><button class="tool" data-copy>Copiar tudo</button><button class="tool" data-file>Salvar TXT</button>
      ${navigator.share?'<button class="tool" data-send>Compartilhar…</button>':''}</div>
    <div data-picker></div><div class="ug-send" data-whatsapp></div>
    <small role="status" data-status></small>`);
  const get=s=>dialog.querySelector(s),box=get('textarea'),status=get('[data-status]');
  const link=get('input'),form=get('form'),info=get('[data-info]');
  function preview(slug){
    if(currentSlug!==slug){
      get('[data-list-cards]').replaceChildren();
      if(slug&&spec.dest.includes('?')&&!/[?&](id|itens|prioridade)=/.test(spec.dest)){
        listCovers(slug,list).catch(()=>{status.textContent='O link está pronto, mas a montagem das capas ficou pendente.'});
      }
      if(slug)cardTools(get('[data-list-cards]'),shortURL(slug,true));
    }
    currentSlug=slug;
    url=groupLink(taggedLink(slug?shortURL(slug,true):direct,'grifo'),group);
    text=listText(page,list,url);
    const longLink=encodeURIComponent(url).length>1500;
    chunks=parts(longLink?text.replace(url+'\n',''):text.replace(url,taggedLink(url,'wa')));
    box.value=text;link.value=url;
    info.textContent=slug?'':slug===''?'Atalho pausado. Reative na Central de links. A prévia usa o endereço completo.':'No Grifo indisponível. A prévia usa o endereço completo.';
    form.querySelector('input').value=slug||spec.suggested||'';
    get('[data-whatsapp]').innerHTML=`${chunks.length>1?'<label>WhatsApp por partes <select aria-label="Parte da lista">'+chunks.map((_,i)=>'<option value="'+i+'">'+(i+1)+' de '+chunks.length+'</option>').join('')+'</select></label>':''}
      <button class="tool" data-copy-wa>Copiar para WhatsApp</button><a target="_blank" rel="noopener noreferrer" class="tool" data-wa>Abrir WhatsApp ↗</a>`;
    get('[data-copy-wa]').onclick=async()=>{
      const wa=taggedLink(url,'wa');
      try{await navigator.clipboard.writeText(wa);status.textContent='Link para WhatsApp copiado.'}
      catch{link.value=wa;link.focus();link.select();status.textContent='Link para WhatsApp selecionado. Use Copiar.'}
    };
    const choose=get('[data-whatsapp] select');
    const update=()=>{
      get('[data-wa]').href='https://wa.me/?text='+encodeURIComponent(chunks[Number(choose?.value||0)]);
      status.textContent=longLink?'Endereço longo. Use Copiar link para enviá-lo separadamente.':choose?'O link está na primeira parte. Selecione a próxima ao voltar.':'';
    };
    if(choose)choose.onchange=update;
    update();
  }
  const lock=value=>dialog.querySelectorAll('button:not(header button)').forEach(b=>b.disabled=value);
  lock(true);
  const slug=await request().catch(()=>null);
  if(!dialog.open)return;
  preview(slug);lock(false);
  groupPicker(get('[data-picker]'),code=>{
    group=code;
    const draft=form.querySelector('input').value;
    preview(currentSlug);
    form.querySelector('input').value=draft;
  });
  form.onsubmit=async e=>{
    e.preventDefault();
    const name=slugify(form.querySelector('input').value);
    if(!name){info.textContent='Escolha um nome com letras ou números.';return}
    lock(true);
    try{
      const alias=await request(name);
      if(!alias){info.textContent='Atalho indisponível. Escolha outro nome ou consulte a Central de links.';return}
      preview(alias);get('details').open=false;info.textContent='Atalho salvo.';
    }catch{info.textContent='Não foi possível salvar este nome. Confira a conexão e o atalho.'}
    finally{lock(false)}
  };
  get('[data-link]').onclick=async()=>{
    link.value=url;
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
