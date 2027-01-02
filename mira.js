import {trackDialog,protect} from './edicao.js?v=ug170';
import {handle,orderButton,shrink,appear} from './ordem.js?v=ios112';
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function selection(pool,saved,dismissed=[]){
  const available=new Map(pool.map(w=>[w.id,w])),list=[];
  function add({id,phrase,mark}){
    const work=available.get(id);
    if(!work||list.length>=5)return;
    available.delete(id);
    list.push({work,phrase:phrase??work.personal_note??'',mark:phrase==null?work.personal_mark??undefined:mark});
  }
  saved.forEach(add);
  dismissed.forEach(id=>available.delete(id));
  pool.filter(w=>w.personal_note?.trim()).forEach(add);
  pool.filter(w=>w.rating===5).forEach(add);
  return list;
}
export function marked(text,mark){
  const a=mark?.[0],b=mark?.[1];
  if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<=a||b>text.length)return esc(text);
  return esc(text.slice(0,a))+'<mark>'+esc(text.slice(a,b))+'</mark>'+esc(text.slice(b));
}
export function shelf(list,artwork,home,fixed,age=()=>""){
  if(!list.length)return '';
  return `<section class="mira" aria-label="Na mira do Grifo">
    ${home?`<header><h2>Na mira do Grifo</h2>${fixed?orderButton('mira'):''}<a href="#indica">Ver todas <span aria-hidden="true">→</span></a></header>`:''}
    <div class="mira-list" data-zone="mira">${list.map(({work:w,phrase,mark})=>`<div data-place="${esc(w.id)}">
      ${fixed?`<button type="button" data-mira-edit="${esc(w.id)}" aria-haspopup="dialog"
        aria-label="Editar frase e grifo de ${esc(w.title)}" title="Editar frase e grifo">
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">
          <path d="M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4"/>
        </svg></button>${handle(w.title,!fixed.has(w.id))}`:''}
      <button data-work="${esc(w.id)}">
      ${artwork(w)}<small>${esc(w.kind)}${w.volumes?' · '+w.volumes.length+' '+w.unit:''}</small><strong>${esc(w.title)}</strong>
      ${home&&fixed?.has(w.id)?age('mira',w.id):''}
      ${phrase?`<q>${marked(phrase,mark)}</q>`:''}</button></div>`).join('')}</div></section>`;
}
export const phraseFields=`<label>Comentário público e grifo (opcional)<textarea name="personal_note" maxlength="400" rows="3"></textarea></label>
  <div class="ug-actions"><button type="button" data-highlight>Grifar trecho selecionado</button>
    <button type="button" data-clear-mark>Limpar grifo</button></div>
  <p class="mira-preview" aria-label="Prévia da frase"></p>`;

export function bindPhrase(root,item,work,status){
  if(item.phrase==null&&work?.personal_mark){
    item.phrase=work.personal_note;item.mark=work.personal_mark;
  }
  const field=root.querySelector('textarea'),preview=root.querySelector('.mira-preview');
  const highlight=root.querySelector('[data-highlight]'),clear=root.querySelector('[data-clear-mark]');
  const update=()=>{
    preview.innerHTML=item.mark?marked(field.value,item.mark):'';
    clear.disabled=!item.mark;
    status.textContent='';
  };
  field.value=item.phrase??work?.personal_note??'';
  field.oninput=()=>{item.phrase=field.value;delete item.mark;update()};
  // No celular, a seleção pode sumir quando o botão recebe o foco.
  let range;
  const selected=()=>[field.selectionStart,field.selectionEnd];
  highlight.onpointerdown=()=>{range=selected()};
  highlight.onpointercancel=()=>{range=null};
  highlight.onclick=e=>{
    const [start,end]=e.detail&&range?range:selected();
    range=null;
    if(start===end){status.textContent='Primeiro selecione o trecho da frase.';return}
    item.mark=[start,end];item.phrase=field.value;update();
  };
  clear.onclick=()=>{delete item.mark;update()};
  update();
}

export function stars(value,title='Nota do Gryphon'){
  return `<fieldset class="ug-stars"><legend>${esc(title)}</legend>
      ${[1,2,3,4,5].map(n=>`<label><input type="radio" name="rating" aria-label="${n} de 5" value="${n}" ${value===n?'checked':''}><span aria-hidden="true">★</span></label>`).join('')}
      <button type="button" class="ug-direct" data-unrate>Limpar</button></fieldset>`;
}
export function editChoice(work,saved,save,replacements=[],{media=false,fromShelf=false,rateOnly=false,setupHighlight=null,age=null}={}){
  const item=saved?structuredClone(saved):{id:work.id};
  const dialog=document.createElement('dialog');
  const automatic=fromShelf&&!saved;
  const title=rateOnly?'Nota e comentário':fromShelf?'Editar frase e grifo':media?(saved?'Editar destaque':'Fixar na capa'):(saved?'Editar na Mira':'Fixar na Mira');
  dialog.className='account-dialog mira-edit';
  dialog.setAttribute('aria-labelledby','mira-edit-title');
  dialog.innerHTML=`<div class="dialog-head"><h2 id="mira-edit-title">${title}</h2>
    <button type="button" class="icon-button" aria-label="Fechar">×</button></div>
    <div class="ug-form"><strong>${esc(work.title)}</strong>
      ${work.personal_note!=null?'<small>O comentário e o grifo aparecem na ficha e na Mira.</small>':''}
      ${automatic?'<small>Esta indicação é automática. Ao salvar, você fixa apenas esta obra na próxima vaga da Mira.</small>':''}
      <fieldset class="mira-replace" hidden>
        <legend>As ${media?'quatro':'cinco'} vagas estão ocupadas. Qual indicação sai?</legend>
        <div data-options></div>
      </fieldset>
      ${media?'':stars(work.game?work.groupRating:work.rating,work.game?'Nota do jogo · todas as versões':work.volumes?'Nota da série':'Nota do Gryphon')}
      ${phraseFields}<small data-swap hidden></small><p role="status"></p>
      <div class="ug-actions"><button class="tool" data-save></button>
        <button class="ug-pin" data-cancel>Cancelar</button>
        ${saved?'<button class="ug-pin" data-unpin>Desafixar</button>':''}</div>
    </div>`;
  const status=dialog.querySelector('[role=status]');
  bindPhrase(dialog,item,work,status);
  if(!media){
    for(const radio of dialog.querySelectorAll('[name=rating]'))radio.onchange=()=>{item.rating=Number(radio.value)};
    dialog.querySelector('[data-unrate]').onclick=()=>{
      for(const radio of dialog.querySelectorAll('[name=rating]'))radio.checked=false;
      item.rating=null;
    };
  }
  const picker=dialog.querySelector('.mira-replace'),confirm=dialog.querySelector('[data-save]');
  const summary=dialog.querySelector('[data-swap]');
  let selected=null;
  function showOptions(options){
    selected=null;
    picker.hidden=!options.length;
    summary.hidden=true;
    confirm.disabled=!!options.length;
    confirm.textContent=rateOnly?'Salvar avaliação':options.length?'Confirmar troca':automatic?'Salvar e fixar':saved?'Salvar alterações':'Fixar na capa';
    picker.querySelector('[data-options]').innerHTML=options.map(({id,title,kind,cover},i)=>`
      <button type="button" aria-pressed="false" data-slot="${i}">
        <span aria-hidden="true">${cover}</span>
        <span><span class="mira-replace-meta"><small>${i+1} · ${esc(kind)}</small>${age?.(id)||''}</span><strong>${esc(title)}</strong></span>
        <span aria-hidden="true">✓</span>
      </button>`).join('');
    picker.onclick=e=>{
      const button=e.target.closest('[data-slot]');
      if(!button)return;
      selected=options[button.dataset.slot];
      for(const b of picker.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===button));
      summary.textContent=`“${work.title}” entra no lugar de “${selected.title}”.`;
      summary.hidden=false;
      confirm.disabled=false;
    };
  }
  showOptions(replacements);
  const highlight=setupHighlight?.(dialog,item);
  let busy=false;
  const original=JSON.stringify(item);
  protect(dialog,()=>!!highlight?.dirty()||selected!=null||JSON.stringify(item)!==original);
  const canLeave=()=>!busy;
  dialog.querySelector('.icon-button').onclick=dialog.querySelector('[data-cancel]').onclick=()=>{
    if(canLeave())dialog.close();
  };
  dialog.oncancel=e=>{if(!canLeave())e.preventDefault()};
  async function submit(next){
    if(busy||(!next&&!canLeave()))return;
    if(next&&(!dialog.querySelector('textarea').reportValidity()||highlight&&!highlight.valid()))return;
    busy=true;
    dialog.inert=true;
    status.textContent='Salvando…';
    try{
      const changes=next&&highlight?await highlight.prepare():next;
      const updated=await save(changes,selected?.id);
      if(updated){
        showOptions(updated);
        status.textContent=updated.length?'A seleção mudou. Escolha de novo qual indicação substituir.':'Uma vaga ficou livre. Confirme para fixar.';
        dialog.scrollTop=0;
        return;
      }
      if(selected){
        const old=picker.querySelector('[aria-pressed=true]');
        await shrink(old);
        const title=document.createElement('strong');
        title.textContent=work.title;
        old.replaceChildren(title);
        old.style.gridTemplateColumns='1fr';
        old.getAnimations().forEach(a=>a.cancel());
        await appear(old);
      }
      dialog.close();
    }catch{
      status.textContent='Não foi possível confirmar a alteração. Confira a conexão e tente de novo.';
    }finally{busy=false;dialog.inert=false}
  }
  confirm.onclick=()=>submit(item);
  if(saved)dialog.querySelector('[data-unpin]').onclick=()=>submit(null);
  dialog.onclose=()=>dialog.remove();
  document.body.append(dialog);
  dialog.showModal();trackDialog(dialog);
}

export function editor(root,pool,saved,save,age=()=>''){
  const list=structuredClone(saved);
  root.innerHTML=`<p>Escolha até cinco fichas públicas. As vagas livres mostram primeiro suas frases e depois as notas 5.</p>
    <div class="ug-form"><label>Buscar título<input type="search"></label><label>Obra<select></select></label>
    <button class="tool" data-add>Acrescentar</button><div data-list></div>
    <button class="tool" data-save>Salvar seleção pública</button><p role="status"></p></div>`;
  const get=s=>root.querySelector(s),input=get('input'),select=get('select'),status=get('[role=status]');
  const norm=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  function search(){
    select.replaceChildren();
    for(const w of pool)if(!list.some(v=>v.id===w.id)&&norm(w.title).includes(norm(input.value)))
      select.add(new Option(w.title+' · '+w.kind,w.id));
    get('[data-add]').disabled=!select.value||list.length>=5;
  }
  function render(){
    search();
    get('[data-list]').replaceChildren();
    list.forEach((item,i)=>{
      const w=pool.find(v=>v.id===item.id),el=document.createElement('fieldset');
      el.innerHTML=`<legend>${i+1}. ${esc(w?.title||'Ficha indisponível')}</legend>
        <div data-age>${age('mira',item.id)}</div>
        ${phraseFields}<div class="ug-actions" data-order><button>Subir</button><button>Descer</button><button>Retirar</button></div>`;
      bindPhrase(el,item,w,status);
      const [up,down,remove]=el.querySelectorAll('[data-order] button');
      up.disabled=i===0;down.disabled=i===list.length-1;
      up.onclick=()=>{list.splice(i-1,0,...list.splice(i,1));render()};
      down.onclick=()=>{list.splice(i+1,0,...list.splice(i,1));render()};
      remove.onclick=()=>{list.splice(i,1);render()};
      get('[data-list]').append(el);
    });
  }
  let baseline;
  protect(root,()=>JSON.stringify(list)!==baseline);
  input.oninput=search;
  get('[data-add]').onclick=()=>{list.push({id:select.value});input.value='';render()};
  get('[data-save]').onclick=async e=>{
    for(const field of root.querySelectorAll('textarea'))if(!field.reportValidity())return;
    const b=e.currentTarget;b.disabled=true;
    try{const value=structuredClone(list);await save(value);baseline=JSON.stringify(value);
      get('[data-list]').querySelectorAll('[data-age]').forEach((el,i)=>{el.innerHTML=age('mira',list[i].id)});
      status.textContent='Seleção salva.'}
    catch{status.textContent='Não foi possível salvar. Confira a conexão e a sessão.'}
    finally{b.disabled=false}
  };
  render();
  baseline=JSON.stringify(list);
}
