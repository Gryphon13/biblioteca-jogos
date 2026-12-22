import {prepareCover,usableImage} from './capas.js?v=ios120';

export function editorialURL(raw){
  const u=new URL(raw.trim());
  if(u.protocol!=='https:'||u.username||u.password||!u.hostname.includes('.')||u.href.length>1800)throw Error();
  const site=u.hostname.replace(/^(www\.|m\.|music\.)/,'');
  if(['youtu.be','youtube.com','youtube-nocookie.com'].includes(site)){
    const id=site==='youtu.be'?u.pathname.slice(1).split('/')[0]:u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]+)/)?.[1];
    if(!/^[\w-]{11}$/.test(id||''))throw Error();
    return {url:'https://www.youtube.com/watch?v='+id,image:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg',youtube:true};
  }
  for(const name of [...u.searchParams.keys()])if(/^(utm_|fbclid$|gclid$|igsh$|mc_eid$|mc_cid$)/i.test(name))u.searchParams.delete(name);
  return {url:u.href,site};
}

export function videoOrder(links){
  return links.filter(x=>x.video&&x.slot).sort((a,b)=>
    (Date.parse(b.featured_at)||0)-(Date.parse(a.featured_at)||0)||a.slot-b.slot).slice(0,4);
}

// Só para comparar. A fixação usa o endereço original gravado na lista.
export function editorialKey(raw){
  try{
    const link=editorialURL(raw);
    if(link.youtube)return link.url;
    const u=new URL(link.url);
    if(!/^#[!/]/.test(u.hash))u.hash='';
    u.pathname=u.pathname.replace(/\/$/,'');
    u.searchParams.sort();
    return u.href;
  }catch{return raw}
}

export function linkIndex(rows){
  const index=new Map();
  for(const item of rows){
    if(!item.url)continue;
    const key=editorialKey(item.url);
    if(!index.has(key))index.set(key,item);
  }
  return index;
}

export function mergeLinks(items,links){
  if(!links.length)return items;
  const manual=linkIndex(links);
  const collected=items.map(item=>{
    const key=editorialKey(item.url),saved=manual.get(key);
    if(!saved)return item;
    manual.delete(key);
    if(saved.video)return {...item,...saved,image:saved.image||item.image,fromFeed:true};
    if(saved.image_frame&&saved.image)return {...item,url:saved.url,image:saved.image,image_frame:saved.image_frame};
    return saved.url===item.url?item:{...item,url:saved.url};
  });
  return [...manual.values(),...collected];
}

const plain=value=>String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const subjects=[
  ['Colecionismo',/\b(colecionismo|estatuas?|statues?|action figures?|sideshow|hot toys|prime 1 studio|xm studios)\b/],
  ['Mesa',/\b(board ?games?|jogos? de (mesa|tabuleiro)|rpg de mesa|tabletop|ttrpg|ludopedia|magic the gathering)\b/],
  ['Música',/\b(music|musica|musicais|rock|metal|jazz|guitar|guitarra|vinil|vinyl|bands?|album|shows?|rick beato|kexp)\b/],
  ['Tela',/\b(cinema|film|filmes?|movies?|entertainment|tv series|series|temporada|animes?|netflix|streaming)\b/],
  ['Leituras',/\b(leituras|livros?|books?|literatura|literature|mangas?|comics?|quadrinhos|hqs?)\b/],
  ['Games',/\b(gaming|games?|video ?games?|jogos?|playstation|ps5|xbox|nintendo|steam|gameplay|consoles?)\b/],
  ['Áudio e Eletrônicos',/\b(audio|eletronicos|celulares?|smartphones?|iphone|smartwatch|fones|speakers?|soundbars?|televisores?|toca discos|subwoofers?|headphones?)\b/],
  ['Hardware',/\b(hardware|monitores?|notebooks?|gpu|cpu|nvidia|processadores?|placas? de video|teclados?|mouse)\b/],
  ['Tecnologia',/\b(tecnologia|tech|technology|software|internet|linux|windows|inteligencia artificial|openai|android|chatgpt)\b/]
];
export function suggestArea(meta,feed,video){
  if(meta.area)return meta.area;
  const source=plain(meta.source);
  const matches=new Set(feed.filter(x=>source&&!!x.video===video&&plain(x.source)===source).map(x=>x.area).filter(Boolean));
  if(matches.size===1)return [...matches][0];
  for(const text of [meta.section,meta.title,source]){
    const found=subjects.find(([,pattern])=>pattern.test(plain(text)));
    if(found)return found[0];
  }
  return '';
}

export function photoURL(raw){
  const url=new URL(raw.trim());
  if(url.protocol!=='https:'||url.username||url.password||url.port||url.href.length>4096||
     !/^(?:[a-z0-9-]+\.)+[a-z]{2,63}$/.test(url.hostname)||/\.(local|localhost|internal|lan|home)$/.test(url.hostname))throw Error();
  return url.href;
}

const percent=(n,min,max,fallback)=>Number.isFinite(n)?Math.max(min,Math.min(max,Math.round(n))):fallback;
function framing(value){
  return [percent(value?.[0],0,100,50),percent(value?.[1],0,100,50),percent(value?.[2],100,250,100)];
}
export function frameStyle(value){
  const [x,y,zoom]=framing(value),point=x+'% '+y+'%';
  // Usar a mesma origem para o zoom mantém as bordas do quadro cobertas.
  return 'object-position:'+point+';transform-origin:'+point+';transform:scale('+zoom/100+')';
}
export function panFrame(start,width,height,naturalWidth,naturalHeight,dx,dy){
  const [x,y,zoom]=framing(start);
  const scale=Math.max(width/naturalWidth,height/naturalHeight)*zoom/100;
  const move=(pos,delta,extra)=>extra>.5?pos-100*delta/extra:pos;
  return framing([move(x,dx,naturalWidth*scale-width),move(y,dy,naturalHeight*scale-height),zoom]);
}
const framingFields=tip=>`
      <div data-preview-frame aria-label="Enquadramento da imagem" aria-describedby="${tip}" role="group"></div>
      <div data-framing hidden>
        <small id="${tip}">Arraste a imagem ou use as setas. Amplie para ajustar mais.</small>
        <div class="ug-zoom">
          <label>Zoom <output>100%</output><input type="range" min="100" max="250" value="100" step="1" aria-label="Zoom da imagem"></label>
          <button type="button" class="ug-pin" data-reset-frame>Redefinir</button>
        </div>
      </div>`;

export const pictureFields=(tip,direct=false)=>`
    <div data-picture hidden>
      ${framingFields(tip)}
      <a class="ug-link" target="_blank" rel="noopener noreferrer">Abrir imagem ↗</a>
      <label hidden><input type="checkbox" name="includeImage"> Usar a imagem da página</label>
    </div>
    <div data-swap-picture hidden>
      <div class="ug-actions">
        <button type="button" class="tool" data-image-url aria-expanded="false">Link da imagem</button>
        <button type="button" class="tool" data-image-file>Escolher foto</button>
        ${direct?'<button type="button" class="ug-pin" data-undo-picture hidden>Desfazer troca</button>':''}
        <button type="button" class="ug-pin" data-original hidden>Usar original</button>
      </div>
      <label hidden>Link direto da imagem<input type="url" name="photoUrl" placeholder="https://" autocomplete="off" maxlength="4096"></label>
      <input type="file" hidden name="photoFile" accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif">
      <small data-photo-status aria-live="polite"></small>
    </div>`;

export function homepageItem(row){
  const note=row.annotation;
  let image=note?.image||row.image;
  if(!image&&row.video&&row.url){
    try{image=editorialURL(row.url).image||image}catch{}
  }
  return {...row,title:note?.headline||row.title,image,image_frame:note?.frame??row.image_frame};
}

// Direct editing only changes the annotation on the pin, never its source.
export function editHighlight(dialog,draft,row,featured,upload,marked){
  const form=document.createElement('form'),video=!!row.video;
  form.className='highlight-fields';
  form.onsubmit=e=>e.preventDefault();
  form.innerHTML=`<label>Título na capa<input name="headline" maxlength="500"></label>
    <small>Deixe em branco para usar o título original. As mudanças valem só para a capa.</small>
    ${pictureFields('highlight-tip',true)}
    <small>Você também pode colar uma imagem ou arrastar um arquivo para cá.</small>`;
  dialog.querySelector('.ug-form > strong').replaceWith(form);
  const title=form.elements.headline,save=dialog.querySelector('[data-save]');
  title.placeholder=row.title;
  title.value=draft.headline||'';
  const initial=title.value;
  const phrase=()=>JSON.stringify([draft.phrase||'',draft.mark||null]);
  const initialPhrase=phrase();
  const preview=document.createElement('details');
  preview.className='highlight-preview';
  preview.innerHTML=`<summary>Prévia na capa</summary>
    <div class="${video?'ug-video-title':'news-link'}">
      <div hidden data-art class="${video?(featured?'news-feature-art':'news-choice-thumb'):'news-thumb'}"></div>
      <div class="news-copy"><strong></strong><small class="by"></small></div>
    </div><q class="editor-quote"></q>`;
  dialog.querySelector('.mira-preview').after(preview);
  const art=preview.querySelector('[data-art]'),quote=preview.querySelector('q');
  preview.querySelector('.by').textContent=row.source;
  function render(){
    if(!preview.open)return;
    preview.querySelector('strong').textContent=title.value.trim()||row.title;
    quote.hidden=!draft.phrase;
    quote.innerHTML=marked(draft.phrase||'',draft.mark);
    const img=form.querySelector('[data-preview-frame] img');
    art.hidden=!img;
    if(!img)art.replaceChildren();
    else if(art.firstChild?.src===img.src)art.firstChild.style.cssText=img.style.cssText;
    else art.replaceChildren(img.cloneNode());
  }
  preview.ontoggle=render;
  dialog.addEventListener('input',render);
  dialog.addEventListener('click',render);
  const picture=pictureEditor(form,upload,save,render);
  picture.reset(row,{item:row},video);
  return {
    dirty:()=>title.value!==initial||phrase()!==initialPhrase||picture.dirty(),
    valid:()=>!save.disabled&&form.reportValidity(),
    async prepare(){
      const next=structuredClone(draft),link={};
      const headline=title.value.trim();
      if(headline&&headline!==row.title)next.headline=headline;
      else delete next.headline;
      const photo=picture.read(link);
      if(photo){
        const url=await photo();
        if(url)next.image=url;
        else delete next.image;
      }
      if(link.image_frame)next.frame=link.image_frame;
      else delete next.frame;
      return next;
    }
  };
}

function frameEditor(picture,frame,refresh){
  const tools=picture.querySelector('[data-framing]'),zoom=tools.querySelector('input'),output=tools.querySelector('output');
  let image,value,drag;
  function update(next){
    value=framing(next);
    if(image)image.style.cssText=frameStyle(value);
    zoom.value=value[2];
    output.value=value[2]+'%';
    refresh?.();
  }
  function set(img,position){
    drag=null;image=img;
    tools.hidden=!img;
    if(img){img.draggable=false;frame.tabIndex=0}
    else frame.removeAttribute('tabindex');
    update(position);
  }
  zoom.oninput=()=>update([value[0],value[1],zoom.valueAsNumber]);
  tools.querySelector('[data-reset-frame]').onclick=()=>update();
  frame.onpointerdown=e=>{
    if(!image||!e.isPrimary||e.button!==0)return;
    frame.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:value};
  };
  frame.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    update(panFrame(drag.start,frame.clientWidth,frame.clientHeight,image.naturalWidth,image.naturalHeight,
      e.clientX-drag.x,e.clientY-drag.y));
  };
  frame.onlostpointercapture=frame.onpointercancel=frame.onpointerup=e=>{
    if(drag?.id===e.pointerId)drag=null;
  };
  frame.onkeydown=e=>{
    if(!image||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();
    const step=e.shiftKey?10:2;
    update(panFrame(value,frame.clientWidth,frame.clientHeight,image.naturalWidth,image.naturalHeight,
      e.key==='ArrowLeft'?-step:e.key==='ArrowRight'?step:0,e.key==='ArrowUp'?-step:e.key==='ArrowDown'?step:0));
  };
  return {set,read:()=>image?value:undefined};
}

// Nothing is uploaded until the owner confirms the list or highlight.
export function pictureEditor(form,upload,submit=form.querySelector('[type=submit]'),refresh){
  const fields=form.elements,controls=form.querySelector('[data-swap-picture]');
  const picker=fields.photoFile,input=fields.photoUrl;
  const toggle=controls.querySelector('[data-image-url]'),restore=controls.querySelector('[data-original]');
  const note=controls.querySelector('[data-photo-status]');
  const picture=form.querySelector('[data-picture]'),imageLink=picture.querySelector('a');
  const frame=picture.querySelector('[data-preview-frame]'),option=fields.includeImage.closest('label');
  const crop=frameEditor(picture,frame,refresh),undo=controls.querySelector('[data-undo-picture]');
  let previous,initial,source,positionAtLoad;
  let base,baseFrame,stored,optional,video,local,timer,generation=0,choice,pending=false;
  function show(src,custom=false,position){
    source=src;positionAtLoad=position;
    frame.replaceChildren();
    crop.set(null);
    picture.hidden=!src;
    option.hidden=!optional||custom;
    imageLink.removeAttribute('href');
    if(!src)return;
    imageLink.href=src;
    const img=new Image();
    img.alt=video?'Miniatura do vídeo':'Imagem da notícia';
    img.referrerPolicy='no-referrer';
    const message=document.createElement('span');
    message.textContent='Carregando imagem…';
    frame.append(message);
    img.onerror=()=>{
      if(!frame.contains(message))return;
      message.textContent='Não foi possível mostrar a imagem aqui.';
      if(custom){
        submit.disabled=true;
        note.textContent='Use um link direto para uma imagem, escolha outra foto ou volte à original.';
      }
    };
    img.onload=()=>{
      if(!frame.contains(message))return;
      if(custom&&!usableImage(img))return img.onerror();
      message.replaceWith(img);
      crop.set(img,position);
      if(custom)pending=submit.disabled=false;
    };
    img.src=src;
  }
  function clear(){
    generation++;clearTimeout(timer);
    if(local)URL.revokeObjectURL(local);
    local=null;choice=null;note.textContent='';
    pending=submit.disabled=false;
    show(null);
  }
  function urlField(open){
    input.parentElement.hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
    if(!open)input.value='';
  }
  // Keep one previous draft, including its local photo, until undo or close.
  function forget(){
    if(previous?.local)URL.revokeObjectURL(previous.local);
    previous=null;
    if(undo)undo.hidden=true;
  }
  function remember(){
    if(!undo||pending)return;
    forget();
    previous={source,position:crop.read()??positionAtLoad,choice,local,restoreHidden:restore.hidden,info:note.textContent};
    local=null;
    undo.hidden=false;
  }
  if(undo)undo.onclick=()=>{
    if(!previous)return;
    clear();urlField(false);picker.value='';
    ({choice,local}=previous);
    restore.hidden=previous.restoreHidden;
    note.textContent=previous.info;
    show(previous.source,false,previous.position);
    previous=null;
    undo.hidden=true;
  };
  function original(){
    remember();clear();urlField(false);picker.value='';
    restore.hidden=true;
    choice=stored?async()=>null:null;
    show(base,false,baseFrame);
  }
  function reset(link,existing,isVideo){
    clear();urlField(false);picker.value='';
    forget();controls.hidden=!link;
    fields.includeImage.checked=false;
    optional=false;
    video=existing?.item.video??isVideo;
    base=existing?.item.image||link?.image;
    baseFrame=existing?.item.image_frame;
    stored=existing?.item.annotation?.image;
    restore.hidden=!stored;
    try{base=photoURL(base)}catch{base=null}
    initial=existing?.item.annotation?.frame??baseFrame;
    show(stored||base,false,initial);
  }
  function automatic(src){
    try{base=photoURL(src)}catch{return}
    optional=true;
    fields.includeImage.checked=true;
    if(restore.hidden)show(base);
  }
  function begin(){
    remember();clear();
    restore.hidden=false;
    pending=submit.disabled=true;
    return generation;
  }
  toggle.onclick=()=>{urlField(true);input.focus()};
  input.oninput=()=>{
    picker.value='';
    if(!input.value.trim())return undo&&previous?undo.click():original();
    const token=begin();
    note.textContent='Conferindo a imagem…';
    timer=setTimeout(()=>{
      if(token!==generation)return;
      try{
        const url=photoURL(input.value);
        note.textContent='Confira a imagem antes de salvar. O endereço da foto ficará público.';
        choice=async()=>url;
        show(url,true);
      }catch{note.textContent='Use o endereço HTTPS da imagem.'}
    },350);
  };
  controls.querySelector('[data-image-file]').onclick=()=>picker.click();
  picker.onchange=()=>choose(picker.files[0]);
  async function choose(file){
    if(!file)return;
    urlField(false);picker.value='';
    const token=begin();
    note.textContent='Preparando foto…';
    try{
      const {blob,width,height}=await prepareCover(file,false);
      if(token!==generation||!form.isConnected)return;
      local=URL.createObjectURL(blob);
      show(local,true);
      const info=width+' × '+height+' px · '+Math.ceil(blob.size/1024)+' KB. Ao salvar, a cópia ficará pública.';
      note.textContent=info;
      let uploaded;
      choice=async()=>{
        if(uploaded)return uploaded;
        note.textContent='Enviando foto…';
        try{
          uploaded=await upload(blob,'destaque-'+crypto.randomUUID());
          note.textContent=info;
          return uploaded;
        }catch{
          note.textContent='Falha no envio. Confira a conexão e tente novamente.';
          throw Error('Falha no envio da capa');
        }
      };
    }catch{
      if(token===generation)note.textContent='Não consegui abrir a foto. Tente JPG, PNG ou WebP.';
    }
  };
  restore.onclick=original;
  const dialog=form.closest('dialog');
  if(undo){
    const image=files=>Array.from(files||[]).find(file=>file.type.startsWith('image/'));
    dialog.addEventListener('paste',event=>{
      const file=image(event.clipboardData?.files);
      if(file){event.preventDefault();choose(file)}
    });
    dialog.addEventListener('dragover',event=>{
      if(!event.dataTransfer.types.includes('Files'))return;
      event.preventDefault();
      form.classList.add('photo-over');
    });
    dialog.addEventListener('dragleave',event=>{
      if(!dialog.contains(event.relatedTarget))form.classList.remove('photo-over');
    });
    dialog.addEventListener('drop',event=>{
      form.classList.remove('photo-over');
      if(!event.dataTransfer.types.includes('Files'))return;
      event.preventDefault();
      const file=image(event.dataTransfer.files);
      if(file)choose(file);
      else note.textContent='Escolha um arquivo de imagem.';
    });
  }
  dialog.addEventListener('close',()=>{forget();clear()},{once:true});
  return {reset,automatic,dirty:()=>!!(pending||choice||JSON.stringify(framing(crop.read()??positionAtLoad))!==JSON.stringify(framing(initial))),
    read(link){
    if(pending)throw Error();
    if(optional&&fields.includeImage.checked)link.image=base;
    if(!optional||fields.includeImage.checked||choice)link.image_frame=crop.read()??positionAtLoad;
    return choice;
  }};
}

export function completeLink(form,video,lookup,find,upload){
  const fields=form.elements,check=form.querySelector('[data-check-link]'),hint=form.querySelector('[data-lookup]');
  const picture=pictureEditor(form,upload);
  const details=form.querySelector('[data-new-link]'),summary=form.querySelector('[data-existing]');
  const submit=form.querySelector('[type=submit]');
  let timer,controller,current;
  const edited=new Set();
  const names=['title','source','area','date'];
  for(const name of names){
    const protect=()=>edited.add(name);
    fields[name].addEventListener('input',protect);
    fields[name].addEventListener('change',protect);
  }
  function validate(){
    const link=editorialURL(fields.url.value);
    const existing=find(link.url);
    if(!existing&&link.youtube&&!video)throw Error();
    return {link,existing};
  }
  function set(name,value){
    if(edited.has(name)||!value)return;
    const field=fields[name];
    if(field.dataset.limit&&value.length>Number(field.dataset.limit))return;
    field.value=value;
  }
  function stop(){
    clearTimeout(timer);
    controller?.abort();
  }
  function changed(){
    let link,existing;
    try{({link,existing}=validate())}catch{}
    if(link&&current===link.url)return;
    stop();
    current=link?.url;
    picture.reset(link,existing,video);
    details.disabled=details.hidden=!!existing;
    summary.hidden=!existing;
    submit.textContent=existing?(existing.pinned?'Editar destaque':'Fixar na capa'):'Publicar na lista';
    check.hidden=true;
    for(const name of names)if(!edited.has(name))fields[name].value='';
    if(!link){
      hint.textContent=fields.url.value?'Use um link público HTTPS da matéria ou do vídeo na seção correspondente.':'';
      return;
    }
    check.href=link.url;check.hidden=false;
    if(existing){
      const {item,pinned}=existing;
      const kind=item.video?'Este vídeo':'Esta notícia';
      hint.textContent=pinned?kind+' já está na capa.':kind+' já está na lista de '+(item.video?'vídeos.':'notícias.');
      summary.textContent=item.title+' · '+item.source;
      check.href=item.url;
      return;
    }
    hint.textContent='Buscando os dados do link…';
    controller=new AbortController();
    const {signal}=controller;
    timer=setTimeout(async()=>{
      if(signal.aborted||!form.isConnected||!form.closest('dialog')?.open)return;
      const meta=await lookup(link,signal).catch(()=>null);
      if(signal.aborted||!form.isConnected||!form.closest('dialog')?.open)return;
      set('title',meta?.title);
      set('source',meta?.source||link.site);
      set('area',meta?.area);
      set('date',meta?.date?.slice(0,10));
      if(!link.image)picture.automatic(meta?.image);
      hint.textContent=meta?.warning||(!meta?.title?'Não encontrei todos os dados. Complete os campos antes de publicar.':
        'Confira os dados sugeridos. Você pode editar qualquer campo.');
    },450);
  }
  fields.url.addEventListener('input',changed);
  fields.url.addEventListener('change',changed);
  form.closest('dialog').addEventListener('close',stop,{once:true});
  return ()=>{
    const {link,existing}=validate();
    stop();
    return {link,existing,photo:link.url===current?picture.read(link):null};
  };
}
