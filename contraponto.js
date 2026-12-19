const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[c]);
const norm = value => String(value).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const tags = text => (text || '').split(',').map(t => t.trim()).filter(Boolean);
const root = () => $('#universe');
const active = () => /^#contraponto(?:\/|$)/.test(location.hash);
const statusNames = {draft:'Rascunhos', review:'Em revisão', published:'Publicados', archived:'Arquivados'};
const fields = {
  title:'Título', subtitle:'Subtítulo', tags:'Temas separados por vírgulas', date:'Data original',
  original:'Texto original', transcript:'Transcrição do carrossel', extra:'Complemento do autor e créditos',
  expanded:'Versão ampliada', quote:'Citação para compartilhar', references:'Obras em diálogo · uma por linha',
  source:'Publicação original', cover:'Imagem de capa (URL)', gallery:'Outras imagens · uma URL por linha',
  track:'Música ou movimento', artist:'Intérprete', composer:'Compositor', album:'Álbum',
  orchestra:'Orquestra', conductor:'Regente', year:'Ano da gravação', start:'Início em segundos',
  youtube:'YouTube', spotify:'Spotify', tidal:'TIDAL', apple:'Apple Music', note:'Nota de escuta'
};
const services = {
  youtube:['YouTube','https://www.youtube.com/results?search_query=',/^(?:(?:www|music|m)\.)?youtube\.com$|^youtu\.be$/],
  spotify:['Spotify','https://open.spotify.com/search/',/^(?:open\.spotify\.com|spotify\.link)$/],
  tidal:['TIDAL','https://tidal.com/search?q=',/^(?:www\.|listen\.)?tidal\.com$/],
  apple:['Apple Music','https://music.apple.com/br/search?term=',/^music\.apple\.com$/]
};
let app, articles=[], comments=[], loaded=false, failed=false, generation=0;
let currentView='', editor, observer, stopReading, pendingReturn;
const isOwner = () => app.isAdmin();
const published = () => articles.filter(a=>a.status==='published');
const get = id => articles.find(a=>a.id===id);
const saved = id => localStorage.getItem('cp-saved-'+id)==='1';
const linkTo = row => '#contraponto/ler/'+row.id;
const instagram = data => /^https:\/\/(?:www\.)?instagram\.com\//.test(data.source);
const external = 'target="_blank" rel="noopener noreferrer"';
const dateLabel = value => value ? new Date(value.slice(0,10)+'T12:00:00').toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric'}) : '';
function url(value, service){
  try{
    const u=new URL(value);
    if(u.protocol!=='https:' || u.username || u.password || (service&&!services[service][2].test(u.hostname)))return '';
    return u.href;
  }catch{return ''}
}
function videoId(value){
  if(!url(value,'youtube'))return '';
  const u=new URL(value);
  const id=u.hostname==='youtu.be'?u.pathname.split('/')[1]:u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1];
  return /^[\w-]{11}$/.test(id||'')?id:'';
}
function frame(data){
  const id=videoId(data.youtube);
  if(!id)return '';
  const start=Math.max(0,parseInt(data.start,10)||0);
  return `<iframe title="${esc(data.track||'Trilha de leitura')}" src="https://www.youtube.com/embed/${id}?playsinline=1&amp;start=${start}" allow="encrypted-media; picture-in-picture; fullscreen" loading="lazy" allowfullscreen></iframe>`;
}
function musicLinks(data,search=false){
  const query=[...new Set([data.track,data.artist,data.composer,data.orchestra,data.conductor,data.album].filter(Boolean))].join(' ');
  if(!query.trim())return '';
  return Object.entries(services).map(([key,[name,base]])=>{
    const direct=!search&&url(data[key],key);
    return `<a href="${esc(direct||base+encodeURIComponent(query))}" ${external}>${direct||search?'':'Buscar no '}${name} ↗</a>`;
  }).join('');
}
const trackName = data => [data.track,data.artist||data.composer].filter(Boolean).join(' · ');
function players(data){
  const track=url(data.spotify,'spotify')&&new URL(data.spotify).pathname.match(/\/track\/([a-zA-Z0-9]{22})$/)?.[1];
  const id=videoId(data.youtube);
  const youtube=id?`<button class="cp-play" data-cp="play" aria-label="Ouvir ${esc(data.track)} no YouTube"><img alt="" src="https://i.ytimg.com/vi/${id}/hqdefault.jpg"><span>▶　Ouvir no YouTube</span></button>
    <template class="cp-video">${frame(data)}</template>`:'';
  if(!track)return youtube;
  const spotify=`<iframe title="Spotify · ${esc(data.track)}" src="https://open.spotify.com/embed/track/${track}" allow="encrypted-media; picture-in-picture" loading="lazy"></iframe>`;
  if(!youtube)return spotify;
  return `<div class="cp-actions"><button data-cp="youtube" aria-pressed="true">YouTube</button><button data-cp="spotify" aria-pressed="false">Spotify</button></div>
    <div id="cp-active-player">${youtube}</div><template id="cp-youtube">${youtube}</template><template id="cp-spotify">${spotify}</template>`;
}
function music(data){
  if(!data.track)return '';
  const detail=[data.composer!==data.artist?data.composer:'',data.orchestra,data.conductor,data.album,data.year].filter(Boolean);
  return `<section class="cp-music" id="cp-music">
    <div class="cp-kicker">♫  Trilha de leitura</div>
    <h3>${esc(trackName(data))}</h3><small>${esc(detail.join(' · '))}</small>
    ${players(data)}<div class="cp-links">${musicLinks(data)}</div>
    ${data.note?`<details><summary>Nota de escuta</summary>${prose(data.note)}</details>`:''}
  </section>`;
}
function author(compact=false){
  return `<div class="cp-author"><img src="covers/contraponto-autor.jpg" alt="Fábio Souza">
    <div><strong>Fábio Souza</strong><div>Psicólogo · CRP 08/47555</div>
    ${compact?'':`<p>Formado em Psicologia, com trajetória no Direito e no serviço público. Mestrando em Promoção da Saúde. Psicoterapia de orientação analítica.</p>
    <a href="https://www.instagram.com/fabiosouza.psi/" ${external}>@fabiosouza.psi ↗</a> · <a href="https://fabiosouzagyp.substack.com/" ${external}>Substack ↗</a>`}</div></div>`;
}
function artwork(row,position=0){
  const data=row.content;
  const remote=position===0?url(data.cover):'';
  if(remote)return `<img src="${esc(remote)}" referrerpolicy="no-referrer" alt="${esc(data.title)}">`;
  if(position>=Number(data.images||0))return '';
  return `<img data-cp-photo="${row.id}" data-position="${position}" alt="${esc(data.title)} · ${position+1}">`;
}
function observeImages(container){
  for(const img of container.querySelectorAll('img[data-cp-photo]:not([src])'))observer.observe(img);
}
function minutes(data){
  const words=[data.expanded||data.original,data.extra,data.transcript].filter(Boolean).join(' ').trim().split(/\s+/);
  return Math.max(1,Math.ceil(words.length/200))+' min';
}
function rowCard(row,admin=false,tracks=false){
  const d=row.content;
  const info=admin?[statusNames[row.status],instagram(d)&&!videoId(d.youtube)?'Conferir trilha':''].filter(Boolean).join(' · '):dateLabel(d.date||row.published_at);
  const main=tracks?trackName(d):d.title;
  const sub=tracks?d.title:d.subtitle||d.transcript||d.original;
  return `<article class="cp-row">
    <a href="${linkTo(row)}">${artwork(row)}
      <div><small>${esc(info)} · ${minutes(d)}</small><h2>${esc(main)}</h2>
      <p>${esc(sub?.slice(0,200))}</p><small>${esc(d.tags)}${!tracks&&d.track?'　♫ '+esc(trackName(d)):''}</small></div>
    </a>${admin?`<a class="tool" href="#contraponto/editar/${row.id}">Editar</a>`:''}</article>`;
}
export function columnCall(home){
  const box=$('#cp-call');
  if(!home){box.replaceChildren();return}
  const latest=published()[0], d=latest?.content;
  box.innerHTML=`<a class="cp-call" href="${latest?linkTo(latest):'#contraponto'}">
    ${latest?artwork(latest):''}<div><span class="cp-kicker">Contraponto · Fábio Souza</span>
    <strong>${esc(d?.title||'Psicanálise, arte e cultura')}</strong>
    ${d?.track?`<small>♫ ${esc(trackName(d))}</small>`:''}</div><span aria-hidden="true">→</span></a>`;
  observeImages(box);
}
export async function loadColumn(){
  const seq=++generation;
  const owner=isOwner();
  if(!owner){
    articles=published();
    comments=comments.filter(c=>c.approved&&get(c.article));
    if(active()&&currentView){leaveColumn();renderColumn()}
  }
  try{
    const result=await Promise.all([
      app.getAll('cp_articles?select=*&order=published_at.desc.nullslast,id'),
      app.getAll('cp_comments?select=id,article,alias,message,created_at,approved,reply&order=created_at,id')
    ]);
    if(seq!==generation||owner!==isOwner())return;
    [articles,comments]=result;
    failed=false;
  }catch{
    if(seq!==generation)return;
    failed=true;
  }
  loaded=true;
  if(!$('#portal').hidden&&['','#inicio'].includes(location.hash))columnCall(true);
  if(active()&&!editor)renderColumn(true);
}
function tabs(view){
  const nav={ensaios:'Ensaios',trilhas:'Trilhas',salvos:'Salvos',autor:'Sobre o autor'};
  if(isOwner())nav.curadoria='Curadoria';
  return `<div class="cp-tabs">${Object.entries(nav).map(([id,name])=>`<a href="#contraponto/${id}" ${id===view?'aria-current="page"':''}>${name}</a>`).join('')}</div>`;
}
function archive(view){
  const admin=view==='curadoria', tracks=view==='trilhas';
  let list=admin?[...articles].sort((a,b)=>(a.content.date||'').localeCompare(b.content.date||'')):published();
  if(tracks)list=list.filter(row=>row.content.track);
  if(view==='salvos')list=list.filter(row=>saved(row.id));
  const topics=[...new Set(list.flatMap(row=>tags(row.content.tags)))].sort((a,b)=>a.localeCompare(b,'pt'));
  const options=all=>Object.entries(all).map(([key,name])=>`<option value="${esc(key)}">${esc(name)}</option>`).join('');
  root().innerHTML=`<div class="cp-shell"><header class="cp-mast"><h1>Contraponto</h1>
    <p>Psicanálise, arte e cultura <i>·</i> por Fábio Souza</p></header>${tabs(view)}
    ${failed?'<p role="alert">Falha ao carregar a coluna. <button data-cp="retry">Tentar novamente</button></p>':''}
    ${view==='autor'?author():`${admin?`<div class="cp-actions">
      <a class="tool" href="#contraponto/editar/novo">Novo ensaio</a>
      <label class="tool">Importar Markdown<input id="cp-import" hidden type="file" accept=".md,.markdown,text/markdown"></label>
      <a href="https://fabiosouzagyp.substack.com/publish/posts/drafts" ${external}>Rascunhos no Substack ↗</a>
      <a href="#contraponto/comentarios">Comentários (${comments.filter(c=>!c.approved).length})</a></div><small>Instagram · Importação semanal às segundas, 9h de Brasília. Revise a música de cada ensaio. As edições no Substack são independentes.</small>`:''}
    ${list.length?`<div class="cp-filters">
      <input type="search" placeholder="Buscar texto, autor ou música" aria-label="Buscar na coluna" id="cp-search">
      <select id="cp-tag" aria-label="Tema"><option value="">Todos os temas</option>${options(Object.fromEntries(topics.map(t=>[t,t])))}</select>
      ${admin?`<select id="cp-status" aria-label="Estado editorial"><option value="">Todos os estados</option>${options(statusNames)}</select>`:''}</div>`:''}
    <div id="cp-rows"></div>`}</div>`;
  if(view==='autor')return;
  const display=()=>{
    const q=norm($('#cp-search')?.value||''), topic=$('#cp-tag')?.value, status=$('#cp-status')?.value;
    const matches=list.filter(a=>(!topic||tags(a.content.tags).includes(topic))&&(!status||a.status===status)&&norm(Object.values(a.content).join(' ')).includes(q));
    let empty='Nenhum resultado para estes filtros.';
    if(!list.length)empty=tracks?'As trilhas acompanham os ensaios publicados.':view==='salvos'?'Seus ensaios salvos neste aparelho aparecerão aqui.':'O primeiro ensaio está em preparação.';
    $('#cp-rows').innerHTML=matches.length?matches.map(a=>rowCard(a,admin,tracks)).join(''):`<p class="cp-empty">${empty}</p>${!list.length&&view==='ensaios'?author():''}`;
    observeImages($('#cp-rows'));
  };
  $('.cp-filters')?.addEventListener('input',display);
  display();
  if(admin)$('#cp-import').onchange=async e=>{
    try{
      const file=e.target.files[0];
      if(!file)return;
      const imported=fromMarkdown(await file.text(),file.name);
      if(!active()||!isOwner()||!e.target.isConnected)return;
      const prior=articles.find(a=>imported.source&&a.content.source===imported.source);
      if(prior&&!confirm('Abrir o arquivo como revisão de “'+prior.content.title+'”? Confira o resultado antes de salvar.'))return;
      let content={...prior?.content,...imported};
      if(prior&&instagram(prior.content)){
        if(imported.original.trim()!==prior.content.original.trim()){
          if(imported.expanded&&imported.expanded!==imported.original){
            app.toast('Mantenha a legenda original e altere só a versão ampliada.');return;
          }
          content.expanded=imported.original;
        }
        content.original=prior.content.original;
      }
      history.pushState(null,'',prior?'#contraponto/editar/'+prior.id:'#contraponto/editar/novo');
      currentView=location.hash;
      editArticle({...prior,content});
      window.scrollTo(0,0);
    }catch{app.toast('Confira o arquivo Markdown.')}finally{e.target.value=''}
  };
}

function prose(text=''){
  return text.split(/\n+/).filter(line=>line.trim()).map(line=>{
    const match=/^(#{1,5}|>) (.+)/.exec(line);
    const tag=match?(match[1]==='>'?'blockquote':'h3'):'p';
    const html=esc(match?match[2]:line).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/\*([^*]+)\*/g,'<em>$1</em>');
    return `<${tag}>${html}</${tag}>`;
  }).join('');
}
function gallery(row){
  const data=row.content;
  const pictures=Array.from({length:Math.max(Number(data.images||0),data.cover?1:0)},(_,i)=>artwork(row,i)).filter(Boolean);
  for(const src of (data.gallery||'').split('\n').map(v=>url(v)).filter(Boolean)){
    pictures.push(`<img referrerpolicy="no-referrer" src="${esc(src)}" alt="${esc(data.title)}">`);
  }
  if(!pictures.length)return '';
  return `<figure class="cp-gallery"><div tabindex="0" aria-label="Imagens do ensaio">${pictures.join('')}</div>
    ${pictures.length>1?`<figcaption><button data-cp="prev" aria-label="Imagem anterior">‹</button><span>1 de ${pictures.length}</span><button data-cp="next" aria-label="Próxima imagem">›</button></figcaption>`:''}</figure>`;
}
function conversation(row){
  const approved=comments.filter(c=>c.article===row.id&&c.approved);
  return `<section id="cp-talk"><h2>Comentários</h2>
    ${approved.map(c=>`<div class="cp-comment"><strong>${esc(c.alias)}</strong> · ${dateLabel(c.created_at)}
    <p>${esc(c.message)}</p>${c.reply?`<blockquote><b>Fábio Souza · Autor</b><p>${esc(c.reply)}</p></blockquote>`:''}</div>`).join('')}
    ${app.user()?`<form class="ug-form" id="cp-comment">
      <label>Apelido público<input name="alias" maxlength="36" placeholder="Anônimo" pattern="[^@]+" autocomplete="off"></label>
      <label>Comentar<textarea required name="message" maxlength="1200" rows="3"></textarea></label>
      <small>Seu comentário passa por moderação antes de aparecer aqui.</small><button class="tool">Enviar para revisão</button></form>`:
      '<button class="tool" data-cp="login">Entrar para comentar</button>'}</section>`;
}
function connections(row){
  const data=row.content;
  const terms=norm([data.original,data.expanded,data.references,data.album,data.track].join(' '));
  const matches=app.findWorks().filter(w=>w.title.length>5&&terms.includes(norm(w.title))).slice(0,5);
  const others=published().filter(a=>a.id!==row.id&&tags(a.content.tags).some(t=>tags(data.tags).includes(t))).slice(0,2);
  return `${data.references||matches.length?`<h2>Obras em diálogo</h2>${prose(data.references)}
    <div class="cp-actions">${matches.map(w=>`<button class="tool" data-work="${esc(w.id)}">${esc(w.title)} ›</button>`).join('')}</div>`:''}
    ${others.length?`<h2>Continue lendo</h2>${others.map(a=>rowCard(a)).join('')}`:''}`;
}
function attachReader(row,preview){
  const strip=$('.cp-gallery>div');
  if(strip&&strip.children.length>1){
    strip.onscroll=()=>$('.cp-gallery figcaption span').textContent=`${1+Math.round(strip.scrollLeft/strip.clientWidth)} de ${strip.children.length}`;
  }
  const page=$('.cp-page');
  const controls=$('.cp-settings');
  for(const select of controls.querySelectorAll('select')){
    const key='cp-'+select.name;
    const pref=localStorage.getItem(key);
    if(pref&&[...select.options].some(o=>o.value===pref))select.value=pref;
    select.onchange=()=>{page.dataset[select.name]=select.value;localStorage.setItem(key,select.value)};
    select.onchange();
  }
  const key='cp-position-'+row.id;
  const progress=$('.cp-progress');
  const ratio=Number(localStorage.getItem(key));
  if(!preview&&ratio>.04&&ratio<.97){
    const resume=$('[data-cp="resume"]');
    resume.hidden=false;
    resume.onclick=()=>{window.scrollTo(0,page.offsetTop+ratio*page.offsetHeight);resume.hidden=true};
  }
  const remember=()=>{
    const top=page.getBoundingClientRect().top;
    const value=Math.min(1,Math.max(0,(innerHeight-top)/page.offsetHeight));
    progress.value=value;
    if(!preview&&top<0)localStorage.setItem(key,String(value===1?1:-top/page.offsetHeight));
  };
  observeImages(root());
  window.addEventListener('scroll',remember,{passive:true});
  stopReading=()=>window.removeEventListener('scroll',remember);
  if($('#cp-comment'))$('#cp-comment').onsubmit=async event=>{
    event.preventDefault();
    const form=event.currentTarget;
    const input=Object.fromEntries(new FormData(form));
    const submit=form.querySelector('button');
    submit.disabled=true;
    try{
      if(!input.message.trim())throw Error();
      await app.request('cp_comments','POST',{article:row.id,alias:input.alias.trim()||'Anônimo',message:input.message.trim()});
      form.reset();app.toast('Comentário enviado para moderação.');
    }catch{app.toast('Confira o texto e seu acesso. Tente novamente em instantes.')}
    finally{submit.disabled=false}
  };
  if(pendingReturn===row.id){pendingReturn=null;$('#cp-talk')?.scrollIntoView()}
}
function readArticle(row,preview=false){
  const d=row.content, draft=row.status!=='published'||preview;
  const origin=url(d.source);
  const text=prose(d.transcript)+prose(d.original)+prose(d.extra);
  const editLink=preview?'<button data-cp="back">Voltar à edição</button>':isOwner()?`<a href="#contraponto/editar/${row.id}">Editar</a>`:'';
  root().innerHTML=`<div class="cp-shell cp-reader">
    ${draft?'<div class="cp-kicker">Prévia privada</div>':''}
    <div class="cp-actions cp-bar"><a href="#contraponto/${draft?'curadoria':'ensaios'}">‹ Contraponto</a>
    ${editLink}
    ${d.youtube?'<button data-cp="listen">♫ Trilha</button>':''}
    <details class="cp-settings"><summary>Aa</summary><div>
    <label>Fonte<select name="font"><option value="serif">Serifada</option><option value="sans">Sem serifa</option></select></label>
    <label>Tamanho<select name="size"><option value="normal">Normal</option><option value="large">Grande</option><option value="xl">Maior</option></select></label>
    <label>Entrelinha<select name="spacing"><option value="normal">Normal</option><option value="wide">Ampla</option></select></label>
    <label>Fundo<select name="paper"><option value="auto">Do site</option><option value="light">Claro</option><option value="sepia">Sépia</option><option value="dark">Escuro</option></select></label>
    <button data-cp="focus">Alternar concentração</button></div></details></div>
    <progress class="cp-progress" value="0" max="1" aria-label="Progresso de leitura"></progress>
    <header><div class="cp-kicker">${esc(d.tags)}</div><h1>${esc(d.title)}</h1>
    ${d.subtitle?`<p>${esc(d.subtitle)}</p>`:''}
    <small>Fábio Souza　·　${dateLabel(d.date||row.published_at)}　·　${minutes(d)} de leitura</small></header>
    ${gallery(row)}${music(d)}
    <button hidden data-cp="resume" class="tool">Retomar leitura</button>
    <article class="cp-page">${d.expanded?prose(d.expanded)+`<details><summary>Consultar versão original</summary>${text}</details>`:text}</article>
    <div class="cp-actions">${origin?`<a href="${esc(origin)}" ${external}>Publicação original ↗</a>`:''}
    ${draft?'':`<button data-cp="save">${saved(row.id)?'Remover dos salvos':'Salvar para ler'}</button>
    <button data-cp="share">Compartilhar</button>${d.quote?'<button data-cp="quote">Copiar citação</button>':''}`}</div>
    ${author(true)}${connections(row)}${draft?'':conversation(row)}
  </div>`;
  attachReader(row,preview);
}
function moderate(){
  const items=[...comments].sort((a,b)=>Number(a.approved)-Number(b.approved));
  root().innerHTML=`<section class="cp-shell"><a href="#contraponto/curadoria">‹ Curadoria</a><h1>Comentários</h1>
    ${items.map(c=>`<article class="cp-comment" data-comment="${c.id}"><small>${esc(get(c.article)?.content.title)} · ${c.approved?'Publicado':'Pendente'}</small>
    <h3>${esc(c.alias)}</h3><p>${esc(c.message)}</p>
    <label>Resposta de Fábio Souza · Autor<textarea maxlength="2400">${esc(c.reply)}</textarea></label>
    <div class="cp-actions"><button class="tool" data-cp="approve">${c.approved?'Salvar resposta':'Aprovar e publicar'}</button>
    <button data-cp="remove">${c.approved?'Remover':'Recusar'}</button></div></article>`).join('')||'<p>Ainda não há comentários.</p>'}</section>`;
}

function fromMarkdown(raw,name){
  let text=raw.replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
  const meta=text.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
  const data={};
  if(meta){
    for(const line of meta[1].split('\n')){
      const [,key,value]=line.match(/^(\w+):\s*(.+)$/)||[];
      if(!Object.hasOwn(fields,key))continue;
      try{
        const v=JSON.parse(value);
        data[key]=Array.isArray(v)?v.join(', '):String(v);
      }catch{data[key]=value}
    }
    text=text.slice(meta[0].length);
  }
  const heading=text.match(/^# (.+)\n/);
  data.title=data.title||heading?.[1]||name.replace(/\.md$/i,'');
  data.original=text.slice(heading?.[0].length||0).trim();
  return data;
}
function exportMarkdown(data){
  const metadata=Object.entries(data).filter(([k,v])=>k!=='original'&&Object.hasOwn(fields,k)&&v)
    .map(([k,v])=>k+': '+JSON.stringify(k==='tags'?tags(v):v)).join('\n');
  const text=`---\n${metadata}\n---\n# ${data.title}\n\n${data.original}\n`;
  const download=document.createElement('a');
  download.href=URL.createObjectURL(new Blob([text],{type:'text/markdown;charset=utf-8'}));
  download.download=(data.title||'Contraponto').replace(/[\\/:*?"<>|]/g,'-')+'.md';
  download.click();
  setTimeout(()=>URL.revokeObjectURL(download.href),10000);
}
function editArticle(row){
  editor=row;
  const data=row.content;
  const field=key=>{
    const value=esc(data[key]);
    const fixed=row.id&&instagram(data)&&['original','source'].includes(key)?'readonly':'';
    const inputType=key==='date'?'date':key==='start'?'number':Object.hasOwn(services,key)||['source','cover'].includes(key)?'url':'text';
    const multiline=['original','transcript','expanded','extra','references','note','gallery'].includes(key);
    const control=multiline?`<textarea name="${key}" rows="${key==='original'?12:4}" ${fixed}>${value}</textarea>`:
      `<input type="${inputType}" name="${key}" value="${value}" ${fixed} ${key==='title'?'required maxlength="300"':''}>`;
    return `<label>${fields[key]}${control}</label>`;
  };
  const group=keys=>keys.split(' ').map(field).join('');
  root().innerHTML=`<section class="cp-shell cp-editor"><a href="#contraponto/curadoria">‹ Curadoria</a>
    <h1>${row.id?'Editar ensaio':'Novo ensaio'}</h1>
    <form class="ug-form" id="cp-form">
    ${group('title subtitle tags date original')}
    <details ${data.transcript||data.extra?'open':''}><summary>Transcrição, créditos e versão ampliada</summary>
    ${group('transcript extra expanded quote references source cover gallery')}</details>
    <fieldset><legend>Trilha de leitura</legend>
    ${group('track artist composer album')}
    <details><summary>Detalhes da gravação</summary>${group('orchestra conductor year start')}</details>
    <p>Busque a interpretação e cole abaixo os links que conferiu.</p>
    <div id="cp-find" class="cp-links"></div>${field('youtube')}<div id="cp-player"></div>
    ${group('spotify tidal apple note')}</fieldset>
    <p role="status"></p>
    <div class="cp-actions"><button class="tool" type="button" data-cp="preview">Prévia</button>
    <button type="button" data-cp="export">Exportar .md</button>
    ${row.status!=='published'?'<button class="tool" name="draft">Salvar rascunho</button><button name="review">Enviar para revisão</button>':''}
    <button class="cp-primary" name="published">${row.status==='published'?'Atualizar publicação':'Aprovar e publicar'}</button>
    ${row.id?'<button name="archived">Arquivar</button>':''}</div></form></section>`;
  const form=$('#cp-form');
  const update=()=>{
    const d=formData();
    $('#cp-find').innerHTML=musicLinks(d,true);
    const player=$('#cp-player');
    const key=[d.youtube,d.start].join('|');
    if(player.dataset.track!==key){
      player.dataset.track=key;
      player.innerHTML=frame(d)||(d.youtube?'Confira o link do vídeo no YouTube.':'');
    }
  };
  update();
  form.oninput=update;
  form.onsubmit=async e=>{
    e.preventDefault();
    if(form.dataset.busy)return;
    const status=e.submitter?.name||'draft';
    const content=formData();
    const msg=form.querySelector('[role=status]');
    msg.textContent='';
    for(const key of Object.keys(services)){
      if(content[key]&&!url(content[key],key)){msg.textContent='Confira o link de '+fields[key]+'.';return}
    }
    if(status==='published'){
      if(!content.original.trim()){msg.textContent='Inclua o texto antes de publicar.';return}
      if((instagram(content)||content.track||content.youtube)&&(!content.track.trim()||!videoId(content.youtube))){
        msg.textContent='Confirme a faixa e cole o link do vídeo escolhido para este ensaio.';return;
      }
      if(!confirm('Publicar “'+content.title+'” no Universo Gryphon agora?'))return;
    }
    if(status==='archived'&&!confirm('Arquivar este ensaio e ocultá-lo do site?'))return;
    form.dataset.busy='true';
    try{
      const id=row.id||crypto.randomUUID();
      if(!await app.ensureSession()||!isOwner())throw Error();
      const result=await app.api('/rest/v1/cp_articles'+(row.id?'?id=eq.'+id+'&revision=eq.'+row.revision:''),{
        method:row.id?'PATCH':'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({id,status,content})
      });
      if(!result.length){msg.textContent='A ficha mudou em outra aba. Exporte esta versão antes de recarregar.';return}
      editor=null;
      await loadColumn();
      location.hash=status==='published'?'contraponto/ler/'+id:'contraponto/curadoria';
      app.toast('Ensaio salvo.');
    }catch{msg.textContent='Confira o acesso, a conexão e se a publicação já foi importada.'}
    finally{delete form.dataset.busy}
  };
}
function formData(){
  return {...editor.content,...Object.fromEntries(new FormData($('#cp-form')))};
}
export function leaveColumn(){
  stopReading?.();
  stopReading=null;
  document.body.classList.remove('cp-focus');
  currentView='';
  editor=null;
  if(root().querySelector('.cp-shell'))root().replaceChildren();
}
export function renderColumn(force=false){
  if(!active()||(!force&&currentView===location.hash))return;
  leaveColumn();
  currentView=location.hash;
  const [,view='ensaios',id]=location.hash.split('/');
  if(!loaded){root().innerHTML='<p role="status">Carregando Contraponto…</p>';return}
  if(view==='ler'&&get(id))readArticle(get(id));
  else if(isOwner()&&view==='editar'&&(get(id)||id==='novo'))editArticle(get(id)||{content:{}});
  else if(isOwner()&&view==='comentarios')moderate();
  else if(['autor','ensaios','trilhas','salvos'].includes(view)||(isOwner()&&view==='curadoria'))archive(view);
  else root().innerHTML=`<div class="cp-shell"><a href="#contraponto">‹ Contraponto</a><p>${view==='ler'?'Ensaio indisponível.':'Área de curadoria.'}</p><button class="tool" data-login>Entrar</button></div>`;
}
async function action(button){
  const key=button.dataset.cp;
  const row=get(location.hash.split('/')[2]);
  if(key==='play'){
    const iframe=button.nextElementSibling.content.firstElementChild.cloneNode(true);
    iframe.allow='autoplay; encrypted-media; picture-in-picture';
    iframe.src+='&autoplay=1';
    button.replaceWith(iframe);return;
  }
  if(key==='youtube'||key==='spotify'){
    if(button.getAttribute('aria-pressed')==='true')return;
    for(const el of button.parentElement.children)el.setAttribute('aria-pressed',String(el===button));
    $('#cp-active-player').replaceChildren($('#cp-'+key).content.cloneNode(true));return;
  }
  if(key==='retry')return loadColumn();
  if(key==='login'){
    sessionStorage.setItem('cp-return',row.id);
    $('#account-button').click();return;
  }
  if(key==='preview'){
    editor={...editor,content:formData()};
    readArticle(editor,true);window.scrollTo(0,0);return;
  }
  if(key==='back'){stopReading?.();document.body.classList.remove('cp-focus');editArticle(editor);return}
  if(key==='export')return exportMarkdown(formData());
  if(key==='focus'){document.body.classList.toggle('cp-focus');$('.cp-settings').open=false;return}
  if(key==='listen')return $('#cp-music').scrollIntoView({block:'center'});
  if(key==='prev'||key==='next'){
    const box=$('.cp-gallery>div');
    box.scrollBy({left:box.clientWidth*(key==='next'?1:-1),behavior:'smooth'});return;
  }
  if(key==='save'){
    localStorage.setItem('cp-saved-'+row.id,saved(row.id)?'0':'1');
    button.textContent=saved(row.id)?'Remover dos salvos':'Salvar para ler';return;
  }
  if(key==='share'||key==='quote'){
    const address=location.origin+location.pathname+linkTo(row);
    if(key==='share'&&navigator.share)return navigator.share({url:address,title:row.content.title});
    await navigator.clipboard.writeText(key==='quote'?`“${row.content.quote}” — Fábio Souza, Contraponto\n${address}`:address);
    app.toast('Copiado.');return;
  }
  if(key==='approve'||key==='remove'){
    const item=button.closest('[data-comment]');
    if(key==='remove'&&!confirm('Excluir este comentário?'))return;
    const path='cp_comments?id=eq.'+item.dataset.comment;
    if(key==='approve')await app.request(path,'PATCH',{approved:true,reply:item.querySelector('textarea').value.trim()||null});
    else await app.request(path,'DELETE');
    await loadColumn();
  }
}
export function returnToColumn(){
  const id=sessionStorage.getItem('cp-return');
  if(!id||!app.user()||!get(id))return false;
  sessionStorage.removeItem('cp-return');
  pendingReturn=id;
  if(location.hash===linkTo(get(id)))renderColumn(true);
  else location.hash=linkTo(get(id));
  return true;
}
export function setupColumn(context){
  app=context;
  if(observer)return;
  observer=new IntersectionObserver(entries=>{
    for(const {target:img,isIntersecting} of entries){
      if(!isIntersecting)continue;
      observer.unobserve(img);
      app.request(`cp_images?select=jpeg&article=eq.${img.dataset.cpPhoto}&position=eq.${img.dataset.position}`)
        .then(rows=>{if(rows[0]&&img.isConnected)img.src='data:image/jpeg;base64,'+rows[0].jpeg;else img.remove()})
        .catch(()=>img.remove());
    }
  },{rootMargin:'250px'});
  $('#cp-more').onclick=()=>$('#cp-menu').showModal();
  $('#cp-menu').onclick=e=>{
    const el=e.target.closest('a,[data-open]');
    if(!el)return;
    $('#cp-menu').close();
    if(el.dataset.open)$('#'+el.dataset.open).click();
  };
  root().addEventListener('click',event=>{
    const button=event.target.closest('[data-cp]');
    if(!button)return;
    button.disabled=true;
    action(button).catch(err=>{if(err.name!=='AbortError')app.toast('Não foi possível concluir. Tente novamente.')})
      .finally(()=>{button.disabled=false});
  });
}
