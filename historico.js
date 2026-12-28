// Só o identificador opaco e a altura de rolagem vão ao histórico.
// Buscas e filtros ficam na memória da aba, nunca na URL.
export function pageHistory(snapshot,win=window){
  const visits=new Map(),{history}=win;
  let current,stop,timer;
  function savePosition(){
    win.clearTimeout(timer);
    const state=history.state;
    if(!current||stop||state?.ugVisit!==current.id||state.ugDialog||state.ugTop===current.top)return;
    // O navegador pode limitar replaceState. A posição da aba continua em memória.
    try{history.replaceState({...state,ugTop:current.top},'')}catch{}
  }
  win.addEventListener('scroll',()=>{
    if(!current||history.state?.ugVisit!==current.id||history.state.ugDialog||stop)return;
    current.top=Math.max(0,win.scrollY);
    win.clearTimeout(timer);
    timer=win.setTimeout(savePosition,200);
  },{passive:true});
  win.addEventListener('click',savePosition,true);
  win.addEventListener('pagehide',savePosition);
  function enter(remember){
    win.clearTimeout(timer);
    stop?.();
    if(current)current.filters=snapshot();
    current=null;
    // A Central e as janelas administram a própria posição.
    if(!remember)return;
    const {ugVisit,ugTop}=history.state||{};
    let previous=visits.get(ugVisit);
    if(!previous&&ugVisit&&Number.isFinite(ugTop))previous={id:ugVisit,top:ugTop};
    current=previous||{id:crypto.randomUUID(),top:0};
    if(!previous)history.replaceState({...history.state,ugVisit:current.id,ugTop:0},'');
    // Manter as últimas cem visitas usadas, inclusive no Voltar e Avançar.
    visits.delete(current.id);
    visits.set(current.id,current);
    if(visits.size>100)visits.delete(visits.keys().next().value);
    return previous;
  }
  function restore(entry){
    const {top,id}=entry;
    // A restauração nativa pode terminar antes do hashchange. Se a lista
    // ainda for curta, tentar novamente quando o conteúdo entrar.
    const input=new AbortController();
    const cancel=()=>{
      observer.disconnect();input.abort();
      win.clearTimeout(timeout);
      stop=null;
    };
    const move=()=>{
      if(input.signal.aborted)return;
      if(history.state?.ugVisit!==id||history.state.ugDialog)return cancel();
      win.scrollTo({top,behavior:'instant'});
      if(Math.abs(win.scrollY-top)<1)cancel();
    };
    const observer=new win.ResizeObserver(move);
    const timeout=win.setTimeout(cancel,10000);
    stop=cancel;
    for(const type of ['wheel','touchstart','pointerdown','keydown']){
      win.addEventListener(type,cancel,{passive:true,signal:input.signal});
    }
    observer.observe(win.document.body);
    win.requestAnimationFrame(move);
  }
  return {enter,restore};
}
