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
  const base='ug-edicao:'+user?.id+':'+entry;
  // Ensaios diferentes abertos em paralelo nunca disputam a mesma chave.
  const separate=entry==='ensaio:novo';
  let key=base;
  let warned=false, draftId, attempted;
  function access(fn){
    if(!user?.id)return;
    try{return fn()}catch{
      if(!warned)report?.('Não foi possível guardar a cópia neste aparelho. Salve antes de sair.');
      warned=true;
    }
  }
  const thisId=()=>entry.endsWith(':novo')?(draftId??=crypto.randomUUID()):undefined;
  let lastCopy,recovered=false;
  const ownsCopy=()=>localStorage.getItem(key)===(lastCopy??null);
  const clear=()=>access(()=>{
    if(ownsCopy())localStorage.removeItem(key);
    lastCopy=undefined;
  });
  return {
    clear,
    get draftId(){return draftId??=crypto.randomUUID()},
    write:value=>access(()=>{
      if(separate&&key===base&&!recovered)key=base+':'+thisId();
      // Duas abas podem recuperar a mesma cópia e seguir escrevendo em paralelo.
      // Separe a partir da divergência, mas mantenha o ID usado pelo servidor.
      if(separate&&!ownsCopy())key=base+':'+crypto.randomUUID();
      const raw=JSON.stringify({value,time:Date.now(),revision,draftId:thisId(),attempted});
      localStorage.setItem(key,raw);
      lastCopy=raw;
    }),
    get attempted(){return attempted},
    get recovered(){return recovered},
    async matches(content){return attempted===await signature(content)},
    // Exclusão explícita. Só limpar a cópia que existia antes da confirmação.
    capture(){lastCopy=access(()=>localStorage.getItem(key))},
    recordAttempt(value,signature){
      attempted=signature;
      // Um salvamento atrasado não pode substituir a cópia mais recente de outra aba.
      if(access(ownsCopy))this.write(value);
    },
    recover(){
      const keys=access(()=>{
        const names=[base];
        if(separate)for(let i=0;i<localStorage.length;i++){
          const name=localStorage.key(i);
          if(name?.startsWith(base+':'))names.push(name);
        }
        return names;
      })||[];
      const options=keys.map(name=>{
        const raw=access(()=>localStorage.getItem(name));
        return {name,raw,copy:raw&&access(()=>JSON.parse(raw))};
      }).filter(x=>x.copy?.value).sort((a,b)=>b.copy.time-a.copy.time);
      for(const {name,raw,copy} of options){
        const stale=revision!=null&&copy.revision!==revision;
        const warning=stale?'A versão do site mudou ou a cópia não tem revisão. Recuperar pode substituir texto mais novo no editor. ':'';
        const title=separate&&options.length>1?'“'+String(copy.value.title||'Sem título').slice(0,80)+'” · ':'';
        if(!window.confirm(warning+'Recuperar a cópia não salva deste aparelho de '+new Date(copy.time).toLocaleString('pt-BR')+'? '+title+'A versão do site só muda ao salvar.'))continue;
        key=name;lastCopy=raw;recovered=true;
        if(/^[a-f0-9-]{36}$/.test(copy.draftId)){
          draftId=copy.draftId;
          attempted=copy.attempted;
        }
        return copy.value;
      }
    }
  };
}
// O banco pode reordenar as chaves de um objeto JSON. Só a assinatura da tentativa
// anterior acompanha a cópia local, sem duplicar as fotos na memória do aparelho.
async function signature(content){
  const json=JSON.stringify(content,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)
    ?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(json));
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
// Um salvamento novo pode terminar no banco mesmo se a resposta não chegar.
// Reutilize só a revisão que este editor enviou. O UPDATE ainda exige essa versão.
export async function saveNewDraft({copy,content,status,read,write,active}){
  const id=copy.draftId, current=await signature(content);
  const check=()=>{if(!active())throw Error('Editor fechado')};
  check();
  const recover=async row=>{
    const stored=await signature(row.content);
    check();
    if(row.id!==id)throw Error('Rascunho diferente');
    if(!row.conflict&&(!status||['draft','review'].includes(row.status))){
      if(stored===current&&row.status===status)return row;
      if(row.revision===1){
        if(stored===copy.attempted||stored===current)return write(row);
        // Cópias antigas podem conter o ID, mas não a assinatura do primeiro envio.
        // Primeiro mostre as diferenças. Só permita usar a base vista pelo autor.
        if(copy.compared===stored&&window.confirm('Você conferiu as duas versões? Salvar a deste aparelho sobre a versão 1 do site?'))return write(row);
        copy.compared=stored;
        throw Object.assign(Error('Compare as versões'),{draftConflict:row,canRetry:true});
      }
    }
    throw Object.assign(Error('Compare as versões'),{draftConflict:row});
  };
  if(copy.attempted){
    const row=await read(id);
    check();
    if(row)return recover(row);
  }
  copy.recordAttempt(content,current);
  try{return await write(null)}
  catch(error){
    check();
    const row=await read(id);
    if(!row)throw error;
    return recover(row);
  }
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
