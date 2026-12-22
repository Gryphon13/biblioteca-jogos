const limited=':is(input,textarea):is([maxlength],[data-limit]):not([autocomplete="one-time-code"],[type="hidden"],[type="password"])';
const counters=new WeakMap();
const number=new Intl.NumberFormat('pt-BR');
let sequence=0;

function update(field){
  let counter=counters.get(field);
  if(!field.matches(limited)){
    if(counter){
      if(!field.dataset.counter)counter.remove();
      field.setCustomValidity('');
      field.removeAttribute('aria-invalid');
      const ids=field.getAttribute('aria-describedby')?.split(/\s+/).filter(id=>id!==counter.id);
      if(ids?.length)field.setAttribute('aria-describedby',ids.join(' '));
      else field.removeAttribute('aria-describedby');
      counters.delete(field);
    }
    return;
  }
  // O limite nativo descartaria o fim da colagem antes do evento input.
  // A validação passa a acontecer sem modificar o texto nem a pilha de desfazer.
  if(field.maxLength>=0){
    field.dataset.limit=field.maxLength;
    field.removeAttribute('maxlength');
  }
  if(!counter){
    counter=field.dataset.counter&&document.getElementById(field.dataset.counter);
    if(!counter){
      counter=document.createElement('span');
      counter.className='char-count';
      counter.id='char-count-'+(++sequence);
      // A contagem descreve o campo sem passar a fazer parte do nome do rótulo.
      counter.setAttribute('aria-hidden','true');
      const ids=field.getAttribute('aria-describedby');
      field.setAttribute('aria-describedby',ids?ids+' '+counter.id:counter.id);
      const anchor=field.closest('.ng-prefix')||field;
      anchor.after(counter);
    }
    counters.set(field,counter);
  }
  // maxlength do navegador e a seleção do grifo usam unidades UTF-16.
  const used=field.value.length,limit=Number(field.dataset.limit),over=used-limit;
  const warning=over>0?'Remova '+number.format(over)+(over===1?' caractere':' caracteres')+' para salvar.':'';
  const label=number.format(used)+' / '+number.format(limit)+' caracteres'+(warning?' · '+warning:'');
  if(counter.textContent===label)return;
  counter.textContent=label;
  counter.dataset.state=over>0?'over':used===limit?'limit':used>=limit*.9?'near':'normal';
  field.setCustomValidity(warning);
  if(warning)field.setAttribute('aria-invalid','true');
  else field.removeAttribute('aria-invalid');
}

// Usa o dicionário do navegador também nas fichas e janelas abertas depois.
const writing='textarea,input:not([type]),input[type="text"]';
const technical='[inputmode="numeric"],[inputmode="decimal"],[autocomplete="one-time-code"],[autocapitalize="none"],[autocapitalize="off"],[name="gallery"],[name="website"],[name="cover"],[name="art"],[name="query"],[name="slug"],[name="address"],[name="target"],[name="alias"]';
function spelling(field){
  if(field.hasAttribute('spellcheck')||field.readOnly)return;
  field.spellcheck=!field.matches(technical);
  if(field.spellcheck&&!field.lang)field.lang='pt-BR';
}
function refresh(root){
  root.querySelectorAll(writing).forEach(spelling);
  root.querySelectorAll(limited).forEach(update);
}

// Alguns formulários também preenchem campos vizinhos, como título → atalho.
document.addEventListener('input',event=>{
  if(event.target.matches(limited))update(event.target);
},true);
for(const type of ['input','change','reset']){
  document.addEventListener(type,event=>{
    const form=event.target.closest('form');
    if(form)queueMicrotask(()=>refresh(form));
  });
}
document.addEventListener('focusin',event=>{
  if(event.target.matches(writing))spelling(event.target);
  if(event.target.matches(limited))update(event.target);
});
window.addEventListener('pageshow',()=>refresh(document));

// O site cria fichas sob demanda e troca os valores ao mudar de slide ou de jogo.
new MutationObserver(records=>{
  const scopes=new Set();
  for(const {target,type,addedNodes} of records){
    if(type==='attributes'){
      if(target.matches('input,textarea'))update(target);
      else if(target.matches('dialog[open],details[open]'))scopes.add(target);
      continue;
    }
    const scope=target.closest('form,#studio-editor,#triage-dialog,.ug-selection');
    if(scope)scopes.add(scope);
    else for(const node of addedNodes){
      if(node.nodeType!==1||!node.isConnected)continue;
      if(node.matches(writing))spelling(node);
      if(node.matches(limited))update(node);
      else if(node.childElementCount)scopes.add(node);
    }
  }
  for(const root of scopes)if(root.isConnected)refresh(root);
}).observe(document.body,{subtree:true,childList:true,attributeFilter:['maxlength','open']});
refresh(document);

// A revisão complementar só carrega após escrita. Nunca altera a frase sozinha.
let worker,waiting,serial=0,current;
const reviews=new WeakMap(),ignored=new Set();
function renderReview({id,errors,failed}){
  if(!current||current.id!==id)return;
  const {field,box,value}=current;
  if(!box.isConnected||field.value!==value)return;
  box.replaceChildren();
  if(failed){box.textContent='Revisão local indisponível. Tente novamente ao escrever.';return}
  for(const {word,index,options} of errors){
    if(ignored.has(word))continue;
    const line=document.createElement('span');
    function option(label,action){
      const b=document.createElement('button');
      b.type='button';b.textContent=label;
      b.onclick=e=>{
        e.preventDefault();
        if(field.value!==value||field.readOnly||field.disabled)return;
        action();
      };
      line.append(b);
    }
    option(word,()=>{field.focus();field.setSelectionRange(index,index+word.length)});
    for(const fix of options.slice(0,3)){
      option(fix,()=>{
        field.focus();
        field.setRangeText(fix,index,index+word.length,'end');
        field.dispatchEvent(new Event('input',{bubbles:true}));
      });
    }
    option('Ignorar',()=>{ignored.add(word);line.remove()});
    box.append(line);
  }
}
function revise(field){
  if(!field.matches(writing)||field.matches(technical)||field.readOnly||!field.spellcheck||field.closest('[hidden]'))return;
  clearTimeout(waiting);
  let box=reviews.get(field);
  if(!box?.isConnected){
    box=document.createElement('span');
    box.className='ug-spelling';box.setAttribute('aria-live','polite');
    box.setAttribute('aria-label','Sugestões de ortografia');
    (field.closest('label')||counters.get(field)||field).after(box);
    reviews.set(field,box);
  }
  box.replaceChildren();
  const value=field.value,id=++serial;
  current={id,value,field,box};
  if(!/\p{L}{3}/u.test(value))return;
  waiting=setTimeout(()=>{
    if(!field.isConnected||field.value!==value)return;
    try{
      if(!worker){
        worker=new Worker('/ortografia.js?v=129',{type:'module'});
        worker.onmessage=e=>renderReview(e.data);
        worker.onerror=()=>{worker.terminate();worker=null;renderReview({id:current.id,failed:true})};
      }
      worker.postMessage({id,value});
    }catch{renderReview({id,failed:true})}
  },550);
}
document.addEventListener('input',e=>{if(!e.isComposing)revise(e.target)});
document.addEventListener('compositionend',e=>revise(e.target));
