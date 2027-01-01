import {postLink} from './supabase/functions/ug-instagram/story-link.js?v=ug169';
import {paint} from './ranking-art.js?v=ug163';

const fold=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const day=s=>s.split('-').reverse().join('/');
const deal=p=>p.series.startsWith('Garimpo')?' · Oferta da época':'';
const external='target="_blank" rel="noopener noreferrer"';
export const terms=p=>[p.subtitle,...p.related.flatMap(w=>[w.title,w.creator])];
export const findPosts=(posts,q,series)=>posts.filter(p=>{
  if(series&&p.series!==series)return false;
  const text=fold([p.title,p.series,...terms(p)].join(' '));
  return fold(q).split(' ').every(word=>text.includes(word));
});
export const relatedPosts=(posts,id,esc)=>posts.filter(p=>p.related.some(w=>w.id===id)).map(p=>
  `<a class="ug-link ia-related" ${external} href="${esc(p.url)}"><strong>No Instagram · ${esc(p.series)}</strong> · ${day(p.published)}${deal(p)}<br>${esc(p.title)} ↗</a>`).join('');

export function instagramArchive(app,esc){
  let posts=[],pending,loaded=0,epoch=0,lastQuery='',lastSeries='',limit=12;
  const api=(covers=null)=>app.api('/rest/v1/rpc/ug_instagram_archive',{
    method:'POST',body:JSON.stringify({covers}),access:false,signal:AbortSignal.timeout(12000)
  });
  function load(){
    if(loaded&&Date.now()-loaded<60000)return Promise.resolve(posts);
    const seq=epoch;
    return pending??=api().then(data=>{
      if(seq!==epoch)return load();
      posts=data.filter(p=>postLink(p.url)&&p.title);
      loaded=Date.now();return posts;
    }).finally(()=>{if(seq===epoch)pending=null});
  }
  function invalidate(){epoch++;loaded=0;pending=null;posts=[]}
  function render(root){
    if(root.querySelector('#ia-page'))return;
    root.innerHTML=`<section id="ia-page"><div class="ia-heading"><h1>No Instagram</h1>
      <a class="ug-link" href="https://www.instagram.com/universo.gryphon/" ${external}>@universo.gryphon ↗</a></div>
      <div class="ia-controls"><input type="search" aria-label="Buscar publicações por título, autor ou obra" placeholder="Buscar título, autor ou obra">
      <select aria-label="Filtrar por quadro"><option value="">Todos os quadros</option></select></div>
      <p role="status">Carregando publicações…</p><div class="ia-grid"></div><button class="tool" hidden>Mostrar mais</button></section>`;
    const page=root.firstElementChild,field=page.querySelector('input'),select=page.querySelector('select'),
      count=page.querySelector('p'),grid=page.querySelector('.ia-grid'),more=page.querySelector('button');
    const cache=new Map();
    let sequence=0;
    function draw(){
      const matches=findPosts(posts,field.value,select.value),batch=matches.slice(0,limit),seq=++sequence;
      count.textContent=matches.length===1?'1 publicação':matches.length?matches.length+' publicações':'Nenhuma publicação encontrada.';
      more.hidden=limit>=matches.length;
      grid.innerHTML=batch.map(p=>`<article>
        <a class="ia-post" ${external} href="${esc(p.url)}">
          <div class="ia-cover"><span>${esc(p.title)}</span></div>
          <small>${esc(p.series)} · ${day(p.published)}${deal(p)}</small>
          <h2>${esc(p.title)}</h2><span class="ug-link">Ver no Instagram ↗</span>
        </a>
        ${p.related.length?`<div class="ia-works">${p.related.map(w=>`<a href="${w.id.startsWith('cp:')?'#contraponto/ler/'+encodeURIComponent(w.id.slice(3)):'#obra/'+encodeURIComponent(w.id)}">${esc(w.title)}</a>`).join('')}</div>`:''}
        </article>`).join('');
      const show=()=>batch.forEach((p,i)=>{
        const src=cache.get(p.url);
        if(!src||seq!==sequence||!page.isConnected)return;
        const box=grid.children[i].querySelector('.ia-cover');
        if(box.querySelector('img'))return;
        const img=new Image();img.alt='';img.loading='lazy';img.src=src;box.replaceChildren(img);
      });
      show();
      const missing=batch.map(p=>p.url).filter(key=>!cache.has(key));
      for(let i=0;i<missing.length;i+=12)api(missing.slice(i,i+12)).then(data=>{
        for(const p of data)if(p.thumb)cache.set(p.url,'data:image/jpeg;base64,'+p.thumb);
        show();
      }).catch(()=>{}); // Manter o título e o link quando a imagem falhar.
    }
    function start(){
      load().then(()=>{
        if(!page.isConnected)return;
        for(const name of [...new Set(posts.map(p=>p.series))].sort((a,b)=>a.localeCompare(b,'pt-BR')))select.add(new Option(name,name));
        field.value=lastQuery;
        if([...select.options].some(o=>o.value===lastSeries))select.value=lastSeries;
        field.oninput=select.onchange=()=>{lastQuery=field.value;lastSeries=select.value;limit=12;draw()};
        more.onclick=()=>{limit+=12;draw()};draw();
      }).catch(()=>{
        count.textContent='Não foi possível carregar as publicações. ';
        const retry=document.createElement('button');retry.className='tool';retry.textContent='Tentar novamente';
        retry.onclick=()=>{count.textContent='Carregando…';start()};count.append(retry);
      });
    }
    start();
  }
  return {render,load,invalidate,posts:()=>posts};
}

// Só a ficha já escolhida entra sozinha. Coincidências por nome exigem confirmação.
export function suggestedWorks(c,works){
  const titles=new Set([c.headline,...(c.items||[]).map(i=>i.title)].map(fold).filter(Boolean));
  return works.filter(w=>w.id!==c.workId&&titles.has(fold(w.title)));
}
export function thumbnail(content,pictures,custom){
  const art=document.createElement('canvas'),mini=document.createElement('canvas');
  paint(art,content,false,0,pictures,custom);
  mini.width=360;mini.height=450;
  const ctx=mini.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(art,0,0,360,450);
  return mini.toDataURL('image/jpeg',.81).split(',')[1];
}
export function indexEditor(node,ctx,content,job,save){
  const works=[...new Map(ctx.indexWorks().map(w=>[w.id,w])).values()];
  const selected=new Set(job?.ids??[content.workId].filter(Boolean));
  const choices=suggestedWorks(content,works);
  node.innerHTML=`<summary>No Instagram · fichas relacionadas</summary>
    ${job?`<label>Link do post<input type="url" value="${ctx.esc(job.link||'')}" placeholder="https://www.instagram.com/p/…"></label>`:''}
    <div data-picked></div><label>Buscar uma ficha<input type="search" placeholder="Título ou autor"></label>
    <small></small><div data-found></div>
    ${job?'<button type="button" class="tool">Salvar no arquivo</button><small role="status"></small>':''}`;
  const search=node.querySelector('[type=search]'),picked=node.querySelector('[data-picked]'),found=node.querySelector('[data-found]');
  const labels=new Map(works.map(w=>[w.id,w.title+' · '+w.kind]));
  function button(id,remove){
    const b=document.createElement('button');b.className='tool';b.type='button';
    b.textContent=(remove?'Remover · ':'＋ ')+(labels.get(id)||'Ficha indisponível');
    b.onclick=()=>{if(remove)selected.delete(id);else selected.add(id);draw()};return b;
  }
  function draw(){
    const key=fold(search.value);
    const items=(key?works.filter(w=>fold(w.title+' '+(w.creator||'')).includes(key)):choices).filter(w=>!selected.has(w.id));
    picked.replaceChildren(...[...selected].map(id=>button(id,true)));
    node.querySelector('small').textContent=key?(items.length?'Resultados':'Nenhuma outra ficha encontrada.'):
      choices.some(w=>!selected.has(w.id))?'Sugestões para conferir':'Você pode associar várias obras ao mesmo post.';
    found.replaceChildren(...items.slice(0,12).map(w=>button(w.id,false)));
  }
  search.oninput=draw;draw();
  if(job){
    const submit=node.querySelector(':scope > button'),note=node.querySelector('[role=status]');
    submit.onclick=async()=>{
      const url=postLink(node.querySelector('[type=url]').value);
      if(!url){note.textContent='Cole o link do post ou Reel.';return}
      submit.disabled=true;note.textContent='Salvando…';
      try{await save([...selected],url);note.textContent='Arquivo atualizado. Nenhum envio ao Instagram.'}
      catch(e){note.textContent=e.message||'Não foi possível salvar. Confira o arquivo.'}
      finally{submit.disabled=false}
    };
  }
  return ()=>[...selected];
}
