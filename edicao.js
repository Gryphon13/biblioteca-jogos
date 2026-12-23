// Os editores com estado próprio fornecem sua comparação. Formulários simples usam os valores atuais.
export const discard='Descartar as alterações não salvas?';
const editors=new Map();
export function protect(root,dirty){
  for(const el of editors.keys())if(!el.isConnected)editors.delete(el);
  editors.set(root,dirty);
  return ()=>editors.delete(root);
}
export function hasChanges(scope=document){
  for(const [el,dirty] of editors){
    if(!el.isConnected){editors.delete(el);continue}
    if(scope.contains(el)&&!el.closest('dialog:not([open]),[hidden]')&&dirty())return true;
  }
  return false;
}
export const mayLeave=scope=>!hasChanges(scope)||window.confirm(discard);
export function protectForm(form,extra=()=>form.note?.mark){
  const snapshot=()=>JSON.stringify([Array.from(form.querySelectorAll('input:not([type=search]),textarea,select'),el=>
    el.type==='checkbox'||el.type==='radio'?el.checked:el.type==='file'?Array.from(el.files,f=>[f.name,f.size,f.lastModified]):el.value),extra()]);
  let baseline=snapshot();
  protect(form,()=>baseline!==snapshot());
  return ()=>{baseline=snapshot()};
}
// A cópia só é consultada no editor autenticado, por conta e por texto.
export function localCopy(user,entry,report){
  const key='ug-edicao:'+user?.id+':'+entry;
  let warned=false;
  function access(fn){
    if(!user?.id)return;
    try{return fn()}catch{
      if(!warned)report?.('Não foi possível guardar a cópia neste aparelho. Salve antes de sair.');
      warned=true;
    }
  }
  const clear=()=>access(()=>localStorage.removeItem(key));
  return {
    clear,
    write:value=>access(()=>localStorage.setItem(key,JSON.stringify({value,time:Date.now()}))),
    recover(){
      const copy=access(()=>JSON.parse(localStorage.getItem(key)));
      if(!copy?.value)return;
      if(window.confirm('Recuperar a cópia não salva deste aparelho de '+new Date(copy.time).toLocaleString('pt-BR')+'? A versão do site só muda ao salvar.'))return copy.value;
    }
  };
}
export function guardEditors(){
  window.addEventListener('beforeunload',e=>{
    if(hasChanges()){e.preventDefault();e.returnValue=true}
  });
  // A navegação por fragmentos não dispara beforeunload.
  window.addEventListener('hashchange',e=>{
    if(!mayLeave()){
      e.stopImmediatePropagation();
      history.pushState(null,'',e.oldURL);
      return;
    }
    for(const d of document.querySelectorAll('dialog[open]')){
      if(d.matches('#ug-modal,#info,#editor-dialog,.mira-edit,.cp-kit'))d.close();
    }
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
