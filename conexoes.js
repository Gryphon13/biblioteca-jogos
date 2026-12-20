const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const norm=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').trim();
const types=['Filme','Série','Anime'];
const imdb=id=>'https://www.imdb.com/title/'+id+'/';
const poster=id=>'https://images.metahub.space/poster/small/'+id+'/img';
const options=(values,current)=>values.map(x=>`<option ${current===x?'selected':''}>${esc(x)}</option>`).join('');
const fields=(title,name,value,extra='')=>`<label>${title}<input name="${name}" value="${esc(value)}" ${extra}></label>`;
let state='pending',q='',group='';
export function connectList(id,links,works){
  return links.filter(c=>c.state==='approved'&&(c.origin===id||c.target===id)).map(c=>{
    const work=works.find(w=>w.published&&w.id===(c.origin===id?c.target:c.origin));
    return {work,relation:c.relation};
  }).filter(x=>x.work);
}
export function existingWork(c,works){
  const {title,creator,kind}=c.candidate;
  return works.find(w=>w.id==='imdb-'+c.imdb||[w.score_url,w.link].some(url=>url?.replace(/\/$/,'')===imdb(c.imdb).slice(0,-1))||
    w.kind===kind&&norm(w.title)===norm(title)&&/^\d{4}/.test(creator)&&w.creator?.slice(0,4)===creator.slice(0,4));
}
const catalog=async path=>{
  const r=await fetch('https://v3-cinemeta.strem.io/'+path+'.json',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw Error();
  return r.json();
};
function review(c,works,watchStates){
  const d=c.candidate,existing=existingWork(c,works);
  if(c.state!=='pending')return `<p>${esc(c.relation)}</p>`+(c.state==='approved'?
    `<button type="button" data-work="${esc(c.target)}">Abrir ficha</button> <button type="button" data-state="dismissed">Desvincular e manter a ficha</button>`:
    '<button type="button" data-state="pending">Voltar para revisão</button>');
  if(existing&&!existing.published)return '<p>Já existe um rascunho. Revise em Acervo antes de associar.</p><button data-state="dismissed">Dispensar</button>';
  return `<form class="cx-edit">
    <a class="ug-link" href="${imdb(c.imdb)}" target="_blank" rel="noopener">Ver no IMDb ↗</a>
    ${d.score?`<small>Nota via Cinemeta · ${esc(d.date?.split('-').reverse().join('/'))}</small>`:''}
    ${fields('Relação entre as obras · pública','relation',c.relation,'required maxlength="220" class="cx-relation"')}
    ${existing?`<p>Já existe uma ficha de ${esc(existing.title)}. A associação manterá sua classificação e a indicação atuais.</p><input type="hidden" name="existing" value="${esc(existing.id)}">`:`
      ${fields('Título','title',d.title,'required maxlength="240"')}
      <label>Tipo<select name="kind">${options(types,d.kind)}</select></label>
      ${fields('Ano e autoria','creator',d.creator,'required maxlength="240"')}
      ${fields('Gêneros','genres',d.genres?.join(', '),'maxlength="240"')}
      <label class="cx-wide">Sinopse<textarea name="description" rows="3" maxlength="1200">${esc(d.description)}</textarea></label>
      <label>Já assistiu?<select name="watch_status"><option value="">Sem classificação</option>${options(watchStates)}</select></label>
      <label>Minha nota<select name="rating"><option value="">Sem nota</option>${[1,2,3,4,5].map(n=>`<option value="${n}">${n} de 5</option>`).join('')}</select></label>
      <label class="cx-wide">Comentário público opcional<textarea name="personal_note" rows="2" maxlength="400"></textarea></label>
      <label class="cx-wide">Indico esta obra?<select required name="recommend"><option value="">Escolha antes de publicar</option><option value="yes">Sim, incluir em Gryphon indica</option><option value="no">Não, mostrar só a ficha vinculada</option></select></label>
      <small class="cx-wide">A aprovação publica a ficha e a relação nos dois sentidos. A nota, o comentário e o status preenchidos também serão públicos.</small>`}
    <button type="submit" class="cr-mint">${existing?'Vincular ficha existente':'Aprovar e publicar'}</button>
    <button type="button" data-state="dismissed">Dispensar</button>
  </form>`;
}
function searchForm(works){
  return `<details class="cx-add"><summary>Buscar outra conexão</summary>
   <form class="cx-edit">
    <label class="cx-wide">Partir de uma obra publicada<select name="origin" required><option value="">Escolha a obra do seu acervo</option>
    ${works.filter(w=>w.published).map(w=>`<option value="${esc(w.id)}">${esc([w.kind,w.title,w.creator].filter(Boolean).join(' · '))}</option>`).join('')}</select></label>
    ${fields('Título ou código do IMDb','query','','required minlength="2" maxlength="150"')}
    <label>Buscar em<select name="type"><option value="movie">Filmes</option><option value="series">Séries</option></select></label>
    <button>Buscar no Cinemeta</button><small>A busca envia apenas o termo e o tipo ao catálogo. Tente o título original se necessário.</small>
   </form><div class="cx-results"></div></details>`;
}
export function manageConnections(root,{works,links,request,watchStates,reload,failed}){
  if(failed){root.textContent='Não foi possível carregar as conexões. Atualize a página.';return}
  const byId=id=>works.find(w=>w.id===id);
  const $=s=>root.querySelector(s);
  const rows=links.filter(c=>byId(c.origin)?.published);
  const count=key=>rows.filter(c=>c.state===key).length;
  const groups=[...new Set(rows.map(c=>byId(c.origin).kind))].sort();
  if(!groups.includes(group))group='';
  root.innerHTML=`<h2>Conexões</h2><small>Revise as obras encontradas a partir do seu acervo. As sugestões ficam privadas até a aprovação.</small>
    ${searchForm(works)}
    <div class="cx-tools"><select aria-label="Situação da conexão">${[['pending','Para revisar'],['approved','Vinculadas'],['dismissed','Dispensadas']].map(([key,title])=>`<option value="${key}" ${key===state?'selected':''}>${title} · ${count(key)}</option>`).join('')}</select>
    <select aria-label="Origem da conexão"><option value="">Todas as origens</option>${options(groups,group)}</select>
    <input type="search" aria-label="Buscar conexão" placeholder="Título, artista, diretor…" value="${esc(q)}"></div>
    <div class="cx-list"></div>`;
  const [filter,kind,search]=$('.cx-tools').children;
  const draw=()=>{
    const items=rows.filter(c=>{
      const w=byId(c.origin),d=c.candidate;
      return c.state===state&&(!group||w.kind===group)&&norm([w.title,w.creator,d.title,d.creator,c.relation].join(' ')).includes(norm(q));
    }).sort((a,b)=>byId(a.origin).title.localeCompare(byId(b.origin).title,'pt-BR',{numeric:true})||a.candidate.creator.localeCompare(b.candidate.creator));
    $('.cx-list').innerHTML=items.map(c=>{
      const w=byId(c.origin),d=c.candidate;
      return `<details class="cx-row" data-id="${c.id}"><summary>
        <img src="${poster(c.imdb)}" referrerpolicy="no-referrer" loading="lazy" alt="">
        <span><small class="cx-from">${esc(w.kind)} · ${esc(w.title)}</small><strong>${esc(d.title)}</strong>
        <small>${esc(d.kind)} · ${esc(d.creator)}${d.score?' · IMDb '+Number(d.score).toLocaleString('pt-BR')+'/10':''}</small>
        <small>${esc(c.relation)}</small></span></summary>
        <div class="cx-content"></div></details>`;
    }).join('')||'<p>Nenhuma conexão com esses filtros.</p>';
  };
  filter.onchange=()=>{state=filter.value;draw()};
  kind.onchange=()=>{group=kind.value;draw()};
  search.oninput=()=>{q=search.value;draw()};
  draw();
  const item=el=>rows.find(c=>c.id===el.closest('.cx-row')?.dataset.id);
  root.addEventListener('toggle',e=>{
    const el=e.target;
    if(!el.matches('.cx-row[open]'))return;
    const box=el.querySelector('.cx-content');
    if(!box.childElementCount)box.innerHTML=review(item(el),works,watchStates);
  },true);
  const form=$('.cx-add form'),out=$('.cx-results');
  let version=0;
  form.oninput=()=>{version++;out.replaceChildren()};
  form.elements.origin.onchange=()=>{
    const w=byId(form.elements.origin.value);
    form.elements.query.value=w?(w.kind==='LP'?w.creator+' '+w.title:w.title):'';
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    const {origin,type,query}=Object.fromEntries(new FormData(form)),key=++version;
    out.textContent='Buscando…';
    try{
      const code=query.trim().match(/^(?:https:\/\/(?:www\.)?imdb\.com\/title\/)?(tt\d{6,12})\/?$/)?.[1];
      const hits=code?[(await catalog('meta/'+type+'/'+code)).meta]:(await catalog('catalog/'+type+'/top/search='+encodeURIComponent(query.trim()))).metas;
      if(key!==version)return;
      out.replaceChildren();
      for(const hit of (hits||[]).filter(x=>/^tt\d{6,12}$/.test(x?.id)).slice(0,8)){
        const button=document.createElement('button'),already=links.some(c=>c.origin===origin&&c.imdb===hit.id);
        button.type='button';button.disabled=already;
        button.textContent=[hit.name,hit.releaseInfo,already?'Já na curadoria':'Enviar para revisão'].filter(Boolean).join(' · ');
        button.onclick=async()=>{
          button.disabled=true;
          try{
            const {meta}=await catalog('meta/'+type+'/'+hit.id);
            if(key!==version)return;
            if(meta.imdb_id!==hit.id)throw Error();
            const score=Number(meta.imdbRating);
            const candidate={title:meta.name,creator:[meta.releaseInfo?.slice(0,4),...(meta.director||meta.writer||[]).slice(0,2)].filter(Boolean).join(' · '),kind:type==='movie'?'Filme':'Série',genres:[],description:'',score:score>0&&score<=10?score:null,date:new Date().toISOString().slice(0,10)};
            await request('ug_connections','POST',{origin,imdb:hit.id,relation:'Obra relacionada',candidate});
            q=candidate.title;state='pending';group='';await reload('Sugestão salva para revisão.');
          }catch{button.disabled=false;button.textContent='Não foi possível incluir. Tentar novamente'}
        };
        out.append(button);
      }
      if(!out.childElementCount)out.textContent='Não encontrei resultados. Tente o título original ou o código do IMDb.';
    }catch{if(key===version)out.textContent='Busca indisponível. Confira o título e tente novamente.'}
  };
  async function save(el,action){
    const box=el.closest('.cx-content'),c=item(el);
    if(box.hasAttribute('aria-busy'))return;
    box.setAttribute('aria-busy','true');
    box.querySelector('[role=status]')?.remove();
    const msg=document.createElement('p');msg.role='status';msg.textContent='Salvando…';box.append(msg);
    try{
      if(action){
        await request('ug_connections?id=eq.'+c.id+'&state=eq.'+c.state,'PATCH',{state:action});
        await reload(action==='pending'?'De volta à revisão.':c.state==='approved'?'Conexão removida. Ficha preservada.':'Sugestão dispensada.');
      }else{
        const data=Object.fromEntries(new FormData(el));
        const payload={...c.candidate,...data,recommended:data.recommend==='yes',genres:[...new Set((data.genres||'').split(',').map(v=>v.trim()).filter(Boolean))]};
        await request('rpc/ug_approve_connection','POST',{proposal:c.id,review:payload});
        await reload(data.existing?'Ficha vinculada.':payload.recommended?'Ficha publicada em Gryphon indica.':'Ficha publicada e vinculada.');
      }
    }catch(err){
      msg.textContent=/existente|works_distinct/.test(err.message)?'Já existe uma ficha. Atualize a página e confira a versão.':'Não foi possível salvar. Confira os campos e tente novamente.';
      box.removeAttribute('aria-busy');
    }
  }
  root.onsubmit=e=>{if(e.target===form)return;e.preventDefault();save(e.target)};
  root.onclick=e=>{const b=e.target.closest('button[data-state]');if(b)save(b,b.dataset.state)};
}
