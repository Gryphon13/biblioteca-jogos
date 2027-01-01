import {instagramPost,editorSource} from './supabase/functions/contraponto-import/source.js?v=ios138';
import {protect,localCopy,saveNewDraft} from './edicao.js?v=ug170';
import {publicPost} from './publicacao/substack.js?v=ios128';
import {prepareManual,preparePublished} from './contraponto-kit.js?v=ug171';
import {articleBody,prose,shortExcerpt} from './publicacao/texto.js?v=ios138';
import {pageURL,shareButton,sharePublic,preferredLink,legacyItem} from './compartilhar.js?v=ug174';
import {rearrange} from './leituras.js?v=ios115';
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
  source:'Publicação original', substack_url:'Link público do ensaio no Substack', cover:'Imagem de capa (URL)', gallery:'Outras imagens · uma URL por linha',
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
let app, desk=[], articles=[], comments=[], loaded=false, failed=false, generation=0;
let currentView='', editor, observer, stopReading, pendingReturn;
// O portal guarda os filtros só na memória da visita, junto com a posição.
let columnFilters;
export function columnSnapshot(){
  if($('#cp-search'))return {query:$('#cp-search').value,topic:$('#cp-tag').value};
  return columnFilters;
}
export function restoreColumn(filters){columnFilters=filters}
export const searchArticles=()=>({articles:published(),drafts:isOwner()?desk:[]});
const isOwner = () => app.isAdmin();
const published = () => articles.filter(a=>a.status==='published');
const get = id => articles.find(a=>a.id===id);
const saved = id => localStorage.getItem('cp-saved-'+id)==='1';
const linkTo = row => '#contraponto/ler/'+row.id;
const articleURL=row=>pageURL(linkTo(row).slice(1));
const invitation=row=>row.id==='DVPHwQjkZbd'?'Quer ler Kafka ouvindo Liszt? Encontra lá no Grifo.':row.content.title+' · Encontra lá no Grifo.';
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
  return `<img data-cp-photo="${row.id}" data-position="${position}" alt="" data-alt="${esc(data.title)} · ${position+1}">`;
}
function observeImages(container){
  for(const img of container.querySelectorAll('img[data-cp-photo]:not([src])'))observer.observe(img);
}
function minutes(data){
  const words=articleBody(data).trim().split(/\s+/);
  return Math.max(1,Math.ceil(words.length/200))+' min';
}
const draftFor=id=>desk.find(a=>a.id===id);
const ready=a=>!a.conflict&&['review','draft'].includes(a.status)&&a.content.original?.trim()&&(!(instagram(a.content)||a.content.track)||(a.content.track?.trim()&&videoId(a.content.youtube)));
const subLink=a=>'https://fabiosouzagyp.substack.com/publish/'+(a.substack_id?'post/'+a.substack_id:'posts/drafts');
function deskPanel(list){
  const missing=list.filter(a=>!a.content.track||!videoId(a.content.youtube)).length;
  const conflicts=list.filter(a=>a.conflict).length;
  return `<div class="cp-desk"><div><strong>Ensaios do Contraponto</strong><p>${list.length} ensaios · ${missing} sem trilha completa · ${conflicts} em conflito</p></div>
    <button class="tool" data-cp="retry">Atualizar</button>
    <button class="cp-primary" data-cp="batch" disabled>Aprovar selecionados</button></div>`;
}
const prepareButton=id=>`<button type="button" class="tool" data-cp="instagram" data-essay="${esc(id)}">Preparar para o Instagram</button>`;
function workTools(a){
  const current=get(a.id)?.status==='published';
  return `<div class="cp-work">
    ${ready(a)?`<label><input type="checkbox" data-batch="${a.id}"> Selecionar</label>`:''}
    <a class="tool" href="#contraponto/editar/${a.id}">${a.conflict?'Resolver conflito':'Editar'}</a>
    <a href="#contraponto/versoes/${a.id}">Versões</a>
    <a href="${subLink(a)}" ${external}>Substack ↗</a>
    ${current?prepareButton(a.id):''}
    <small>${a.conflict?'Duas versões':a.synced_revision===a.revision?'Obsidian sincronizado':'Aguardando o Mac'}${current&&a.status!=='published'?' · Revisão privada':''}</small></div>`;
}
async function approve(items){
  if(!items.length||!items.every(ready))throw Error();
  const n=await app.request('rpc/cp_approve','POST',{items:items.map(({id,revision})=>({id,revision}))});
  if(n!==items.length)throw Error();
}
function checkOriginal(base,content){
  if(base&&instagram(base.content)&&(content.source!==base.content.source||content.original!==base.content.original))
    throw Object.assign(Error('Original do Instagram protegido'),{draftConflict:base,fixedOriginal:true});
}
async function savePrivate(row,content,status='draft',resolve=false){
  if(row.id)checkOriginal(row,content);
  const payload={status,content:{...content,source:editorSource(content.source,row.id&&row.content?.source)}};
  if(row.conflict&&!resolve)throw Error('Conflito');
  if(resolve){payload.conflict=null;payload.resolved=row.conflict.stamp}
  const result=await app.api('/rest/v1/'+(row.id?'cp_desk?id=eq.'+row.id+'&revision=eq.'+row.revision:'cp_articles'),{
    method:row.id?'PATCH':'POST',headers:{Prefer:'return=representation'},
    body:JSON.stringify(row.id?payload:{...payload,id:row.newId??=crypto.randomUUID()})
  });
  if(!result.length)throw Error('Versão desatualizada');
  return result[0];
}
function comparison(a,b,left,right){
  return Object.keys(fields).filter(k=>(a[k]||'')!==(b[k]||'')).map(k=>`<h3>${fields[k]}</h3><div class="cp-compare"><div><strong>${left}</strong><p>${esc(a[k]||'—')}</p></div><div><strong>${right}</strong><p>${esc(b[k]||'—')}</p></div></div>`).join('')||'<p>O conteúdo é igual nas duas versões.</p>';
}
async function versions(a){
  const hash=location.hash;
  root().innerHTML='<p role="status">Carregando versões…</p>';
  const past=await app.getAll('cp_history?select=*&id=eq.'+a.id+'&order=revision.desc');
  if(!isOwner()||location.hash!==hash)return;
  const live=get(a.id);
  if(live?.status==='published')past.unshift({...live,changed_at:live.updated_at,live:true});
  root().innerHTML=`<section class="cp-shell"><a href="#contraponto/curadoria">‹ Curadoria</a><h1>${esc(a.content.title)}</h1>
    <p>Versão atual · ${a.revision}</p>
    ${past.length?`<select id="cp-past" aria-label="Comparar com">${past.map((r,i)=>`<option value="${i}">${r.live?'No ar':'Versão '+r.revision} · ${new Date(r.changed_at).toLocaleString('pt-BR')}</option>`).join('')}</select>
    <div id="cp-diff"></div>${a.conflict?'':'<button class="tool" id="cp-restore">Abrir esta versão no editor</button>'}`:'Ainda não há versões anteriores.'}</section>`;
  if(!past.length)return;
  const select=$('#cp-past');
  select.onchange=()=>$('#cp-diff').innerHTML=comparison(past[select.value].content,a.content,'Anterior','Atual');
  select.onchange();
  if($('#cp-restore'))$('#cp-restore').onclick=()=>{history.pushState(null,'','#contraponto/editar/'+a.id);currentView=location.hash;editArticle({...a,content:past[select.value].content})};
}
async function copyPost(d){
  const wrap=document.createElement('div');
  const add=(tag,value)=>{if(value){const el=document.createElement(tag);el.textContent=value;wrap.append(el)}};
  add('h1',d.title);add('p',d.subtitle);
  if(d.track){add('p','Sugestão de escuta · '+[d.composer,trackName(d)].filter(Boolean).join(' — '));
    const links=document.createElement('p');links.innerHTML=musicLinks(d);wrap.append(links)}
  const body=articleBody(d);
  for(const p of body.split(/\n+/))add('p',p);
  if(d.note){add('h3','Nota de escuta');add('p',d.note)}
  if(url(d.source))add('p',url(d.source));
  const plain=[...wrap.children].map(e=>e.querySelector('a')?[...e.querySelectorAll('a')].map(l=>l.href).join('\n'):e.textContent).join('\n\n');
  if(window.ClipboardItem&&navigator.clipboard.write){
    await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([wrap.innerHTML],{type:'text/html'}),'text/plain':new Blob([plain],{type:'text/plain'})})]);
  }else await navigator.clipboard.writeText(plain);
  app.toast('Texto e links copiados. Confira imagens e player no Substack.');
}
function rowCard(row,admin=false,tracks=false){
  const d=row.content;
  const info=admin?[statusNames[row.status],instagram(d)&&!videoId(d.youtube)?'Conferir trilha':''].filter(Boolean).join(' · '):dateLabel(d.date||row.published_at);
  const main=tracks?trackName(d):d.title;
  const sub=tracks?d.title:d.subtitle||d.transcript||d.original;
  return `<article class="cp-row">
    <a href="${admin?'#contraponto/revisar/'+row.id:linkTo(row)}">${artwork(row)}
      <div><small>${esc(info)} · ${minutes(d)}</small><h2>${esc(main)}</h2>
      <p>${esc(shortExcerpt(sub))}</p><small>${esc(d.tags)}${!tracks&&d.track?'　♫ '+esc(trackName(d)):''}</small></div>
    </a>${admin?workTools(row):''}</article>`;
}
const subscribeButton=`<a data-receive href="https://fabiosouzagyp.substack.com/embed" ${external}>Receba o próximo ensaio ↗</a>`;
export const invitationLink=`<aside class="ug-receive"><span><strong>Contraponto</strong><small>Ensaios de Fábio Souza no Substack</small></span>
  ${subscribeButton}</aside>`;
export function columnCall(home){
  const box=$('#cp-call');
  if(!home){box.replaceChildren();return}
  const latest=published()[0], d=latest?.content;
  box.innerHTML=`<a class="cp-call" href="${latest?linkTo(latest):'#contraponto'}">
    ${latest?artwork(latest):''}<div><span class="cp-kicker">Contraponto · Fábio Souza</span>
    <strong>${esc(d?.title||'Psicanálise, arte e cultura')}</strong>
    ${d?.track?`<small>♫ ${esc(trackName(d))}</small>`:''}</div></a>`;
  observeImages(box);
}
export async function loadColumn(){
  const seq=++generation;
  const owner=isOwner();
  if(!owner){
    desk=[];articles=published();
    comments=comments.filter(c=>c.approved&&get(c.article));
    if(active()&&currentView){leaveColumn();renderColumn()}
  }
  try{
    const result=await Promise.all([
      app.getAll('cp_articles?select=*&order=published_at.desc.nullslast,id'),
      app.getAll('cp_comments?select=id,article,alias,message,created_at,approved,reply&order=created_at,id'),
      owner?app.getAll('cp_desk?select=*&order=id'):[]
    ]);
    if(seq!==generation||owner!==isOwner())return;
    [articles,comments,desk]=result;
    failed=false;
  }catch{
    if(seq!==generation)return;
    failed=true;
  }
  loaded=true;
  if(!$('#portal').hidden&&['','#inicio'].includes(location.hash))columnCall(true);
  if(active()&&!editor)renderColumn(true);
  return !failed;
}
function tabs(view){
  const nav={ensaios:'Ensaios',trilhas:'Trilhas',salvos:'Salvos',autor:'Sobre o autor'};
  if(isOwner())nav.curadoria='Curadoria';
  return `<div class="cp-tabs">${Object.entries(nav).map(([id,name])=>`<a href="#contraponto/${id}" ${id===view?'aria-current="page"':''}>${name}</a>`).join('')}</div>`;
}
function archive(view){
  const admin=view==='curadoria', tracks=view==='trilhas';
  let list=admin?[...desk].sort((a,b)=>(a.content.date||'').localeCompare(b.content.date||'')):published();
  if(tracks)list=list.filter(row=>row.content.track);
  if(view==='salvos')list=list.filter(row=>saved(row.id));
  const topics=[...new Set(list.flatMap(row=>tags(row.content.tags)))].sort((a,b)=>a.localeCompare(b,'pt'));
  const options=all=>Object.entries(all).map(([key,name])=>`<option value="${esc(key)}">${esc(name)}</option>`).join('');
  root().innerHTML=`<div class="cp-shell"><header class="cp-mast"><h1>Contraponto${shareButton(pageURL(view==='ensaios'?'contraponto':'contraponto/'+view),'Contraponto')}</h1>
    <p>Psicanálise, arte e cultura <i>·</i> por Fábio Souza</p></header>
    ${view==='ensaios'?`<section class="cp-intro">
      <p>Há livros que continuam sendo lidos mesmo depois de fechados. Filmes que nos acompanham muito depois dos créditos. Músicas que parecem saber de nós coisas que ainda não conseguimos dizer.</p>
      <p>É a partir desses encontros que escrevo o Contraponto. Um espaço para pensar, pela psicanálise e pela cultura, aquilo que nos atravessa como sujeitos.</p>
      <strong>Fábio Souza</strong><small>Psicólogo · CRP 08/47555</small>${invitationLink}</section>`:''}
    ${tabs(view)}
    ${failed?'<p role="alert">Falha ao carregar a coluna. <button data-cp="retry">Tentar novamente</button></p>':''}
    ${view==='autor'?author():`${admin?`${deskPanel(list)}<div class="cp-actions">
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
  if(!admin&&list.length&&columnFilters){
    $('#cp-search').value=columnFilters.query;
    if(topics.includes(columnFilters.topic))$('#cp-tag').value=columnFilters.topic;
  }
  const display=()=>{
    const q=norm($('#cp-search')?.value||''), topic=$('#cp-tag')?.value, status=$('#cp-status')?.value;
    const matches=list.filter(a=>(!topic||tags(a.content.tags).includes(topic))&&(!status||a.status===status)&&norm(Object.values(a.content).join(' ')).includes(q));
    let empty='Nenhum resultado para estes filtros.';
    if(!list.length)empty=tracks?'As trilhas acompanham os ensaios publicados.':view==='salvos'?'Seus ensaios salvos neste aparelho aparecerão aqui.':'O primeiro ensaio está em preparação.';
    $('#cp-rows').innerHTML=matches.length?matches.map(a=>rowCard(a,admin,tracks)).join(''):`<p class="cp-empty">${empty}</p>${!list.length&&view==='ensaios'?author():''}`;
    observeImages($('#cp-rows'));
    if(admin){
      const batch=$('[data-cp="batch"]');
      const update=()=>{const n=root().querySelectorAll('[data-batch]:checked').length;batch.disabled=!n;batch.textContent=n?'Aprovar e publicar ('+n+')':'Aprovar selecionados'};
      $('#cp-rows').onchange=update;update();
    }
  };
  $('.cp-filters')?.addEventListener('input',()=>{
    if(!admin)columnFilters=columnSnapshot();
    rearrange($('#cp-rows'),display,'.cp-row');
  });
  display();
  if(admin)$('#cp-import').onchange=async e=>{
    try{
      const file=e.target.files[0];
      if(!file)return;
      const imported=fromMarkdown(await file.text(),file.name);
      if(!active()||!isOwner()||!e.target.isConnected)return;
      const slug=instagramPost(imported.source)?.slug;
      const prior=desk.find(a=>imported.source&&(slug?instagramPost(a.content.source)?.slug===slug:a.content.source===imported.source));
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
        content.source=prior.content.source;
      }
      history.pushState(null,'',prior?'#contraponto/editar/'+prior.id:'#contraponto/editar/novo');
      currentView=location.hash;
      editArticle({...prior,content});
      window.scrollTo(0,0);
    }catch{app.toast('Confira o arquivo Markdown.')}finally{e.target.value=''}
  };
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
  const others=published().filter(a=>a.id!==row.id&&tags(a.content.tags).some(t=>tags(data.tags).includes(t))).slice(0,2);
  const id='cp:'+row.id;
  return `${data.references?`<h2>Obras em diálogo</h2>${prose(data.references)}`:''}
    <div data-cp-links="${esc(id)}">${app.columnLinks(id)}</div>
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
  const outside=event=>{if(controls.open&&!controls.contains(event.target))controls.open=false};
  const escape=event=>{
    if(event.key!=='Escape'||!controls.open||event.defaultPrevented||document.querySelector('dialog[open]'))return;
    controls.open=false;
    controls.querySelector('summary').focus({preventScroll:true});
  };
  document.addEventListener('click',outside,true);
  document.addEventListener('keydown',escape);
  stopReading=()=>{
    window.removeEventListener('scroll',remember);
    document.removeEventListener('click',outside,true);
    document.removeEventListener('keydown',escape);
  };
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
  const substack=publicPost(d.substack_url);
  const text=articleBody(d);
  const original=d.expanded?articleBody({...d,expanded:''}):'';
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
    ${!draft&&isOwner()?prepareButton(row.id):''}
    <header><div class="cp-kicker">${esc(d.tags)}</div><h1>${esc(d.title)}${draft?'':shareButton(articleURL(row),d.title,'',invitation(row),'article')}</h1>
    ${d.subtitle?`<p>${esc(d.subtitle)}</p>`:''}
    <small>Fábio Souza　·　${dateLabel(d.date||row.published_at)}　·　${minutes(d)} de leitura</small></header>
    ${d.transcript&&d.images>1?music(d)+gallery(row):gallery(row)+music(d)}
    <button hidden data-cp="resume" class="tool">Retomar leitura</button>
    <article class="cp-page">${prose(text)}${original&&original!==text?`<details><summary>Consultar versão original</summary>${prose(original)}</details>`:''}</article>
    <div class="cp-actions">${origin?`<a href="${esc(origin)}" ${external}>Publicação original ↗</a>`:''}
    ${substack?`<a data-substack href="${esc(substack)}" ${external}>Ler no Substack ↗</a>`:''}
    ${draft?'':`<button data-cp="save">${saved(row.id)?'Remover dos salvos':'Salvar para ler'}</button>
    <button data-cp="share">Compartilhar</button>${d.quote?'<button data-cp="quote">Copiar citação</button>':''}`}</div>
    ${author(true)}${connections(row)}${draft?'':invitationLink}${draft?'':conversation(row)}
  </div>`;
  if(!draft){
    root().querySelector('.cp-reader').dataset.publicArticle=row.id;
    document.dispatchEvent(new Event('ug-article'));
  }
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
function editArticle(row,resume=false){
  editor=row;
  const data=row.content;
  const field=key=>{
    const value=esc(data[key]);
    const fixed=row.id&&instagram(data)&&['original','source'].includes(key)?'readonly':'';
    const inputType=key==='date'?'date':key==='start'?'number':Object.hasOwn(services,key)||['source','substack_url','cover'].includes(key)?'url':'text';
    const multiline=['original','transcript','expanded','extra','references','note','gallery'].includes(key);
    const control=multiline?`<textarea name="${key}" rows="${key==='original'?12:4}" ${fixed}>${value}</textarea>`:
      `<input type="${inputType}" name="${key}" value="${value}" ${fixed} ${key==='title'?'required maxlength="300"':''}>`;
    return `<label>${fields[key]}${control}</label>`;
  };
  const group=keys=>keys.split(' ').map(field).join('');
  root().innerHTML=`<section class="cp-shell cp-editor"><a href="#contraponto/curadoria">‹ Curadoria</a>
    <h1>${row.id?'Editar ensaio':'Novo ensaio'}</h1>
    ${row.conflict?`<div class="cp-conflict"><h2>Alterações simultâneas</h2><p>Compare e escolha a base da revisão. Você poderá ajustar o texto depois.</p>
      ${comparison(data,row.conflict.content,'Site','Obsidian')}
      <div class="cp-actions"><button data-cp="site">Manter site</button><button data-cp="mac">Usar Obsidian</button></div></div>`:''}
    <form class="ug-form" id="cp-form">
    <fieldset class="cp-private" ${row.conflict?'disabled':''}>
    ${group('title subtitle tags date original')}
    <details ${data.transcript||data.extra?'open':''}><summary>Transcrição, créditos e versão ampliada</summary>
    ${group('transcript extra expanded quote references source substack_url cover gallery')}</details>
    <fieldset><legend>Trilha de leitura</legend>
    ${group('track artist composer album')}
    <details><summary>Detalhes da gravação</summary>${group('orchestra conductor year start')}</details>
    <p>Busque a interpretação e cole abaixo os links que conferiu.</p>
    <div id="cp-find" class="cp-links"></div>${field('youtube')}<div id="cp-player"></div>
    ${group('spotify tidal apple note')}</fieldset>
    </fieldset><p role="status"></p><div data-draft-versions hidden></div>
    <div class="cp-actions"><button class="tool" type="button" data-cp="preview">Prévia</button>
    <button type="button" data-cp="export">Exportar .md</button>
    <button type="button" data-cp="copy">Copiar para Substack</button>
    <a href="${subLink(row)}" ${external}>Abrir Substack ↗</a>
    ${get(row.id)?.status==='published'?prepareButton(row.id):''}
    ${row.conflict?'':`<button class="tool" name="draft">Salvar rascunho</button><button name="review">Enviar para revisão</button>
    ${get(row.id)?.status!=='published'&&(!row.id||['draft','review'].includes(row.status))?'<button class="tool" name="manual">Preparar para o Instagram</button>':''}
    <button class="cp-primary" name="published">${get(row.id)?.status==='published'?'Aprovar atualização':'Aprovar e publicar'}</button>
    ${row.id?'<button name="archived">Arquivar</button>':''}`}</div></form></section>`;
  const form=$('#cp-form');
  const account=app.user(),activeEditor=()=>isOwner()&&app.user()?.id===account.id&&form.isConnected;
  const versions=form.querySelector('[data-draft-versions]');
  const copy=resume&&row.draftCopy||localCopy(app.user(),'ensaio:'+(row.id||'novo'),app.toast,row.revision);
  const snapshot=()=>JSON.stringify(Object.fromEntries(new FormData(form)));
  const base=resume?row.editBase:snapshot();
  editor={...row,editBase:base,draftCopy:copy};
  const dirty=()=>!row.conflict&&snapshot()!==base;
  const stop=protect(form,dirty);
  const savedText=()=>{stop();copy.clear()};
  if(!resume&&!row.conflict){
    const backup=copy.recover();
    if(backup)for(const f of form.elements){
      if(f.name&&typeof backup[f.name]==='string'&&!f.readOnly&&f.tagName!=='BUTTON')f.value=backup[f.name];
    }
  }
  const postField=form.elements.substack_url;
  const cleanPost=()=>{
    const canonical=publicPost(postField.value);
    if(canonical)postField.value=canonical;
  };
  postField.addEventListener('change',cleanPost);
  postField.addEventListener('input',event=>{
    if(event.inputType==='insertFromPaste')cleanPost();
  });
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
  let lastInput=snapshot();
  form.oninput=form.onchange=()=>{
    versions.hidden=true;
    const text=snapshot();
    if(text!==lastInput){
      if(dirty())copy.write(JSON.parse(text));else copy.clear();
      lastInput=text;
    }
    update();
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    if(form.dataset.busy)return;
    const status=e.submitter?.name||'draft';
    if(row.conflict)return;
    if(!row.id)row.newId=copy.draftId;
    const content=formData();
    const msg=form.querySelector('[role=status]');
    msg.textContent='';
    versions.hidden=true;
    for(const key of Object.keys(services)){
      if(content[key]&&!url(content[key],key)){msg.textContent='Confira o link de '+fields[key]+'.';return}
    }
    if(content.substack_url&&!publicPost(content.substack_url)){msg.textContent='Use o link público do ensaio em fabiosouzagyp.substack.com/p/.';return}
    if(status==='published'||status==='manual'){
      if(!content.original.trim()){msg.textContent='Inclua o texto antes de publicar.';return}
      if((instagram(content)||content.track||content.youtube)&&(!content.track.trim()||!videoId(content.youtube))){
        msg.textContent='Confirme a faixa e cole o link do vídeo escolhido para este ensaio.';return;
      }
      if(status==='manual'){
        if(!isOwner())return;
        const id=row.id||row.newId;
        let revision=row.revision??null;
        if(!row.id&&(copy.attempted||copy.recovered)){
          form.dataset.busy='true';form.inert=true;
          try{
            const [base]=await app.request('cp_desk?id=eq.'+id+'&select=*');
            if(base){
              checkOriginal(base,content);
              if(base.id!==id||base.conflict||base.revision!==1||!['draft','review'].includes(base.status)
                ||!await copy.matches(base.content))throw Error('Revisão divergente');
              revision=base.revision;
            }
            if(!activeEditor())return;
          }catch{
            msg.textContent='Confira o original e salve o rascunho antes de preparar o Instagram. Nenhum material foi enviado.';
            return;
          }finally{form.inert=false;delete form.dataset.busy}
        }
        return prepareManual(app,{id,revision,content},async()=>{
          if(!form.isConnected)return;
          savedText();editor=null;
          await loadColumn();
          if(active())location.hash='contraponto/ler/'+id;
        });
      }
      if(!confirm('Publicar “'+content.title+'” no Universo Gryphon agora?'))return;
    }
    if(status==='archived'&&!confirm('Arquivar este ensaio e ocultá-lo do site?'))return;
    form.dataset.busy='true';form.inert=true;
    try{
      if(!await app.ensureSession()||!isOwner())throw Error();
      let id=row.id;
      if(status==='archived'){
        await app.request('rpc/cp_shelve','POST',{item:id,version:row.revision});
      }else{
        const target=status==='review'?'review':'draft';
        const saved=row.id?await savePrivate(row,content,target):await saveNewDraft({
          copy,content,status:target,active:activeEditor,
          read:id=>app.request('cp_desk?id=eq.'+id+'&select=*').then(rows=>rows[0]),
          write:base=>savePrivate(base||row,content,target)
        });
        if(!activeEditor())return;
        id=saved.id;
        if(status==='published'){
          editor={...row,...saved};row=editor;
          await approve([saved]);
        }
      }
      savedText();editor=null;
      await loadColumn();
      location.hash=status==='published'?'contraponto/ler/'+id:'contraponto/curadoria';
      app.toast('Ensaio salvo.');
    }catch(error){
      if(!activeEditor())return;
      const latest=error.draftConflict;
      if(latest){
        msg.textContent=error.fixedOriginal?'A fonte e o texto original do Instagram já foram registrados. Copie suas alterações e confira as duas versões antes de reabrir o rascunho.':
          error.canRetry?'Compare os textos. Para usar o deste aparelho, toque em Salvar rascunho de novo e confirme.':
          'O ensaio mudou no site. Compare e copie o que quiser manter antes de reabrir o ensaio pela Curadoria.';
        versions.innerHTML=comparison(content,latest.content,'Neste aparelho','Site · versão '+latest.revision);
        versions.hidden=false;
      }else msg.textContent='Não consegui confirmar o salvamento. Confira sua conexão e tente novamente no mesmo rascunho. Confira também se a publicação já foi importada.';
    }
    finally{form.inert=false;delete form.dataset.busy}
  };
}
function formData(){
  const data={...editor.content,...Object.fromEntries(new FormData($('#cp-form')))};
  data.source=editorSource(data.source,editor.id&&editor.content.source);
  data.substack_url=publicPost(data.substack_url)||data.substack_url;
  return data;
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
  let [,view='ensaios',id]=location.hash.split('/');
  if(!loaded){root().innerHTML='<p role="status">Carregando Contraponto…</p>';return}
  if(view==='ler'&&id&&!get(id)){
    let value=location.hash.slice('#contraponto/ler/'.length);
    try{value=decodeURIComponent(value)}catch{}
    const match=legacyItem(value,published(),invitation);
    if(match){
      id=match.id;currentView=linkTo(match);
      history.replaceState(history.state,'',currentView);
    }
  }
  if(view==='ler'&&get(id)?.status==='published')readArticle(get(id));
  else if(isOwner()&&['ler','revisar'].includes(view)&&draftFor(id))readArticle({...draftFor(id),status:'draft'});
  else if(isOwner()&&view==='versoes'&&draftFor(id))versions(draftFor(id)).catch(()=>app.toast('Não foi possível comparar as versões.'));
  else if(isOwner()&&view==='editar'&&(draftFor(id)||id==='novo'))editArticle(draftFor(id)||{content:{}});
  else if(isOwner()&&view==='comentarios')moderate();
  else if(['autor','ensaios','trilhas','salvos'].includes(view)||(isOwner()&&view==='curadoria'))archive(view);
  else if(view==='ler'&&failed)root().innerHTML='<div class="cp-shell"><p role="alert">Não consegui carregar o ensaio. Confira sua conexão.</p><button class="tool" data-cp="retry">Tentar novamente</button></div>';
  else root().innerHTML=`<div class="cp-shell"><a href="#contraponto">‹ Contraponto</a><p>${view==='ler'?'Ensaio indisponível.':'Área de curadoria.'}</p><button class="tool" data-login>Entrar</button></div>`;
}
async function action(button){
  const key=button.dataset.cp;
  const row=get(location.hash.split('/')[2]);
  if(key==='instagram'&&isOwner()){
    const article=get(button.dataset.essay);
    if(article?.status!=='published')return app.toast('Confira se o ensaio ainda está publicado.');
    try{
      await preparePublished(app,article,!!editor||draftFor(article.id)?.status!=='published',button);
    }catch{app.toast('Não consegui consultar a versão salva. Confira a conexão e tente novamente.')}
    return;
  }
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
  if(key==='retry'){
    const deskRefresh=button.closest('.cp-desk');
    button.disabled=true;
    try{
      if(await loadColumn()&&deskRefresh&&active()&&$('.cp-desk'))app.toast('Atualizado agora');
    }finally{button.disabled=false}
    return;
  }
  if(key==='copy'&&isOwner())return copyPost(formData());
  if(key==='batch'&&isOwner()){
    const selected=[...root().querySelectorAll('[data-batch]:checked')].map(b=>draftFor(b.dataset.batch));
    if(!selected.length||!confirm('Publicar no Universo Gryphon os ensaios abaixo? O Substack ficará inalterado.\n\n'+selected.map(a=>'• '+a.content.title).join('\n')))return;
    try{await approve(selected);app.toast('Publicação concluída.')}catch{app.toast('Nada publicado. Confira as versões e trilhas.')}
    return loadColumn();
  }
  if(['site','mac'].includes(key)&&editor?.conflict&&isOwner()){
    if(!confirm('Salvar a versão escolhida como rascunho privado?'))return;
    await savePrivate(editor,key==='mac'?editor.conflict.content:editor.content,'draft',true);
    editor=null;return loadColumn();
  }
  if(key==='login'){
    sessionStorage.setItem('cp-return',row.id);
    $('#account-button').click();return;
  }
  if(key==='preview'){
    const changed=JSON.stringify(Object.fromEntries(new FormData($('#cp-form'))))!==editor.editBase;
    editor={...editor,content:formData()};
    readArticle(editor,true);
    if(changed)protect(root().firstElementChild,()=>true);window.scrollTo(0,0);return;
  }
  if(key==='back'){stopReading?.();document.body.classList.remove('cp-focus');editArticle(editor,true);return}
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
    if(row.status!=='published')return;
    const address=articleURL(row);
    if(key==='share')return sharePublic(address,row.content.title,invitation(row),'article');
    await navigator.clipboard.writeText(`“${row.content.quote}” — Fábio Souza, Contraponto\n${await preferredLink(address,'article')}`);
    app.toast('Copiado.');return;
  }
  if(key==='approve'||key==='remove'){
    const item=button.closest('[data-comment]');
    if(key==='approve'&&!item.querySelector('textarea').reportValidity())return;
    if(key==='remove'&&!confirm('Excluir este comentário?'))return;
    const path='cp_comments?id=eq.'+item.dataset.comment;
    const old=comments.find(c=>String(c.id)===item.dataset.comment);
    if(key==='approve'){
      const reply=item.querySelector('textarea').value.trim()||null;
      await app.request(path,'PATCH',{approved:true,reply});
      if(old)Object.assign(old,{approved:true,reply});
      item.querySelector('small').textContent=(get(old?.article)?.content.title||'')+' · Publicado';
      button.textContent='Salvar resposta';
      item.querySelector('[data-cp="remove"]').textContent='Remover';
      app.toast('Comentário atualizado.');
    }else{
      await app.request(path,'DELETE');
      comments=comments.filter(c=>String(c.id)!==item.dataset.comment);
      item.remove();
    }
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
  document.addEventListener('error',e=>{
    if(e.target.matches?.('.cp-call img,.cp-row img,.cp-gallery img'))e.target.removeAttribute('src');
  },true);
  document.addEventListener('load',e=>{
    if(e.target.matches?.('.cp-call img,.cp-row img,.cp-gallery img')){
      if(e.target.dataset.alt)e.target.alt=e.target.dataset.alt;
      e.target.classList.add('cp-loaded');
    }
  },true);
  observer=new IntersectionObserver(entries=>{
    for(const {target:img,isIntersecting} of entries){
      if(!isIntersecting)continue;
      observer.unobserve(img);
      app.request(`cp_images?select=jpeg&article=eq.${img.dataset.cpPhoto}&position=eq.${img.dataset.position}`)
        .then(rows=>{if(rows[0]&&img.isConnected)img.src='data:image/jpeg;base64,'+rows[0].jpeg;else img.removeAttribute("data-cp-photo")})
        .catch(()=>img.removeAttribute("data-cp-photo"));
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
