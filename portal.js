import {publicEdition} from './edicoes.js?v=ios135';
import {pageHistory} from './historico.js?v=ug168';
import {columnSnapshot,restoreColumn} from './contraponto.js?v=ug174';
import {fromMedia} from './cartoes.js?v=ug167';
import {prepareDrag} from './ordem.js?v=ios112';
import {mergeLinks,frameStyle,homepageItem} from './indicacoes.js?v=ios128';
import {groupOffers,versionName,unpack,details as loadDetails} from './catalogos.js?v=ios107';
import {feedURL,feedRoute,shareButton,repairRoute} from './compartilhar.js?v=ug174';
import {rearrange} from './leituras.js?v=ios115';
import {choices,selectionRoute} from './selecao.js?v=ug174';
import {current as freshOffer} from './mercado.js?v=ios60';
import {activePrices,onShelf,marketAgenda,watchList,countHits,favoriteWorks} from './acervo.js?v=ug171';
import {destinations,platformNames,localRelease,radarSelection} from './agenda.js?v=ug156';
import {sourceRule,newsOrder,reportNews} from './noticias.js?v=ios70';
import {label,tintSelect,storyLabels} from './classificacoes.js?v=ios67';
import {collectionLink,connectFeed,routeUniverse,collectionSnapshot, pinnedNews, pinnedVideos, manualLinks, ownerOrder, mediaControls, addLinkButton, selectNews, newsPin, bindNews, homeChoice, latestRadar} from './universo.js?v=ug183';
import {areas,enrich,videoKind,balance,alternate,diversify,isShort,allowedVideo,videoPriority} from './editorial.js?v=ios67';
import {channelCall} from './grifo-em-jogo.js?v=ug173';
import {channelReport} from './canais.js?v=ios70';
import {updateVideoConfig} from './videoteca.js?v=ios116';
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
  PlayStation:/playstation|\bps[345n]\b|ps plus|ps vita|ps store/i,
  Nintendo:/nintendo|\bswitch\b|zelda|pokemon|\bmario\b/i,
  Xbox:/xbox|game pass/i,
  PC:/\bpc\b|steam|windows|nvidia|geforce/i,
  Mobile:/\bmobile\b|android|\bios\b|iphone|pocket gamer/i,
  'Cinema e TV':/filme|serie|anime|cinema|movie|netflix|hbo|live.action|\btv\b|animacao/i
};
let front=false;
const sections={inicio:'Últimas notícias',analises:'Vídeos',favoritos:'Favoritos',lancamentos:'Agenda de lançamentos',ofertas:'Ofertas'};
let videoMode='',sharedRef='',sharedStory=null;
let items=[],releases=[],store={},saved=[],hero=[],slide=0,videoHero=[],videoSlide=0,tab='inicio',filter='Tudo',query='',source='',limit=12,updated;
let played=[],collection=[],catalog={},openGame;
try{saved=JSON.parse(localStorage.getItem('gg-saved')||'[]')}catch{}
const fields=Object.keys(areas);
const modes=['Análises','Notícias','Tutoriais e dicas','Recomendações','Entrevistas','Documentários','Trailers','Apresentações e performances','Ensaios','Partidas e campanhas','Podcasts e lives','Shorts'];
const newsModes=['Para você','Resumo do dia','Promoções','Análises','Fontes oficiais'];
let scope='',condition='',saleType='',format='',platform='',priceRange='',department='';
const radar=['Ferramentas','Atualizações','Comparativos','Aplicações','Grátis'];
const archive=['De olho','Notícias','Assistir depois','Tutoriais','Jogos e ofertas','Concluídos'];
let subject='',lens='',prefs={},finished=new Set();
let agendaPlatform='',agendaHighlight='',offerOrder='discount';
let lastPost=[],radarState='loading';
const agendaPlatforms={
  PlayStation:['PS4','PS5'],
  Nintendo:['Switch','Switch 2'],
  Xbox:['Xbox One','Xbox Series'],
  PC:['PC'],
  macOS:['macOS'],
  Linux:['Linux'],
  Mobile:['iOS','Android']
};
const offerOrders={discount:'Maior desconto',price:'Menor preço'};
const pageSize=()=>tab==='lancamentos'?6:12;
try{
  prefs=JSON.parse(localStorage.getItem('gg-interest')||'{}')||{};
  finished=new Set(JSON.parse(localStorage.getItem('gg-finished')||'[]'));
}catch{}
const techSources=['Tecnoblog','Canaltech Notícias','The Verge','Ars Technica','Canaltech','ViktorKav','Filipe Deschamps','Loop Infinito','MacMagazine','Adrenaline','Adrenaline Hardware','TechPowerUp','Tom’s Hardware'];
const aiSources=['OpenAI','Anthropic','Google DeepMind','TechCrunch','MIT Technology Review','Matt Wolfe'];
function classify(x){
  const title=norm(x.title),s=x.source,t=title+' '+norm(x.tags||'');
  const ai=aiSources.includes(s)||/\b(ai|ia|llm|gpt\w*|grok|chatgpt|gemini|claude|deepseek|nano banana|minimax|openai|codex|copilot|anthropic|deepmind|midjourney|perplexity|qwen|ollama|agentes? de ia|machine learning|inteligencia artificial|artificial intelligence)\b/.test(t);
  const apple=['MacMagazine','Loop Infinito'].includes(s)||/\b(iphone\w*|apple|ios|mac|macbook\w*|macos|ipad|imac|airpods)\b/.test(t);
  const hw=['Adrenaline Hardware','TechPowerUp','Tom’s Hardware'].includes(s)||/\b(informatica|notebook\w*|laptops?|computador\w*|computer\w*|desktop\w*|macbook\w*|mac mini|imac|mac studio|processador\w*|processor\w*|cpu\w*|gpu\w*|gddr\d*|ddr\d*|dimm|ssd\w*|nvme|ram|dram|sdram|memoria\w*|memory|hardware|placa\w* (de video|mae)|graphics card\w*|motherboard\w*|ryzen|intel|amd|nvidia|radeon|geforce|rtx\w*|core ultra|pc gamer|cooler\w*|chipset\w*|thunderbolt|monitores?|teclado\w*|mouse)\b/.test(t);
  const tech=hw||apple||techSources.includes(s)||/\b(android|samsung|galaxy|xiaomi|celular\w*|smartphone\w*|windows|linux|smartwatch\w*|tablet\w*|pixel|motorola|software|technology|tecnologia)\b/.test(t);
  const games=(!techSources.includes(s)&&!aiSources.includes(s))||/\b(jogos?|games?|gaming|gamer|steam|switch|playstation|ps5|xbox|nintendo|rpg|videogames?)\b/.test(t);
  const flags=[games,tech,hw,apple,ai,topics['Cinema e TV'].test(t),/oferta|promocao|desconto|sale\b|deal\b|discount|preco baixo/.test(t)];
  const {area,categories}=enrich(x,t,flags,topics);
  const kind=/noticias|resumao|news|hoje|anuncia|atualizacao|novidades|lancou|semana|evento|anunciou|acaba de|acabou de|chegou|revelou|updates?\b/.test(title)?modes[1]:
    /melhores|recomend|top \d|\b\d+ (jogos|games|coisas|ways|tools)|imperdiv|best |vale a pena comprar|alternativas/.test(title)?modes[3]:
    /tutorial|como |passo a passo|guia| dicas|how to|tips|aprenda|configur|instal|usando|truques|guide/.test(title)?modes[2]:
    /review|analise|testamos|teste|critica|compar| vs |benchmark|vale a pena|before you buy/.test(title)?modes[0]:
    s==='ViktorKav'&&/testar|padrão|padrao|fato e ficcao|aguenta|custo|milhao de tokens/.test(title)?modes[0]:s==='ViktorKav'?modes[2]:['Nautilus','Digital Foundry','Gameranx','Adrenaline'].includes(s)?modes[0]:modes[1];
  const facets=[/tool|ferrament|app\b|chatgpt|claude|codex|gemini|copilot|editor|browser|navegador|agente|assistente/,/atualiza|update|novo|nova|model|release|introduc|launch|lanca|anunci|chega|upgrade|rolls out|gpt \d/,/compar| vs |versus|melhor|benchmar|test|alternativa|better|against|best /,/como |how |uso|usando|usou|cria|automat|programa|build|using|aprenda|tutorial|design|codigo|code|produtividade/,/gratui|gratis|\bfree\b|open source|sem custo/];
  return {...x,area,categories,kind:x.video?videoKind(x,title,kind):kind,facets:radar.filter((_,i)=>facets[i].test(title)||i===3&&x.video&&kind===modes[2])};
}
function preference(x){
  return x.categories.reduce((sum,f)=>sum+Number(prefs[f]||0),0);
}
// Fixed paths and palette names only. Labels carry the accessible names.
const symbols={
  Colecionismo:['teal','M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10M8 4l9 5'],
  Música:['purple','M9 17V5l11-2v12M9 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0M20 15a3 3 0 1 1-6 0 3 3 0 0 1 6 0'],
  Leituras:['blue','M12 6C8 3 5 3 2 4v15q5-1 10 2 5-3 10-2V4q-5-1-10 2v15'],
  Mesa:['blue','M4 3h16v18H4zM8 8h.1m7.9 8h.1M12 12h.1'],
  Tudo:['blue','M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'],
  'Para você':['rose','M12 21 3.7 12.5C-2 5.7 7 0 12 7c5-7 14-1.3 8.3 5.5Z'],
  'Resumo do dia':['amber','M12 7v-4M5 10 3 8m16 2 2-2M6 16a6 6 0 0 1 12 0M2 16h20M6 20h12'],
  Hardware:['amber','M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3'],
  'Áudio e Eletrônicos':['green','M3 17v-5a9 9 0 0 1 18 0v5M3 13h4v7H5a2 2 0 0 1-2-2zM21 13h-4v7h2a2 2 0 0 0 2-2z'],
  Tecnologia:['cyan','M13 2 4 14h7l-1 8 10-13h-8z'],
  'Informática':['teal','M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3'],
  'Inteligência artificial':['purple','M10 4Q10 12 2 13q8 1 8 9 1-8 8-9-7-1-8-9ZM19 2v6m-3-3h6'],
  Apple:['slate','M12 8C2 2 1 15 8 21c3 0 4-2 7 0 2 1 5-3 5-5-4-2-4-6-1-8-2-2-4-2-7 0Zm0-3q0-3 4-4-1 4-4 4Z'],
  Jogos:['purple','M7 6h10q3 0 4 5l1 6q0 4-4 1l-2-2H8l-2 2q-4 3-4-1l1-6q1-5 4-5ZM6 11h4m-2-2v4m7-1h.1m2-2h.1'],
  PlayStation:['blue','M5 3h14v5H5zM5 11h14v10H5zM9 6h6M9 15h6m-3-2v4'],
  Nintendo:['red','M10 3H8Q3 3 3 8v8q0 5 5 5h2zM14 3h2q5 0 5 5v8q0 5-5 5h-2zM6.5 8h.1m10.9 8h.1'],
  Xbox:['green','M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM5 5q8 1 14 14M19 5q-8 1-14 14'],
  PC:['cyan','M3 4h18v13H3zM12 17v3m-5 0h10'],
  Mobile:['teal','M8 2h8q3 0 3 3v14q0 3-3 3H8q-3 0-3-3V5q0-3 3-3Zm3 16h2'],
  'Cinema e TV':['rose','M2 6h20v14H2zM9 2l3 4 3-4m-5 8 5 3-5 3z'],
  'Promoções':['green','M3 3h9l10 10-9 9L3 12zM8 8h.2'],
  'Análises':['amber','m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z'],
  'Notícias':['blue','M3 4h14v16H5q-2 0-2-2Zm14 16h2q2 0 2-2V8h-4M7 9h6m-6 4h6m-6 4h3'],
  'Tutoriais e dicas':['teal','M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14'],
  'Recomendações':['purple','M9 18c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9zM10 22h4'],
  'Próximos':['blue','M3 5h18v16H3zM3 10h18M8 3v4m8-4v4M9 15h6m-3-3v6'],
  Recentes:['teal','M3 5v5h5M3 10a9 9 0 1 1 1 7M12 7v6l4 2'],
  'Assistir depois':['rose','M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM10 8l6 4-6 4z'],
  'Concluídos':['green','M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM7 12l3 3 7-7'],
  Ferramentas:['cyan','M14 3a6 6 0 0 0-5 8L3 17q-2 4 3 4l7-7a6 6 0 0 0 8-7l-5 4-3-3 4-5Z'],
  'Atualizações':['blue','M3 4v6h6M3 10a9 9 0 0 1 17-2M21 20v-6h-6m6 0A9 9 0 0 1 4 16'],
  Comparativos:['amber','M3 7h17l-4-4m5 14H4l4 4'],
  'Aplicações':['purple','M3 3h18v18H3zM3 9h18M9 9v12'],
  'Grátis':['green','M2 8h20v5H2zM4 13v8h16v-8M12 8v13m0-13C1 8 7-4 12 8c11 0 5-12 0 0Z']
};
const aliases={Games:'Jogos',Tela:'Cinema e TV',Todas:'Tudo',Tutoriais:'Tutoriais e dicas','Jogos e ofertas':'Promoções'};
function symbol(label){
  const [color,path]=symbols[aliases[label]||label]||symbols.Tudo;
  return `<svg class="symbol tone-${color}" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
}
function configure(refresh){
  const box=$('#interests');
  box.innerHTML=fields.map(f=>`<label><span>${symbol(f)}${label(f)}</span><select aria-label="${f}"><option value="0">Normal</option><option value="1">Mais</option><option value="-1">Menos</option></select></label>`).join('');
  box.querySelectorAll('select').forEach((el,i)=>{
    el.value=prefs[fields[i]]||'0';
    el.onchange=()=>{
      prefs[fields[i]]=Number(el.value);
      localStorage.setItem('gg-interest',JSON.stringify(prefs));
      refresh();
    };
  });
  $('#preferences').onclick=()=>$('#tastes').showModal();
}
function personal(list){
  return list.flatMap(x=>{
    const game=played.find(g=>related(x,g));
    const interest=x.categories.find(f=>prefs[f]>0);
    if(!game&&!interest)return [];
    return [{...x,reason:game?'Você jogou '+game.title:'Seu interesse · '+interest}];
  }).sort((a,b)=>preference(b)-preference(a));
}
function digest(list){
  const lastDay=list.filter(x=>Date.now()-Date.parse(x.date)<=86400000&&Date.parse(x.date)<=Date.now());
  const value=x=>new Set([x,...x.more].map(y=>y.source)).size*3+preference(x)+Number(x.priority||0)+(Date.parse(x.date)-Date.now())/43200000;
  return lastDay.sort((a,b)=>value(b)-value(a)).slice(0,6);
}
function inVideoList(x,mode){
  if(!x.video)return false;
  if(mode==='acervo')return !!x.archive_video;
  if(mode==='manuais')return ownerOrder()&&x.archive_video!=null;
  return x.archive_video==null||x.fromFeed||Date.parse(x.date)>Date.now()-14*86400000;
}
function pickVideos(list){
  const videos=list.filter(item=>inVideoList(item,'')&&!isShort(item)&&safe(item.image));
  const picks=[];
  for(const item of balance(videos,prefs)){
    if(picks.some(pick=>pick.area===item.area||pick.source===item.source))continue;
    picks.push(item);
    if(picks.length===3)break;
  }
  return picks;
}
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

  const line=[d.year,d.studio,d.genres].filter(Boolean).map(esc).join(' · ');
  return `<div class="extras">${line?`<p>${line}</p>`:''}
  ${d.main||d.full?`<p>Tempo médio · ${[d.main&&'Campanha '+Math.round(d.main)+' h',d.full&&'100% '+Math.round(d.full)+' h'].filter(Boolean).join(' · ')}</p>`:''}
  <a ${external} href="https://www.metacritic.com/search/${q}/">Metacritic ↗</a>
  ${d.hltb?` · <a ${external} href="https://howlongtobeat.com/game/${Number(d.hltb)}">HowLongToBeat ↗</a>`:''}
  </div>`;
}
export function libraryState(games,hasPlayed,show){
  openGame=show;
  collection=games;
  played=games.filter(hasPlayed).sort((a,b)=>b.title.length-a.title.length);
  if((tab==='inicio'&&format==='Para você'||tab==='ofertas'||tab==='favoritos'&&filter==='Tudo'))results();
}
const isReview=x=>x.source==='GameSpot Reviews'||/review|análise|analisamos|crítica|vale a pena/i.test(x.title);
const isPt=x=>x.language==='pt';
function newsGroups(list){
  const groups=[];
  for(const x of [...list].sort(newsOrder)){
    const words=new Set(norm(x.title).split(' ').filter(w=>w.length>=4&&!['para','como','com','this','with','from','mais','sobre','game','games','jogos'].includes(w)));
    const topic=[/first light.*(sequel|continua|sequencia)|sequel.*first light|james bond voltara/,/zelda.*(direct|trailer|filme|live action)/].findIndex(r=>r.test(norm(x.title)));
    const time=Date.parse(x.date);
    const other=groups.find(y=>Math.abs(y.time-time)<36*36e5&&
      (topic>=0&&topic===y.topic||words.size>=4&&[...words].filter(w=>y.words.has(w)).length>=Math.max(4,.55*Math.max(words.size,y.words.size))));
    if(other&&isPt(x)&&!isPt(other)){
      const {more,words:oldWords,topic:oldTopic,time:oldTime,...previous}=other;
      Object.assign(other,x,{time,words,topic,more:[previous,...more]});
    }else if(other)other.more.push(x);
    else groups.push({...x,time,words,topic,more:[]});
  }
  return groups.sort(newsOrder);
}
const marked=x=>saved.some(y=>y.url===x.url&&y.title===x.title);
let buttons=[];
function bookmark(x,address=x.url){
  const kind=tab==='lancamentos'?'release':x.video?'video':(x.shop||x.price!=null)?'offer':x.platform?'release':'news';
  let id=buttons.findIndex(a=>a.url===x.url&&a.title===x.title);
  if(id<0)id=buttons.length;
  buttons[id]=x;
  const on=marked(x);
  return `<div class="ug-item-actions"><button class="save glass" data-save="${id}" aria-pressed="${on}" title="${on?'Remover dos favoritos':'Salvar nos favoritos'}" aria-label="${on?'Remover dos favoritos':'Salvar nos favoritos'}">${svg('bookmark')}</button>${shareButton(address,x.title,'','',kind)}</div>`;
}
function picture(x,lazy=true){
  if(!safe(x.image))return '';
  const style=x.image_frame?` style="${frameStyle(x.image_frame)}"`:'';
  return `<img src="${safe(x.image)}" alt=""${style} ${lazy?'loading="lazy"':''} referrerpolicy="no-referrer">`;
}
function byline(x){
  const section=fields.includes(filter)?filter:'';
  const labels=storyLabels(x,section,subject).map(label);
  // Estas duas páginas publicam só o dia, sem horário nem fuso.
  const when=['Prime 1 Studio','Tsume Art'].includes(x.source)
    ?new Date(x.date).toLocaleDateString('pt-BR',{day:'2-digit',month:'short',timeZone:'UTC'})
    :x.date?stamp(x.date):'';
  return `<small class="by">${labels.length?labels.join(' · ')+' · ':''}${esc(x.source)}${x.official?' · Oficial':''} · ${x.catalog?'Detectado em ':''}${when}${/rumor|reportedly|supostamente/i.test(x.title)?' · Rumor':''}</small>`;
}
function card(x){
  if(!x.platform&&!x.shop)return editorialRow(x);
  return x.price!=null ? offerRow(x) : agendaRow(x,true);
}
function editorialSummary(item){
  const summary=item.summary||item.context;
  return summary ? `<p class="news-summary">${esc(summary)}</p>` : '';
}
function editorialImage(item, style, lazy=true){
  if(!safe(item.image))return '';
  const showPlay=item.video&&style==='news-feature-art';
  const wideArt=style==='news-feature-art'&&safe(item.heroImage);
  return `<div class="${style}">
    ${picture(item,lazy)}
    ${wideArt?`<img class="release-wide-art" src="${wideArt}" alt="" referrerpolicy="no-referrer">`:''}
    ${showPlay?`<span class="video-play" aria-hidden="true">${svg('play')}</span>`:''}
    ${item.video&&item.duration?`<span class="duration">${esc(item.duration)}</span>`:''}
  </div>`;
}
function watch(item){
  return item.video?'data-watch="'+esc(item.title)+'"':'';
}
function youtube(item){
  if(item.video&&!/^https:\/\/(www\.)?youtube\.com\//.test(item.url))return '';
  return item.video?`<a class="ug-direct" href="${safe(item.url)}" ${external}>Abrir no YouTube ↗</a>`:'';
}
function editorialRow(item){
  const mark=bookmark(item);
  const done=finished.has(item.url);
  const alternateSources=item.more?.length ? `<details class="news-sources"><summary>Mais ${item.more.length} ${item.more.length===1?'fonte':'fontes'}</summary><div>${item.more.map(source=>`<a href="${safe(source.url)}" ${external}>${esc(source.source)}</a>`).join(' · ')}</div></details>` : '';
  return `<article ${front?`data-place="${esc(item.url)}"`:''} class="news-row${item.video?' video-row':''}">
    <a class="news-link" ${watch(item)} href="${safe(item.url)}" ${external}>
      ${editorialImage(item,'news-thumb')}
      <div class="news-copy">
        <h3>${esc(item.title)}</h3>
        ${editorialSummary(item)}
        ${byline(item)}
        ${item.reason ? `<small class="reason">${esc(item.reason)}</small>` : ''}
      </div>
    </a>
    ${mark}${front?mediaControls(item):''}${['inicio','analises'].includes(tab)?newsPin(item):''}
    ${youtube(item)}${collectionLink(item.title)}${alternateSources}
    ${tab==='favoritos'?`<button class="done" data-finish="${buttons.findIndex(x=>x.url===item.url&&x.title===item.title)}" aria-pressed="${done}">${done?'✓ Concluído · desfazer':item.video?'Marcar como assistido':'Marcar como lido'}</button>`:''}
  </article>`;
}
const localDay=()=>new Date().toLocaleDateString('sv-SE');
const releaseDate=date=>new Date(date+'T12:00:00');
const shortDate=date=>releaseDate(date).toLocaleDateString('pt-BR');
const formatPrice=cents=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(cents/100);

function steamNote(item){
  if(!item.steamBR)return '';
  const day=item.steamBR!==item.date?' · '+shortDate(item.steamBR):'';
  return (item.earlyAccess?'Acesso antecipado · ':'')+'Steam Brasil'+day;
}
function gameLinks(item,links){
  const actions=links.map(({labels,url,search,steam,separate})=>{
    const video=labels[0]==='trailer';
    const name=video?'trailer no YouTube':labels.join(' / ')+(steam?' na Steam':'');
    const text=video?(search?'Buscar trailer':'Trailer'):labels.map(label).join(' / ')+(steam?' · Steam':separate?' · outra data':'');
    const title=(search?'Buscar ':'Abrir ')+item.title+' · '+name;
    return `<a href="${safe(url)}" ${external} aria-label="${esc(title)}" title="${esc(title)}">${search&&!video?'Buscar ':''}${text}<span aria-hidden="true">↗</span></a>`;
  });
  return `<div class="game-links">${actions.join('')}</div>`;
}
function agendaRow(item,showDate=false){
  const heading=showDate?'h3':'h4';
  const {primary,links,search}=destinations(item,platformNames(item.platform));
  const image=safe(item.image)?`<a class="news-thumb" href="${safe(primary)}" ${external} aria-hidden="true" tabindex="-1">${picture(item)}</a>`:'';
  return `<article data-motion-id="${esc(item.title+item.platform)}" class="news-row agenda-row ${item.radar?'radar-game':''}">
    <div class="news-link">${image}
      <div class="news-copy">
        <${heading}><a href="${safe(primary)}" ${external}>${esc(item.title)}${search?'<small> · Buscar</small>':''}</a></${heading}>
        ${editorialSummary(item)}
        ${showDate&&item.date?`<time class="by" datetime="${esc(item.date)}">${shortDate(item.date)}</time>`:''}
        ${item.steamBR?'<small class="by">'+steamNote(item)+'</small>':item.fromPost?'<small class="by">Data do post</small>':''}
      </div>
    </div>
    ${bookmark(item,primary)}
    ${gameLinks(item,links)}
  </article>`;
}
function agendaDay([date,entries],today){
  const dateLabel=releaseDate(date).toLocaleDateString('pt-BR',{
    day:'numeric',month:'long',year:date.slice(0,4)===today.slice(0,4)?undefined:'numeric'
  });
  const weekday=releaseDate(date).toLocaleDateString('pt-BR',{weekday:'long'});
  const label=date===today?'Hoje':weekday.charAt(0).toUpperCase()+weekday.slice(1);
  return `<section class="agenda-day" aria-labelledby="agenda-${esc(date)}">
    <h3 class="agenda-date" id="agenda-${esc(date)}">
      <time datetime="${esc(date)}"><span>${label}</span> ${dateLabel}</time>
    </h3>
    <div class="agenda-entries">${entries.map(item=>agendaRow(item)).join('')}</div>
  </section>`;
}
function upcomingReleases(today){
  const names=new Set(releases.map(item=>key(item.title)));
  const steamByTitle=new Map((store.games||[]).filter(x=>x.shop==='Steam').map(item=>[key(item.title),item]));
  const steam=(store.games||[]).filter(item=>item.shop==='Steam'&&item.date&&!names.has(key(item.title)));
  const calendar=releases.map(item=>{
    const art=steamByTitle.get(key(item.title));
    if(art&&key(item.title))item={...item,steam:art.url};
    if(art?.summary&&!item.summary)item={...item,summary:art.summary};
    if(item.image||!safe(art?.image))return item;
    return {...item,image:art.image,imageSource:'Steam',imagePage:art.url};
  });
  const accepted=agendaPlatforms[agendaPlatform];
  const recent=filter==='Recentes';
  const posted=filter==='No radar';
  return (posted?radarSelection(lastPost,calendar):[...calendar,...steam])
    .filter(item=>(posted||(recent?item.date<today:item.date>=today))&&(!accepted||platformNames(item.platform).some(name=>accepted.includes(name))))
    .sort((a,b)=>(recent?b.date.localeCompare(a.date):a.date.localeCompare(b.date))||a.title.localeCompare(b.title,'pt-BR'));
}
function groupAgenda(list){
  const days=new Map();
  for(const item of list){
    if(!days.has(item.date))days.set(item.date,[]);
    days.get(item.date).push(item);
  }
  return [...days];
}
const shops=['Steam','PS Store','Xbox','Nintendo','Humble'];
const ranges={'Grátis':0,'Até R$ 25':2500,'Até R$ 50':5000,'Até R$ 100':10000,'Assinantes':Infinity};
const brl=x=>x.currency==='USD'?x.price*(store.usd?.value||Infinity):x.price;
const money=(x,c)=>x.currency==='USD'?new Intl.NumberFormat('pt-BR',{style:'currency',currency:'USD'}).format(c/100):formatPrice(c);
const dealLabel=x=>x.price===0?'Grátis':money(x,x.price)+(x.currency==='USD'&&store.usd?.value?' ≈ '+formatPrice(brl(x)):'');
// The paginated catalog is only downloaded when browsing offers or saved items.
let xbox=null,psn=null,loadingPSN=false;
const offerTerms=new WeakMap();
function offerSearch(item){
  if(!offerTerms.has(item))offerTerms.set(item,norm(item.title+' '+platformNames(item.platform).join(' '))+' '+key(item.title));
  return offerTerms.get(item);
}
function available(){
  return [...(store.games||[]).filter(item=>(item.discount>0||item.seen)&&freshOffer(item,store.checked)),...activePrices()];
}
let liveURLs,offersByTitle;
function indexOffers(){
  liveURLs=new Set();
  offersByTitle=new Map();
  for(const item of available()){
    liveURLs.add(item.url);
    const title=key(item.title);
    if(!offersByTitle.has(title))offersByTitle.set(title,[]);
    offersByTitle.get(title).push(item);
  }
}
function offerRow(item){
  const shop=item.shop||'Steam';
  const expired=!liveURLs.has(item.url);
  const owned=item.variants?item.variants.some(v=>onShelf(v)):onShelf(item);
  const other=(offersByTitle.get(key(item.title))||[]).filter(x=>x.shop!==shop&&x.department===item.department&&x.condition===item.condition&&x.work===item.work&&(!item.work||x.edition===item.edition));
  const details=[expired?'Oferta arquivada':'',item.member?'Para assinantes':'',owned?'Do meu acervo':'',item.condition,item.edition,item.description,item.seen?'Conferido em '+shortDate(item.seen.slice(0,10)):'',item.until?'Até '+stamp(item.until):''].filter(Boolean).map(esc);
  const info=[label(shop==='Xbox'?'Xbox Store':shop),...platformNames(item.platform).map(label),...details].join(' · ');
  const history=item.history||store.history?.[item.id]||[];
  return `<article class="news-row offer-row">
    <a class="news-link" href="${safe(item.url)}" ${external}>
      ${editorialImage(item,'news-thumb')}
      <div class="news-copy">
        <small class="by">${info}</small>
        <h3>${esc(item.title)}</h3>
        <div class="offer-price">
          <strong>${dealLabel(item)}</strong>
          ${item.discount?`<span class="offer-discount">−${Number(item.discount)}%</span>`:''}
          ${item.original?`<s>${money(item,item.original)}</s>`:''}
        </div>
      </div>
    </a>
    ${bookmark(item.variants?.[0]||item)}
    ${item.variants?`<div class="news-sources offer-versions">${item.variants.map((v,i)=>{
      const name=versionName(v),same=item.variants.filter(x=>versionName(x)===name).length>1;
      return `<a class="tool" href="${safe(v.url)}" ${external}>${esc(name)}${same?' · opção '+(i+1):''} ↗</a>`;
    }).join('')}</div>`:''}
    ${other.length?`<div class="news-sources">Em outras lojas · ${other.map(x=>`<a href="${safe(x.url)}" ${external}>${label(x.shop)} · ${dealLabel(x)} ↗</a>`).join(' · ')}</div>`:''}
    ${history.length?`<details class="news-sources offer-history">
      <summary>Histórico · mínimo observado ${money(item,Math.min(...history.map(row=>row[1])))}</summary>
      <ul>${history.slice().reverse().map(([date,price])=>`<li><time datetime="${esc(date)}">${shortDate(date)}</time> · ${money(item,price)}</li>`).join('')}</ul>
    </details>`:''}
  </article>`;
}
function eligibleOffer(x,shop){
  return (!scope||onShelf(x))&&(!condition||(x.condition||'Novo')===condition)&&
    (saleType==='Incluir preços sem desconto'||x.discount>0)&&(!department||(x.department||'Games')===department)&&(!shop||x.shop===shop)&&(!platform||x.platform===platform)&&
    (!priceRange||(priceRange==='Assinantes'?x.member:brl(x)<=ranges[priceRange]));
}
function currentOffers(shop=source){
  const compare=offerOrder==='price'
    ? (a,b)=>brl(a)-brl(b)||b.discount-a.discount
    : (a,b)=>b.discount-a.discount||brl(a)-brl(b);
  return available().filter(x=>eligibleOffer(x,shop))
    .sort((a,b)=>compare(a,b)||a.title.localeCompare(b.title,'pt-BR'));
}
const releaseKey=item=>item.date+'|'+key(item.title);
function releaseHighlights(){
  const today=localDay();
  const candidates=upcomingReleases(today).filter(item=>safe(item.image));
  const windowEnd=new Date();
  windowEnd.setDate(windowEnd.getDate()+35);
  const near=candidates.filter(item=>item.date<=windowEnd.toLocaleDateString('sv-SE'));
  const score=item=>(item.heroImage?7:0)+Math.min(5,platformNames(item.platform).length)-(item.imageSource==='Wikipédia'?1:0);
  near.sort((a,b)=>score(b)-score(a));
  const picks=[];
  const seen=new Set();
  for(const item of [...near,...candidates]){
    const title=key(item.title);
    if(seen.has(title))continue;
    picks.push(item);
    seen.add(title);
    if(picks.length===4)break;
  }
  return picks;
}
function releaseByline(item){
  return `<small class="by release-byline"><time datetime="${esc(item.date)}">${shortDate(item.date)}</time> · ${platformNames(item.platform).map(label).join(' · ')}</small>`;
}
function matchingStories(){
    let list=items.filter(x=>!!x.video===(tab==='analises')&&(!source||x.source===source)&&
      (filter==='Tudo'||x.categories.includes(filter))&&(!subject||x.categories.includes(subject))&&
      (!query||norm(x.title+' '+x.source).includes(query)));
    if(subject==='Inteligência artificial'&&lens)list=list.filter(x=>x.facets.includes(lens));
    if(tab==='analises'){
      list=list.filter(x=>inVideoList(x,videoMode)&&(format?x.kind===format:videoMode||!isShort(x)));
      if(!source)list.sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)+((b.priority||0)-(a.priority||0))*9*3600000);
    }else{
      if(format==='Para você')list=personal(list);
      if(format==='Análises')list=list.filter(isReview);
      if(format==='Promoções')list=list.filter(x=>x.categories.includes(format));
      if(format==='Fontes oficiais')list=list.filter(x=>x.official);
      list=newsGroups(list);
      if(format==='Para você')list.sort((a,b)=>preference(b)-preference(a)||newsOrder(a,b));
      if(format==='Resumo do dia')list=digest(list);
    }
    return list;
}
const narrowed=()=>filter!=='Tudo'||source||subject||format||lens;
let filteredPicks=[];
function selectFiltered(list){
  const n=tab==='analises'?3:4;
  const rank=x=>(safe(x.image)?4:0)+(x.area===filter?2:0)+(x.summary?1:0)+(!source?2*(x.priority||0):0)-(x.catalog?4:0);
  const ranked=[...list].sort((a,b)=>rank(b)-rank(a));
  const seen=new Set();
  const first=ranked.filter(x=>{
    if(seen.has(x.source))return false;
    seen.add(x.source);return true;
  });
  return [...new Set([...first,...ranked])].slice(0,n);
}
function highlightItems(){
  if(front)return [];
  if(tab==='lancamentos')return query||filter==='No radar'?[]:releaseHighlights();
  if(sharedRef||query||tab==='analises'&&videoMode)return [];
  if(narrowed()&&['inicio','analises'].includes(tab))return filteredPicks;
  if(tab==='inicio')return hero;
  if(tab==='analises')return videoHero;
  return [];
}
function highlightIndex(picks){
  if(tab==='lancamentos')return Math.max(0,picks.findIndex(item=>releaseKey(item)===agendaHighlight));
  return Math.min(picks.length-1,tab==='analises'?videoSlide:slide);
}
function highlights(){
  const target=$('#lead');
  const picks=highlightItems();
  const video=tab==='analises';
  const agenda=tab==='lancamentos';
  const index=highlightIndex(picks);
  target.hidden=!picks.length;
  if(target.hidden){target.replaceChildren();return}
  const item=picks[index];
  const showControls=picks.length>1;
  const label=subject||source||(filter!=='Tudo'?filter:format);
  const heading=agenda?'Lançamentos em destaque':label?'Destaques · '+esc(label):video?'Vídeos em destaque':'Destaques';
  const edition=agenda?' agenda-edition':video?' video-edition':'';
  const metadata=agenda?releaseByline:byline;
  const game=agenda?destinations(item,platformNames(item.platform)):null;
  target.innerHTML=`<section class="news-edition${edition}" aria-label="${heading}">
    <div class="news-edition-head">
      <h2>${heading}</h2>
      ${showControls ? `<div class="news-stepper" aria-label="Trocar o destaque">
        <button data-step="-1" aria-label="Destaque anterior">‹</button>
        <span aria-live="polite">${index+1} de ${picks.length}</span>
        <button data-step="1" aria-label="Próximo destaque">›</button>
      </div>` : ''}
    </div>
    <article class="news-feature"><div class="ug-feature-main">
      <a href="${safe(game?.primary||item.url)}" ${external} ${watch(item)} id="featured-article">
        ${editorialImage(item,'news-feature-art',false)}
        <div class="news-feature-copy">
          <h1>${esc(item.title)}${game?.search?'<small> · Buscar</small>':''}</h1>
          ${editorialSummary(item)}
          ${agenda?`<time class="by" datetime="${esc(item.date)}">${shortDate(item.date)}${item.steamBR?' · '+steamNote(item):''}</time>`:metadata(item)}
        </div>
      </a>
      ${bookmark(item,game?.primary||item.url)}
      </div>
      ${game?gameLinks(item,game.links):''}
      ${['inicio','analises'].includes(tab)?newsPin(item):''}${youtube(item)}
    </article>
    ${showControls ? `<aside class="news-side" aria-label="Outros destaques">
      ${picks.map((choice,position)=>position===index?'':`<button class="news-choice" data-motion-id="${esc(choice.title)}" data-slide="${position}" aria-label="Destacar ${esc(choice.title)}">
        <span><strong>${esc(choice.title)}</strong>${metadata(choice)}</span>
        ${editorialImage(choice,'news-choice-thumb')}
      </button>${agenda?'':newsPin(choice)}`).join('')}
    </aside>` : ''}
  </section>`;
}
function sectionLink(){
  if(tab==='lancamentos')return feedURL(tab,{periodo:filter==='Próximos'?'':filter,plataforma:agendaPlatform});
  if(tab==='ofertas')return feedURL(tab,{
    loja:source,plataforma:platform,categoria:department,condicao:condition,precos:saleType,
    faixa:priceRange,ordem:offerOrder==='price'?offerOrder:'',acervo:scope
  });
  return feedURL(tab,{tema:filter==='Tudo'?'':filter,assunto:subject,fonte:source,formato:format,foco:lens,arquivo:videoMode==='acervo'?videoMode:''});
}
function restoreFilters(read){
  if(tab==='lancamentos'){
    filter=read('periodo',['No radar','Recentes'])||'Próximos';
    agendaPlatform=read('plataforma',Object.keys(agendaPlatforms));
  }else if(tab==='ofertas'){
    source=read('loja');
    platform=read('plataforma',['PlayStation','Xbox','Switch','Switch 2','PC']);
    department=read('categoria',['Games','LPs','Leitura','Jogos de mesa',...available().map(x=>x.department)]);
    condition=read('condicao',['Novo','Usado','Sebo','Estado a confirmar']);
    saleType=read('precos',['Incluir preços sem desconto']);
    priceRange=read('faixa',Object.keys(ranges));
    offerOrder=read('ordem',Object.keys(offerOrders))||'discount';
    scope=read('acervo',['Do meu acervo']);
  }else{
    if(tab==='analises')videoMode=read('arquivo',['acervo']);
    filter=read('tema',fields)||'Tudo';
    subject=read('assunto',areas[filter]||[]);
    format=read('formato',tab==='analises'?modes:newsModes.filter(x=>x!=='Para você'));
    source=read('fonte');
    if(subject==='Inteligência artificial')lens=read('foco',radar);
  }
}
let topicObserver;
function hintTopics(){
  topicObserver?.disconnect();
  const strip=$('#news-tools .topics');
  if(!strip)return;
  const box=document.createElement('div'),arrow=document.createElement('button');
  box.className='topic-strip';
  arrow.type='button';arrow.hidden=true;
  strip.replaceWith(box);box.append(strip,arrow);
  const end=()=>strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-1;
  function direction(){
    const back=end();
    arrow.textContent=back?'‹':'›';
    arrow.setAttribute('aria-label',back?'Voltar às primeiras categorias':'Mostrar mais categorias');
  }
  strip.onscroll=direction;
  arrow.onclick=()=>strip.scrollTo({left:end()?0:strip.scrollLeft+strip.clientWidth*.8,
    behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  topicObserver=new ResizeObserver(()=>{
    arrow.hidden=true;
    arrow.hidden=strip.scrollWidth<=strip.clientWidth+1;
    direction();
  });
  topicObserver.observe(box);
}
function tools(){
  const agenda=tab==='lancamentos';
  const offers=tab==='ofertas';
  const media=['inicio','analises'].includes(tab);
  const video=tab==='analises';
  const tags=media?['Tudo',...fields]:tab==='favoritos'?['Tudo',...archive]:agenda?['Próximos','Recentes','No radar']:[];
  const sources=[...new Set(items.filter(x=>!!x.video===video&&(!video||inVideoList(x,videoMode))&&(filter==='Tudo'||x.categories.includes(filter))).map(x=>x.source))].sort();
  if(source&&!sources.includes(source))sources.push(source);
  const select=(id,label,placeholder,values,value)=>`<select id="${id}" aria-label="${label}"><option value="">${placeholder}</option>${values.map(a=>`<option ${value===a?'selected':''}>${esc(a)}</option>`).join('')}</select>`;
  const platformSelect=agenda?choices([['','Todas'],...Object.keys(agendaPlatforms).map(v=>[v,v])],agendaPlatform,'data-agenda-choice','Plataforma'):'';
  const departments=[...new Set(['Games','LPs','Leitura','Jogos de mesa',...available().map(x=>x.department).filter(Boolean)])];
  const stores=[...new Set([...shops,...available().map(x=>x.shop)])];
  if(offers&&source&&!stores.includes(source))stores.push(source);
  const selectors=offers?
    select('offer-scope','Acervo','Todo o catálogo',['Do meu acervo'],scope)+
    select('offer-condition','Condição','Todas as condições',['Novo','Usado','Sebo','Estado a confirmar'],condition)+
    select('offer-sale','Descontos','Só promoções',['Incluir preços sem desconto'],saleType)+
    (departments.length>1?select('department','Categoria','Todas as categorias',departments,department):'')+
    select('outlet','Loja','Todas as lojas',stores,source)+
    select('platform','Plataforma','Todas as plataformas',['PlayStation','Xbox','Switch','Switch 2','PC'],platform)+
    select('price-range','Preço e acesso','Todos os preços',Object.keys(ranges),priceRange):media?
    (filter==='Tudo'?'':select('subject','Assunto','Tudo em '+filter,areas[filter],subject))+
    select('format','Formato',video?'Todos os formatos':'Todas as notícias',video?modes:newsModes,format)+
    select('outlet',video?'Canal':'Fonte',video?'Todos os canais':'Todas as fontes',sources,source):'';
  const topicsMarkup=offers
    ? Object.entries(offerOrders).map(([order,label])=>`<button data-offer-order="${order}" aria-pressed="${offerOrder===order}">${label}</button>`).join('')
    : tags.map(t=>`<button data-topic="${t}" aria-pressed="${filter===t}">${symbol(t)}${media&&t!=='Tudo'?label(t):t}</button>`).join('');
  const archiveTitle=video&&videoMode==='acervo';
  const title=archiveTitle?'Acervo de vídeos':sections[tab];
  const heading=offers||tab==='favoritos'||archiveTitle?'h1':'h2';
  $('#news-tools').innerHTML=`<div class="toolrow"><${heading}>${title}${shareButton(sectionLink(),title)}</${heading}>
    <label>${svg('search')}<input id="find-news" type="search" placeholder="Buscar" aria-label="Buscar em ${sections[tab]}"></label>
    ${selectors?`<div class="ug-filters">${selectors}</div><button id="news-filter" class="tool" aria-haspopup="dialog" aria-expanded="false">Filtros</button>`:''}</div>
    ${video?`<nav class="ug-video-tabs" aria-label="Seção de vídeos">${[['','Novidades'],['acervo','Acervo de vídeos'],...(ownerOrder()?[['manuais','Adicionados por mim']]:[])].map(([id,name])=>`<button class="tool" data-video-mode="${id}" aria-pressed="${id===videoMode}">${name}</button>`).join('')}</nav>`:''}
    ${media&&!front?addLinkButton(video):''}
    ${topicsMarkup?`<div class="topics"${offers?' role="group" aria-label="Ordenar ofertas"':agenda?' role="group" aria-label="Período da agenda"':''}>${topicsMarkup}</div>`:''}${platformSelect}`;
  if(media)hintTopics();else topicObserver?.disconnect();
  for(const b of document.querySelectorAll('[data-video-mode]'))b.onclick=()=>{
    sharedRef='';videoMode=b.dataset.videoMode;query=source=subject=format=lens='';filter='Tudo';videoSlide=0;limit=pageSize();
    history.replaceState(history.state,'',videoMode==='acervo'?'#analises?arquivo=acervo':'#analises');
    document.dispatchEvent(new Event('ug-public-page'));
    tools();moveResults();
  };
  $('#find-news').oninput=e=>{sharedRef='';query=norm(e.target.value);limit=pageSize();moveResults()};
  if(selectors){
    const read=id=>$('#'+id)?.value||'';
    const count=()=>$('#news-filter').textContent=(offers?'Lojas e filtros':'Filtros')+([subject,source,format,platform,priceRange,department,scope,condition,saleType].some(Boolean)?' •':'');
    const tintFilters=()=>{for(const id of offers?['outlet','platform']:['subject'])tintSelect($('#'+id))};
    count();tintFilters();
    for(const el of document.querySelectorAll('.ug-filters select'))el.onchange=()=>{
      tintFilters();
      source=read('outlet');subject=read('subject');format=read('format');
      if(offers&&['department','offer-condition','outlet'].includes(el.id)&&
        (['LPs','Leitura','Jogos de mesa'].includes(read('department'))||['Usado','Sebo','Estado a confirmar'].includes(read('offer-condition'))||read('outlet')&&!shops.includes(read('outlet')))){
        $('#offer-sale').selectedIndex=1;
        if(['LPs','Leitura','Jogos de mesa'].includes(read('department')))$('#platform').selectedIndex=0;
      }
      scope=read('offer-scope');condition=read('offer-condition');saleType=read('offer-sale');
      department=read('department');platform=read('platform');priceRange=read('price-range');lens='';
      slide=videoSlide=0;count();limit=12;moveResults();
    };
  }
}
export function recommendations(){
  const likes=played.filter(g=>g.rating>=4||g.status==='jogando'||g.completion);
  const genes=new Set(likes.flatMap(g=>gameData(g).genres?.split(', ')||[]));
  const picks=collection.filter(g=>!played.includes(g)&&!g.disliked&&g.status!=='nao_jogarei')
    .map(g=>[g,gameData(g).genres?.split(', ').filter(v=>genes.has(v))||[]])
    .filter(([,v])=>v.length>=2).sort((a,b)=>b[1].length-a[1].length).slice(0,4);
  return picks.length?`<h3>Da sua coleção, pelo seu gosto</h3><div class="suggest">${picks.map(([g,v])=>`<button data-game="${g.id}">${esc(g.title)}<small>${esc(v.join(' · '))}</small></button>`).join('')}</div>`:'';
}
function moveResults(){
  rearrange($('#portal'),()=>{
    if(tab==='lancamentos')highlights();
    results();
  },'.news-row,.news-feature,.news-choice,.mk-desk');
}
function videoShelf(){
  const [main,...rest]=pinnedVideos().map(homepageItem);
  if(!main&&!ownerOrder())return '';
  const render=(v,featured)=>`<article data-place="${esc(v.url)}" data-thumbnail="${safe(v.image)}">
    <a class="ug-video-title" ${watch(v)} href="${safe(v.url)}" ${external}>
      ${editorialImage(v,featured?'news-feature-art':'news-choice-thumb')}
      <div class="ug-video-copy"><strong>${esc(v.title)}</strong><span>${esc(v.source)} ↗</span></div>
    </a>${mediaControls(v)}${newsPin(v)}</article>`;
  return `<section class="ug-pinned ug-videos" aria-label="Vídeos indicados">
    <header class="ug-between"><h2>Vídeos indicados</h2>${ownerOrder()?addLinkButton(true,!!main):''}<a href="#analises" class="ug-link">Ver todos os vídeos →</a></header>
    ${main?`<div class="ug-video-grid" data-zone="video">${render(main,true)}${rest.length?`<div>${rest.map(v=>render(v,false)).join('')}</div>`:''}</div>`:''}
  </section>`;
}
function results(){
  if(front){
    const pinned=pinnedNews();
    $('#feed').innerHTML=videoShelf()+channelCall()+(pinned.length||ownerOrder()?`<section class="ug-pinned">
      <header class="ug-between"><h2>Notícias fixadas</h2>${ownerOrder()?addLinkButton(false,!!pinned.length):''}
        <a class="ug-link" href="#noticias">Ver todas as notícias →</a></header>
      <div class="news-list" data-zone="news">${pinned.map(editorialRow).join('')}</div></section>`:'<a class="ug-link" href="#noticias">Ver todas as notícias →</a>');
    prepareDrag($('#feed'));
    highlights();
    return;
  }
  const share=$('#news-tools .ug-public-share');
  if(sharedRef&&['inicio','analises'].includes(tab)){
    highlights();
    $('#feed').innerHTML=(sharedStory?'<div class="news-list">'+editorialRow(sharedStory)+'</div>':'<p role="status">Carregando indicação…</p>')+
      '<a class="ug-link" href="'+(tab==='analises'?'#analises':'#noticias')+'">Ver lista completa →</a>';
    return;
  }
  if(share){share.dataset.publicUrl=sectionLink();share.hidden=videoMode==='manuais';share.dataset.shareTitle=videoMode==='acervo'?'Acervo de vídeos':sections[tab]}
  let list;
  if(tab==='favoritos'&&filter==='De olho'){
    if($('#feed form :focus')&&$('#feed .mk-desk'))return;
    $('#feed').innerHTML=watchList();return;
  }
  if(tab==='ofertas'||tab==='favoritos')indexOffers();
  const today=localDay();
  if(tab==='lancamentos'){
    list=upcomingReleases(today);
  }else if(tab==='ofertas')list=currentOffers();
  else if(tab==='favoritos')list=saved.map(a=>a.platform&&a.price==null?(releases.find(x=>x.title===a.title&&x.platform===a.platform)||localRelease(a)):activePrices().find(x=>x.url===a.url)||store.games?.find(x=>x.url===a.url)||(a.platform||a.work?a:classify(a))).filter(x=>{
    if(filter==='Tudo')return true;
    if(filter==='Concluídos')return finished.has(x.url);
    if(finished.has(x.url))return false;
    if(filter==='Jogos e ofertas')return x.platform||x.work;
    if(filter==='Tutoriais')return x.video&&x.kind===modes[2];
    return filter==='Notícias'?!x.platform&&!x.video:x.video;
  });
  else{
    list=matchingStories();
    filteredPicks=narrowed()&&!query?selectFiltered(list):[];
    const featured=new Set(highlightItems().flatMap(x=>[x.url,...(x.more||[]).map(y=>y.url)]));
    list=list.filter(x=>!featured.has(x.url)&&!x.more?.some(y=>featured.has(y.url)));
    if(!source&&!format)list=alternate(list);
    if(!narrowed()&&!query&&!videoMode)list=diversify(list,highlightItems());
    highlights();
  }
  if(query&&!['inicio','analises'].includes(tab))list=list.filter(x=>offerSearch(x).includes(query)||(tab==='lancamentos'&&offerSearch(x).includes(query.replace(/\be\b/g,'and'))));
  let intro=tab==='favoritos'&&countHits()?`<button class="tool" id="mk-hits">De olho · ${countHits()} com preço encontrado</button>`:'';
  if(filter==='Colecionismo')intro=`<details class="collector-links">
    <summary>Fabricantes e comunidades</summary>
    <nav aria-label="Fabricantes de colecionáveis">${[
      ['Iron Studios','ironstudios.com.br/blogs/news'],['Sideshow','www.sideshow.com/blog'],['XM Studios','xm-studios.com/'],
      ['Prime 1 Studio','www.prime1studio.com/news'],['Tsume Art','www.tsume-art.com/en/blog'],
      ['Hot Toys','www.hottoys.com.hk/'],['Kotobukiya','www.kotobukiya.co.jp/en/']
    ].map(([name,url])=>`<a class="ug-direct" href="https://${url}" ${external}>${name} ↗</a>`).join('')}</nav>
    <nav aria-label="Grupos de colecionadores no Facebook">
      <a class="ug-direct" href="https://www.facebook.com/groups/1469082506736546" ${external}>RaddTitan · Facebook ↗</a>
      <a class="ug-direct" href="https://www.facebook.com/groups/804794606363063/" ${external}>Batman Statue Collector · Facebook ↗</a>
    </nav></details>`;
  if(filter==='Mesa'&&(!subject||subject==='RPG'))intro='<a class="ug-direct" href="https://www.instagram.com/druidaciborgue/" '+external+'>RPG · Druida Ciborgue no Instagram ↗</a>';
  if(subject==='Inteligência artificial')intro=`<section class="radar pane"><h3>${symbol('Inteligência artificial')}Radar de IA</h3><div>${['',...radar].map(k=>`<button data-lens="${k}" aria-pressed="${lens===k}">${symbol(k||'Todas')}${k||'Todas'}</button>`).join('')}</div></section>`;
  if(format==='Para você')intro+='<button class="tool interests-link" id="edit-interests">Personalizar interesses</button>';
  if(tab==='ofertas'){
    const eligible=groupOffers(available().filter(x=>eligibleOffer(x,'')&&(!query||offerSearch(x).includes(query))));
    const counts=new Map();
    for(const {shop} of eligible)counts.set(shop,(counts.get(shop)||0)+1);
    const options=['',...[...new Set([...shops,...counts.keys()])].filter(k=>counts.has(k))];
    // Preserve a loja de um link direto durante a carga, sem oferecê-la na lista vazia.
    for(const option of $('#outlet')?.options||[]){
      option.hidden=!!option.value&&!counts.has(option.value);
    }
    intro=`<div class="mk-options"><button type="button" id="mk-shelf" aria-pressed="${!!scope}">Do meu acervo</button>
      <button type="button" id="mk-all" title="Incluir preços sem desconto" aria-pressed="${!!saleType}">Sem desconto também</button></div>
    <div class="ug-shops" role="group" aria-label="Lojas">${options.map(k=>{
      const count=k?counts.get(k):eligible.length;
      return `<button data-shop="${k}" aria-pressed="${k===source}">${k?label(({'PS Store':'PSN','Martins Fontes Paulista':'Martins Fontes','Sebo Espaço Literário':'Espaço Literário'})[k]||k):'Todas'} <span>${count}</span></button>`;
    }).join('')}</div>`;
    if(scope||condition||saleType||source||platform||priceRange||department||query)intro+='<button class="ug-direct" id="clear-shops">Limpar filtros</button>';
  }
  if(tab==='ofertas'&&(!source||source==='PS Store')){
    const status=loadingPSN?'Carregando o catálogo da PSN…':psn&&!psn.partial?'PSN · '+shortDate(psn.checked)+' · Jogos, edições e extras':'PSN · Apenas destaques disponíveis';
    intro+='<p class="news-sources">'+status+' · <a '+external+' href="https://store.playstation.com/pt-br/category/3f772501-f6f8-49b7-abac-874a88ca4897/1">Conferir na loja ↗</a></p>';
  }
  if(tab==='ofertas'&&source&&source!=='PS Store'){
    const catalogs={
      Steam:['Destaques e até mil resultados da busca','https://store.steampowered.com/search/?specials=1&cc=br&category1=998'],
      Nintendo:['Vitrine e campanhas da Nintendo','https://www.nintendo.com/pt-br/store/sales-and-deals/'],
      Xbox:[xbox&&!xbox.partial?'Ofertas em reais do catálogo Xbox':'Destaques Xbox','https://www.xbox.com/pt-BR/games/browse/game-deals'],
      Humble:['Vitrine e campanhas em dólares','https://www.humblebundle.com/store/search?sort=bestselling&filter=onsale']
    };
    if(Object.hasOwn(catalogs,source)){
      const [description,href]=catalogs[source];
      intro+='<p class="news-sources">'+description+' · <a '+external+' href="'+href+'">Conferir na loja ↗</a></p>';
    }
  }
  const feed=$('#feed');
  const shopOffset=feed.querySelector('.ug-shops')?.scrollLeft||0;
  const status=tab==='ofertas'?
    [store.updated?'Ofertas de '+shortDate(store.checked?.[source]||store.updated):'',(!source||source==='Humble')&&store.usd?'Humble em US$ · estimativa em reais pelo câmbio de '+shortDate(store.usd.date):'','Confirme na loja'].filter(Boolean).join(' · '):
    tab==='favoritos'?'Salvos neste aparelho':tab==='lancamentos'?'Datas previstas, sujeitas a alteração':format==='Para você'?'Seus jogos e interesses em destaque':format==='Resumo do dia'?'Últimas 24 horas':updated?'Atualizado em '+stamp(updated):'';
  const note=[subject,format,source,department,condition,platform,priceRange,status].filter(Boolean)
    .map(v=>tab==='ofertas'&&(v===source||v===platform)?label(v):esc(v)).join(' · ');
  const agenda=tab==='lancamentos';
  const posted=agenda&&filter==='No radar';
  if(posted)intro='<p class="radar-note">O que vem por aí? · Seleção do Instagram</p>';
  const missing=posted&&radarState==='fetching'?'Carregando os jogos do post…':posted&&radarState==='failed'?
    'Não foi possível abrir a seleção. Toque em No radar para tentar novamente.':'Nenhum resultado para esta seleção.';
  const entries=agenda?groupAgenda(list):tab==='ofertas'?groupOffers(list):list;
  const rows=entries.slice(0,limit).map(entry=>agenda?agendaDay(entry,today):card(entry)).join('');
  const favorites=tab==='favoritos'&&filter==='Tudo'?favoriteWorks(query):'';
  const listClass=agenda?'news-list agenda-list':tab==='favoritos'?'stories saved-stories':'news-list';
  feed.innerHTML=`<div class="fresh">${note}</div>${intro}
    ${favorites?'<section class="mk mk-desk">'+favorites+'</section>':''}
    <div class="${listClass}">${rows}</div>
    ${!favorites&&!list.length&&!highlightItems().length?`<p class="blank">${tab==='favoritos'&&!query?'Use o marcador em uma notícia, vídeo, oferta ou lançamento para salvar aqui.':missing}</p>`:''}
    ${limit<entries.length?`<button id="more" class="tool">${agenda?'Mostrar mais datas':'Mostrar mais'}</button>`:''}
    `;
  if(tab==='ofertas'||tab==='favoritos'){
    const cards=feed.querySelectorAll('.news-list > article,.saved-stories > article');
    entries.slice(0,limit).forEach((item,i)=>{
      const card=cards[i];
      if(!card?.matches('.offer-row')||!item.part||!/^(psn|xbox)-\d+$/.test(item.part))return;
      loadDetails(item,read).then(found=>{
        if(found&&card.isConnected)card.outerHTML=offerRow(item);
      }).catch(()=>{}); // O preço e o link continuam utilizáveis sem a imagem.
    });
  }
  if(shopOffset&&feed.querySelector(".ug-shops"))feed.querySelector(".ug-shops").scrollLeft=shopOffset;
}

export function startPortal(refresh,libraryRoute,librarySnapshot){
  const portal=$('#portal');
  configure(()=>{
    refreshSelection();
    videoHero=pickVideos(items);slide=videoSlide=0;
    if(!portal.hidden){highlights();results()}
  });
  document.addEventListener('ug-market',()=>{
    if(tab==='ofertas'&&!$('#news-tools :focus')){
      const value=$('#find-news')?.value||'';tools();$('#find-news').value=value;
    }
    if(tab==='ofertas'||tab==='favoritos'&&!$('#feed form :focus'))results();
  });
  let baseStore={};
  function mergeStore(){
    store=baseStore;
    for(const [shop,data] of [['PS Store',psn],['Xbox',xbox]]){
      if(!data)continue;
      const ids=new Set(data.games.map(g=>g.id));
      store={...store,games:[...(store.games||[]).filter(g=>g.shop!==shop||data.partial&&!ids.has(g.id)),...data.games],
        history:{...store.history,...data.history},checked:{...store.checked,[shop]:data.checked}};
    }
    connectFeed(items,store);
    if(tab==="biblioteca")refresh();
    if(location.hash==='#painel/de-olho')document.dispatchEvent(new Event('ug-market'));
  }
  let shelfRequest;
  const indexes=new Map();
  const recent=data=>data&&Date.now()-Date.parse(data.checked+'T00:00:00Z')<=72*3600000;
  async function loadCatalog(full){
    if(!shelfRequest)shelfRequest=read('precos-acervo',true).catch(()=>{shelfRequest=null;return {}});
    if(full){
      loadingPSN=true;
      for(const name of ['psn','xbox']){
        if(!indexes.has(name))indexes.set(name,read('partes/'+name,true).catch(()=>{indexes.delete(name);return null}));
      }
    }
    const shelf=await shelfRequest;
    for(const name of ['psn','xbox']){
      let data=recent(shelf[name])?shelf[name]:null;
      const index=await indexes.get(name);
      if(recent(index)&&index.rows?.length&&(!data||data.checked<=index.checked)){
        const owned=new Map((data?.games||[]).map(g=>[g.id,g]));
        data={checked:index.checked,games:index.rows.map((row,i)=>{
          const item=unpack(row,name,i),match=owned.get(item.id);
          return match&&match.price===item.price&&match.until===item.until?{...item,image:match.image,history:match.history,part:null}:item;
        })};
      }else if(data){
        // A seleção da Biblioteca complementa os destaques gerais.
        data={...data,partial:true};
      }
      if(data?.games.length){
        if(name==='psn')psn=data;else xbox=data;
      }
    }
    if(full)loadingPSN=false;
    mergeStore();
    if(tab==='ofertas'||tab==='favoritos'&&!$('#feed form :focus'))results();
  }
  async function loadRadar(){
    if(radarState==='fetching')return;
    radarState='fetching';
    try{
      lastPost=await latestRadar();
      radarState='ready';
    }catch{radarState='failed'}
    if(tab==='lancamentos'&&filter==='No radar')results();
  }
  const titles={...sections,inicio:'Início',noticias:'Últimas notícias',games:'Indies',biblioteca:'Biblioteca de jogos',colecoes:'LPs',
    livros:'Leituras',mesa:'Board games',instagram:'No Instagram',sobre:'Sobre',contato:'Contato',escolhas:'Grifo nosso',extras:'Grifo Extra',
    indica:'Na mira do Grifo',comunidade:'Comunidade',painel:'Curadoria',divulgacao:'Central editorial',contraponto:'Contraponto'};
  function updateTitle(){
    const title=$('#info[open] #info-title')?.textContent ||
      ($('#ug-modal').open && $('#ug-body').dataset.work && $('#ug-title').textContent) ||
      $('#universe:not([hidden]) :is(.cp-reader,.extra-reader,.gn-reader) h1')?.textContent ||
      $('#universe:not([hidden]) [data-grifo-title]')?.dataset.grifoTitle ||
      titles[document.documentElement.dataset.section] || 'Início';
    const next=title.trim()+' · Universo Gryphon';
    if(document.title!==next)document.title=next;
  }
  const titlesObserver=new MutationObserver(updateTitle);
  for(const element of [$('#universe'),$('#info'),$('#ug-modal')]){
    titlesObserver.observe(element,{childList:true,subtree:true,attributes:true,attributeFilter:['open','data-work']});
  }
  const visits=pageHistory(()=>({
    library:tab==='biblioteca'?librarySnapshot():null,
    column:columnSnapshot(),
    collection:collectionSnapshot(),search:$('#find-news')?.value||'',topics:$('#news-tools .topics')?.scrollLeft||0,
    videoMode,scope,condition,saleType,query,source,subject,lens,format,platform,department,priceRange,filter,
    agendaHighlight,agendaPlatform,offerOrder,slide,videoSlide,limit
  }));
  function route(){
    const raw=location.hash.slice(1),route=repairRoute(raw);
    if(route!==raw)history.replaceState(history.state,'','#'+route);
    const {page,selection}=selectionRoute(route);
    const {page:rawHash,read}=feedRoute(page);
    const shop=rawHash.match(/^ofertas\/(psn|steam|nintendo|xbox|humble)$/)?.[1];
    const posted=rawHash==='lancamentos/radar';
    const hash=posted?'lancamentos':shop?'ofertas':rawHash;
    const remember=!/^(painel|divulgacao)(\/|$)|^contraponto\/(editar|curadoria|revisar|comentarios|versoes)/.test(hash);
    const previous=visits.enter(remember),back=previous?.filters;
    restoreColumn(back?.column);
    const current=routeUniverse(hash==='inicio'&&read?'noticias':hash,selection,back?.collection);
    front=current.section==='inicio';
    const media=['noticias','analises'].includes(current.section);
    if(media&&!edition&&!editionDone)portal.setAttribute('aria-busy','true');
    else portal.removeAttribute('aria-busy');
    $('#news-tools').hidden=front;
    tab=current.section==='biblioteca'?'biblioteca':Object.hasOwn(sections,hash)||hash==='biblioteca'?hash:'inicio';
    document.documentElement.dataset.section=current.section;
    portal.hidden=!current.portal;
    updateTitle();
    $('#library').hidden=tab!=='biblioteca';
    libraryRoute(hash==='games-biblioteca'?selection:null,back?.library);
    document.querySelectorAll('.topbar a').forEach(a=>{
      if(a.hash==='#'+current.nav&&!a.matches('.brand'))a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    });
    if(['inicio','analises'].includes(tab))$('#lead').before($('#news-tools'));
    else $('#lead').after($('#news-tools'));
    videoMode=scope=condition=saleType=query=source=subject=lens=format=platform=department=priceRange='';filter=posted?'No radar':tab==='lancamentos'?'Próximos':'Tudo';
    if(tab==='lancamentos')agendaHighlight=agendaPlatform='';
    if(tab==='ofertas')offerOrder='discount';
    sharedRef='';sharedStory=null;
    if(read){
      restoreFilters(read);
      const ref=read('ref');
      if(ref&&['analises','inicio'].includes(tab)){
        sharedRef=ref;
        fromMedia(ref).then(story=>{
          if(ref!==sharedRef)return;
          if(story&&!!story.video===(tab==='analises')){
            sharedStory=classify({...story,date:story.date||null});
            tools();results();
          }else{sharedRef='';results();$('#feed').insertAdjacentHTML('afterbegin','<p>Esta indicação não está mais disponível.</p>')}
        });
      }
    }
    limit=pageSize();
    if(shop)source=shop==='psn'?'PS Store':shops.find(s=>s.toLowerCase()===shop)||'';
    if(back){
      ({videoMode,scope,condition,saleType,query,source,subject,lens,format,platform,department,priceRange,filter,
        agendaHighlight,agendaPlatform,offerOrder,slide,videoSlide,limit}=back);
    }
    if(filter==='No radar')loadRadar();
    loadSection();
    if(['ofertas','favoritos','biblioteca'].includes(tab)||location.hash==='#painel/de-olho')loadCatalog(tab==='ofertas');
    if(!portal.hidden){tools();results();if(!['inicio','analises'].includes(tab))highlights()}
    if(previous){
      if(!portal.hidden&&back){
        $('#find-news').value=back.search;
        const topics=$('#news-tools .topics');
        if(topics)topics.scrollLeft=back.topics;
      }
      visits.restore(previous);
    }else if(read&&tab==='inicio')$('#news-tools').scrollIntoView({block:'start'});
    else window.scrollTo(0,0);
  }
  window.addEventListener('hashchange',route);
  portal.addEventListener('error', event=>{
    const image=event.target;
    if(!image.matches('img')||image.closest('.cp-call,.ug-art,.extra-call,.gn-reader'))return;
    image.hidden=true;
    const frame=image.parentElement;
    if(frame?.matches('.art,.news-thumb,.news-feature-art,.news-choice-thumb')&&!frame.querySelector('img:not([hidden])')){
      if(frame.matches('.news-feature-art,.news-choice-thumb,.news-thumb'))frame.classList.add('sem-imagem');
      else frame.hidden=true;
    }
  },true);
  portal.onclick=e=>{
    const button=e.target.closest('button');
    if(!button)return;
    const d=button.dataset;
    if(button.id==='edit-interests')return $('#tastes').showModal();
    if(d.agendaChoice!=null){
      if(agendaPlatform===d.agendaChoice)return;
      agendaPlatform=d.agendaChoice;agendaHighlight='';limit=pageSize();
      portal.querySelectorAll('[data-agenda-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
      moveResults();return;
    }
    if(d.lens!=null){slide=videoSlide=0;lens=d.lens;limit=12;return moveResults()}
    if(button.id==='mk-shelf'||button.id==='mk-all'){
      const el=$(button.id==='mk-shelf'?'#offer-scope':'#offer-sale');
      el.selectedIndex=el.selectedIndex?0:1;el.dispatchEvent(new Event('change'));
      document.getElementById(button.id)?.focus({preventScroll:true});return;
    }
    if(button.id==='mk-hits'){filter='De olho';tools();return moveResults()}
    if(button.id==='clear-shops'){
      scope=condition=saleType=department=source=platform=priceRange=query='';
      limit=pageSize();tools();return moveResults();
    }
    if(d.shop!=null){
      $('#outlet').value=d.shop;
      $('#outlet').dispatchEvent(new Event('change'));
      const active=portal.querySelector('.ug-shops [aria-pressed=true]');
      active?.focus({preventScroll:true});
      active?.scrollIntoView({block:'nearest',inline:'center'});return;
    }
    if(d.offerOrder){
      offerOrder=d.offerOrder;
      limit=pageSize();
      portal.querySelectorAll('[data-offer-order]').forEach(option=>option.setAttribute('aria-pressed',option===button));
      return moveResults();
    }
    if(d.finish!=null){
      const url=buttons[d.finish].url;
      if(finished.has(url))finished.delete(url);else finished.add(url);
      localStorage.setItem('gg-finished',JSON.stringify([...finished]));
      return moveResults();
    }
    if(d.save!=null){
      const x=buttons[d.save],on=!marked(x);
      saved=on?[{...x,more:undefined,words:undefined},...saved]:saved.filter(a=>a.url!==x.url||a.title!==x.title);
      if(!on){finished.delete(x.url);localStorage.setItem('gg-finished',JSON.stringify([...finished]))}
      localStorage.setItem('gg-saved',JSON.stringify(saved));
      if(tab==='favoritos')return moveResults();
      portal.querySelectorAll('[data-save]').forEach(b=>{
        const item=buttons[b.dataset.save];
        if(item.url!==x.url||item.title!==x.title)return;
        b.setAttribute('aria-pressed',on);
        b.title=on?'Remover dos favoritos':'Salvar nos favoritos';
        b.setAttribute('aria-label',b.title);
      });
    }else if(d.game)openGame(collection.find(g=>g.id===d.game));
    else if(d.topic){
      if(tab==='lancamentos'&&(d.topic==='No radar'||filter==='No radar')){
        history.replaceState(history.state,'',d.topic==='No radar'?'#lancamentos/radar':'#lancamentos');
        document.dispatchEvent(new Event('ug-public-page'));
        if(d.topic==='No radar'){
          query=agendaPlatform=$('#find-news').value='';portal.querySelectorAll('[data-agenda-choice]').forEach(b=>b.setAttribute('aria-pressed',String(!b.dataset.agendaChoice)));
          loadRadar();
        }
      }
      sharedRef='';slide=videoSlide=0;filter=d.topic;lens='';limit=pageSize();
      if(tab==='inicio'||tab==='analises'){
        subject=source='';
        const value=$('#find-news').value;
        tools();$('#find-news').value=value;
      }
      if(tab==='lancamentos')agendaHighlight='';
      const active=$('#news-tools [data-topic="'+filter+'"]');
      portal.querySelectorAll('[data-topic]').forEach(b=>b.setAttribute('aria-pressed',b===active));
      moveResults();
      active?.focus({preventScroll:true});
      active?.scrollIntoView({block:'nearest',inline:'center'});
    }else if(button.id==='more'){limit+=pageSize();results()}
    else if(d.step||d.slide!=null){
      const picks=highlightItems();
      const count=picks.length;
      if(!count)return;
      const index=highlightIndex(picks);
      const next=d.step?(index+Number(d.step)+count)%count:Number(d.slide);
      const item=picks[next];
      if(!item)return;
      if(tab==='lancamentos')agendaHighlight=releaseKey(item);
      else if(tab==='analises')videoSlide=next;
      else slide=next;
      highlights();
      $('#lead').querySelector(d.step?'[data-step="'+d.step+'"]':'#featured-article')?.focus({preventScroll:true});
    }
  };
  let edition,channels,newsRules,editionDone=false;
  async function reloadPress(){
    try{
      const conf=window.APP_CONFIG;
      const r=await fetch(conf.supabaseUrl+'/rest/v1/ug_news_sources?select=*',{headers:{apikey:conf.publishableKey},signal:AbortSignal.timeout(8000)});
      if(!r.ok)return;
      newsRules=Object.fromEntries((await r.json()).map(s=>[s.name,s]));
      if(edition)update(edition,true);
    }catch{/* Mantém as regras locais se a consulta falhar. */}
  }
  window.addEventListener('ug-news-rules',reloadPress);
  reloadPress();
  async function reloadChannels(){
    try{
      const conf=window.APP_CONFIG;
      const r=await fetch(conf.supabaseUrl+'/rest/v1/ug_channels?select=*&state=eq.active',{headers:{apikey:conf.publishableKey},signal:AbortSignal.timeout(8000)});
      if(!r.ok)return;
      channels=Object.fromEntries((await r.json()).map(c=>[c.name,c]));
      if(edition)update(edition,true);
    }catch{/* A edição também inclui a configuração pública. */}
  }
  window.addEventListener('ug-channels',reloadChannels);
  reloadChannels();
  function update(data,force=false){
    if(!force&&updated&&(data.updated<=updated||!data.items.some(x=>x.area)))return;

    edition=data;
    portal.removeAttribute('aria-busy');
    const settings=channels||data.channels;
    updateVideoConfig(settings);
    const oldSummaries=new Map(items.filter(item=>item.summary).map(item=>[item.url,item.summary]));
    const collected=data.items.filter(x=>allowedVideo(x,settings)).filter(x=>!/archives? [-–] page \d+/i.test(x.title)).map(item=>{
      const c=item.video&&settings?.[item.source];
      const fields=c?{language:c.language,area:c.area,topic:c.topic,priority:videoPriority(c,item.url.split('v=').pop())}:
        item.video?{}:newsRules?.[item.source]||sourceRule(item.source);
      return classify({...item,...fields,summary:item.summary??oldSummaries.get(item.url)});
    });
    items=mergeLinks(collected,manualLinks().map(x=>({...classify(x),area:x.area})));
    channelReport(data);
    reportNews(collected,data.checks?.news?.failed||[]);
    document.getElementById('curadoria')?.refreshCounts?.();
    updated=data.updated;connectFeed(items,store);
    refreshSelection();
    const activeVideoUrl=videoHero[videoSlide]?.url;
    videoHero=pickVideos(items);
    videoSlide=Math.max(0,videoHero.findIndex(item=>item.url===activeVideoUrl));
    if(!portal.hidden){
      const input=$('#find-news'), value=input?.value||'';
      if(!input?.matches(':focus')){
        tools();$('#find-news').value=value;
        if($('#outlet'))$('#outlet').value=source;
      }
      highlights();results();
    }
  }
  function refreshSelection(){
    const candidates=items.filter(item=>item.image&&!item.video&&!item.categories.includes('Promoções'));
    const recent=balance(newsGroups(candidates),prefs);

    const activeUrl=hero[slide]?.url;
    hero=selectNews(recent);
    slide=Math.max(0,hero.findIndex(item=>item.url===activeUrl));
  }
  bindNews(()=>{
    if(front)homeChoice();
    if(edition)update(edition,true);
    else{
      items=manualLinks().map(x=>({...classify(x),area:x.area}));
      refreshSelection();
      if(!portal.hidden){tools();highlights();results()}
    }
  });
  const applied=new Map();
  async function load(names){
    await Promise.allSettled(names.map(async name=>{
      const data=await publicEdition(name);
      if(!data||applied.get(name)===data)return;
      applied.set(name,data);
      if(name==='portal')return update(data);
      if(name==='store'){
        if((baseStore.catalog||0)>(data.catalog||0)||!data.checked&&baseStore.checked||data.updated<baseStore.updated)return;
        baseStore=data;mergeStore();
      }
      else{
        const knownArt=new Map(releases.filter(item=>item.image).map(item=>[releaseKey(item),item]));
        releases=data.map(localRelease).map(item=>{
          const previous=knownArt.get(releaseKey(item));
          if(previous?.context&&!item.context)item={...item,context:previous.context};
          if(previous?.summary&&!item.summary)item={...item,summary:previous.summary,studio:previous.studio};
          if(!previous||(item.image&&(!previous.heroImage||item.heroImage)))return item;
          const {image,heroImage,imageSource,imagePage}=previous;
          return {...item,image,heroImage,imageSource,imagePage};
        });
      }
      if(name==='releases')marketAgenda(releases);
      if(tab==='lancamentos')highlights();
      if(tab==='ofertas'&&name==='store'&&!$('#news-tools :focus')){
        const value=$('#find-news').value;tools();$('#find-news').value=value;
      }
      if(['ofertas','lancamentos','favoritos'].includes(tab))results();
    }));
  }
  function loadSection(){
    const agenda=tab==='lancamentos'&&filter!=='No radar';
    portal.toggleAttribute('data-agenda-loading',agenda&&(!applied.has('store')||!applied.has('releases')));
    const names=[];
    if(['biblioteca','lancamentos','favoritos','ofertas'].includes(tab)||location.hash==='#painel/de-olho')names.push('store');
    if(['biblioteca','lancamentos','favoritos'].includes(tab))names.push('releases');
    load(names).finally(()=>{
      if(agenda)portal.removeAttribute('data-agenda-loading');
    });
    load(['portal']).finally(()=>{
      editionDone=true;
      portal.removeAttribute('aria-busy');
    });
  }
  document.addEventListener('ug-detail-prices',event=>load(event.detail==='Game'?['store','releases']:['store']));
  route();
  read('catalog').then(data=>{catalog=data;refresh()}).catch(console.warn);
  setInterval(()=>{if(!document.hidden){loadSection();reloadChannels();reloadPress()}},1800000);
}
