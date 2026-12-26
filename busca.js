import {trackDialog} from './edicao.js?v=ug153';

const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const names=['Acervo','Indicações','Ensaios','Conexões','Notícias','Vídeos'];
const join=parts=>parts.filter(Boolean).join(' · ');

// O índice vive somente enquanto a janela está aberta. Não envia consultas nem grava resultados.
export function buildSearch({works,games,articles,drafts,extras=[],grifos=[],connections,feed,choices,owner}){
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
    const c=g.published_at&&g.reader;
    const words=(c?.items||[]).flatMap(p=>[p.title,p.tag,p.line,p.alt]);
    add(2,g.headline,'Grifo nosso',{grifo:g.id},[g.subtitle,c?.music?.title,c?.music?.artist,...words]);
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
  return groups;
}
export function matches(groups,query){
  const key=fold(query),words=key.split(' ');
  const rank=item=>item.key===key?0:item.key.startsWith(key)?1:item.key.includes(key)?2:3;
  return groups.map(({name,items})=>({name,items:key?items.filter(item=>words.every(word=>item.text.includes(word)))
    .sort((a,b)=>rank(a)-rank(b)||a.title.localeCompare(b.title,'pt-BR')):[]}));
}
export function setupSearch(source,openWork,isOwner,app,searchCards){
  const dialog=document.querySelector('#ug-search'),field=dialog.querySelector('input');
  const out=dialog.querySelector('.ug-results'),status=dialog.querySelector('[role=status]');
  let index,owner,expiry;
  const el=(tag,value='')=>{const e=document.createElement(tag);e.textContent=value;return e};
  function clear(){
    clearTimeout(expiry);index=null;field.value='';out.replaceChildren();status.textContent='';
  }
  function close(){clear();dialog.close()}
  function draw(){
    if(!dialog.open)return;
    if(owner!==isOwner()){close();return}
    const query=field.value.trim();
    out.replaceChildren();out.scrollTop=0;
    if(!fold(query)){status.textContent='Busque no acervo, indicações, ensaios, conexões, notícias e vídeos.';return}
    const results=matches(index,query);
    let total=0;
    results.forEach(({name,items},i)=>{
      if(!items.length)return;
      total+=items.length;
      const group=el('details');
      group.open=i<4;
      group.append(el('summary',name+' · '+items.length));
      const more=el('button','Mostrar mais');
      let pos=0;
      function page(){
        more.remove();
        for(const item of items.slice(pos,pos+6)){
          const link=el(item.url?'a':'button');
          if(item.url){
            link.href=item.url;link.target='_blank';link.rel='noopener noreferrer';
          }else link.onclick=()=>{
            if(owner!==isOwner()){close();return}
            close();
            if(item.draft)location.hash='contraponto/editar/'+encodeURIComponent(item.draft);
            else if(item.grifo)location.hash="escolhas/"+encodeURIComponent(item.grifo);
            else if(item.extra)location.hash='extras/'+encodeURIComponent(item.extra);
            else openWork(item.id);
          };
          link.append(el('strong',item.title+(item.url?' ↗':'')),el('small',item.detail));
          group.append(link);
        }
        pos+=6;
        if(pos<items.length)group.append(more);
      }
      more.onclick=page;page();out.append(group);
    });
    status.textContent=total?total+(total===1?' resultado':' resultados'):'Nenhum resultado. Tente outro termo.';
  }
  function refresh(){
    if(!dialog.open)return;
    index=buildSearch(source());draw();
    const before=index;
    searchCards()?.then(()=>{
      if(dialog.open&&before===index&&owner===isOwner()){
        index=buildSearch(source());draw();
      }
    }).catch(()=>{
      if(dialog.open&&before===index)status.textContent+=' Os textos dos cartões não puderam ser consultados.';
    });
  }
  document.querySelector('#ug-search-open').onclick=async()=>{
    if(isOwner()&&app.sessionUntil()<=Date.now()&&(!await app.ensureSession()||!isOwner())){
      app.toast('Sessão expirada. Entre novamente para consultar os itens privados.');return;
    }
    owner=isOwner();
    if(owner)expiry=setTimeout(close,Math.max(0,app.sessionUntil()-Date.now()));
    dialog.showModal();trackDialog(dialog);field.focus();refresh();
  };
  field.oninput=draw;
  dialog.onclose=clear;
  window.addEventListener('pagehide',close);
  window.addEventListener('storage',e=>{if(e.key==='biblioteca-jogos-session-v1'||!e.key)close()});
  document.addEventListener('ug-session',close);
  return refresh;
}
