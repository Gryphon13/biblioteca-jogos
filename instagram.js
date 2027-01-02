import {postLink} from './supabase/functions/ug-instagram/story-link.js?v=ug175';
import {paint} from './ranking-art.js?v=ug163';

const fold=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const day=s=>s.split('-').reverse().join('/');
export const deal=p=>p.series.startsWith('Garimpo')?' · Oferta da época':'';
const external='target="_blank" rel="noopener noreferrer"';
const creator=w=>w.creator==='Biblioteca de jogos'?'':w.creator;
export const terms=p=>[p.subtitle,...p.related.flatMap(w=>[w.title,creator(w)])];
export const findPosts=(posts,q,series)=>posts.filter(p=>{
  if(series&&p.series!==series)return false;
  const text=fold([p.title,p.series,...terms(p)].join(' '));
  return fold(q).split(' ').every(word=>text.includes(word));
});
export const relatedPosts=(posts,id,esc)=>posts.filter(p=>p.related.some(w=>w.id===id)).map(p=>
  `<a class="ug-link ia-related" ${external} href="${esc(p.url)}"><strong>No Instagram · ${esc(p.series)}</strong> · ${day(p.published)}${deal(p)}<br>${esc(p.title)} ↗</a>`).join('');

export function instagramArchive(app,esc){
  let posts=[],pending,loaded=0,epoch=0,lastQuery='',lastSeries='',limit=12;
  const api=(covers=null)=>app.api('/rest/v1/rpc/ug_instagram_archive',{
    method:'POST',body:JSON.stringify({covers}),access:false,signal:AbortSignal.timeout(12000)
  });
  const fresh=()=>loaded&&Date.now()-loaded<60000;
  function load(){
    if(fresh())return Promise.resolve(posts);
    const seq=epoch;
    return pending??=api().then(data=>{
      if(seq!==epoch)return load();
      posts=data.filter(p=>postLink(p.url)&&p.title);
      loaded=Date.now();return posts;
    }).finally(()=>{if(seq===epoch)pending=null});
  }
  function invalidate(){epoch++;loaded=0;pending=null;posts=[]}
  function render(root,open){
    const current=root.querySelector('#ia-page');
    if(current&&(pending||fresh()||current.contains(document.activeElement)))return;
    root.innerHTML=`<section id="ia-page"><div class="ia-heading"><h1>No Instagram</h1>
      <a class="ug-link" href="https://www.instagram.com/universo.gryphon/" ${external}>@universo.gryphon ↗</a></div>
      <div class="ia-controls"><input type="search" aria-label="Buscar publicações por título, autor ou obra" placeholder="Buscar título, autor ou obra">
      <select aria-label="Filtrar por quadro"><option value="">Todos os quadros</option></select></div>
      <p role="status">Carregando publicações…</p><div class="ia-grid"></div><button class="tool" hidden>Mostrar mais</button></section>`;
    const page=root.firstElementChild,field=page.querySelector('input'),select=page.querySelector('select'),
      count=page.querySelector('p'),grid=page.querySelector('.ia-grid'),more=page.querySelector('button');
    const cache=new Map(),loading=new Set();
    let ready=false,show=()=>{};
    field.value=lastQuery;
    select.disabled=true;
    field.oninput=select.onchange=()=>{
      lastQuery=field.value;limit=12;
      if(ready){lastSeries=select.value;draw()}
    };
    grid.onclick=e=>{
      const link=e.target.closest('.ia-works a[href^="#obra/"]');
      if(!open||!link||e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      e.preventDefault();open(decodeURIComponent(link.hash.slice(6)));
    };
    function draw(){
      const matches=findPosts(posts,field.value,select.value),batch=matches.slice(0,limit);
      count.textContent=matches.length===1?'1 publicação':matches.length?matches.length+' publicações':'Nenhuma publicação encontrada.';
      more.hidden=limit>=matches.length;
      grid.innerHTML=batch.map(p=>`<article>
        <a class="ia-post" ${external} href="${esc(p.url)}">
          <div class="ia-cover"><span>${esc(p.title)}</span></div>
          <small>${esc(p.series)} · ${day(p.published)}${deal(p)}</small>
          <h2>${esc(p.title)}</h2><span class="ug-link">Ver no Instagram ↗</span>
        </a>
        ${p.related.length?`<div class="ia-works">${p.related.map(w=>`<a href="${w.id.startsWith('cp:')?'#contraponto/ler/'+encodeURIComponent(w.id.slice(3)):'#obra/'+encodeURIComponent(w.id)}">${esc(w.title)}</a>`).join('')}</div>`:''}
        </article>`).join('');
      show=()=>batch.forEach((p,i)=>{
        const src=cache.get(p.url);
        if(!src||!page.isConnected)return;
        const box=grid.children[i].querySelector('.ia-cover');
        if(box.querySelector('img'))return;
        const img=new Image();img.alt='';img.loading='lazy';img.src=src;box.replaceChildren(img);
      });
      show();
      const missing=batch.map(p=>p.url).filter(key=>!cache.has(key)&&!loading.has(key));
      for(let i=0;i<missing.length;i+=12){
        const keys=missing.slice(i,i+12);
        keys.forEach(k=>loading.add(k));
        api(keys).then(data=>{
          for(const p of data)cache.set(p.url,p.thumb?'data:image/jpeg;base64,'+p.thumb:null);
          show();
        }).catch(()=>{}).finally(()=>keys.forEach(k=>loading.delete(k)));
      } // Manter o título e o link quando a imagem falhar.
    }
    function start(){
      load().then(()=>{
        if(!page.isConnected)return;
        for(const name of [...new Set(posts.map(p=>p.series))].sort((a,b)=>a.localeCompare(b,'pt-BR')))select.add(new Option(name,name));
        ready=true;select.disabled=false;
        if([...select.options].some(o=>o.value===lastSeries))select.value=lastSeries;
        more.onclick=()=>{
          const first=limit;limit+=12;draw();
          grid.children[first]?.querySelector('.ia-post')?.focus();
        };
        draw();
      }).catch(()=>{
        count.textContent='Não foi possível carregar as publicações. ';
        const retry=document.createElement('button');retry.className='tool';retry.textContent='Tentar novamente';
        retry.onclick=()=>{count.textContent='Carregando…';start()};count.append(retry);
      });
    }
    start();
  }
  return {render,load,invalidate,posts:()=>posts,search:()=>fresh()?undefined:load()};
}

// Só a ficha já escolhida entra sozinha. Coincidências por nome exigem confirmação.
export function suggestedWorks(c,works){
  const titles=new Set([c.headline,...(c.items||[]).map(i=>i.title)].map(fold).filter(Boolean));
  return works.filter(w=>w.id!==c.workId&&titles.has(fold(w.title)));
}
export function thumbnail(content,pictures,custom){
  const art=document.createElement('canvas'),mini=document.createElement('canvas');
  paint(art,content,false,0,pictures,custom);
  mini.width=360;mini.height=450;
  const ctx=mini.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(art,0,0,360,450);
  return mini.toDataURL('image/jpeg',.81).split(',')[1];
}
// Só identificadores, nunca imagens ou legendas. A reserva da fila usa milissegundos
// em ISO. O registro manual só ganha o horário completo ao reler o banco.
export function pendingLinks(owner){
  const memory=new Map();
  const key=j=>'ug:ig-works:'+JSON.stringify([owner,j.post,j.revision,j.manual?'manual':Date.parse(j.due)]);
  function read(k){
    if(memory.has(k))return memory.get(k);
    try{return localStorage.getItem(k)}catch{return null}
  }
  function put(k,raw){
    try{
      localStorage.setItem(k,raw);
      if(localStorage.getItem(k)===raw){memory.delete(k);return true}
    }catch{}
    memory.set(k,raw);return false;
  }
  function remove(k){
    memory.delete(k);
    try{localStorage.removeItem(k)}catch{}
  }
  // Antes da resposta não existe recibo. Uma seleção provisória nunca é
  // aplicada sozinha, nem mesmo se o horário no histórico for compatível.
  const provisional=j=>'ug:ig-start:'+JSON.stringify([owner,j.post,j.revision,!!j.manual]);
  const code=url=>postLink(url)?.split?.('/')[4]||null;
  function tickets(){
    const own=k=>k.startsWith('ug:ig-start:')||k.startsWith('ug:ig-works:');
    const keys=new Set([...memory.keys()].filter(own));
    try{for(const k of Object.keys(localStorage))if(own(k))keys.add(k)}catch{}
    return [...keys];
  }
  function copy(k){
    try{
      const exact=k.startsWith('ug:ig-works:');
      const [account,post,revision,mode]=JSON.parse(exact?k.slice('ug:ig-works:'.length):k.slice('ug:ig-start:'.length,k.lastIndexOf(':')));
      const manual=exact?mode==='manual':mode;
      if(!owner||account!==owner||!Number.isInteger(revision)||typeof manual!=='boolean')return null;
      const data=JSON.parse(read(k));
      if(!Array.isArray(data?.ids)||!data.ids.every(id=>typeof id==='string'))return null;
      if(exact&&!manual&&Number.isFinite(mode))data.due=new Date(mode).toISOString();
      if(!Number.isFinite(data.at))data.at=Date.parse(data.due)||null;
      return {key:k,post,revision,manual,data,exact};
    }catch{return null}
  }
  function same(a,b){
    return Array.isArray(b)&&JSON.stringify(a)===JSON.stringify(b);
  }
  return {
    start(j,ids){
      const data={ids,at:Date.now(),previous:j.due,code:code(j.link),from:j.from};
      const key=provisional(j)+':'+crypto.randomUUID();
      return {key,stored:!!owner&&put(key,JSON.stringify(data))};
    },
    finish(ticket){
      if(ticket)remove(ticket.key);
    },
    refused(ticket){
      const entry=copy(ticket.key);
      if(!entry)return;
      put(ticket.key,JSON.stringify({...entry.data,refused:true}));
      // Só recusas definitivas são equivalentes. Uma tentativa ainda sem
      // resposta pode ganhar um recibo próprio. Priorize a cópia durável.
      const duplicates=[];
      for(const k of tickets()){
        const other=copy(k);
        if(other?.post!==entry.post||other.exact||!other.data.refused||
          other.revision!==entry.revision||other.manual!==entry.manual||
          (other.data.from??other.revision)!==(entry.data.from??entry.revision)||
          !same(other.data.ids,entry.data.ids))continue;
        duplicates.push({k,stored:this.stored(k,other.data.ids),at:other.data.at});
      }
      duplicates.sort((a,b)=>b.stored-a.stored||b.at-a.at||b.k.localeCompare(a.k));
      for(const {k} of duplicates.slice(1))remove(k);
    },
    // Escolher uma cópia não confirma nem cria uma tentativa de publicação.
    // No registro de um rascunho a revisão só avança se o servidor o aceitar.
    choices(item,j){
      const options=[];
      for(const k of tickets()){
        const entry=copy(k);
        if(entry?.post!==item.id)continue;
        const {data,revision,manual}=entry;
        const sent=j?.state==='sent'&&j.revision===item.revision;
        if(revision!==item.revision&&!(item.status==='draft'&&manual&&data.from===item.revision&&revision===item.revision+1))continue;
        if(data.from!=null&&data.from!==item.revision&&
          !(sent&&j.manual&&manual&&!data.refused&&code(j.link)===data.code))continue;
        const matched=sent&&manual===!!j.manual&&(entry.exact?k===key(j)&&(!manual||!data.due||data.due===j.due):!!data.due&&data.due===j.due);
        options.push({key:k,ids:data.ids,at:data.at,manual,matched,stored:this.stored(k,data.ids)});
      }
      return options.sort((a,b)=>Number(b.matched)-Number(a.matched)||b.at-a.at);
    },
    discard(option){
      const entry=copy(option.key);
      if(!entry||!same(entry.data.ids,option.ids))return false;
      remove(option.key);
      return !copy(option.key);
    },
    resolved(j,ids){
      if(!owner||!Array.isArray(ids))return;
      // Uma versão gravada não resolve as escolhas diferentes de outra aba.
      for(const k of tickets()){
        const entry=copy(k);
        if(entry?.post===j.post&&entry.revision===j.revision&&same(entry.data.ids,ids))remove(k);
      }
    },
    stored(k,ids){
      try{
        const copy=JSON.parse(localStorage.getItem(k));
        return !!copy&&JSON.stringify(copy.ids)===JSON.stringify(ids);
      }catch{return false}
    },
    persisted(j,ids){
      return this.stored(key(j),ids);
    },
    observe(rows,saved=[]){
      if(!owner)return;
      const keys=tickets();
      const posts=new Map(saved.map(p=>[p.id,p.revision])),jobs=new Map(rows.map(j=>[j.post,j]));
      for(const k of keys){
        const entry=copy(k);
        if(!entry)continue;
        const {post,revision}=entry,j=jobs.get(post);
        if(posts.get(post)>revision&&(!j||j.revision>revision))remove(k);
      }
      for(const row of rows){
        if(row.state==='sent'&&row.index_version>0&&!row.index_review)this.resolved(row,row.index_ids);
        else if(keys.length)this.candidates(row,keys);
      }
    },
    candidates(j,keys=tickets()){
      const found=[];
      if(!owner||!j.due)return found;
      const prefix=provisional(j)+':';
      for(const k of keys){
        if(!k.startsWith(prefix))continue;
        let data;
        try{data=JSON.parse(read(k))}catch{continue}
        if(data?.refused||!Array.isArray(data?.ids)||!data.ids.every(id=>typeof id==='string'))continue;
        if(data.due){
          if(data.due!==j.due)continue;
        }else{
          // Outra aba pode ainda estar lendo a fila ou uma falha anterior.
          // A proximidade dos horários não identifica essa tentativa.
          if(j.state!=='sent')continue;
          if(!(Math.abs(Date.parse(j.due)-data.at)<120000)||j.due===data.previous)continue;
          if(j.manual&&code(j.link)!==data.code)continue;
          data.due=j.due;
          put(k,JSON.stringify(data));
        }
        if(j.state==='sent')found.push({key:k,at:data.at,ids:data.ids});
      }
      return found;
    },
    remember(j,ids,ticket){
      if(!owner)return false;
      const original=ticket&&copy(ticket.key);
      const k=key(j),raw=JSON.stringify({due:j.manual?j.due:null,at:original?.data.at||Date.now(),ids});
      const stored=put(k,raw);
      // Preserve o original durável se não couber o recibo no aparelho.
      if(original){
        if(stored||!this.stored(ticket.key,ids))remove(ticket.key);
        else memory.delete(k);
      }
      return stored;
    },
    recover(j){
      if(!owner||j.state!=='sent'||j.index_version&&!j.index_review)return null;
      try{
        const data=JSON.parse(read(key(j)));
        if(!data||data.due&&data.due!==j.due)return null;
        if(Array.isArray(data.ids)&&data.ids.every(id=>typeof id==='string')){
          // Se a leitura do horário falhou logo após o registro manual, fixe-o
          // na primeira confirmação. Um registro enviado não pode ser refeito.
          if(j.manual&&!data.due&&j.due)this.remember(j,data.ids);
          return data.ids;
        }
      }catch{}
      return null;
    },
    clear(j){
      if(!owner)return;
      remove(key(j));
    }
  };
}

export const maxArchiveWorks=60;
export function indexEditor(node,ctx,content,job,save,onPick,pendingPicks=null){
  const works=[...new Map(ctx.indexWorks().map(w=>[w.id,w])).values()];
  const original=job?.ids??content.archiveWorks??[content.workId].filter(Boolean);
  const selected=new Set(pendingPicks??original);
  const choices=suggestedWorks(content,works);
  node.innerHTML=`<summary>No Instagram · fichas relacionadas</summary>
    ${job?`<label>Link do post<input type="url" value="${ctx.esc(job.link||'')}" placeholder="https://www.instagram.com/p/…"></label>`:''}
    <div data-copies hidden></div><div data-archived hidden></div><div data-picked></div><label>Buscar uma ficha<input type="search" placeholder="Título ou autor"></label>
    <small aria-live="polite"></small><div data-found></div>
    ${job?'<button type="button" class="tool">Salvar no arquivo</button><button type="button" class="tool" data-thumbnail>Atualizar miniatura</button><button type="button" class="tool" data-skip-thumb hidden>Manter sem miniatura</button>':''}<small role="status"></small>`;
  const search=node.querySelector('[type=search]'),picked=node.querySelector('[data-picked]'),found=node.querySelector('[data-found]');
  const labels=new Map(works.map(w=>[w.id,[w.title,w.kind,creator(w)].filter(Boolean).join(' · ')]));
  const copies=node.querySelector('[data-copies]'),archived=node.querySelector('[data-archived]');
  const note=node.querySelector('[role=status]');
  const names=ids=>ids.map(id=>labels.get(id)||'Ficha indisponível').join(' • ')||'Seleção vazia';
  let rendered,readOnly=false;
  function button(id,remove){
    const b=document.createElement('button');b.className='tool';b.type='button';
    b.textContent=(remove?'Remover · ':'＋ ')+(labels.get(id)||'Ficha indisponível');
    b.disabled=readOnly;
    b.onclick=()=>{if(remove)selected.delete(id);else selected.add(id);draw();if(!job)onPick?.([...selected])};return b;
  }
  function draw(){
    archived.hidden=!Array.isArray(job?.saved)||JSON.stringify(job.saved)===JSON.stringify([...selected]);
    if(!archived.hidden){
      const added=[...selected].filter(id=>!job.saved.includes(id));
      const removed=job.saved.filter(id=>!selected.has(id));
      archived.replaceChildren();
      function line(label,ids){
        const row=document.createElement('div'),title=document.createElement('strong');
        title.textContent=label;row.append(title,' · '+names(ids));archived.append(row);
      }
      line('No arquivo',job.saved);
      if(added.length)line('Acrescentadas nesta aba',added);
      if(removed.length)line('Retiradas nesta aba',removed);
      if(!added.length&&!removed.length)archived.append('Mesmas fichas em outra ordem.');
    }
    const key=fold(search.value);
    const items=(key?works.filter(w=>fold(w.title+' '+(creator(w)||'')).includes(key)):choices).filter(w=>!selected.has(w.id));
    picked.replaceChildren(...[...selected].map(id=>button(id,true)));
    if(selected.size>=maxArchiveWorks){
      node.querySelector('small').textContent='Limite de '+maxArchiveWorks+' fichas. Remova uma para escolher outra.';
      found.replaceChildren();return;
    }
    node.querySelector('small').textContent=key?(items.length?'Resultados':'Nenhuma outra ficha encontrada.'):
      choices.some(w=>!selected.has(w.id))?'Sugestões para conferir':'Você pode associar várias obras ao mesmo post.';
    found.replaceChildren(...items.slice(0,12).map(w=>button(w.id,false)));
  }
  node.showCopies=(options,locked,choose)=>{
    const signature=JSON.stringify([options,locked]);
    if(rendered===signature)return;
    rendered=signature;
    if(readOnly!==locked){
      readOnly=locked;search.disabled=locked;draw();
    }
    copies.replaceChildren();copies.hidden=!options.length;
    for(const candidate of options){
      const panel=document.createElement('div'),description=document.createElement('div');
      const restore=document.createElement('button'),discard=document.createElement('button');
      const count=candidate.ids.length+(candidate.ids.length===1?' ficha':' fichas');
      const origin=(candidate.manual?'Registro manual':'Fila')+(candidate.stored?'':' · Só nesta aba');
      description.textContent=origin+(candidate.matched?' · '+names(candidate.ids):' · Cópia local sem confirmação · '+names(candidate.ids));
      restore.type=discard.type='button';restore.className=discard.className='tool';
      restore.dataset.recover='';discard.dataset.discard='';
      restore.textContent='Recuperar seleção de fichas · '+candidate.time+' · '+count;
      discard.textContent=candidate.stored?'Descartar seleção guardada':'Descartar cópia desta aba';
      restore.onclick=()=>{
        if(!confirm('Substituir a seleção na tela pela de '+candidate.time+' ('+count+')? Nada será enviado nem gravado no arquivo.'))return;
        if(!choose(candidate,false))return;
        selected.clear();candidate.ids.forEach(id=>selected.add(id));draw();
        node.onSelectionChange?.();
        note.textContent=job?'Confira as fichas e toque em Salvar no arquivo.':
          'Seleção recuperada nesta aba. Confira o histórico e o perfil antes de prosseguir. Nada foi enviado.';
      };
      discard.onclick=()=>{
        if(!confirm('Descartar só a cópia de '+candidate.time+' ('+count+')? As marcas da tela e o arquivo ficarão como estão.'))return;
        if(!choose(candidate,true))return;
        if(job?.recovered&&JSON.stringify(job.ids)===JSON.stringify(candidate.ids))job.volatile=true;
        note.textContent='Cópia descartada. A seleção da tela continua igual.';
      };
      panel.append(description,restore,discard);copies.append(panel);
    }
  };
  search.oninput=draw;draw();
  if(job){
    delete node.markSaved;
    node.compareSaved=ids=>{
      if(JSON.stringify(ids)===JSON.stringify(job.saved))return;
      job.saved=ids;draw();
      if(!archived.hidden)note.textContent='O arquivo mudou. Mantive as escolhas desta aba. Confira as fichas antes de salvar.';
    };
    const submit=node.querySelector(':scope > button');
    const refresh=node.querySelector('[data-thumbnail]');
    const input=node.querySelector('[type=url]');
    const skip=node.querySelector('[data-skip-thumb]');
    node.updateThumbnail=(missing,waived)=>{
      job.missing=missing;job.waived=waived;
      skip.hidden=!missing||!!waived;
    };
    node.updateThumbnail(job.missing,job.waived);
    if(job.recovered)note.textContent=job.volatile?'A seleção está só nesta aba. Salve no arquivo antes de sair.':
      'Recuperei a seleção deste aparelho. Confira as fichas e toque em Salvar no arquivo.';
    const snapshot=()=>JSON.stringify([input.value,...selected]);
    let baseline=JSON.stringify([input.value,...new Set(original)]);
    node.hasEdits=()=>!!job.volatile||snapshot()!==baseline;
    if(pendingPicks&&node.hasEdits()){
      note.textContent='O histórico mudou. Mantive as escolhas desta aba. Elas ainda não foram salvas no arquivo. Confira o post e as fichas antes de salvar.';
    }
    submit.onclick=refresh.onclick=skip.onclick=async e=>{
      const waive=e.currentTarget===skip,photoOnly=e.currentTarget!==submit;
      if(!photoOnly&&selected.size>maxArchiveWorks){note.textContent='Mantenha até '+maxArchiveWorks+' fichas.';return}
      if(waive&&!confirm('Manter o cartão só com o título e encerrar o aviso da imagem? Você pode atualizar a miniatura depois.'))return;
      const url=postLink(node.querySelector('[type=url]').value);
      if(!photoOnly&&!url){note.textContent='Cole o link do post ou Reel.';return}
      const fields=node.querySelectorAll('input,button');
      fields.forEach(el=>el.disabled=true);
      note.textContent='Salvando…';
      try{
        const photo=await save([...selected],url,photoOnly,waive);
        if(photo===true||waive){skip.hidden=true;job.missing=job.waived=!!waive}
        const review=job.review?' Confira as fichas e toque em Salvar no arquivo.':'';
        if(!photoOnly){input.value=url;job.volatile=false;job.saved=[...selected];archived.hidden=true;baseline=snapshot()}
        note.textContent=waive?'Cartão mantido sem miniatura.'+review:
          photoOnly?'Miniatura atualizada. Link e fichas continuam como estavam.'+review:
          'Link e fichas salvos no arquivo. '+(job.waived?'O cartão continua sem miniatura.':
          photo==='unavailable'?'A capa está indisponível. '+(job.missing?'Você pode manter o cartão sem miniatura.':'A imagem anterior foi mantida.'):
          photo==='stale'?'Original alterado ou indisponível. '+(job.missing?'O cartão está sem miniatura.':'A imagem anterior foi mantida.'):
          photo?'Nenhum envio ao Instagram.':'Confira a capa e toque em Atualizar miniatura.');
      }
      catch(e){note.textContent=e.message||'Não foi possível salvar. Confira o arquivo.'}
      finally{fields.forEach(el=>el.disabled=false)}
    };
  }
  if(!job){
    let initial=JSON.stringify([...new Set(original)]);
    let protectedCopy;
    node.markSaved=(ids,check)=>{
      if(!check)initial=JSON.stringify(ids);
      protectedCopy=check;
    };
    node.hasEdits=()=>initial!==JSON.stringify([...selected])&&!protectedCopy?.([...selected]);
  }
  return ()=>[...selected];
}
