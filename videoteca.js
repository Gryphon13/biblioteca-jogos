import {isShort,videoKind,videoPriority} from './editorial.js?v=ios67';

let config,archive,expires=0;
export function updateVideoConfig(settings){config=settings}
const base='https://raw.githubusercontent.com/Gryphon13/biblioteca-jogos/edicoes/data/videoteca.json';
const starters={
  Nd5ZJ1IYHHM:['Mesa Secreta','Slay the Spire | Regras e gameplay','',false],
  qfH8fWYbdlU:['Boards & Burgers','Slay the Spire | Aprenda em 8 minutos e nossa opinião','',false],
  Pdz6NBOiSvE:['Amantes dos BoardGames','Duna Imperium Uprising | O jogo que mistura tudo e funciona','',false]
};
const types={
  'Board game':['Mesa','Board games'],'RPG de mesa':['Mesa','RPG','D&D'],
  Game:['Games'],Indie:['Games'],LP:['Música'],Anime:['Tela','Animes'],
  Série:['Tela','Séries'],Filme:['Tela','Cinema'],Livro:['Leituras','Livros'],
  HQ:['Leituras','HQs'],Mangá:['Leituras','Mangás']
};
const norm=s=>(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function relatedVideos(work,entries,channels){
  const [area,...topics]=types[work.kind]||[];
  let phrase=norm(work.title);
  if(work.kind==='Board game')phrase=phrase.replace(/ (o )?(jogo de tabuleiro|the board game)$/,'');
  if(!area||phrase.length<4)return [];
  const result=[];
  for(const [video,[source,title,date,live]] of Object.entries(entries)){
    const c=channels?.[source];
    if(!/^[\w-]{11}$/.test(video)||!c||c.area!==area||live&&!c.lives||isShort({title}))continue;
    if(topics.length&&c.topic&&!topics.includes(c.topic))continue;
    const text=norm(title),contains=s=>(' '+text+' ').includes(' '+s+' ');
    if(!contains(phrase)||work.year&&/\b(19|20)\d\d\b/.test(text)&&!contains(work.year))continue;
    if(work.kind==='LP'&&work.creator&&!contains(norm(work.creator)))continue;
    if(phrase.length<6&&topics.length&&!c.topic&&!contains(norm(work.kind)))continue;
    const lesson=/\b(regras|como jogar|aprenda|tutorial|ensina)\b/.test(text);
    const format=lesson?'Aprenda a jogar':videoKind({source,area,live,title},text,/\b(review|analise|opiniao|resenha)\b/.test(text)?'Análise':'Vídeo');
    result.push({video,source,title,date,format,rank:videoPriority(c,video)+(lesson?3:0)});
  }
  return result.sort((a,b)=>b.rank-a.rank||b.date.localeCompare(a.date));
}
function library(){
  if(!archive||Date.now()>=expires){
    expires=Date.now()+1800000;
    archive=fetch(base,{signal:AbortSignal.timeout(8000)}).then(r=>r.ok?r.json():Promise.reject()).catch(()=>{expires=0;return {}});
  }
  return archive;
}
const esc=s=>String(s).replace(/[&<>"]/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[k]));
export const channelArea=source=>config?.[source]?.area;
export async function videoById(id){
  const row=(await library())[id];
  if(!Array.isArray(row))return null;
  const [source,title,date]=row;
  return {source,title,date,area:channelArea(source)};
}
export function attachVideos(section,work,app,current){
  if(!types[work.kind])return;
  const root=document.createElement('section');
  root.className='vg-links';section.prepend(root);
  const endpoint='/rest/v1/ug_hidden_video',filter='?work=eq.'+encodeURIComponent(work.id);
  let hidden,entries,busy=false;
  root.refresh=()=>{
    if(!entries||!root.isConnected)return;
    const videos={...starters,...entries};
    for(const x of current()){
      if(x.video&&!isShort(x))videos[x.url.split('v=').pop()]=[x.source,x.title,x.date.slice(0,10),x.live];
    }
    const matches=relatedVideos(work,videos,config),owner=app.owner();
    const show=matches.filter(x=>!hidden.has(x.video)),removed=owner?matches.filter(x=>hidden.has(x.video)):[];
    const row=({video,source,title,date,format})=>`<div class="vg-row"><a target="_blank" rel="noopener" data-watch="${esc(title)}" href="https://www.youtube.com/watch?v=${video}"><small>${format} · ${esc(source)}${date?' · '+esc(date.slice(0,4)):''}</small>${esc(title)}</a>
      ${owner?`<button type="button" class="tool" data-video="${video}">${hidden.has(video)?'Restaurar':'Desvincular'}</button>`:''}</div>`;
    root.innerHTML=show.length||removed.length?`<h3>Vídeos sobre a obra</h3>
      ${show.slice(0,4).map(row).join('')}
      ${show.length>4?'<details><summary>Mais vídeos ('+(show.length-4)+')</summary>'+show.slice(4).map(row).join('')+'</details>':''}
      ${removed.length?'<details><summary>Desvinculados ('+removed.length+')</summary>'+removed.map(row).join('')+'</details>':''}`:'';
  };
  root.onclick=async e=>{
    const button=e.target.closest('[data-video]');
    if(!button||busy||!app.owner())return;
    const video=button.dataset.video,restore=hidden.has(video);
    busy=true;button.disabled=true;
    try{
      if(!await app.ensureSession()||!app.owner())throw Error();
      if(restore){
        await app.api(endpoint+filter+'&video=eq.'+video,{method:'DELETE'});
        hidden.delete(video);
      }else{
        await app.api(endpoint,{method:'POST',body:JSON.stringify({work:work.id,video}),headers:{Prefer:'resolution=ignore-duplicates'}});
        hidden.add(video);
      }
      root.refresh();app.toast(restore?'Vídeo restaurado.':'Vídeo desvinculado desta ficha.');
    }catch{app.toast('Não foi possível salvar. Confira a conexão e a sessão.')}
    finally{button.disabled=false;busy=false}
  };
  Promise.all([library(),app.api(endpoint+filter+'&select=video',{access:false})]).then(([data,rows])=>{
    hidden=new Set(rows.map(r=>r.video));entries=data;root.refresh();
  }).catch(()=>{if(app.owner())root.textContent='Não foi possível consultar os vídeos desta ficha.'});
}
