import {extraPost,openPost} from './extra-post.js?v=ug155';
import {updateDrafts} from './edicao-link.js?v=ug174';
import {shareButton,sharePublic,preferredLink} from './compartilhar.js?v=ug174';
import {plainProse,prose,extraSubtitle,extraPhotoName} from './publicacao/texto.js?v=ios138';
import {localCopy,protect} from './edicao.js?v=ug170';
import {prepareCover} from './capas.js?v=ios120';

const $=s=>document.querySelector(s);
const link=id=>'#extras/'+encodeURIComponent(id);
const date=row=>new Date(row.published_at).toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric'});
const image=jpeg=>'data:image/jpeg;base64,'+jpeg;

export function setupExtra({app,isAdmin,esc,modal,close,refresh}){
  let articles=[],loaded=false,failed=false,generation=0;
  const published=()=>articles.filter(r=>r.published_at);
  const featured=()=>published().find(r=>r.featured);
  const fieldList='id,title,body,alt,revision,published_at,updated_at,featured';
  const fallback=r=>'https://www.universogryphon.com.br/'+link(r.id);
  const sharing=r=>`<span data-extra-share="${esc(r.id)}">${shareButton(fallback(r),r.title,'Compartilhar','','extra')} <small role="status"></small></span>${isAdmin()?'<button type="button" class="tool" data-prepare-extra="'+esc(r.id)+'">Preparar divulgação</button>':''}`;
  async function latestPost(row){
    if(!await app.ensureSession()||!isAdmin())throw Error();
    const rows=await app.api('/rest/v1/ug_divulgacao?select=id&content->>extraId=eq.'+encodeURIComponent(row.id)+
      '&status=neq.archived&order=updated_at.desc,id.desc&limit=1',{cache:'no-store'});
    if(!Array.isArray(rows)||!isAdmin())throw Error();
    return rows[0]?.id;
  }
  document.addEventListener('click',async e=>{
    const button=e.target.closest('[data-prepare-extra]');
    if(!button||!isAdmin())return;
    const row=articles.find(r=>r.id===button.dataset.prepareExtra);
    if(!row)return;
    const body=plainProse(row.body),parts=[],selected=window.getSelection()?.toString().trim();
    if(selected&&body.includes(selected)&&selected.length<=550)parts.push(selected);
    let existing;
    button.disabled=true;
    try{existing=await latestPost(row)}
    catch{app.toast('Não consegui conferir as divulgações. Tente novamente.');return}
    finally{button.disabled=false}
    if(!button.isConnected||!isAdmin()||!articles.includes(row))return;
    modal('Preparar divulgação',`<div data-extra-choice hidden>
      <p>Já existe uma divulgação para “${esc(row.title)}”. Você pode abrir a mais recente ou criar outra.</p>
      <div class="ug-actions"><button type="button" class="primary-button" data-extra-open>Abrir a existente</button>
        <button type="button" class="tool" data-extra-new>Criar outra</button></div></div>
      <form class="ug-form extra-parts">
      <label>${esc(row.title)}<textarea readonly rows="10"></textarea></label>
      <small>Selecione de um a três trechos de até 550 caracteres cada.</small>
      <button type="button" class="tool">Usar trecho selecionado</button><ol></ol>
      <p role="status"></p><button type="submit" class="primary-button">Criar rascunho na Central</button></form>`);
    const form=$('.extra-parts'),field=form.querySelector('textarea'),list=form.querySelector('ol');
    const status=form.querySelector('[role=status]'),submit=form.querySelector('[type=submit]');
    field.value=body;
    const choice=$('[data-extra-choice]');
    const stop=protect(form,()=>choice.hidden&&parts.length>0);
    function choose(id){
      existing=id;choice.hidden=false;form.hidden=true;
      choice.querySelector('[data-extra-open]').focus();
    }
    choice.querySelector('[data-extra-open]').onclick=()=>{
      if(!isAdmin())return;
      stop();close();openPost(existing);
    };
    choice.querySelector('[data-extra-new]').onclick=()=>{
      choice.hidden=true;form.hidden=false;render();field.focus();
    };
    if(existing)choose(existing);
    $('#ug-modal').addEventListener('close',()=>{stop();form.remove()},{once:true});
    function render(){
      status.textContent='';submit.disabled=!parts.length;
      list.innerHTML=parts.map((p,i)=>`<li>${esc(p)} <button type="button" class="ug-link" data-remove="${i}">Retirar</button></li>`).join('');
    }
    render();
    list.onclick=e=>{if(e.target.hasAttribute('data-remove')){parts.splice(+e.target.dataset.remove,1);render()}};
    form.querySelector('.tool').onclick=()=>{
      const text=body.slice(field.selectionStart,field.selectionEnd).trim();
      if(parts.length>=3||!text||text.length>550||parts.includes(text)){
        status.textContent=parts.length>=3?'Retire um trecho para incluir outro.':'Escolha um trecho diferente de até 550 caracteres.';return;
      }
      parts.push(text);render();
    };
    form.onsubmit=async event=>{
      event.preventDefault();
      if(submit.disabled||form.hidden||!isAdmin())return;
      submit.disabled=true;
      try{
        const address=row.published_at?await preferredLink(fallback(row),'extra',Date.parse(row.updated_at)):'';
        const content=extraPost(row,body,parts,address),id='extra-'+crypto.randomUUID();
        // Outra aba pode ter criado uma divulgação durante a seleção dos trechos.
        const latest=await latestPost(row);
        if(!form.isConnected||!isAdmin())return;
        if(latest&&latest!==existing){choose(latest);return}
        await app.api('/rest/v1/ug_divulgacao',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({id,content})});
        if(!form.isConnected||!isAdmin())return;
        stop();close();openPost(id);
      }catch{submit.disabled=false;status.textContent='Não consegui criar o rascunho. Confira a versão publicada e tente novamente.'}
    };
  });
  async function checkPreview(row,box){
    const path='/extra/'+encodeURIComponent(row.id)+'/';
    const ready=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(3000)}).then(async r=>r.ok&&(await r.text()).includes('<meta name="ug-version" content="'+Date.parse(row.updated_at)+'">')).catch(()=>false);
    box.querySelector('small').textContent=ready?'':'prévia em preparação';
    return ready?'https://www.universogryphon.com.br'+path:fallback(row);
  }
  document.addEventListener('click',async e=>{
    const button=e.target.closest('[data-extra-share] button');
    if(!button)return;
    const box=button.closest('[data-extra-share]'),r=published().find(r=>r.id===box.dataset.extraShare);
    if(!r)return;
    const selection=window.getSelection()?.toString().trim()||'';
    button.disabled=true;
    try{
      const url=await checkPreview(r,box);
      if(!box.isConnected||!published().includes(r))return;
      const text=plainProse(r.body);
      await sharePublic(url,r.title,isAdmin()&&text.includes(selection)?selection:'','extra',isAdmin()?text.split(/\n+/).filter(Boolean):[],url===fallback(r)?undefined:Date.parse(r.updated_at));
    }finally{button.disabled=false}
  });
  async function read(query,owner=false){
    const result=await app.api('/rest/v1/ug_extra?select='+query,{access:owner,cache:'no-store'});
    if(!Array.isArray(result))throw Error();
    return result;
  }
  async function photo(row,owner=false){
    const [r]=await read('jpeg&id=eq.'+encodeURIComponent(row.id)+'&revision=eq.'+row.revision,owner);
    if(!r)throw Error();
    return r.jpeg;
  }
  async function load(){
    const seq=++generation,owner=isAdmin(),rows=[];
    if(!owner)articles=published();
    try{
      for(;;){
        const page=await read(fieldList+'&order=published_at.desc.nullslast,updated_at.desc,id&limit=100&offset='+rows.length,owner);
        rows.push(...page);
        if(page.length<100)break;
      }
      if(seq!==generation||isAdmin()!==owner)return;
      articles=rows.filter(r=>owner||r.published_at);
      failed=false;
    }catch{
      if(seq!==generation)return;
      failed=true;
    }
    loaded=true;draw();refresh();
  }
  async function save(row,action,fields={}){
    if(!isAdmin()||!await app.ensureSession()||!isAdmin())throw Error();
    const id=await app.api('/rest/v1/rpc/ug_extra_edit',{method:'POST',cache:'no-store',
      body:JSON.stringify({action,item:row?.id??null,expected:row?.revision??null,fields})});
    if(!id||!isAdmin())throw Error();
  }
  function illustrate(box,row){
    const img=box.querySelector('img');
    if(!img)return;
    photo(row).then(jpeg=>{if(img.isConnected&&jpeg)img.src=image(jpeg)}).catch(()=>{img.hidden=true});
  }
  function front(){
    const box=$('#extra-front'),row=featured();
    if(!box)return;
    const show=location.hash==='#inicio'||!location.hash;
    box.hidden=!show||!row;
    if(box.hidden){box.replaceChildren();delete box.dataset.key;return}
    const key=row.id+'-'+row.revision;
    if(box.dataset.key===key)return;
    box.dataset.key=key;
    box.innerHTML=`<a class="extra-call" href="${link(row.id)}"><img alt="${esc(row.alt)}">
      <div><span class="ug-overline">Grifo Extra</span><h2>${esc(row.title)}</h2>
      <p>${esc(extraSubtitle(row.body))}</p><strong>Ler o texto →</strong></div></a>`;
    const img=box.querySelector('img');
    // Enquanto a prévia é gerada, a foto original continua disponível.
    img.addEventListener('error',()=>{
      if(img.isConnected)illustrate(box,row);
    },{once:true});
    img.src='/extra/'+encodeURIComponent(row.id)+'/'+extraPhotoName(row);
  }
  function archive(){
    const root=$('#universe');
    const id=location.hash.split('/')[1];
    const row=published().find(r=>r.id===id);
    const top='<h1>Grifo Extra</h1>';
    if(!loaded){root.innerHTML=top+'<p role="status">Carregando…</p>';return}
    if(row){
      root.innerHTML=`<article class="extra-reader" data-public-extra="${esc(row.id)}"><a class="ug-link" href="#extras">‹ Grifo Extra</a>
        <h1>${esc(row.title)}</h1><p>Fábio Souza · ${date(row)}</p>${sharing(row)}<img alt="${esc(row.alt)}">
        <div class="extra-prose">${prose(row.body)}</div></article>`;
      document.dispatchEvent(new Event('ug-public-page'));
      illustrate(root,row);checkPreview(row,root.querySelector('[data-extra-share]'));
      return;
    }
    root.innerHTML=top+(failed?'<p role="status">Não foi possível atualizar o arquivo.</p>':id?'<p>Texto indisponível.</p>':'')+
      (published().map(r=>`<a class="extra-row" href="${link(r.id)}"><strong>${esc(r.title)}</strong><small>${date(r)}</small></a>`).join('')||
      (failed?'':'<p>Ainda não há textos publicados.</p>'));
  }
  async function edit(row){
    const account=app.user();
    let jpeg=row?await photo(row,true):null;
    if(!isAdmin()||account.id!==app.user()?.id||!$('#cr-extra')&&!$('#ug-studio'))return;
    const live=!!row?.published_at;
    const copy=localCopy(account,'extra:'+(row?.id||'novo'),app.toast,row?.revision);
    modal(live?'Editar Grifo Extra':'Grifo Extra · Rascunho privado',`
      <form class="ug-form extra-form">
        <label>Título<input name="title" maxlength="180" required></label>
        <label>Texto<textarea name="body" rows="10" maxlength="50000" lang="pt-BR" spellcheck="true"></textarea></label>
        <label>Imagem<input type="file" name="photo" accept="image/jpeg,image/png,image/webp,image/heic,image/heif"></label>
        <img hidden alt="Imagem escolhida">
        <label>Descrição da imagem<input name="alt" maxlength="300"></label>
        <p role="status"></p><button class="primary-button" type="submit">${live?'Atualizar texto publicado':'Salvar rascunho'}</button>
      </form>`);
    const form=$('.extra-form'),f=form.elements,preview=form.querySelector('img'),status=form.querySelector('[role=status]');
    const button=form.querySelector('button[type=submit]');
    const show=()=>{preview.hidden=!jpeg;if(jpeg)preview.src=image(jpeg);else preview.removeAttribute('src')};
    const fields=['title','body','alt'];
    for(const k of fields)f.namedItem(k).value=row?.[k]||'';
    function values(){return {title:f.namedItem('title').value,body:f.body.value,alt:f.alt.value,jpeg}}
    const initial=values();
    let processing=false;
    const dirty=()=>processing||jpeg!==initial.jpeg||fields.some(k=>f.namedItem(k).value!==initial[k]);
    const stop=protect(form,dirty);
    const stash=()=>{if(dirty())copy.write(values());else copy.clear()};
    const recovered=copy.recover();
    if(recovered){
      for(const k of fields)f.namedItem(k).value=recovered[k]||'';
      jpeg=recovered.jpeg;
    }
    show();
    form.oninput=e=>{if(e.target!==f.photo)stash()};
    f.photo.onchange=async()=>{
      const file=f.photo.files[0];
      if(!file)return;
      f.photo.disabled=button.disabled=processing=true;
      status.textContent='Ajustando a imagem…';
      try{
        const {blob}=await prepareCover(file,false);
        if(blob.size>900000)throw Error();
        const value=await new Promise((resolve,reject)=>{
          const reader=new FileReader();
          reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(blob);
        });
        if(!form.isConnected||!$('#ug-modal').open)return;
        jpeg=value;show();stash();status.textContent='';
      }catch{status.textContent='Não consegui preparar a foto. Tente uma imagem menor em JPG ou PNG.'}
      finally{f.photo.disabled=button.disabled=processing=false}
    };
    $('#ug-modal').addEventListener('close',()=>{stop();form.remove()},{once:true});
    form.onsubmit=async e=>{
      e.preventDefault();
      if(button.disabled)return;
      const data=values();
      if(!data.title.trim()){status.textContent='Dê um título ao texto.';return}
      if(live&&(!data.body.trim()||!jpeg)){status.textContent='Inclua o texto e uma imagem.';return}
      if(live&&!confirm('Atualizar o texto publicado? O histórico do repositório público pode manter as versões anteriores.'))return;
      button.disabled=true;status.textContent='Salvando…';
      try{
        await save(row,live?'edit':'draft',data);
        if(JSON.stringify(data)!==JSON.stringify(values())){status.textContent='Salvei a versão anterior. Reabra para recuperar suas alterações locais.';return}
        stop();copy.clear();close();app.toast(live?'Texto atualizado':'Rascunho privado salvo');await load();
        $('#ug-studio')?.dispatchEvent(new Event('source-saved'));
      }catch{button.disabled=false;status.textContent='Não consegui salvar. Confira a conexão e reabra a versão mais recente.'}
    };
  }
  function panel(box=$('#cr-extra'),only=''){
    if(!box||!isAdmin())return;
    const button=(action,title)=>`<button class="tool" type="button" data-action="${action}">${title}</button>`;
    box.innerHTML=`<div class="ug-actions">${button('new','+ Novo texto')}<a class="ug-link" href="#extras">Ver arquivo →</a></div>
      <p>Os rascunhos ficam só para você. Publicar inclui o texto no arquivo. Depois você pode destacá-lo na capa.</p>
      <p role="status">${failed?'Não foi possível atualizar os textos.':loaded?'':'Carregando…'}</p>`+
      articles.filter(r=>!only||r.id===only).sort((a,b)=>Number(!!a.published_at)-Number(!!b.published_at)).map(r=>
      `<article class="extra-row" data-id="${esc(r.id)}"><strong>${esc(r.title)}</strong>
        <small>${r.published_at?(r.featured?'Na capa · ':'Publicado · ')+date(r):'Rascunho privado'}</small>
        <div class="ug-actions">${button('edit','Editar')}${!r.published_at?button('publish','Publicar')+button('delete','Excluir')+(r.body.trim()?'<button class="tool" data-prepare-extra="'+esc(r.id)+'">Preparar divulgação</button>':''):
          button(r.featured?'remove':'feature',r.featured?'Retirar da capa':'Destacar na capa')+button('unpublish','Voltar para rascunho')+sharing(r)}</div></article>`).join('');
    box.onclick=async e=>{
      const b=e.target.closest('button[data-action]');
      if(!b||!isAdmin())return;
      const action=b.dataset.action,r=articles.find(a=>a.id===b.closest('article')?.dataset.id);
      const status=box.querySelector('[role=status]');
      b.disabled=true;
      try{
        if(action==='new'||action==='edit')return await edit(r);
        if(action==='publish'){
          if(!r.body.trim()||!await photo(r,true)){status.textContent='Inclua o texto e uma imagem antes de publicar.';return}
          if(!confirm('Publicar “'+r.title+'” no arquivo e na busca do site? O repositório é público. O histórico pode guardar uma cópia da página e da imagem mesmo depois de despublicar.'))return;
        }
        if(action==='feature'&&featured()&&!confirm('Substituir “'+featured().title+'” na capa? O texto continuará no arquivo.'))return;
        const deletedCopy=action==='delete'?localCopy(app.user(),'extra:'+r.id,app.toast):null;
        deletedCopy?.capture();
        if(action==='delete'&&!confirm('Excluir definitivamente o rascunho “'+r.title+'” e a cópia neste aparelho?'))return;
        if(action==='unpublish'&&!confirm('Voltar “'+r.title+'” para rascunho e retirar da capa, da busca e do arquivo público?'))return;
        await save(r,action);
        deletedCopy?.clear();
        await load();
        if(only)$('#ug-studio')?.dispatchEvent(new Event('source-saved'));
        if(action==='publish'){
          const entry=featured()?.id===r.id?featured():published().find(x=>x.id===r.id);
          const share=box.querySelector('[data-extra-share="'+r.id+'"]');
          if(entry&&share)checkPreview(entry,share);
        }
        app.toast(({unpublish:'Texto de volta aos rascunhos',delete:'Rascunho excluído',publish:'Texto publicado',feature:'Destaque na capa',remove:'Texto mantido no arquivo'})[action]);
        if(!only&&['publish','unpublish'].includes(action)){
          await updateDrafts(app,'extraId',r,action==='publish').catch(()=>app.toast('Extra atualizado. Confira o link na legenda da Central.'));
        }
      }catch{status.textContent='Não foi possível concluir. Atualize a página e tente novamente.'}
      finally{b.disabled=false}
    };
  }
  function draw(){
    front();panel();
    if(/^#extras(?:\/|$)/.test(location.hash))archive();
  }
  async function open(id){
    const row=articles.find(x=>x.id===id);
    if(!row||!isAdmin())throw Error();
    await edit(row);
  }
  function preview(target,row){
    target.innerHTML=`<article class="extra-reader"><h2>${esc(row.title)}</h2>${row.jpeg?`<img alt="" src="${image(row.jpeg)}">`: ''}<div class="extra-prose">${prose(row.body)}</div></article>`;
  }
  return {load,front,panel,archive,published,open,preview};
}
