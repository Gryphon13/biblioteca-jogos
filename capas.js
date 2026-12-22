// Cache apenas nesta aba. Os endereços pertencem às fichas públicas.
const checked=new Map();
let category='Tudo';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function rememberImage(img,ok){
  const url=img.getAttribute('src');
  if(url&&navigator.onLine&&!url.startsWith('data:'))checked.set(url,ok);
}
function probe(url){
  return new Promise(resolve=>{
    const img=new Image();
    img.referrerPolicy='no-referrer';
    const timer=setTimeout(()=>finish(false),10000);
    function finish(ok){
      clearTimeout(timer);img.onload=img.onerror=null;
      if(navigator.onLine)checked.set(url,ok);
      resolve(ok);
    }
    img.onload=()=>finish(img.naturalWidth>2&&img.naturalHeight>2);
    img.onerror=()=>finish(false);
    img.src=url;
  });
}
export function coverIssue({urls,blank},cache=checked){
  if(!urls.length)return 'Sem capa';
  if(urls.some(url=>cache.get(url)))return blank?'Sem capa cadastrada · imagem automática':'';
  if(urls.every(url=>cache.get(url)===false))return 'Imagem não carregou';
  return blank?'Sem capa cadastrada':'';
}
export function coverItems(works,app,coverChoices){
  return [
    ...works.filter(w=>w.published&&(w.collected||w.recommended)).map(w=>({
      id:w.id,title:w.title,detail:[w.kind,w.creator,w.editions?.[0]].filter(Boolean).join(' · '),
      area:['Livro','Mangá','HQ'].includes(w.kind)?'Leituras':w.kind==='LP'?'LPs':w.kind==='Board game'?'Mesa':'Indicações',
      blank:!w.cover&&!w.reference_cover,urls:coverChoices(w).map(v=>v.replaceAll('&amp;','&'))
    })),
    ...app.games().map(g=>({id:g.id,title:g.title,detail:app.consoleFor(g)||g.platform,area:'Jogos',game:true,urls:[app.coverOf(g)].filter(Boolean)}))
  ];
}
export function coverReview(root,works,app,coverChoices){
  const all=()=>coverItems(works,app,coverChoices);
  root.innerHTML=`<p>Confira as fichas sem capa ou com imagens que falharam neste aparelho. A verificação testa também as alternativas e pode usar dados móveis.</p>
    <div class="ug-actions"><select aria-label="Coleção para verificar">${['Leituras','LPs','Mesa','Indicações','Jogos','Tudo'].map(v=>`<option>${v}</option>`).join('')}</select>
    <button class="tool" data-check-covers>Verificar imagens</button></div>
    <p role="status"></p><div class="ug-missing"></div>`;
  const select=root.querySelector('select'),check=root.querySelector('button'),status=root.querySelector('[role=status]'),out=root.querySelector('.ug-missing');
  select.value=category;
  let running=false;
  const selected=()=>all().filter(item=>category==='Tudo'||category===item.area);
  function draw(){
    const list=selected(),issues=list.filter(item=>coverIssue(item));
    const pending=list.filter(item=>item.urls.length&&!item.urls.some(url=>checked.get(url))&&item.urls.some(url=>!checked.has(url)));
    if(!running)app.refreshCounts();
    if(!running)status.textContent=issues.length+' para revisar · '+pending.length+' sem verificação · '+list.length+' fichas';
    out.innerHTML=issues.map((item,i)=>`<div class="cr-pin"><div><small>${coverIssue(item)}</small><strong>${esc(item.title)}</strong><small>${esc(item.detail)}</small></div>
      <button class="tool" ${item.game?'data-fix-game="'+i+'"':'data-edit-work="'+esc(item.id)+'"'}>Editar capa</button></div>`).join('');
    out.querySelectorAll('[data-fix-game]').forEach(b=>b.onclick=()=>{if(app.owner())app.openEditor(issues[b.dataset.fixGame].id)});
  }
  root.closest('#curadoria').refreshGames=()=>{if(!running&&app.owner()&&root.isConnected)draw()};
  select.onchange=()=>{category=select.value;draw()};
  check.onclick=async()=>{
    if(running||!app.owner())return;
    if(!navigator.onLine){status.textContent='Conecte-se à internet para verificar.';return}
    const queue=selected().filter(item=>item.urls.length);
    running=check.disabled=select.disabled=true;
    let done=0;
    const total=queue.length;
    status.textContent='Verificando '+total+' imagens…';
    async function worker(){
      while(root.isConnected&&app.owner()&&navigator.onLine&&queue.length){
        const item=queue.shift();
        for(const url of item.urls)if(await probe(url))break;
        status.textContent='Verificadas '+(++done)+' de '+total+' imagens';
        if(done%20===0)draw();
      }
    }
    await Promise.all(Array.from({length:4},worker));
    running=check.disabled=select.disabled=false;
    if(root.isConnected&&app.owner()){
      draw();if(done<total)status.textContent+=' · Verificação interrompida';
    }
  };
  draw();
}
