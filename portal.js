const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safe=v=>/^https:\/\//i.test(v)?esc(v):'';
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]+/g,' ').trim();
const key=s=>norm(s).replaceAll(' ','');
const stamp=d=>new Date(d).toLocaleString('pt-BR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
const paths={bookmark:'M6 3h12v18l-6-4-6 4z',arrow:'M5 12h14m-6-6 6 6-6 6',play:'M7 4l12 8-12 8z',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6'};
const svg=k=>`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
const external='target="_blank" rel="noopener noreferrer"';
const topics={
  PlayStation:/playstation|\bps[345]\b|ps plus/i,
  Nintendo:/nintendo|switch|zelda|pokemon|mario/i,
  Xbox:/xbox|game pass/i,
  PC:/\bpc\b|steam|windows|nvidia|geforce/i,
  Mobile:/mobile|android|ios|iphone|pocket gamer/i,
  'Cinema e TV':/filme|serie|anime|cinema|movie|netflix|hbo|live.action|\btv\b|animacao/i
};
const sections={inicio:'Últimas notícias',analises:'Análises e vídeos',favoritos:'Favoritos',lancamentos:'Lançamentos',ofertas:'Ofertas na Steam'};
let items=[],releases=[],store={},saved=[],hero=[],slide=0,tab='inicio',filter='Tudo',query='',source='',limit=12,updated;
let played=[],collection=[],catalog={},openGame;
try{saved=JSON.parse(localStorage.getItem('gg-saved')||'[]')}catch{}
function read(name,remote=false){
  const base=remote?'https://raw.githubusercontent.com/Gryphon13/biblioteca-jogos/edicoes/':'';
  return fetch(base+'data/'+name+'.json',{cache:'no-cache',credentials:'omit',signal:AbortSignal.timeout(15000)}).then(r=>{
    if(!r.ok)throw Error(r.status);
    return r.json();
  });
}
export function gameData(g){return catalog[key(g.title)]||{}}
export function scores(g){
  const c=gameData(g).scores||{}, platform=g.console||(g.platform==='Switch'?'Switch':'');
  const row=c[platform]||c.Geral||[];
  const audience=row[1]??c.Geral?.[1];
  return {critic:g.critic??row[0],user:g.audience??audience,
    label:[g.critic!=null?'Manual':row[0]?(c[platform]?platform:'Geral')+' · '+row[2]:'—',
      g.audience!=null?'Manual':row[1]!=null?(c[platform]?platform:'Geral')+' · '+row[2]:audience!=null?'Geral · '+c.Geral[2]:'—']};
}
export function scoreHtml(g,detail=false){
  const {critic,user,label}=scores(g);
  const chip=(v,i)=>`<span title="${label[i]}"><b class="${v==null?'none':v*(i?10:1)>=75?'good':v*(i?10:1)>=50?'mid':'low'}">${v==null?'—':v.toLocaleString('pt-BR')}</b>${i?'Jogadores':'Crítica'}${detail?'<small>'+label[i]+'</small>':''}</span>`;
  return `<div class="scores" aria-label="Metacritic"><strong>m</strong>${chip(critic,0)}${chip(user,1)}</div>`;
}
function matches(title,game){
  const a=' '+norm(title)+' ',b=norm(game);
  if(b.length<4)return false;
  if(b==='grand theft auto vi'&&/ gta (6|vi) /.test(a))return true;
  if(b==='grand theft auto v'&&/ gta (5|v) /.test(a))return true;
  const start=a.indexOf(' '+b+' ');
  if(start<0)return false;
  return !/^([2-9]|ii|iii|iv|v|vi|vii|viii|ix|x) /.test(a.slice(start+b.length+2));
}
const related=(x,g)=>matches(x.title,g.title);
export function detailLinks(g){
  const d=gameData(g), q=encodeURIComponent(g.title);
  const articles=items.filter(x=>related(x,g)).slice(0,5);
  const line=[d.year,d.studio,d.genres].filter(Boolean).map(esc).join(' · ');
  return `<div class="extras">${line?`<p>${line}</p>`:''}
  ${d.main||d.full?`<p>Tempo médio · ${[d.main&&'Campanha '+Math.round(d.main)+' h',d.full&&'100% '+Math.round(d.full)+' h'].filter(Boolean).join(' · ')}</p>`:''}
  <a ${external} href="https://www.metacritic.com/search/${q}/">Metacritic ↗</a> · <a ${external} href="https://www.youtube.com/results?search_query=${q}+official+trailer">Buscar trailer ↗</a>
  ${d.hltb?` · <a ${external} href="https://howlongtobeat.com/game/${Number(d.hltb)}">HowLongToBeat ↗</a>`:''}
  ${articles.map(x=>`<a class="related" ${external} href="${safe(x.url)}">${esc(x.source)} · ${esc(x.title)} ↗</a>`).join('')}</div>`;
}
export function libraryState(games,hasPlayed,show){
  openGame=show;
  collection=games;
  played=games.filter(hasPlayed).sort((a,b)=>b.title.length-a.title.length);
  if(tab==='inicio'&&filter==='Para você')results();
}
const isReview=x=>x.source==='GameSpot Reviews'||/review|análise|analisamos|crítica|vale a pena/i.test(x.title);
const isPt=x=>['Outer Space','Eurogamer','IGN Brasil','Adrenaline','Omelete','Xbox Wire','PlayStation Blog','Nautilus'].includes(x.source);
function newsGroups(list){
  const groups=[];
  for(const x of list){
    const words=new Set(norm(x.title).split(' ').filter(w=>w.length>=4&&!['para','como','com','this','with','from','mais','sobre','game','games','jogos'].includes(w)));
    const topic=[/first light.*(sequel|continua|sequencia)|sequel.*first light|james bond voltara/,/zelda.*(direct|trailer|filme|live action)/].findIndex(r=>r.test(norm(x.title)));
    const other=groups.find(y=>Math.abs(Date.parse(y.date)-Date.parse(x.date))<36*36e5&&
      (topic>=0&&topic===y.topic||words.size>=4&&[...words].filter(w=>y.words.has(w)).length>=Math.max(4,.62*Math.max(words.size,y.words.size))));
    if(other)other.more.push(x);
    else groups.push({...x,words,topic,more:[]});
  }
  return groups;
}
const marked=x=>saved.some(y=>y.url===x.url&&y.title===x.title);
let buttons=[];
function bookmark(x){
  let id=buttons.findIndex(a=>a.url===x.url&&a.title===x.title);
  if(id<0)id=buttons.length;
  buttons[id]=x;
  const on=marked(x);
  return `<button class="save glass" data-save="${id}" aria-pressed="${on}" title="${on?'Remover dos favoritos':'Salvar nos favoritos'}" aria-label="${on?'Remover dos favoritos':'Salvar nos favoritos'}">${svg('bookmark')}</button>`;
}
function picture(x,lazy=true){
  if(!safe(x.image))return '';
  return `<img src="${safe(x.image)}" alt="" ${lazy?'loading="lazy"':''} referrerpolicy="no-referrer">`;
}
function byline(x){
  return `<small class="by">${esc(x.source)} · ${stamp(x.date)}${/rumor|reportedly|supostamente/i.test(x.title)?' · Rumor':''}</small>`;
}
function card(x){
  if(x.platform)return release(x);
  return `<article class="story pane">
    <a href="${safe(x.url)}" ${external}><div class="art" ${x.image?'':'hidden'}>${picture(x)}${x.video?'<span class="watch">'+svg('play')+'</span>':''}</div>
    <div class="copy">${byline(x)}${x.reason?'<small class="reason">Você jogou '+esc(x.reason)+'</small>':''}<h3>${esc(x.title)}</h3></div></a>${bookmark(x)}
    ${x.more?.length?`<details><summary>Mais ${x.more.length} fontes</summary>${x.more.map(a=>`<a href="${safe(a.url)}" ${external}>${esc(a.source)} ↗</a>`).join(' • ')}</details>`:''}
  </article>`;
}
function release(x){
  const price=v=>Number(v/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  const date=x.date?new Date(x.date+'T12:00:00'):null;
  const days=date?Math.round((date-new Date().setHours(12,0,0,0))/86400000):null;
  const history=store.history?.[x.id]||[];
  return `<article class="story pane release">
    <a href="${safe(x.url)}" ${external}>${x.image?'<div class="art">'+picture(x)+'</div>':''}
    <div class="copy"><small class="by">${date?date.toLocaleDateString('pt-BR'):'A confirmar'} ${days>0?' · Em '+days+' dias':days===0?' · Hoje':''}</small>
    <h3>${esc(x.title)}</h3><small>${esc(x.platform)}</small>
    ${x.price!=null?`<p>${price(x.price)} ${x.discount?' · −'+Number(x.discount)+'%':''}</p>`:''}</div></a>${bookmark(x)}
    ${history.length?`<details><summary>Histórico de preços</summary>${history.slice().reverse().map(([d,v])=>esc(d.split('-').reverse().join('/'))+' · '+price(v)).join('<br>')}</details>`:''}
  </article>`;
}
function highlights(){
  const target=$('#lead');
  target.hidden=tab!=='inicio'||!hero.length||filter==='Para você';
  if(target.hidden){target.replaceChildren();return}
  const x=hero[slide];
  target.innerHTML=`<article class="headline pane">
    ${picture(x,false)}
    <div class="lead-text"><div class="tagline"><span>Em destaque</span> ${byline(x)}</div>
      <h1><a href="${safe(x.url)}" ${external}>${esc(x.title)}</a></h1>
      <div class="read"><a href="${safe(x.url)}" ${external}>Ler matéria ${svg('arrow')}</a>${bookmark(x)}</div>
    </div>
    <div class="pages">${hero.map((y,i)=>`<button data-slide="${i}" aria-label="${esc(y.title)}" aria-pressed="${i===slide}"></button>`).join('')}</div>
    <div class="lead-arrows"><button class="glass" data-step="-1" aria-label="Matéria anterior">‹</button><button class="glass" data-step="1" aria-label="Próxima matéria">›</button></div>
  </article>`;
}
function tools(){
  const tags=tab==='inicio'?['Tudo','Para você',...Object.keys(topics)]:tab==='analises'?['Tudo','Nautilus','Reviews','Vídeos','Artigos']:tab==='lancamentos'?['Próximos','Recentes',...Object.keys(topics).slice(0,-1)]:[];
  const sources=[...new Set(items.filter(x=>tab==='analises'?x.video||isReview(x):true).map(x=>x.source))].sort();
  $('#news-tools').innerHTML=`<div class="toolrow"><h2>${sections[tab]}</h2>
    <label>${svg('search')}<input id="find-news" type="search" placeholder="Buscar" aria-label="Buscar em ${sections[tab]}"></label>
    ${['inicio','analises'].includes(tab)?`<select id="outlet" aria-label="Fonte"><option value="">Todas as fontes</option>${sources.map(a=>`<option>${esc(a)}</option>`).join('')}</select><button id="news-filter" class="tool" aria-haspopup="dialog" aria-expanded="false">Filtros</button>`:''}</div>
    <div class="topics">${tags.map(t=>`<button data-topic="${t}" aria-pressed="${filter===t}">${t}</button>`).join('')}</div>`;
  $('#find-news').oninput=e=>{query=norm(e.target.value);limit=12;results()};
  if($('#outlet'))$('#outlet').onchange=e=>{source=e.target.value;$('#news-filter').textContent=source?'Filtros •':'Filtros';limit=12;results()};
}
export function recommendations(){
  const likes=played.filter(g=>g.rating>=4||g.status==='jogando'||g.completion);
  const genes=new Set(likes.flatMap(g=>gameData(g).genres?.split(', ')||[]));
  const picks=collection.filter(g=>!played.includes(g)&&!g.disliked&&g.status!=='nao_jogarei')
    .map(g=>[g,gameData(g).genres?.split(', ').filter(v=>genes.has(v))||[]])
    .filter(([,v])=>v.length>=2).sort((a,b)=>b[1].length-a[1].length).slice(0,4);
  return picks.length?`<h3>Da sua coleção, pelo seu gosto</h3><div class="suggest">${picks.map(([g,v])=>`<button data-game="${g.id}">${esc(g.title)}<small>${esc(v.join(' · '))}</small></button>`).join('')}</div>`:'';
}
function results(){
  let list;
  const today=new Date().toLocaleDateString('sv-SE');
  if(tab==='lancamentos'){
    const names=new Set(releases.map(x=>key(x.title)));
    list=[...releases,...(store.games||[]).filter(x=>x.date&&!names.has(key(x.title)))].filter(x=>filter==='Recentes'?x.date<today:x.date>=today&&(!topics[filter]||topics[filter].test(x.platform)))
      .sort((a,b)=>(filter==='Recentes'?-1:1)*a.date.localeCompare(b.date));
  }else if(tab==='ofertas')list=(store.games||[]).filter(x=>x.discount&&x.price!=null).sort((a,b)=>b.discount-a.discount);
  else if(tab==='favoritos')list=saved.map(a=>store.games?.find(x=>x.url===a.url)||a);
  else{
    list=items.filter(x=>(!source||x.source===source)&&norm(x.title+' '+x.source).includes(query));
    if(tab==='analises'){
      list=list.filter(x=>filter==='Nautilus'?x.source==='Nautilus':filter==='Reviews'?isReview(x):filter==='Vídeos'?x.video:filter==='Artigos'?!x.video&&isReview(x):x.video||isReview(x));
    }else{
      if(filter==='Para você'){
        list=list.flatMap(x=>{
          const game=played.find(g=>related(x,g));
          return game?[{...x,reason:game.title}]:[];
        });
      }else list=list.filter(x=>(source||!x.video)&&(!topics[filter]||topics[filter].test(norm(x.title+' '+x.source+' '+x.tags))));
      list=newsGroups(list);
    }
  }
  if(!['inicio','analises'].includes(tab))list=list.filter(x=>norm(x.title+' '+x.platform).includes(query));
  const pin=tab==='analises'&&filter==='Tudo'&&!source&&!query?list.find(x=>x.source==='Nautilus'):null;
  if(pin)list=[pin,...list.filter(x=>x!==pin)];
  const feed=$('#feed');
  const note=tab==='favoritos'?'Salvos neste aparelho':tab==='ofertas'?'Preços em reais · '+(store.updated||''):tab==='lancamentos'?'Datas previstas, sujeitas a alteração':filter==='Para você'?'Relacionadas aos jogos que você já jogou':updated?'Atualizado em '+stamp(updated):'';
  feed.innerHTML=`<div class="fresh">${esc(note)}</div>
    <div class="stories">${list.slice(0,limit).map(card).join('')}</div>
    ${!list.length?`<p class="blank">${tab==='favoritos'&&!query?'Use o marcador em uma notícia, vídeo, oferta ou lançamento para salvar aqui.':'Nenhum resultado para esta seleção.'}</p>`:''}
    ${limit<list.length?'<button id="more" class="tool">Mostrar mais</button>':''}
    `;
}

export function startPortal(refresh){
  const portal=$('#portal');
  function route(){
    const hash=location.hash.slice(1);
    tab=Object.hasOwn(sections,hash)||hash==='biblioteca'?hash:'inicio';
    portal.hidden=tab==='biblioteca';
    $('#library').hidden=!portal.hidden;
    document.querySelectorAll('.topbar a').forEach(a=>{
      if(a.hash==='#'+tab&&!a.matches('.brand'))a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    });
    query=source='';filter=tab==='lancamentos'?'Próximos':'Tudo';limit=12;
    if(!portal.hidden){tools();results();highlights()}
    window.scrollTo(0,0);
  }
  window.addEventListener('hashchange',route);
  portal.addEventListener('error',e=>{if(e.target.matches('img')){e.target.hidden=true;if(e.target.parentElement.matches('.art'))e.target.parentElement.hidden=true}},true);
  portal.onclick=e=>{
    const button=e.target.closest('button');
    if(!button)return;
    const d=button.dataset;
    if(d.save!=null){
      const x=buttons[d.save],on=!marked(x);
      saved=on?[{...x,more:undefined,words:undefined},...saved]:saved.filter(a=>a.url!==x.url||a.title!==x.title);
      localStorage.setItem('gg-saved',JSON.stringify(saved));
      if(tab==='favoritos')return results();
      portal.querySelectorAll('[data-save]').forEach(b=>{
        if(buttons[b.dataset.save].url!==x.url)return;
        b.setAttribute('aria-pressed',on);
        b.title=on?'Remover dos favoritos':'Salvar nos favoritos';
        b.setAttribute('aria-label',b.title);
      });
    }else if(d.game)openGame(collection.find(g=>g.id===d.game));
    else if(d.topic){
      filter=d.topic;limit=12;highlights();
      portal.querySelectorAll('[data-topic]').forEach(b=>b.setAttribute('aria-pressed',b===button));
      results();
    }else if(button.id==='more'){limit+=12;results()}
    else if(d.step||d.slide!=null){
      slide=d.step?(slide+Number(d.step)+hero.length)%hero.length:Number(d.slide);
      highlights();
      $('#lead').querySelector(d.step?'[data-step="'+d.step+'"]':'[data-slide="'+slide+'"]').focus({preventScroll:true});
    }
  };
  function update(data){
    if(updated&&data.updated<=updated)return;
    items=data.items;updated=data.updated;
    const pt=items.filter(x=>x.image&&!x.video&&isPt(x)&&x.title.length<115&&!/promoção|desconto|ofertas/i.test(x.title));
    hero=newsGroups(pt).slice(0,5);slide=0;
    if(!portal.hidden){
      const input=$('#find-news'), value=input?.value||'';
      if(!input?.matches(':focus')){
        tools();$('#find-news').value=value;
        if($('#outlet'))$('#outlet').value=source;
      }
      highlights();results();
    }
  }
  async function load(remote){
    await Promise.allSettled(['portal','releases','store'].map(async name=>{
      const data=await read(name,remote);
      if(name==='portal')return update(data);
      if(name==='store')store=data;else releases=data;
      if(['ofertas','lancamentos','favoritos'].includes(tab))results();
    }));
  }
  route();
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)setInterval(()=>{
    if(tab==='inicio'&&!document.hidden&&hero.length&&!$('#lead').matches(':hover,:focus-within')&&!$('dialog[open]')&&window.scrollY<150){
      slide=(slide+1)%hero.length;
      highlights();
    }
  },9000);
  read('catalog').then(data=>{catalog=data;refresh()}).catch(console.warn);
  load(false).then(()=>load(true));
  setInterval(()=>{if(!document.hidden)load(true)},1800000);
}
