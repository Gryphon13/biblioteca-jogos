// A URL da fonte continua identificando o favorito, nunca é o destino do clique.
export const gameTitle=title=>title.replace(/\s*\[(?:\s*[a-z]\s*)\]/gi,'').replace(/\s*\((?:JP|NA|EU|WW|AU|PAL|JP\/AS)\)$/i,'').trim();
const features=new Map([
  ['Vivid World (JP)',{steam:2468550,summary:'Na sequência de Vivid Knight, você monta um grupo de heróis e usa a magia das joias para explorar o submundo.',trailer:'VQ7NNpUAcVI',stores:{
    'Switch':'https://store-jp.nintendo.com/item/software/D70010000119719',
    'Switch 2':'https://store-jp.nintendo.com/item/software/D70010000119725'}}],
  ['Armatus',{steam:3660710,summary:'Um jogo de tiro em terceira pessoa com elementos de roguelite, ambientado nas ruínas assombradas de Paris.',trailer:'7iblWufbAPI',stores:{
    PS5:'https://store.playstation.com/pt-br/concept/10017555',
    'Switch 2':'https://www.nintendo.com/pt-br/store/products/armatus-switch-2/',
    'Xbox Series':'https://www.xbox.com/pt-BR/games/store/armatus/9NQPJ4M6SMDF'}}],
  ['Ember & Blade',{steam:3470500,summary:'Você enfrenta hordas de demônios em um roguelite de fantasia sombria que mistura combate corpo a corpo e ataques em área.',site:'https://emberandblade.line.games/',trailer:'kKKkzBdi3ig',
    stores:{PS5:'https://store.playstation.com/pt-br/concept/10018062'},
    epic:'https://store.epicgames.com/p/ember-and-blade-93d4fe'}],
  ['Bad House',{steam:3557870,summary:'O antigo inquilino deixou tudo para você com uma condição. Não entre no porão!',site:'https://www.dotemu.com/games/bad-house/',trailer:'9PGCUbBuuFM'}],
  ['The Hambagu Shop',{steam:3991140,summary:'Você trabalha numa hamburgueria japonesa. Entre um pedido e outro, o simulador de cozinha vira um jogo de terror.',trailer:'87v0hDAHrvA',stores:{
    PS5:'https://store.playstation.com/pt-br/concept/10018736'}}]
]);
const shops={
  PS4:'https://store.playstation.com/pt-br/search/',PS5:'https://store.playstation.com/pt-br/search/',
  'Xbox Series':'https://www.xbox.com/pt-BR/Search/Results?q=','Xbox One':'https://www.xbox.com/pt-BR/Search/Results?q=',
  Switch:'https://www.nintendo.com/pt-br/search/#q=','Switch 2':'https://www.nintendo.com/pt-br/search/#q=',
  iOS:'https://apps.apple.com/br/search?term=',Android:'https://play.google.com/store/search?c=apps&q=',
  Luna:'https://luna.amazon.com/search?query='
};
const computer=['PC','macOS','Linux'];
function confirmed(platform,url){
  if(/^Xbox/.test(platform))return /^https:\/\/www\.xbox\.com\/pt-br\/games\/store\/[\w-]+\/[a-z0-9]{12}$/i.test(url);
  if(/^Switch/.test(platform))return /^https:\/\/www\.nintendo\.com\/pt-br\/store\/products\/[\w-]+\/$/.test(url);
  if(/^PS[45]$/.test(platform))return /^https:\/\/store\.playstation\.com\/pt-br\/(concept|product)\/[\w-]+$/.test(url);
  return false;
}
export function destinations(item,platforms){
  const name=gameTitle(item.title),q=encodeURIComponent(name);
  const info=features.get(item.title==='Ember and Blade'?'Ember & Blade':item.title)||{};
  const app=info.steam||[item.imagePage,item.url,item.steam].map(v=>/^https:\/\/store\.steampowered\.com\/app\/(\d+)(?:\/|$)/.exec(v)?.[1]).find(Boolean);
  const steam=app?'https://store.steampowered.com/app/'+app+'/':'';
  const links=[];
  for(const p of new Set(platforms)){
    const desktop=computer.includes(p);
    const value=item.stores?.[p==='Xbox One'?'XBO':p];
    const url=info.stores?.[p]||(desktop?steam:confirmed(p,value)?value:'');
    const search=desktop?'https://store.steampowered.com/search/?term=':shops[p];
    if(!url&&!search)continue;
    const same=desktop&&links.find(x=>x.steam);
    if(same){same.labels.push(p);continue}
    links.push({labels:[p],url:url||search+q,search:!url,steam:desktop});
  }
  if(info.epic)links.push({labels:['Epic'],url:info.epic});
  const direct=info.site||links.find(x=>!x.search)?.url||steam;
  const primary=direct||links[0]?.url||'https://www.google.com/search?q='+q+'%20game%20official';
  if(info.epic&&!platforms.includes('PS5'))links.push({labels:['PS5'],url:info.stores.PS5,separate:true});
  const trailer=info.trailer;
  links.push({labels:['trailer'],search:!trailer,url:trailer?'https://www.youtube.com/watch?v='+trailer:
    'https://www.youtube.com/results?search_query='+q+'%20game%20trailer%20oficial'});
  return {primary,search:!direct,links};
}
export const platformNames=value=>String(value||'').split(',').map(token=>{
  const name=token.trim().replace(/\s*\[.*?\]\s*$/,'');
  return ({XBO:'Xbox One',OSX:'macOS',LIN:'Linux'})[name]||name;
}).filter(Boolean);

export function localRelease(item){
  if(item.steamBR)return item;
  if(['Ember & Blade','Ember and Blade'].includes(item.title)&&item.date==='2027-01-08'&&
    platformNames(item.platform).every(p=>computer.includes(p)))return {...item,date:'2027-01-07',steamBR:'2027-01-07',earlyAccess:true};
  return item;
}
export function radarSelection(rows,calendar){
  return rows.map(({title,tag,year,month})=>{
    const game=calendar.find(item=>item.title===title);
    const summary=features.get(title)?.summary;
    if(game)return {...game,summary:summary||game.summary,radar:true};
    const m=/^(\d{2})\/(\d{2})\s*·\s*(.+)$/.exec(tag);
    if(!m)return null;
    const date=(Number(year)+(Number(m[2])<month?1:0))+'-'+m[2]+'-'+m[1];
    return localRelease({title,date,summary,radar:true,platform:m[3],url:'#lancamentos/radar',fromPost:true});
  }).filter(Boolean);
}
export function fromInstagram(search,referrer,agent){
  const params=new URLSearchParams(search),campaign=params.get('utm_source')?.toLowerCase();
  if(campaign==='instagram'||(!campaign&&params.get('via')==='ig')||/\bInstagram\b/i.test(agent))return true;
  try{return /(^|\.)instagram\.com$/i.test(new URL(referrer).hostname)}catch{return false}
}
