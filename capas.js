export function readingCovers(w,small=false){
  const cover=w.cover||'';
  const match=cover.match(/^https:\/\/covers\.openlibrary\.org\/b\/isbn\/([\dX]+)-[MLS]\.jpg/i);
  const isbn=match?.[1]||(!cover&&(w.editions||[]).join(' ').match(/\bISBN(?:-1[03])?\s*:?\s*(\d{9}[\dX]|\d{13})\b/i)?.[1]);
  const choices=[cover];
  if(isbn){
    choices[0]=`https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`;
    let asin=isbn;
    if(/^978\d{10}$/.test(isbn)){
      const base=isbn.slice(3,12),digit=(11-[...base].reduce((s,d,i)=>s+Number(d)*(10-i),0)%11)%11;
      asin=base+(digit===10?'X':digit);
    }
    if(/^\d{9}[\dX]$/i.test(asin))choices.push(`https://images-na.ssl-images-amazon.com/images/P/${asin}.01.L.jpg`);
  }
  if(small&&/\/covers\/[^/]+\/obra-dupla-[\w-]+\.webp$/.test(cover))choices.unshift(cover.replace('.webp','-mini.webp'));
  return [...new Set([...choices,w.reference_cover].filter(Boolean))];
}
export const usableImage=img=>img.naturalWidth>=32&&img.naturalHeight>=32;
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
    img.onload=()=>finish(usableImage(img));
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
    ...app.games().map(g=>({id:g.id,title:g.title,detail:app.devicesOf?.(g).join(' / ')||app.consoleFor(g)||g.platform,area:'Jogos',game:true,urls:[app.coverOf(g)].filter(Boolean)}))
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
      <div class="ug-cover-actions"><button type="button" class="tool" ${item.game?'data-see-game="'+i+'"':'data-work="'+esc(item.id)+'"'}>Ver ficha</button>
      <button type="button" class="tool" ${item.game?'data-fix-game="'+i+'"':'data-edit-work="'+esc(item.id)+'"'}>Editar capa</button></div></div>`).join('');
    out.querySelectorAll('[data-see-game]').forEach(b=>b.onclick=()=>{
      const game=app.games().find(g=>g.id===issues[b.dataset.seeGame].id);
      if(game&&app.owner())app.openGame(game);
    });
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

// A imagem original fica no aparelho. A ficha recebe apenas a URL da cópia reduzida.
export function coverSize(width,height){
  if(!(width>2&&height>2))throw Error('Imagem inválida');
  const scale=Math.min(1,1200/Math.max(width,height));
  return [Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(height*scale))];
}
export async function prepareCover(file,book){
  const image=new Image(),address=URL.createObjectURL(file);
  try{
    image.src=address;
    await image.decode();
    if(!usableImage(image))throw Error("Imagem pequena demais");
    const canvas=document.createElement('canvas');
    [canvas.width,canvas.height]=coverSize(image.naturalWidth,image.naturalHeight);
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    const encode=(c,q)=>new Promise(resolve=>c.toBlob(resolve,book?'image/webp':'image/jpeg',q));
    const blob=await encode(canvas,.89);
    let mini;
    if(book&&blob?.type==='image/webp'){
      const thumb=document.createElement('canvas'), scale=Math.min(1,280/Math.max(canvas.width,canvas.height));
      thumb.width=Math.round(canvas.width*scale);thumb.height=Math.round(canvas.height*scale);
      thumb.getContext('2d').drawImage(canvas,0,0,thumb.width,thumb.height);
      mini=await encode(thumb,.8);
    }
    if(!blob?.size||blob.size>5*1024*1024)throw Error('Conversão indisponível');
    return {blob,mini,width:canvas.width,height:canvas.height};
  }finally{URL.revokeObjectURL(address)}
}
export const uploadFields=`<div class="ug-upload">
  <label>Enviar imagem do aparelho<input type="file" data-image accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif"></label>
  <small>Escolha uma foto ou cole a imagem aqui. A capa será ajustada sem cortes. Ao salvar, a cópia ficará pública.</small>
  <div data-preview></div><small data-note aria-live="polite"></small>
  <button type="button" class="tool" data-reset-image hidden>Cancelar imagem</button></div>`;
export function coverEditor(form,coverURL,upload,book=false){
  const field=form.elements.cover,ref=form.elements.reference_cover;
  const picker=form.querySelector('[data-image]'),reset=form.querySelector('[data-reset-image]');
  const preview=form.querySelector('[data-preview]'),note=form.querySelector('[data-note]');
  const submit=form.querySelector('button[type=submit]');
  let seq=0,timer,choice,uploaded,failed=false;
  function show(src,local=false){
    preview.replaceChildren();
    if(!src)return;
    const img=new Image();
    img.className='ug-cover-preview';img.alt='Prévia da capa';img.referrerPolicy='no-referrer';
    img.onerror=()=>{
      if(local)URL.revokeObjectURL(src);
      if(img.isConnected){
        preview.replaceChildren();
        note.textContent='A imagem não abriu. Confira o link direto ou envie a foto do aparelho.';
      }
    };
    img.onload=()=>{
      if(!usableImage(img))return img.onerror();
      if(local)URL.revokeObjectURL(src);
    };
    preview.append(img);img.src=src;
  }
  function original(){
    seq++;clearTimeout(timer);
    choice=uploaded=null;failed=false;
    reset.hidden=true;picker.value='';field.readOnly=false;
    note.textContent='';submit.disabled=false;
    try{show(coverURL(field.value)||coverURL(ref?.value||''))}
    catch{show('');note.textContent='Confira o endereço HTTPS ou o ISBN.'}
  }
  async function prepare(file){
    if(!file)return;
    const token=++seq;
    clearTimeout(timer);choice=uploaded=null;failed=false;
    submit.disabled=field.readOnly=true;reset.hidden=false;
    note.textContent='Ajustando a imagem…';show('');
    try{
      const {blob,mini,width,height}=await prepareCover(file,book);
      if(token!==seq||!form.isConnected)return;
      choice={blob,mini};
      show(URL.createObjectURL(blob),true);
      note.textContent=`${width} × ${height} pixels · ${Math.ceil(blob.size/1024)} KB. A imagem substituirá a capa da edição ao salvar.`;
    }catch{
      if(token===seq){
        failed=true;
        note.textContent='Não consegui abrir a imagem. Tente uma foto JPG, PNG ou WebP, ou cancele a escolha.';
      }
    }finally{if(token===seq)submit.disabled=failed}
  }
  picker.onchange=()=>prepare(picker.files[0]);
  reset.onclick=original;
  form.addEventListener('paste',event=>{
    const file=Array.from(event.clipboardData?.files||[]).find(f=>f.type.startsWith('image/'));
    if(file&&!submit.disabled){event.preventDefault();picker.value='';prepare(file)}
  });
  field.onchange=original;
  field.oninput=()=>{clearTimeout(timer);timer=setTimeout(original,420)};
  if(ref)ref.onchange=()=>{if(reset.hidden)original()};
  original();
  return async value=>{
    clearTimeout(timer);
    if(!choice)return coverURL(value);
    if(uploaded)return uploaded;
    picker.disabled=reset.disabled=true;
    note.textContent='Enviando capa…';
    try{
      const pair=choice.mini?.size&&choice.mini.type==='image/webp';
      uploaded=await upload(choice.blob,(pair?'obra-dupla-':'obra-')+crypto.randomUUID());
      if(pair)await upload(choice.mini,'',uploaded).catch(()=>{});
      note.textContent='Imagem enviada. Salvando a ficha…';
      return uploaded;
    }catch{
      note.textContent='Falha no envio. Confira sua conexão e tente salvar novamente.';
      throw Error('Falha no envio da capa');
    }finally{picker.disabled=reset.disabled=false}
  };
}
