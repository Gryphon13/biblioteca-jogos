import {areas} from './editorial.js?v=ios41';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const states={active:'Ativo',watch:'Em observação',paused:'Pausado',archived:'Arquivado'};
const colors={active:'mint',watch:'amber',paused:'muted',archived:'muted'};
const priority={'1':'Alta','0':'Normal','-1':'Baixa'};
const languages={pt:'Português',other:'Outro idioma'};
const levels={'1':'Alta · Conteúdo único','0':'Normal · Referência','-1':'Baixa · Nicho'};
export function videoIds(value){
  const ids=new Set();
  for(const input of value.trim().split(/\s+/).filter(Boolean)){
    let id=input;
    if(!/^[\w-]{11}$/.test(id)){
      try{
        const u=new URL(input);
        id=u.hostname==='youtu.be'?u.pathname.slice(1):
          ['www.youtube.com','youtube.com','m.youtube.com','music.youtube.com'].includes(u.hostname)?
          (u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/(?:live|shorts|embed)\/([\w-]{11})\/?$/)?.[1]):null;
      }catch{id=null}
    }
    if(!id||!/^[-\w]{11}$/.test(id))throw Error('Confira os links. Use um vídeo do YouTube por linha.');
    ids.add(id);
  }
  if(ids.size>100)throw Error('Use até 100 vídeos por canal.');
  return [...ids];
}
const options=(pairs,current)=>Object.entries(pairs).map(([id,n])=>`<option value="${esc(id)}" ${String(current)===id?'selected':''}>${esc(n)}</option>`).join('');
const names=values=>Object.fromEntries(values.map(n=>[n,n]));
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
let report={},failures=[],recoveries=[];
export function channelReport(data){
  if(!data.channels)return;
  report=data.channels;
  failures=data.checks?.video?.failed||[];
  recoveries=data.checks?.video?.recovered||[];
  document.getElementById('cr-sources')?.redraw?.();
}
export function channelPath(input){
  let s=input.trim();
  if(/^UC[\w-]{22}$/.test(s))return 'channel/'+s;
  if(!s.startsWith('@')){
    const u=new URL(/^https?:/i.test(s)?s:'https://'+s);
    if(!['youtube.com','www.youtube.com','m.youtube.com'].includes(u.hostname)||u.username||u.password)throw Error();
    s=decodeURIComponent(u.pathname.slice(1));
  }
  s=s.replace(/\/(videos|shorts|streams|featured|playlists|about|community)?\/?$/,'');
  if(!/^(@[\p{L}\p{M}\d._-]{1,80}|channel\/UC[\w-]{22}|(?:user|c)\/[\w.-]{1,80})$/u.test(s))throw Error();
  return s;
}
function last(c){
  const when=c.latest||report[c.name]?.latest;
  if(!when)return c.state==='active'?'Sem publicação registrada':'Coleta desativada';
  const date=new Date(when).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'});
  return 'Último vídeo · '+date+(Date.now()-Date.parse(when)>120*86400000?' · Há mais de 120 dias':'');
}
export async function manageChannels(root,app){
  let list=[],draft=null;
  const auth=async()=>{
    if(!app.owner()||!await app.ensureSession()||!app.owner())throw Error('Sessão encerrada.');
  };
  root.innerHTML=`<h2>Fontes e canais</h2><small id="vc-total">Carregando canais…</small>
    <details class="vc-add"><summary>Adicionar canal</summary>
    <form id="vc-find"><label>Endereço do YouTube ou @ do canal<input required name="address" autocapitalize="off" autocomplete="off" placeholder="youtube.com/@canal"></label><button>Conferir canal</button></form><div id="vc-new"></div></details>
    <div class="vc-filters"><input type="search" aria-label="Buscar canal" placeholder="Buscar canal">
    <select aria-label="Situação"><option value="">Todas as situações</option>${options(states,'')}</select>
    <select aria-label="Categoria"><option value="">Todas as categorias</option>${options(names(Object.keys(areas)),'')}</select></div>
    <small>Em português, a prioridade é sempre alta. Nos demais idiomas, você pode destacar um canal ou um vídeo que ofereça algo único.</small>
    <small>Em observação, o canal fica só aqui. Ative para incluí-lo na próxima coleta. Os Shorts têm um filtro próprio.</small>
    <p class="vc-message" role="status"></p><div id="vc-list"></div>`;
  const $=s=>root.querySelector(s),msg=$('.vc-message'),output=$('#vc-list');
  const [search,status,area]=$('.vc-filters').children;
  const topics=c=>options({'':'Geral',...names(areas[c.area]||[])},c.topic);
  function editor(c,add=false){
    return `<form class="vc-edit" data-id="${esc(c.channel)}">
     ${add?'<label>Nome no site<input name="name" required maxlength="84" value="'+esc(c.name)+'"></label>':''}
     <a href="https://www.youtube.com/channel/${esc(c.channel)}/videos" target="_blank" rel="noopener">Conferir no YouTube ↗</a>
     ${add?'':'<button type="button" data-latest>Consultar última publicação</button>'}
     <label>Situação<select name="state">${options(states,c.state)}</select></label>
     <label>Idioma principal<select name="language">${options(languages,c.language)}</select></label>
     <label>Prioridade<select name="priority" ${c.language==='pt'?'disabled':''}>${options(c.language==='pt'?priority:levels,c.priority)}</select></label>
     <label class="vc-exceptions" ${c.language==='pt'?'hidden':''}>Vídeos com prioridade alta
       <textarea rows="3" name="exceptions" autocapitalize="off" spellcheck="false" placeholder="Um link do YouTube por linha">${(c.priority_videos||[]).map(id=>'https://youtu.be/'+esc(id)).join('\n')}</textarea>
       <small>Vale para vídeos deste canal já coletados pelo site. Apague o link para voltar à prioridade do canal.</small>
     </label>
     <label>Categoria<select name="area">${options(names(Object.keys(areas)),c.area)}</select></label>
     <label>Subcategoria<select name="topic">${topics(c)}</select></label>
     <label class="vc-check"><input type="checkbox" name="shorts" ${c.shorts?'checked':''}>Incluir Shorts</label>
     <label class="vc-check"><input type="checkbox" name="lives" ${c.lives?'checked':''}>Incluir lives</label>
     <button>${add?'Adicionar':'Salvar alterações'}</button></form>`;
  }
  function draw(){
    if(!root.isConnected||!app.owner())return;
    const visible=list.filter(c=>(!status.value||status.value===c.state)&&(!area.value||area.value===c.area)&&norm([c.name,c.topic,languages[c.language],priority[c.priority]].join(' ')).includes(norm(search.value.trim())));
    $('#vc-total').textContent=list.filter(c=>c.state==='active').length+' ativos · '+list.length+' cadastrados · '+visible.length+' nesta lista';
    output.innerHTML=visible.map(c=>`<details class="vc-row" data-id="${esc(c.channel)}"><summary>
      <span><strong>${esc(c.name)}</strong><small>${esc([c.area,c.topic,languages[c.language]].filter(Boolean).join(' · '))} · Prioridade ${priority[c.priority].toLowerCase()}</small>
      <small>${esc(last(c))}${failures.includes(c.name)?' · Falha na coleta':recoveries.includes(c.name)?' · Recuperado':''}</small></span>
      <b class="cr-${colors[c.state]}">${states[c.state]}</b></summary></details>`).join('')||'<p class="cr-empty">Nenhum canal com esses filtros.</p>';
  }
  root.redraw=()=>{if(!output.querySelector('details[open]'))draw()};
  root.addEventListener('toggle',e=>{
    const el=e.target;
    if(el.matches('.vc-row[open]')&&!el.querySelector('form'))el.insertAdjacentHTML('beforeend',editor(list.find(c=>c.channel===el.dataset.id)));
  },true);
  search.oninput=status.onchange=area.onchange=draw;
  root.onchange=e=>{
    const field=e.target,form=field.form;
    if(field.name==='area')form.elements.topic.innerHTML=topics({area:field.value});
    if(field.name==='language'){
      const pt=field.value==='pt',select=form.elements.priority;
      if(pt)select.dataset.previous=select.value;
      select.disabled=pt;
      select.innerHTML=options(pt?priority:levels,pt?1:(select.dataset.previous||0));
      form.querySelector('.vc-exceptions').hidden=pt;
    }
  };
  root.onclick=async e=>{
    const b=e.target.closest('[data-latest]');
    if(!b)return;
    b.disabled=true;b.textContent='Consultando…';
    try{
      await auth();
      const channel=b.form.dataset.id;
      const info=await app.api('/functions/v1/ug-channel',{method:'POST',body:JSON.stringify({path:'channel/'+channel})});
      if(info.channel!==channel||!info.latest)throw Error();
      const c=list.find(row=>row.channel===channel);
      c.latest=info.latest;
      b.textContent=last({latest:info.latest});
    }catch{b.textContent='Sem data disponível · Tentar de novo'}
    finally{b.disabled=false}
  };
  root.onsubmit=async e=>{
    e.preventDefault();
    const form=e.target,b=form.querySelector('button:not([type=button])'),data=Object.fromEntries(new FormData(form));
    const feedback=form.closest('.vc-add')||form;
    let note=feedback.querySelector('[role=status]');
    if(!note){note=document.createElement('small');note.setAttribute('role','status');feedback.append(note)}
    b.disabled=true;note.textContent='Aguarde…';msg.textContent='';
    try{
      await auth();
      if(form.id==='vc-find'){
        $('#vc-new').replaceChildren();draft=null;
        let path;
        try{path=channelPath(data.address)}catch{throw Error('Use o endereço do canal no YouTube ou @nome.')}
        const info=await app.api('/functions/v1/ug-channel',{method:'POST',body:JSON.stringify({path})});
        const found=list.find(c=>c.channel===info.channel);
        if(found)throw Error('Já cadastrado como '+found.name+' · '+states[found.state]);
        draft={...info,state:'watch',area:'Games',topic:'',language:'pt',priority:1,shorts:true,lives:true};
        $('#vc-new').innerHTML='<small>'+esc(last(draft))+'</small>'+editor(draft,true);
        note.textContent='';return;
      }
      const channel=form.dataset.id,add=!!form.elements.namedItem('name');
      const c=add?draft:list.find(x=>x.channel===channel);
      if(!c||c.channel!==channel)throw Error('Confira o canal novamente.');
      const changes={state:data.state,area:data.area,topic:data.topic,language:data.language,priority:data.language==='pt'?1:Number(data.priority),priority_videos:videoIds(data.exceptions),shorts:!!data.shorts,lives:!!data.lives};
      if(add){
        changes.name=data.name.trim();changes.channel=channel;
        if(!changes.name||list.some(x=>norm(x.name)===norm(changes.name)))throw Error('Escolha um nome único.');
      }
      const saved=await app.api('/rest/v1/ug_channels'+(add?'':'?channel=eq.'+channel),{method:add?'POST':'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(changes)});
      if(!saved?.length)throw Error('Não foi possível salvar.');
      if(add){list.push({...saved[0],latest:c.latest});$('#vc-new').replaceChildren();$('#vc-find').reset();$('.vc-add').open=false;draft=null}
      else Object.assign(c,saved[0]);
      note.textContent='';msg.textContent=saved[0].name+' · '+states[saved[0].state]+'. Preferências salvas.';
      draw();window.dispatchEvent(new Event('ug-channels'));
      app.toast(msg.textContent);
    }catch(err){note.textContent=err.message||'Não foi possível concluir.'}
    finally{b.disabled=false}
  };
  try{
    await auth();list=await app.api('/rest/v1/ug_channels?select=*&order=name');
    list.sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));draw();
  }catch{$('#vc-total').textContent='Não foi possível carregar os canais. Confira sua sessão.'}
}
