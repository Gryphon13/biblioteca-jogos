const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const norm=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').trim();
const types=['Filme','Série','Anime'];
const imdb=id=>'https://www.imdb.com/title/'+id+'/';
const poster=id=>'https://images.metahub.space/poster/small/'+id+'/img';
const options=(values,current)=>values.map(x=>`<option ${current===x?'selected':''}>${esc(x)}</option>`).join('');
const fields=(title,name,value,extra='')=>`<label>${title}<input name="${name}" value="${esc(value)}" ${extra}></label>`;
const modes={adaptacao:'Adaptação',universo:'Universo compartilhado',dialogo:'Diálogo entre obras'};
const modeOptions=value=>Object.entries(modes).map(([id,name])=>`<option value="${id}" ${id===value?'selected':''}>${name}</option>`).join('');
export const modeLabel=id=>`<span class="cx-mode cx-${esc(id)}">${modes[id]||'Conexão'}</span>`;
let state='pending',q='',group='',mode='';
export function connectList(id,links,works){
  return links.filter(c=>c.state==='approved'&&(c.origin===id||c.target===id)).map(c=>{
    const work=works.find(w=>w.published&&w.id===(c.origin===id?c.target:c.origin));
    return {work,relation:c.relation,modality:c.modality};
  }).filter(x=>x.work);
}
export function existingWork(c,works){
  if(!c.imdb)return works.find(w=>w.id===c.target);
  const {title,creator,kind}=c.candidate;
  return works.find(w=>w.id==='imdb-'+c.imdb||[w.score_url,w.link].some(url=>url?.replace(/\/$/,'')===imdb(c.imdb).slice(0,-1))||
    w.kind===kind&&norm(w.title)===norm(title)&&/^\d{4}/.test(creator)&&w.creator?.slice(0,4)===creator.slice(0,4));
}
const catalog=async path=>{
  const r=await fetch('https://v3-cinemeta.strem.io/'+path+'.json',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw Error();
  return r.json();
};
export function review(c,works,watchStates){
  const d=c.candidate,existing=existingWork(c,works);
  if(c.state==='dismissed')return '<button type="button" data-state="pending">Voltar para revisão</button>';
  const relation=c.state==='pending'&&(/Confira |^Obra relacionada$/.test(c.relation))?'':c.relation;
  const controls=`<label class="cx-wide">Modalidade<select name="modality">${modeOptions(c.modality)}</select></label>
    <label class="cx-wide">Relação entre as obras · pública<textarea rows="2" name="relation" maxlength="220" required placeholder="O que aproxima essas duas obras?">${esc(relation)}</textarea></label>`;
  const open=`<div class="cx-wide cx-open"><button type="button" data-work="${esc(c.origin)}">Abrir origem</button>
    ${existing?.published?`<button type="button" data-work="${esc(existing.id)}">Abrir destino</button>`:''}
    ${c.imdb?`<a class="ug-link" href="${imdb(c.imdb)}" target="_blank" rel="noopener">Ver no IMDb ↗</a>`:''}</div>`;
  if(c.state==='approved')return `<form class="cx-edit">${open}${controls}
    <button type="submit">Salvar conexão</button><button type="button" data-state="dismissed">Desvincular e manter a ficha</button></form>`;
  if(!c.imdb&&!existing)return '<p>Ficha indisponível.</p><button data-state="dismissed">Dispensar</button>';
  if(existing&&!existing.published)return '<p>Já existe um rascunho. Revise em Acervo antes de associar.</p><button data-state="dismissed">Dispensar</button>';
  return `<form class="cx-edit">
    ${open}
    ${d.score?`<small>Nota via Cinemeta · ${esc(d.date?.split('-').reverse().join('/'))}</small>`:''}
    ${controls}
    ${existing?`<small class="cx-wide">A conexão aparecerá nos dois sentidos. A classificação e a indicação atuais serão mantidas.</small><input type="hidden" name="existing" value="${esc(existing.id)}">`:`
      ${fields('Título','title',d.title,'required maxlength="240"')}
      <label>Tipo<select name="kind">${options(types,d.kind)}</select></label>
      ${fields('Ano e autoria','creator',d.creator,'required maxlength="240"')}
      ${fields('Gêneros','genres',d.genres?.join(', '),'maxlength="240"')}
      <label class="cx-wide">Sinopse<textarea name="description" rows="3" maxlength="1200">${esc(d.description)}</textarea></label>
      <label>Já assistiu?<select name="watch_status"><option value="">Sem classificação</option>${options(watchStates)}</select></label>
      <label>Minha nota<select name="rating"><option value="">Sem nota</option>${[1,2,3,4,5].map(n=>`<option value="${n}">${n} de 5</option>`).join('')}</select></label>
      <label class="cx-wide">Comentário público opcional<textarea name="personal_note" rows="2" maxlength="400"></textarea></label>
      <label class="cx-wide">Indico esta obra?<select required name="recommend"><option value="">Escolha antes de publicar</option><option value="yes">Sim, incluir em Na mira do Grifo</option><option value="no">Não, mostrar só a ficha vinculada</option></select></label>
      <small class="cx-wide">A aprovação publica a ficha e a relação nos dois sentidos. A nota, o comentário e o status preenchidos também serão públicos.</small>`}
    <button type="submit" class="cr-mint">${existing?'Aprovar e vincular':'Aprovar e publicar'}</button>
    <button type="button" data-state="dismissed">Dispensar</button>
  </form>`;
}
function searchForm(works){
  return `<details class="cx-add"><summary>Buscar outra conexão</summary>
   <form class="cx-edit">
    <label class="cx-wide">Partir de uma obra publicada<select name="origin" required><option value="">Escolha a obra do seu acervo</option>
    ${works.filter(w=>w.published).map(w=>`<option value="${esc(w.id)}">${esc([w.kind,w.title,w.creator].filter(Boolean).join(' · '))}</option>`).join('')}</select></label>
    <label>Buscar em<select name="type"><option value="local">Acervo e Contraponto</option><option value="movie">Filmes · Cinemeta</option><option value="series">Séries · Cinemeta</option></select></label>
    <label>Modalidade<select name="modality">${modeOptions('dialogo')}</select></label>
    ${fields('Título, artista ou código IMDb','query','','required minlength="2" maxlength="150"')}
    <button>Buscar</button><small class="cx-wide">Só a busca de filmes e séries envia o termo e o tipo ao Cinemeta.</small>
   </form><div class="cx-results"></div></details>`;
}
export function localMatches(works,links,origin,query){
  const term=norm(query);
  if(!term)return [];
  return works.filter(w=>w.published&&w.id!==origin&&norm([w.title,w.creator].join(' ')).includes(term))
    .slice(0,20).map(w=>({...w,already:links.some(c=>c.origin===origin&&c.target===w.id||c.origin===w.id&&c.target===origin)}));
}
export function scanSummary(s){
  if(!s)return 'Aguardando a primeira varredura.';
  const when=new Date(s.started).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'});
  const n=value=>Number(value).toLocaleString('pt-BR');
  return `<strong>${s.finished?'Varredura concluída':'Varredura em andamento'}</strong>
    <small>Início em ${when} · Brasília</small>
    <span>${n(s.scanned)} registros · ${n(s.grouped)} obras · ${n(s.added)} novas sugestões</span>
    ${s.searches?`<progress aria-label="Consultas ao Cinemeta" value="${Number(s.processed)}" max="${Number(s.searches)}"></progress><small>Cinemeta · ${n(s.processed)} de ${n(s.searches)} consultas${s.errors?' · '+n(s.errors)+' sem resposta':''}</small>`:''}`;
}
export function manageConnections(root,{works,links,request,watchStates,reload,failed}){
  if(failed){root.textContent='Não foi possível carregar as conexões. Atualize a página.';return}
  const index=new Map(works.map(w=>[w.id,w]));
  const byId=id=>index.get(id);
  const $=s=>root.querySelector(s);
  const rows=links.filter(c=>byId(c.origin)?.published&&(!c.target||byId(c.target)?.published));
  const count=key=>rows.filter(c=>c.state===key).length;
  const groups=[...new Set(rows.map(c=>byId(c.origin).kind))].sort();
  if(!groups.includes(group))group='';
  root.innerHTML=`<h2>Conexões</h2><small>Revise as obras encontradas a partir do seu acervo. As sugestões ficam privadas até a aprovação.</small>
    <section class="cx-scan"><div role="status">Consultando a última varredura…</div>
      <small>O acervo público é revisado toda segunda às 3h de Brasília.</small><button type="button">Atualizar fila</button></section>
    <div class="cx-guide">${modeLabel('adaptacao')} Uma obra deu origem à outra.
    <br>${modeLabel('universo')} As obras pertencem à mesma franquia ou ambientação.
    <br>${modeLabel('dialogo')} Um tema, uma ideia ou uma referência aproxima as obras.</div>
    ${searchForm(works)}
    <div class="cx-tools"><select aria-label="Situação da conexão">${[['pending','Para revisar'],['approved','Vinculadas'],['dismissed','Dispensadas']].map(([key,title])=>`<option value="${key}" ${key===state?'selected':''}>${title} · ${count(key)}</option>`).join('')}</select>
    <select aria-label="Origem da conexão"><option value="">Todas as origens</option>${options(groups,group)}</select>
    <select aria-label="Filtrar por modalidade"><option value="">Todas as modalidades</option>${modeOptions(mode)}</select>
    <input type="search" aria-label="Buscar conexão" placeholder="Título, artista, diretor…" value="${esc(q)}"></div>
    <div class="cx-list"></div>`;
  const status=$('.cx-scan div');
  request('ug_scans?select=*&order=started.desc&limit=1').then(([s])=>{status.innerHTML=scanSummary(s)})
    .catch(()=>{status.textContent='Não foi possível consultar a varredura.'});
  $('.cx-scan button').onclick=()=>reload('Fila atualizada.');
  const [filter,kind,modality,search]=$('.cx-tools').children;
  const draw=()=>{
    const items=rows.filter(c=>{
      const w=byId(c.origin),d=byId(c.target)||c.candidate;
      return c.state===state&&(!mode||mode===c.modality)&&(!group||w.kind===group)&&norm([w.title,w.creator,d.title,d.creator,c.relation].join(' ')).includes(norm(q));
    }).sort((a,b)=>byId(a.origin).title.localeCompare(byId(b.origin).title,'pt-BR',{numeric:true})||String(a.candidate.creator).localeCompare(b.candidate.creator));
    $('.cx-list').innerHTML=items.map(c=>{
      const w=byId(c.origin),d=byId(c.target)||c.candidate;
      const image=c.imdb?poster(c.imdb):/^(https:\/\/|covers\/)/.test(d.cover)?d.cover:'';
      return `<details class="cx-row" data-id="${c.id}"><summary>
        ${image?`<img src="${esc(image)}" referrerpolicy="no-referrer" loading="lazy" alt="">`:`<span class="cx-art" aria-hidden="true">${esc(d.title.slice(0,1))}</span>`}
        <span><small>${modeLabel(c.modality)}${c.automatic?' · Varredura':''}</small>
        <small>${esc(w.kind)} · ${esc(w.title)} →</small><strong>${esc(d.title)}</strong>
        <small>${esc(d.kind)} · ${esc(d.creator)}${d.score?' · IMDb '+Number(d.score).toLocaleString('pt-BR')+'/10':''}</small>
        <small>${esc(c.relation)}</small></span></summary>
        <div class="cx-content"></div></details>`;
    }).join('')||'<p>Nenhuma conexão com esses filtros.</p>';
  };
  filter.onchange=()=>{state=filter.value;draw()};
  kind.onchange=()=>{group=kind.value;draw()};
  modality.onchange=()=>{mode=modality.value;draw()};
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
    const {origin,type,query,modality}=Object.fromEntries(new FormData(form)),key=++version;
    out.textContent='Buscando…';
    try{
      const code=query.trim().match(/^(?:https:\/\/(?:www\.)?imdb\.com\/title\/)?(tt\d{6,12})\/?$/)?.[1];
      const local=type==='local';
      const hits=local?localMatches(works,links,origin,query):code?[(await catalog('meta/'+type+'/'+code)).meta]:(await catalog('catalog/'+type+'/top/search='+encodeURIComponent(query.trim()))).metas;
      if(key!==version)return;
      out.replaceChildren();
      for(const hit of local?hits:(hits||[]).filter(x=>/^tt\d{6,12}$/.test(x?.id)).slice(0,8)){
        const button=document.createElement('button'),already=local?hit.already:links.some(c=>c.origin===origin&&c.imdb===hit.id);
        button.type='button';button.disabled=already;
        const details=local?[hit.kind,hit.title,hit.creator]:[hit.name,hit.releaseInfo];
        button.textContent=[...details,already?'Já na curadoria':'Enviar para revisão'].filter(Boolean).join(' · ');
        button.onclick=async()=>{
          button.disabled=true;
          try{
            const proposal={origin,modality,relation:'Obra relacionada'};
            if(local){
              const {id,title,creator,kind}=hit;
              proposal.target=id;proposal.candidate={title,creator,kind};
            }else{
              const {meta}=await catalog('meta/'+type+'/'+hit.id);
              if(key!==version)return;
              if(meta.imdb_id!==hit.id)throw Error();
              const score=Number(meta.imdbRating);
              proposal.imdb=hit.id;
              proposal.candidate={title:meta.name,creator:[meta.releaseInfo?.slice(0,4),...(meta.director||meta.writer||[]).slice(0,2)].filter(Boolean).join(' · '),kind:type==='movie'?'Filme':'Série',genres:[],description:'',score:score>0&&score<=10?score:null,date:new Date().toISOString().slice(0,10)};
            }
            await request('ug_connections','POST',proposal);
            q=proposal.candidate.title;state='pending';group=mode='';await reload('Sugestão salva para revisão.');
          }catch{button.disabled=false;button.textContent='Não foi possível incluir. Tentar novamente'}
        };
        out.append(button);
      }
      if(!out.childElementCount)out.textContent=local?'Nenhuma outra obra encontrada. Tente parte do título.':'Não encontrei resultados. Tente o título original ou o código do IMDb.';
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
        if(!data.relation.trim())throw Error('Relação obrigatória');
        if(c.state==='approved'){
          await request('ug_connections?id=eq.'+c.id+'&state=eq.approved','PATCH',{modality:data.modality,relation:data.relation.trim()});
          return await reload('Conexão atualizada.');
        }
        const payload={...c.candidate,...data,recommended:data.recommend==='yes',genres:[...new Set((data.genres||'').split(',').map(v=>v.trim()).filter(Boolean))]};
        await request('rpc/ug_approve_connection','POST',{proposal:c.id,review:payload});
        await reload(data.existing?'Ficha vinculada.':payload.recommended?'Ficha publicada em Na mira do Grifo.':'Ficha publicada e vinculada.');
      }
    }catch(err){
      msg.textContent=/existente|works_distinct/.test(err.message)?'Já existe uma ficha. Atualize a página e confira a versão.':'Não foi possível salvar. Confira os campos e tente novamente.';
      box.removeAttribute('aria-busy');
    }
  }
  root.onsubmit=e=>{if(e.target===form)return;e.preventDefault();save(e.target)};
  root.onclick=e=>{const b=e.target.closest('button[data-state]');if(b)save(b,b.dataset.state)};
}
