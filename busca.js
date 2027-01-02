import {terms,deal} from './instagram.js?v=ug179';
import {trackDialog} from './edicao.js?v=ug170';

const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const names=['Acervo','Indicações','Ensaios','Conexões','Notícias','Vídeos'];
const join=parts=>parts.filter(Boolean).join(' · ');

// O índice vive somente enquanto a janela está aberta. Não envia consultas nem grava resultados.
export function buildSearch({works,games,articles,drafts,extras=[],grifos=[],instagram=[],connections,feed,choices,owner}){
  const groups=names.map(name=>({name,items:[]}));
  function add(group,title,detail,target,more=[]){
    if(!title)return;
    groups[group].items.push({title,detail,...target,key:fold(title),text:fold([title,detail,...more].join(' '))});
  }
  const nodes=new Map(),versions=new Map();
  for(const g of games){
    if(g.deletedAt||(!owner&&g.private))continue;
    if(!versions.has(g.id))versions.set(g.id,{title:g.title,platforms:new Set(),notes:[]});
    const v=versions.get(g.id);
    g.platforms.forEach(p=>v.platforms.add(p));
    if(owner&&g.notes)v.notes.push(g.notes);
  }
  for(const [id,v] of versions){
    nodes.set(id,v);
    const detail=join(['Jogo',...v.platforms]);
    add(0,v.title,detail,{id},v.notes);
    if(choices.has(id))add(1,v.title,detail,{id},[choices.get(id)]);
  }
  for(const w of works){
    if(!w.published&&!owner)continue;
    nodes.set(w.id,w);
    const info=join([!w.published&&'Privado',w.kind,w.creator]);
    const words=[w.genres,w.editions,w.description,owner?w.personal_note:''];
    if(w.collected||!w.recommended)add(0,w.title,info,{id:w.id},words);
    if(w.recommended||choices.has(w.id))add(1,w.title,info,{id:w.id},[...words,choices.get(w.id)]);
  }
  for(const a of articles){
    if(a.status!=='published')continue;
    const c=a.content,id='cp:'+a.id;
    nodes.set(id,c);
    add(2,c.title,c.subtitle,{id},[c.original,c.expanded,c.tags,c.track,c.artist]);
  }
  for(const g of grifos){
    if(!g.published_at&&!g.legacy)continue;
    const c=g.published_at&&g.reader?.revision===g.revision?g.reader:null;
    const cards=(c?.items||[]).map(p=>join([p.title,p.tag,p.line,p.alt]));
    const cover=join([g.subtitle,c?.music?.title,c?.music?.artist]);
    add(2,g.headline,'Grifo nosso',{grifo:g.id,revision:g.revision,cards,cover},[cover,...cards]);
  }
  for(const a of extras)if(a.published_at)add(2,a.title,'Grifo Extra',{extra:a.id},[a.body]);
  if(owner)for(const a of drafts){
    if(a.status==='published')continue;
    const c=a.content;
    add(2,c.title||'Sem título',join(['Rascunho privado',c.subtitle]),{draft:a.id},[c.original,c.expanded,c.tags,c.track,c.artist]);
  }
  for(const c of connections){
    const a=nodes.get(c.origin),b=nodes.get(c.target);
    if(!a||!b||c.state!=='approved')continue;
    add(3,a.title+' ↔ '+b.title,c.relation,{id:c.origin},[a.creator,b.creator,c.modality]);
  }
  const seen=new Set();
  for(const item of feed){
    if(!/^https:\/\//i.test(item.url)||seen.has(item.url))continue;
    seen.add(item.url);
    add(item.video?5:4,item.title,join([item.source,item.area]),{url:item.url},[item.summary]);
  }
  if(instagram.length){
    groups.splice(4,0,{name:'No Instagram',items:[]});
    for(const p of instagram)add(4,p.title,join([p.series,p.published.split('-').reverse().join('/')])+deal(p),{url:p.url},terms(p));
  }
  return groups;
}
function cardResult(item,words){
  if(!item.cards?.length)return item;
  const has=text=>words.every(word=>text.includes(word));
  if(has(item.key)||has(fold(item.detail)))return item;
  // A faixa da capa também pode ser citada no corpo. Preferir o cartão que a comenta.
  const index=item.cards.findIndex(text=>has(fold(text)));
  if(index<0){
    if(has(fold(item.cover)))return {...item,card:0,detail:join([item.detail,'Capa',item.cover])};
    return {...item,detail:join([item.detail,'Termos em partes diferentes da edição'])};
  }
  const text=item.cards[index].replace(/\s+/g,' ');
  const word=words.reduce((a,b)=>a.length>=b.length?a:b);
  const hit=[...text.matchAll(/\S+/gu)].find(m=>fold(m[0]).includes(word));
  const start=text.lastIndexOf(' ',Math.max(0,(hit?.index||0)-35))+1;
  const limit=Math.max(start+125,(hit?.index||0)+(hit?.[0].length||0));
  const end=limit>=text.length?text.length:text.lastIndexOf(' ',limit);
  const snippet=(start?'…':'')+text.slice(start,end).trim()+(end<text.length?'…':'');
  return {...item,card:index+1,detail:join([item.detail,'Cartão '+(index+2)+' de '+(item.cards.length+1),snippet])};
}
export function matches(groups,query){
  const key=fold(query),words=key.split(' ');
  const rank=item=>item.key===key?0:item.key.startsWith(key)?1:item.key.includes(key)?2:3;
  return groups.map(({name,items})=>({name,items:key?items.filter(item=>words.every(word=>item.text.includes(word)))
    .sort((a,b)=>rank(a)-rank(b)||a.title.localeCompare(b.title,'pt-BR')).map(item=>cardResult(item,words)):[]}));
}
export function setupSearch(source,openWork,isOwner,app,searchCards,openGrifo,searchInstagram){
  const dialog=document.querySelector('#ug-search'),field=dialog.querySelector('input');
  const out=dialog.querySelector('.ug-results'),status=dialog.querySelector('[role=status]');
  let index,owner,expiry,lookup;
  const el=(tag,value='')=>{const e=document.createElement(tag);e.textContent=value;return e};
  function clear(){
    clearTimeout(expiry);index=lookup=null;field.value='';out.replaceChildren();status.textContent='';
  }
  function close(){clear();dialog.close()}
  function visible(item){
    if(!out.contains(item))return false;
    const rect=item.getBoundingClientRect(),view=out.getBoundingClientRect();
    return rect.bottom>view.top&&rect.top<view.bottom;
  }
  function draw(keep=false){
    if(!dialog.open)return;
    if(owner!==isOwner()){close();return}
    const query=field.value.trim(),key=fold(query);
    const {cards,archive}=lookup;
    const reading=cards==='pending'||archive==='pending';
    let notice='';
    if(cards==='pending')notice+=' Ainda consultando os textos dos cartões.';
    if(cards==='failed')notice+=' Os textos dos cartões não puderam ser consultados. Reabra a busca para tentar novamente.';
    if(archive==='pending')notice+=' Ainda consultando o arquivo do Instagram.';
    if(archive==='failed')notice+=' O arquivo do Instagram está indisponível.';
    const top=keep?out.scrollTop:0,active=document.activeElement;
    // A pessoa pode ter rolado a lista sem mudar o foco.
    const reveal=keep&&visible(active);
    const previous=new Map(keep?[...out.children].map(g=>[g.dataset.group,g]):[]);
    out.replaceChildren();out.scrollTop=0;
    if(!key){status.textContent='Busque no acervo, indicações, ensaios, conexões, Instagram, notícias e vídeos.'+notice;return}
    const words=key.split(' ').filter((word,_,all)=>all.length===1||!/^\p{L}$/u.test(word));
    const results=matches(index,query);
    let total=0,restore;
    results.forEach(({name,items},i)=>{
      if(!items.length)return;
      total+=items.length;
      const group=el('details'),old=previous.get(name);
      const focused=old&&active?.parentElement===old?active.dataset.key:null;
      const resultKey=item=>JSON.stringify([item.id,item.grifo,item.draft,item.extra,item.url,item.title]);
      group.dataset.group=name;
      group.open=old?.open??(i<4||name==='No Instagram');
      const summary=el('summary',name+' · '+items.length);
      summary.dataset.key='summary';group.append(summary);
      const more=el('button','Mostrar mais');
      more.dataset.key='more';
      let pos=0;
      function page(size=6){
        more.remove();
        for(const item of items.slice(pos,pos+size)){
          const link=el(item.url?'a':'button');
          link.dataset.key=resultKey(item);
          if(item.url){
            link.href=item.url;link.target='_blank';link.rel='noopener noreferrer';
          }else link.onclick=()=>{
            if(owner!==isOwner()){close();return}
            close();
            if(item.draft)location.hash='contraponto/editar/'+encodeURIComponent(item.draft);
            else if(item.grifo)openGrifo(item);
            else if(item.extra)location.hash='extras/'+encodeURIComponent(item.extra);
            else openWork(item.id);
          };
          const detail=el('small',item.detail);
          if(item.card!=null){
            detail.replaceChildren(...item.detail.split(/([\p{L}\p{M}\p{N}]+)/u).map(part=>
              words.some(word=>fold(part).includes(word))?el('mark',part):part));
          }
          link.append(el('strong',item.title+(item.url?' ↗':'')),detail);
          group.append(link);
        }
        pos+=size;group.dataset.shown=pos;
        if(pos<items.length)group.append(more);
      }
      more.onclick=event=>{
        const first=pos+1; // O título do grupo ocupa a primeira posição.
        page();
        if(!event?.detail)group.children[first]?.focus();
      };
      // Uma resposta tardia pode inserir um grupo ou mudar a posição do resultado.
      const target=focused?items.findIndex(item=>resultKey(item)===focused):-1;
      page(Math.max(Number(old?.dataset.shown)||6,6*Math.ceil((target+1)/6)));
      out.append(group);
      if(focused)restore=[...group.children].find(e=>e.dataset.key===focused)||summary;
    });
    const count=total?total+(total===1?' resultado.':' resultados.'):reading?'':'Nenhum resultado. Tente outro termo.';
    status.textContent=(count+notice).trim();
    out.scrollTop=top;
    if(restore){
      restore.focus({preventScroll:true});
      if(reveal)restore.scrollIntoView({block:'nearest'});
    }
  }
  function refresh(){
    if(!dialog.open)return;
    index=buildSearch(source());
    const cards=searchCards(),archive=searchInstagram?.();
    const current=lookup={};
    async function read(name,request){
      if(!request)return;
      current[name]='pending';
      try{await request;current[name]='ready'}catch{current[name]='failed'}
      if(!dialog.open||current!==lookup||owner!==isOwner())return;
      index=buildSearch(source());draw(true);
    }
    read('cards',cards);read('archive',archive);draw(true);
  }
  document.querySelector('#ug-search-open').onclick=async()=>{
    if(isOwner()&&app.sessionUntil()<=Date.now()&&(!await app.ensureSession()||!isOwner())){
      app.toast('Sessão expirada. Entre novamente para consultar os itens privados.');return;
    }
    owner=isOwner();
    if(owner)expiry=setTimeout(close,Math.max(0,app.sessionUntil()-Date.now()));
    dialog.showModal();trackDialog(dialog);field.focus();refresh();
  };
  field.oninput=()=>draw();
  dialog.onclose=clear;
  window.addEventListener('pagehide',close);
  window.addEventListener('storage',e=>{if(e.key==='biblioteca-jogos-session-v1'||!e.key)close()});
  document.addEventListener('ug-session',close);
  return refresh;
}
