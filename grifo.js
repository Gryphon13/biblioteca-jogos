import {openPost} from './extra-post.js?v=ug155';
import {editionText,updateDrafts} from './edicao-link.js?v=ug174';
import {shareButton,pageURL} from './compartilhar.js?v=ug174';
import {protect,localCopy,saveNewDraft} from './edicao.js?v=ug170';

const $=q=>document.querySelector(q);
const good=s=>typeof s==='string'&&s.startsWith('data:image/jpeg;base64,/9j/');
const external=s=>/^https:\/\/[^\s]+$/i.test(s||'')?s:'';
const day=d=>new Date(d).toLocaleDateString('pt-BR');
const stamp=r=>Date.parse(r.updated_at);
const photo=(r,i)=>`/extra/grifo-${r.id}/${stamp(r)}-${i}.jpg`;
const blank=()=>({title:'',tag:'',line:'',scene:'',alt:'',url:'',credit:''});
const card=x=>Object.fromEntries(Object.keys(blank()).map(k=>[k,String(x?.[k]||'')]));
function normalized(c={}){
  return {headline:c.headline||'',subtitle:c.subtitle||'',works:c.works||[],albumCover:card(c.albumCover),
    items:c.items?.length?c.items.map(card):[blank()],music:{title:c.music?.title||'',artist:c.music?.artist||'',url:c.music?.url||''}};
}
function checkGrifo(c){
  const problems=[];
  if(!c.headline.trim())problems.push('Dê um título à edição.');
  if(c.items.length<1||c.items.length>19)problems.push('Inclua de 1 a 19 cartões além da capa.');
  for(const [i,p] of [c.albumCover,...c.items].entries()){
    const where=i?'Cartão '+i:'Capa',fields=[];
    if(!good(p.scene))fields.push('imagem');
    if(i&&!p.title.trim())fields.push('título');
    if(i&&!p.line.trim())fields.push('texto');
    if(p.url&&!external(p.url))fields.push('link https');
    if(fields.length)problems.push(where+' · confira '+fields.join(', ')+'.');
  }
  if(c.music?.url&&!external(c.music.url))problems.push('Confira o link da música.');
  return problems.join('\n');
}
function showIssues(issue){window.alert(issue)}
function studioDraft(row,original={}){
  const c=normalized(row.content);
  return {...c,kind:'Grifo nosso',grifoId:row.id,grifoRevision:row.revision,
    palette:original.palette||'azul',section:'#escolhas/'+row.id,delivery:c.music.title?'music':'manual',
    date:new Date().toISOString().slice(0,10),editorial:true,
    caption:original.caption||[c.headline,c.subtitle,...c.items.map(x=>x.line)].filter(Boolean).join('\n\n'),
    whatsapp:original.whatsapp||[c.headline,c.subtitle].filter(Boolean).join('\n\n'),
    storyHeadline:original.storyHeadline||c.headline,storySubtitle:original.storySubtitle||c.subtitle};
}
async function prepare(source,app,scale=1,x=50,y=50){
  let url=source;
  if(source instanceof Blob)url=URL.createObjectURL(source);
  else if(external(source)){
    if(!app.owner()||!await app.ensureSession())throw Error();
    const data=await app.api('/functions/v1/ug-instagram',{method:'POST',body:JSON.stringify({action:'scene',url:source})});
    url=data.src;
  }else if(!good(source)&&!/^covers\/[^?#]+$/.test(source))throw Error();
  try{
    const img=new Image();img.src=url;await img.decode();
    const canvas=document.createElement('canvas'),w=img.naturalWidth/scale,h=img.naturalHeight/scale;
    const k=Math.min(1,1250/Math.max(w,h));
    canvas.width=Math.max(1,Math.round(w*k));canvas.height=Math.max(1,Math.round(h*k));
    canvas.getContext('2d').drawImage(img,(img.naturalWidth-w)*x/100,(img.naturalHeight-h)*y/100,w,h,0,0,canvas.width,canvas.height);
    for(const q of [.85,.74,.60,.45,.33]){
      const src=canvas.toDataURL('image/jpeg',q);
      if(src.length<188000||q===.33)return src;
    }
  }finally{if(source instanceof Blob)URL.revokeObjectURL(url)}
}

function setupGrifo({app,request,getAll,isAdmin,modal,close,esc,works,refresh,retry}){

  let published=[],loaded=false,settled=false,listRequest,canRetry=false;
  const list='id,revision,headline:content->>headline,subtitle:content->>subtitle,works:content->works,updated_at';
  const find=id=>published.find(r=>r.id===id);
  // Só leituras públicas têm prazo. Uma falha não cancela a edição nem uma publicação.
  const deadline=()=>AbortSignal.timeout(20000);
  const quickFailure=started=>performance.now()-started<10000;
  const read=path=>request(path,'GET',undefined,deadline());
  const desk=id=>request('ug_grifo_desk?id=eq.'+id+'&select=*').then(a=>a[0]);
  const action=(name,row,fields={})=>request('rpc/ug_grifo_edit','POST',{action:name,item:row?.id||null,expected:row?.revision||null,fields});
  const share=r=>shareButton(pageURL('escolhas/'+r.id),'Grifo nosso · '+r.headline,'','', 'pick')
    .replace('data-public-url=',`data-grifo-version="${stamp(r)}" data-public-url=`);
  function load(force=false){
    if(listRequest&&!force)return listRequest;
    const started=performance.now();
    canRetry=false;
    const pending=read('ug_grifos?select='+list+',published_at,featured&order=published_at.desc').then(rows=>{
      if(pending!==listRequest)return listRequest;
      published=rows;loaded=true;
    }).catch(()=>{
      if(pending!==listRequest)return listRequest;
      published=[];loaded=false;canRetry=quickFailure(started);
    }).finally(()=>{
      if(pending===listRequest){settled=true;listRequest=null}
    });
    listRequest=pending;
    return pending;
  }
  const all=()=>published;
  // Busca sob demanda, apenas na versão pública e sem baixar as imagens dos cartões.
  let searchRequest;
  const keyOf=r=>r.id+':'+r.revision;
  const positions=new Map(),texts=new Map();
  const searchable=()=>published.map(r=>({...r,reader:texts.get(keyOf(r))}));
  function openResult({grifo,revision,card}){
    const hash='#escolhas/'+encodeURIComponent(grifo),row=find(grifo);
    if(row&&row.revision===revision&&Number.isInteger(card))positions.set(keyOf(row),card);
    if(location.hash!==hash){location.hash=hash;return}
    // O navegador não emite hashchange para a edição que já está aberta.
    retry();
    requestAnimationFrame(()=>{
      if(location.hash===hash)$('#universe .gn-reader')?.scrollIntoView({block:'start'});
    });
  }
  function searchCards(){
    if(searchRequest)return searchRequest;
    if(!listRequest&&loaded&&published.every(r=>texts.has(keyOf(r))))return;
    searchRequest=readCards().finally(()=>{searchRequest=null});
    return searchRequest;
  }
  async function readCards(){
    if(listRequest||!loaded)await load();
    if(!loaded)throw Error('Arquivo indisponível');
    if(published.every(r=>texts.has(keyOf(r))))return;
    const rows=await getAll('ug_grifo_reader?select=*&order=id',deadline);
    // Uma edição pode mudar entre as duas consultas. Reconciliar uma única vez.
    if(rows.length!==published.length||rows.some(c=>find(c.id)?.revision!==c.revision))await load();
    if(!loaded)throw Error('Arquivo indisponível');
    for(const c of rows){
      if(find(c.id)?.revision!==c.revision)continue;
      texts.set(keyOf(c),c);
      cache.set(keyOf(c),Promise.resolve([c]));
    }
    if(published.some(r=>!texts.has(keyOf(r))))throw Error('Textos incompletos');
  }
  function hero(r,home=false){
    return `<section class="gn-reader ug-hero" data-gn="${esc(r.id)}" aria-label="Grifo nosso" aria-roledescription="carrossel">
      <div class="gn-page"><h1>${esc(r.headline)}</h1></div>
      <div class="gn-nav"><div class="gn-links">${home?`<a class="gn-more" href="#escolhas/${r.id}">Abrir edição ↗</a>`:''}
      <a href="#escolhas">Arquivo de grifos</a>${r.published_at?share(r):''}</div>
      <div class="gn-steps"><button type="button" aria-label="Anterior">‹</button><output></output><button type="button" aria-label="Próximo">›</button></div></div></section>`;
  }
  async function imageFallback(img,r,i){
    img.onerror=null;
    const prop=i?'items->'+(i-1):'albumCover';
    try{
      const [v]=await read('ug_grifos?id=eq.'+r.id+'&revision=eq.'+r.revision+'&select=src:content->'+prop+'->>scene');
      if(good(v?.src)){
        img.onload=()=>{img.hidden=false;img.onload=null};
        img.src=v.src;
      }
    }catch{img.alt='Foto indisponível · '+img.alt}
  }
  function reader(box,r,c,startAt=0){
    const cards=[{...c.albumCover,title:c.headline,line:c.subtitle},...c.items],area=box.querySelector('.gn-page');
    const [prev,next]=box.querySelectorAll('.gn-steps button');
    // A ordem do teclado acompanha as setas quando passam para baixo da foto.
    if(globalThis.ResizeObserver){
      const steps=prev.parentElement,nav=steps.parentElement;
      new ResizeObserver(([entry])=>{
        const compact=entry.contentRect.width<=675;
        if(compact===(steps.parentElement===box))return;
        const focus=steps.contains(document.activeElement)&&document.activeElement;
        if(compact)box.prepend(steps);else nav.append(steps);
        if(focus)focus.focus({preventScroll:true});
      }).observe(box);
    }
    const pool=c.works?.length?works():[];
    const related=(c.works||[]).map(id=>pool.find(x=>x.id===id)).filter(Boolean);
    const link=(url,text)=>external(url)?`<a target="_blank" rel="noopener noreferrer" href="${esc(url)}">${esc(text)} ↗</a>`:'';
    area.innerHTML=cards.map((p,i)=>`<article aria-hidden="${i!==0}" ${i?'inert':''}>
      <div class="gn-text"><div class="ug-overline"><i></i>Grifo nosso</div>
        <${i?'h2':'h1'}>${esc(p.title)}</${i?'h2':'h1'}>
        ${p.tag?`<small>${esc(p.tag)}</small>`:''}<p>${esc(p.line)}</p>
        <div class="gn-out">${!i?related.map(w=>`<a href="#obra/${encodeURIComponent(w.id)}">${esc(w.title)} ↗</a>`).join('')+link(c.music?.url,'Ouvir '+(c.music?.title||'música')):''}
        ${p.credit?`<span>${esc(p.credit)}</span>`:''}${link(p.url,'Fonte')}</div>
      </div><figure><img draggable="false" alt="${esc(p.alt||p.title)}"></figure></article>`).join('');
    let current=0,start;
    function show(n){
      if(n<0||n>=cards.length)return;
      if(n!==current&&area.children[current]?.contains(document.activeElement))
        (n>current?next:prev).focus({preventScroll:true});
      current=n;
      if(r.published_at)positions.set(keyOf(r),n);
      Array.from(area.children).forEach((node,i)=>{
        node.inert=i!==n;node.setAttribute('aria-hidden',String(i!==n));
        if(i!==n)return;
        const img=node.querySelector('img');
        if(img.hasAttribute('src'))return;
        if(good(cards[i].scene))img.src=cards[i].scene;
        else if(r.published_at){
          img.onerror=()=>imageFallback(img,r,i);
          img.src=photo(r,i);
        }
      });
      box.querySelector('output').textContent=(n+1)+' de '+cards.length;
      prev.setAttribute('aria-disabled',String(!n));
      next.setAttribute('aria-disabled',String(n===cards.length-1));
    }
    show(Math.min(startAt,c.items.length));
    prev.onclick=()=>show(current-1);next.onclick=()=>show(current+1);
    box.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();show(current+(e.key==='ArrowLeft'?-1:1))}};
    area.onpointerdown=e=>{start=[e.clientX,e.clientY]};
    area.onpointercancel=()=>start=null;
    area.onpointerup=e=>{
      if(!start)return;
      const dx=e.clientX-start[0],dy=e.clientY-start[1];start=null;
      if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.5)show(current+(dx<0?1:-1));
    };
  }
  const feature=()=>published.find(r=>r.featured);
  const cache=new Map();
  async function hydrate(box,r,onFailure){
    if(!box)return;
    const key=keyOf(r),started=performance.now();
    try{
      if(!cache.has(key))cache.set(key,read('ug_grifo_reader?id=eq.'+r.id+'&revision=eq.'+r.revision+'&select=*'));
      const [c]=await cache.get(key);
      if(!c||c.id!==r.id||c.revision!==r.revision)throw Error();
      texts.set(key,c);
      if(box.isConnected)reader(box,r,c,positions.get(key)||0);
    }catch{
      cache.delete(key);
      if(!box.isConnected)return;
      if(onFailure)return onFailure(quickFailure(started));
      box.replaceChildren();
      retryNotice(box,'Não consegui abrir este grifo.');
    }
  }
  function retryNotice(root,text,again=retry){
    const notice=document.createElement('p');
    notice.className='gn-retry';notice.setAttribute('role','status');
    notice.textContent=text+' ';
    const button=document.createElement('button');
    button.type='button';button.className='ug-link';button.textContent='Tentar novamente';
    button.onclick=async()=>{
      button.disabled=true;button.textContent='Carregando…';
      await load();if(button.isConnected)again();
    };
    notice.append(button);root.prepend(notice);
  }
  function archive(root){
    const id=location.hash.slice('#escolhas/'.length),r=find(id);
    if(r){
      root.innerHTML=hero(r);
      hydrate(root.firstElementChild,r);
      return;
    }
    if(!settled){
      root.insertAdjacentHTML('beforeend','<p role="status">Carregando o arquivo…</p>');
    }else if(!loaded){
      retryNotice(root,'Não consegui carregar o arquivo de grifos.');
    }else if(/^[a-f0-9-]{36}$/.test(id)&&![...root.querySelectorAll('[data-grifo]')].some(a=>a.dataset.grifo===id)){
      root.insertAdjacentHTML('afterbegin','<p role="status">Edição indisponível.</p>');
    }
    const rows=published.map(r=>`<article class="ug-archive gn-entry"><a href="#escolhas/${r.id}"><img loading="lazy" alt="">
      <span><strong>${esc(r.headline)}</strong><small>${day(r.published_at)}${r.featured?' · Na capa':''}</small>${esc(r.subtitle)}</span></a>${share(r)}</article>`).join('');
    root.querySelector('h1')?.closest('.ug-head')?.insertAdjacentHTML('afterend',`<p>Algumas coisas merecem mais do que uma indicação. Às vezes é um jogo, um disco, um livro ou um filme. Outras vezes, é a ligação inesperada entre eles.</p>${rows}`);
    root.querySelectorAll('.gn-entry img').forEach((img,i)=>{
      img.onerror=()=>imageFallback(img,published[i],0);
      img.src=photo(published[i],0);
    });
  }

  function edit(row,seed,start=0){
    if(!isAdmin())return;
    const account=app.user(),own=()=>isAdmin()&&account.id===app.user()?.id;
    const copy=localCopy(account,'grifo:'+(row?.id||'novo'),app.toast,row?.revision);
    const initial=normalized(row?.content||seed||{}),c=normalized(copy.recover()||initial);
    let dirty=JSON.stringify(initial)!==JSON.stringify(c)||!!seed,busy=false,n=Math.min(start,c.items.length);
    modal('Grifo nosso · Rascunho privado',`<form class="ug-form gn-form">
      <div class="gn-actions"><button type="button" class="tool" data-prev>Anterior</button>
      <select aria-label="Cartão"></select><button type="button" class="tool" data-next>Próximo</button></div>
      <div class="gn-fields"></div><div class="gn-actions"><button type="button" class="tool" data-add>+ Cartão</button>
      <button type="button" class="tool" data-up>↑ Subir</button><button type="button" class="tool" data-down>↓ Descer</button>
      <button type="button" class="tool" data-remove>Retirar</button></div>
      <details><summary>Música e fichas relacionadas</summary><div class="gn-related"></div></details>
      <details class="gn-check"><summary>Prévia da edição</summary><div></div></details>
      <small role="status"></small><div data-draft-versions hidden></div>
      <button class="tool" type="submit">Salvar rascunho</button></form>`);
    const f=$('.gn-form'),q=s=>f.querySelector(s),fields=q('.gn-fields'),note=q('[role=status]'),sel=q('select');
    const versions=q('[data-draft-versions]'),activeEditor=()=>own()&&f.isConnected;
    const stop=protect(f,()=>dirty||busy);
    const update=()=>{dirty=true;copy.write(c);q('.gn-check').open=false;versions.hidden=true;note.textContent='Alterações locais · salve para continuar em outro aparelho.'};
    function input(container,o,k,label,max,multi=false){
      const el=document.createElement(multi?'textarea':'input'),l=document.createElement('label');
      if(multi)el.rows=4;
      el.name=k==='subtitle'?'quote':k;el.maxLength=max;el.value=o[k]||'';
      l.textContent=label;l.append(el);container.append(l);
      el.oninput=()=>{o[k]=el.value;update()};
    }
    const related=q('.gn-related');
    input(related,c.music,'title','Música',120);input(related,c.music,'artist','Artista',120);input(related,c.music,'url','Link para ouvir',1500);
    const finder=document.createElement('input'),results=document.createElement('div');
    finder.type='search';finder.placeholder='Buscar ficha pelo título';finder.setAttribute('aria-label',finder.placeholder);
    related.append(finder,results);
    const pool=works(),norm=t=>t.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
    function refs(){
      const hits=pool.filter(w=>c.works.includes(w.id)||finder.value&&norm(w.title).includes(norm(finder.value)))
        .sort((a,b)=>Number(c.works.includes(b.id))-Number(c.works.includes(a.id))).slice(0,10);
      results.innerHTML=hits.map(w=>`<button class="ug-link" type="button" data-ref="${esc(w.id)}">${c.works.includes(w.id)?'Retirar':'Vincular'} · ${esc(w.title)}</button>`).join('');
    }
    results.onclick=e=>{
      const id=e.target.dataset.ref;if(!id)return;
      if(c.works.includes(id))c.works=c.works.filter(v=>v!==id);
      else if(c.works.length<6)c.works.push(id);else return app.toast('Até seis fichas por edição.');
      update();refs();render();
    };
    finder.oninput=refs;refs();
    function render(){
      sel.innerHTML='<option value="0">Capa</option>'+c.items.map((_,i)=>`<option value="${i+1}">Cartão ${i+1}</option>`).join('');
      sel.value=String(n);q('[data-prev]').disabled=!n;q('[data-next]').disabled=n===c.items.length;
      q('[data-add]').disabled=c.items.length>=19;q('[data-remove]').disabled=!n||c.items.length===1;
      q('[data-up]').disabled=n<2;q('[data-down]').disabled=!n||n===c.items.length;
      fields.replaceChildren();
      const p=n?c.items[n-1]:c.albumCover;
      if(n){
        input(fields,p,'title','Título do cartão',104);input(fields,p,'tag','Identificação',72);
        input(fields,p,'line','Texto',550,true);
      }else{input(fields,c,'headline','Título',104);input(fields,c,'subtitle','Frase de abertura',350,true)}
      const pics=document.createElement('div');fields.append(pics);
      pics.innerHTML=`<img alt="Prévia da foto" hidden><div class="gn-actions">
        <label class="tool">Escolher foto<input type="file" accept="image/*"></label><button type="button" class="tool" data-url>Link da imagem</button>
        ${c.works.map(id=>pool.find(w=>w.id===id)).filter(w=>w?.cover).map(w=>`<button type="button" class="tool" data-cover="${esc(w.id)}">Capa · ${esc(w.title)}</button>`).join('')}</div>
        <details><summary>Ajustar enquadramento</summary>${['Zoom','Horizontal','Vertical'].map((l,i)=>`<label>${l}<input type="range" min="${i?0:100}" max="${i?100:300}" value="${i?50:100}"></label>`).join('')}
        <button class="tool" type="button" data-crop>Aplicar recorte</button></details>`;
      const img=pics.querySelector('img'),ranges=[...pics.querySelectorAll('[type=range]')];
      const preview=()=>{img.hidden=!good(p.scene);if(!img.hidden)img.src=p.scene;pics.querySelector('details').hidden=img.hidden};
      preview();
      async function setPhoto(src,z,x,y,crop=false){
        if(!src||busy)return;
        busy=true;note.textContent='Preparando foto…';
        try{
          const value=await prepare(src,app,z,x,y);
          if(!f.isConnected||!own())return;
          if(!crop){p.scene=value;preview();update()}else img.src=value;
        }catch{note.textContent='Não consegui abrir essa imagem. Tente escolher uma foto do aparelho.'}
        finally{busy=false;if(note.textContent==='Preparando foto…')note.textContent=''}
      }
      pics.querySelector('input').onchange=e=>setPhoto(e.target.files[0]);
      q('[data-url]').onclick=()=>setPhoto(prompt('Link https da imagem')?.trim());
      for(const b of pics.querySelectorAll('[data-cover]'))b.onclick=()=>setPhoto(pool.find(w=>w.id===b.dataset.cover)?.cover);
      for(const el of ranges)el.onchange=()=>setPhoto(p.scene,ranges[0].value/100,+ranges[1].value,+ranges[2].value,true);
      q('[data-crop]').onclick=()=>{if(!busy&&good(img.src)){p.scene=img.src;update();render()}};
      input(fields,p,'alt','Descrição da foto',240);input(fields,p,'credit','Crédito ou fonte',120);input(fields,p,'url','Link da fonte',1500);
    }
    function go(i){
      if(busy){sel.value=String(n);return}
      n=i;render();
    }
    sel.onchange=()=>go(+sel.value);q('[data-prev]').onclick=()=>go(n-1);q('[data-next]').onclick=()=>go(n+1);
    q('[data-add]').onclick=()=>{if(!busy){c.items.splice(n,0,blank());update();go(n+1)}};
    q('[data-remove]').onclick=()=>{if(!busy&&confirm('Retirar este cartão do rascunho?')){c.items.splice(n-1,1);update();go(n-1)}};
    function move(d){if(!busy){c.items.splice(n-1+d,0,c.items.splice(n-1,1)[0]);update();go(n+d)}}
    q('[data-up]').onclick=()=>move(-1);q('[data-down]').onclick=()=>move(1);
    q('.gn-check').ontoggle=()=>{
      const el=q('.gn-check div');el.replaceChildren();
      if(q('.gn-check').open){
        el.innerHTML=hero({id:'preview',headline:c.headline});reader(el.firstElementChild,{},c);
        el.querySelectorAll('a').forEach(a=>a.onclick=e=>e.preventDefault());
      }
    };
    render();
    f.onsubmit=async e=>{
      e.preventDefault();if(busy||!own())return;
      if(!c.headline.trim()){note.textContent='Dê um título à capa.';return}
      if(new Blob([JSON.stringify(c)]).size>2170000){note.textContent='A edição ultrapassa 2,17 MB. Reduza as fotos antes de salvar.';return}
      busy=true;f.inert=true;versions.hidden=true;
      try{
        if(row)await action('save',row,c);
        else await saveNewDraft({copy,content:c,active:activeEditor,read:desk,
          write:base=>action('save',base||{id:copy.draftId},c)});
        if(!activeEditor())return;
        stop();copy.clear();if(f.isConnected)close();
        app.toast('Rascunho salvo na Central editorial.');panel();
        document.querySelector('#ug-studio')?.dispatchEvent(new Event('source-saved'));
      }catch(error){
        if(!activeEditor())return;
        const latest=error.draftConflict;
        if(latest){
          note.textContent=error.canRetry?'Compare os cartões. Para usar a versão deste aparelho, toque em Salvar rascunho de novo e confirme.':
            'O grifo mudou no site. Compare e copie o que quiser manter antes de reabrir a edição pela Curadoria.';
          versions.replaceChildren();
          for(const [label,content] of [['Neste aparelho',c],['Site · versão '+latest.revision,normalized(latest.content)]]){
            const box=document.createElement('details');
            box.innerHTML='<summary>'+esc(label)+'</summary>'+hero({id:'preview',headline:content.headline});
            const info=document.createElement('p');
            info.style.overflowWrap='anywhere';
            const music=[content.music.title,content.music.artist,content.music.url].filter(Boolean);
            const fields=[music.length?'Música · '+music.join(' · '):'Sem música',
              ...content.works.map(id=>'Ficha · '+(works().find(w=>w.id===id)?.title||id))];
            for(const [index,p] of [content.albumCover,...content.items].entries()){
              const name=index?'Cartão '+index:'Capa';
              if(p.alt)fields.push(name+' · Descrição da foto · '+p.alt);
              if(p.url)fields.push(name+' · Fonte · '+p.url);
            }
            info.textContent=fields.join('\n');
            info.style.whiteSpace='pre-line';
            box.append(info);
            versions.append(box);
            reader(box.querySelector('[data-gn]'),{},content);
            box.querySelectorAll('a').forEach(a=>a.onclick=e=>e.preventDefault());
          }
          versions.hidden=false;
        }else note.textContent='Não consegui confirmar o salvamento. Confira a conexão e tente novamente no mesmo rascunho. Se a edição mudou, copie seus textos antes de reabrir.';
      }
      finally{f.inert=false;busy=false}
    };
  }

  async function convert(post){
    if(!isAdmin())return;
    const src=post.content,c=normalized({...src,works:src.workId?[src.workId]:[],albumCover:src.albumCover||src.items[0]});
    if(!confirm('Criar um rascunho privado no Grifo nosso? A pauta original será preservada.'))return;
    for(const p of [c.albumCover,...c.items]){
      if(good(p.scene))continue;
      try{p.scene=await prepare(p.scene,app)}catch{p.scene=''}
    }
    if(isAdmin())edit(null,c);
  }
  function studio(row){
    const issue=checkGrifo(normalized(row.content));
    if(issue)return showIssues(issue);
    return request('ug_divulgacao?select=id,revision,content&status=neq.archived&content->>grifoId=eq.'+row.id+'&order=updated_at.desc&limit=1').then(async ([existing])=>{
      if(!isAdmin())return;
      if(existing){
        modal('Divulgação existente',`<p>A versão da Central pode ter alterações próprias. O site continua independente.</p>
          <div class="gn-actions"><button class="tool" data-open-post>Abrir a existente</button><button class="tool" data-create-post>Criar outra com o texto atual</button></div>`);
        $('[data-open-post]').onclick=()=>{close();openPost(existing.id)};
        $('[data-create-post]').onclick=()=>create().catch(()=>app.toast('Não foi possível preparar as artes.'));
      }else await create();
      async function create(){
        const id='grifo-'+crypto.randomUUID();
        const c=studioDraft(row);
        const linked=find(row.id)?.revision===row.revision?editionText(c,pageURL(c.section.slice(1))):c;
        await request('ug_divulgacao','POST',{id,content:linked.caption.length<=2200?linked:c});
        if($('#ug-modal').open)close();
        openPost(id);
      }
    });
  }
  async function panel(root=$('#cr-grifos'),only=''){
    if(!root||!isAdmin())return;
    const btn=(action,label)=>`<button type="button" class="tool" data-gn-action="${action}">${label}</button>`;
    root.innerHTML='<p>Conferindo edições…</p>';
    try{
      const rows=await request('ug_grifo_desk?select='+list+'&order=updated_at.desc');
      if(!root.isConnected||!isAdmin())return;
      root.innerHTML=`<div class="gn-actions">${btn('new','+ Novo grifo')}<a class="ug-link" href="#escolhas">Arquivo público ↗</a></div>
      <p>Salvar mantém as alterações privadas. Publicar no site e preparar o Instagram são decisões separadas.</p>`+
        rows.filter(r=>!only||r.id===only).map(r=>{
          const live=find(r.id),pending=live&&live.revision!==r.revision;
          return `<article class="gn-row" data-id="${r.id}"><small>${live?(live.featured?'Na capa':'No arquivo')+(pending?' · revisão privada':''):'Rascunho privado'} · ${day(r.updated_at)} · v${r.revision}</small>
            <h3>${esc(r.headline)}</h3><div class="gn-actions">${btn('edit','Editar')}${btn('preview','Prévia')}${btn('history','Versões')}${btn('studio','Preparar divulgação')}
            ${!live||pending?btn('publish','Publicar só no arquivo'):''}${!live?.featured||pending?btn('feature',pending?'Publicar revisão na capa':'Publicar na capa'):''}
            ${live?.featured?btn('remove','Retirar da capa'):''}${live?share(live)+btn('withdraw','Voltar para rascunho'):btn('delete','Excluir rascunho')}</div></article>`;
        }).join('');
      root.onclick=async e=>{
        const b=e.target.closest('[data-gn-action]');if(!b||b.disabled||!isAdmin())return;
        const a=b.dataset.gnAction,id=b.closest('article')?.dataset.id;
        if(a==='new')return edit();
        b.disabled=true;
        try{
          const r=await desk(id);
          if(!isAdmin()||!root.isConnected)return;
          if(!r||r.revision!==rows.find(v=>v.id===id)?.revision)throw Error();
          if(a==='edit')return edit(r);
          if(a==='preview'){
            modal('Prévia privada',hero({id,headline:r.content.headline}));
            reader($('#ug-modal [data-gn]'),r,r.content);
            return;
          }
          if(a==='studio')return await studio(r);
          if(a==='history'){
            const past=await request('ug_grifo_history?id=eq.'+id+'&select=revision,updated_at&order=revision.desc');
            if(!isAdmin())return;
            modal('Versões do grifo',past.map(v=>btn('v'+v.revision,(v.revision?'Versão '+v.revision:'Original da Central')+' · '+day(v.updated_at))).join(' ')||'Esta é a primeira versão.');
            for(const el of $('#ug-body').querySelectorAll('[data-gn-action]'))el.onclick=async()=>{
              const [v]=await request('ug_grifo_history?id=eq.'+id+'&revision=eq.'+el.dataset.gnAction.slice(1)+'&select=content').catch(()=>[]);
              if(v&&isAdmin())edit({...r,content:v.content});
            };
            return;
          }
          const issue=checkGrifo(r.content);
          if(['publish','feature'].includes(a)&&issue)return showIssues(issue);
          const msg={remove:'Retirar da capa e manter no arquivo?',withdraw:'Retirar do site e voltar para rascunho privado?',delete:'Excluir este rascunho e seu histórico definitivamente?',
            feature:'Publicar na capa e no arquivo? O destaque anterior ficará no arquivo.',publish:'Publicar somente no arquivo, fora da capa?'};
          const deletedCopy=a==='delete'?localCopy(app.user(),'grifo:'+id,app.toast):null;
          deletedCopy?.capture();
          if(!confirm(msg[a]+(['publish','feature'].includes(a)?' A prévia irá para o repositório público e poderá permanecer no histórico mesmo após despublicar. Nenhum post será enviado.':'')))return;
          await action(a,r);
          deletedCopy?.clear();
          await load(true);refresh();panel();
          if(only)$('#ug-studio')?.dispatchEvent(new Event('source-saved'));
          app.toast('Grifo atualizado.');
          if(!only&&['feature','publish','withdraw'].includes(a)){
            await updateDrafts(app,'grifoId',r,a!=='withdraw').catch(()=>app.toast('Grifo atualizado. Confira o link na legenda da Central.'));
          }
        }catch{app.toast('Reabra a Curadoria para conferir a versão atual.')}
        finally{b.disabled=false}
      };
    }catch{root.textContent='Não consegui abrir as edições. Reabra a Curadoria.'}
  }
  async function open(id,index=0){
    const r=await desk(encodeURIComponent(id));
    if(!r||!isAdmin()||!$('#ug-studio'))throw Error();
    edit(r,null,index);
  }
  function preview(target,content,index){
    target.innerHTML=hero({id:'preview',headline:content.headline});
    reader(target.firstElementChild,{},content,index);
  }
  return {open,preview,load,settled:()=>settled,failed:()=>settled&&!loaded,canRetry:()=>canRetry||!!listRequest,retryNotice,all,searchCards,searchable,openResult,feature,hero,hydrate,archive,panel,convert,newFrom:w=>edit(null,w?{headline:w.title,works:w.game?.private||w.published===false?[]:[w.id]}:null)};

}
export {setupGrifo,checkGrifo,studioDraft};
