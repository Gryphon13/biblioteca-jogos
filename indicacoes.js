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

export function completeLink(form,video,lookup,find){
  const fields=form.elements,check=form.querySelector('[data-check-link]'),hint=form.querySelector('[data-lookup]');
  const picture=form.querySelector('[data-picture]'),imageLink=picture.querySelector('a');
  const frame=picture.querySelector('[data-preview-frame]'),option=picture.querySelector('label');
  const details=form.querySelector('[data-new-link]'),summary=form.querySelector('[data-existing]');
  const submit=form.querySelector('[type=submit]');
  let timer,controller,current,image;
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
  function preview(src,optional=false,isVideo=video){
    if(!src)return;
    let url;
    try{url=new URL(src)}catch{return}
    if(url.protocol!=='https:'||url.username||url.password)return;
    if(optional){
      image=url.href;
      fields.includeImage.checked=true;
    }
    option.hidden=!optional;
    imageLink.href=url.href;
    picture.hidden=false;
    const img=new Image();
    img.alt=isVideo?'Miniatura do vídeo':'Imagem da notícia';
    img.referrerPolicy='no-referrer';
    const message=document.createElement('span');
    message.textContent='Carregando imagem…';
    frame.replaceChildren(message);
    // A resposta só pode atualizar a prévia que iniciou a consulta.
    img.onload=()=>message.replaceWith(img);
    img.onerror=()=>{message.textContent='Não foi possível mostrar a imagem aqui.'};
    img.src=url.href;
  }
  function changed(){
    let link,existing;
    try{({link,existing}=validate())}catch{}
    if(link&&current===link.url)return;
    stop();
    current=link?.url;
    image=null;picture.hidden=true;imageLink.removeAttribute('href');frame.replaceChildren();
    fields.includeImage.checked=false;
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
    preview(existing?.item.image||link.image,false,existing?.item.video??video);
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
      if(!link.image)preview(meta?.image,true);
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
    if(link.url===current&&fields.includeImage.checked&&image)link.image=image;
    return {link,existing};
  };
}
