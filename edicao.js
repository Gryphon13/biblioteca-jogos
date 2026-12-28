// Os editores com estado próprio fornecem sua comparação. Formulários simples usam os valores atuais.
export const discard='Descartar as alterações não salvas?';
const editors=new Map();
export function protect(root,dirty){
  for(const el of editors.keys())if(!el.isConnected)editors.delete(el);
  editors.set(root,dirty);
  return ()=>editors.delete(root);
}
export function hasChanges(scope=document,destination){
  for(const [el,dirty] of editors){
    if(!el.isConnected){editors.delete(el);continue}
    if(scope.contains(el)&&!el.closest('dialog:not([open]),[hidden]')&&dirty(destination))return true;
  }
  return false;
}
export const mayLeave=(scope,destination)=>!hasChanges(scope,destination)||window.confirm(discard);
export function protectForm(form,extra=()=>form.note?.mark){
  const snapshot=()=>JSON.stringify([Array.from(form.querySelectorAll('input:not([type=search]),textarea,select'),el=>
    el.type==='checkbox'||el.type==='radio'?el.checked:el.type==='file'?Array.from(el.files,f=>[f.name,f.size,f.lastModified]):el.value),extra()]);
  let baseline=snapshot();
  protect(form,()=>baseline!==snapshot());
  return ()=>{baseline=snapshot()};
}
// A cópia só é consultada no editor autenticado, por conta e por texto.
export function localCopy(user,entry,report,revision=null){
  const key='ug-edicao:'+user?.id+':'+entry;
  let warned=false, draftId;
  function access(fn){
    if(!user?.id)return;
    try{return fn()}catch{
      if(!warned)report?.('Não foi possível guardar a cópia neste aparelho. Salve antes de sair.');
      warned=true;
    }
  }
  const thisId=()=>entry.endsWith(':novo')?(draftId??=crypto.randomUUID()):undefined;
  const clear=()=>access(()=>localStorage.removeItem(key));
  return {
    clear,
    get draftId(){return draftId??=crypto.randomUUID()},
    write:value=>access(()=>localStorage.setItem(key,JSON.stringify({value,time:Date.now(),revision,draftId:thisId()}))),
    recover(){
      const copy=access(()=>JSON.parse(localStorage.getItem(key)));
      if(!copy?.value)return;
      const stale=revision!=null&&copy.revision!==revision;
      const warning=stale?'A versão do site mudou ou a cópia não tem revisão. Recuperar pode substituir texto mais novo no editor. ':'';
      if(window.confirm(warning+'Recuperar a cópia não salva deste aparelho de '+new Date(copy.time).toLocaleString('pt-BR')+'? A versão do site só muda ao salvar.')){
        if(/^[a-f0-9-]{36}$/.test(copy.draftId))draftId=copy.draftId;
        return copy.value;
      }
    }
  };
}
// Uma entrada com o mesmo endereço mantém filtros, posição e links #obra/ intactos.
let layer;
const isOpen=el=>el.isConnected&&(el.open||el.getAttribute('aria-expanded')==='true');
export function trackDialog(dialog){
  if(!layer){
    layer={url:location.href,top:scrollY,left:scrollX,stack:[],state:history.state};
    history.pushState({...layer.state,ugDialog:true},'',layer.url);
  }
  if(layer.stack.includes(dialog))return;
  layer.stack.push(dialog);
  dialog.addEventListener('close',()=>{
    if(!layer||isOpen(dialog)||!layer.stack.includes(dialog))return;
    // Vários diálogos podem fechar na mesma ação. Só o último consome a entrada.
    layer.stack=layer.stack.filter(d=>d!==dialog&&d.isConnected);
    if(!layer.stack.length&&history.state?.ugDialog&&layer.url===location.href)history.back();
  },{once:true});
}
function requestExit(dialog){
  if(dialog.matches('button[aria-expanded]'))dialog.click();
  else if(dialog.requestClose)dialog.requestClose();
  else if(dialog.dispatchEvent(new Event('cancel',{cancelable:true})))dialog.close();
}
function backDialog(){
  if(!layer||location.href!==layer.url||history.state?.ugDialog)return;
  const current=layer;
  const dialog=current.stack.filter(isOpen).at(-1);
  if(dialog)requestExit(dialog);
  if(current.stack.some(isOpen)){
    history.pushState({...current.state,ugDialog:true},'',current.url);
    return;
  }
  layer=null;
  if(location.hash.startsWith('#obra/')){
    const page=document.documentElement.dataset.section;
    if(page)history.replaceState(current.state,'','#'+(page==='biblioteca'?'games-biblioteca':page));
  }
  const url=location.href;
  requestAnimationFrame(()=>{if(!layer&&location.href===url)scrollTo({top:current.top,left:current.left,behavior:'instant'})});
}
export function guardEditors(){
  // A entrada sobrevive à recarga ou ao Avançar, mas a janela pode não existir mais.
  function clearOrphanDialog(){
    if(layer||!history.state?.ugDialog)return;
    const state={...history.state};
    delete state.ugDialog;
    history.replaceState(state,'');
  }
  clearOrphanDialog();
  // O navegador pode restaurar a rolagem do destino entre popstate e hashchange.
  let previous;
  window.addEventListener('popstate',()=>{
    clearOrphanDialog();
    previous={top:scrollY,left:scrollX,to:location.href};
    backDialog();
  });
  window.addEventListener('beforeunload',e=>{
    if(hasChanges()){e.preventDefault();e.returnValue=true}
  });
  // A navegação por fragmentos não dispara beforeunload.
  window.addEventListener('hashchange',e=>{
    const position=previous;
    previous=null;
    if(!mayLeave(document,new URL(e.newURL).hash)){
      e.stopImmediatePropagation();
      history.pushState(layer?{...layer.state,ugDialog:true}:null,'',e.oldURL);
      if(position?.to===e.newURL)requestAnimationFrame(()=>{
        if(location.href===e.oldURL)scrollTo({top:position.top,left:position.left,behavior:'instant'});
      });
      return;
    }
    layer=null;
    for(const d of document.querySelectorAll('dialog[open]')){
      if(d.matches('#ug-search,#ug-modal,#info,#editor-dialog,.mira-edit,.cp-kit,.ug-selection'))d.close();
    }
  },true);
  // Sem ativação recente, o navegador pode emitir um cancel não cancelável para Esc.
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||e.defaultPrevented||e.isComposing)return;
    const dialog=document.activeElement?.closest('dialog[open]')||layer?.stack.filter(isOpen).at(-1);
    if(!dialog?.matches('#ug-modal,#editor-dialog,.mira-edit')||!hasChanges(dialog))return;
    e.preventDefault();e.stopImmediatePropagation();
    if(!e.repeat)requestExit(dialog);
  },true);
  document.addEventListener('cancel',e=>{
    if(e.target.matches('#ug-modal,#editor-dialog,.mira-edit')&&!mayLeave(e.target)){
      e.preventDefault();e.stopImmediatePropagation();
    }
  },true);
  document.addEventListener('click',e=>{
    const button=e.target.closest('button');
    const dialog=button?.closest('dialog');
    if(!dialog)return;
    if(button.matches('[data-back]')&&!dialog.requestClose&&dialog.id==='editor-dialog'&&!mayLeave(dialog)){e.preventDefault();e.stopImmediatePropagation();return}
    if(dialog.id==='ug-modal'&&button.matches('[data-back],[aria-label="Fechar"]')||
       dialog.id==='editor-dialog'&&button.matches('#cancel-editor,#close-editor,#duplicate-button')||
       dialog.matches('.mira-edit')&&button.matches('.icon-button,[data-cancel],[data-unpin]')){
      if(!mayLeave(dialog)){e.preventDefault();e.stopImmediatePropagation()}
    }
  },true);
}
