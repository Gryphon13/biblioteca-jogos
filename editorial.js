export const areas={
  Games:['PlayStation','Xbox','Nintendo','PC','Mobile'],
  Música:['Rock','Metal','Jazz','Clássica','Vinil','Áudio e Hi-Fi'],
  Leituras:['Livros','HQs','Mangás'],
  Tela:['Cinema','Séries','Animes'],
  Mesa:['Board games','RPG','TCG','Magic','D&D'],
  Colecionismo:['Estátuas','Action figures','Customs e pintura'],
  Tecnologia:['Informática','Hardware','Apple','Celulares','Inteligência artificial']
};
const subjects={
  Estátuas:/\b(estatuas?|statues?|dioramas?|bustos?|busts?|maquettes?|premium format|resin statue|polystone)\b/,
  'Action figures':/\b(action ?figures?|figuras? (articuladas?|de acao)|hot toys|sixth scale figures?|marvel legends|collectible figures?|sh figuarts|bonecos? articulados?)\b/,
  'Customs e pintura':/\b(customs?|customiz\w*|customis\w*|garage kits?|kitbash\w*|repaints?|repainting|escultura|sculpting|pintura|pintando|painting|impressao 3d|3d printed)\b/,
  Rock:/\b(rock|punk|grunge|metal|tool|radiohead)\b/,Metal:/\b(metal|metallica|megadeth)\b/,
  Jazz:/\bjazz\b/,Clássica:/\b(classical|classica|sinfonia|orquestra|opera|bach|mozart|beethoven)\b/,
  Vinil:/\b(vinil|vinyl|lps?|discogs|turntable)\b/,'Áudio e Hi-Fi':/\b(hi fi|headphones?|speakers?|audio|fones?)\b/,
  Livros:/\b(livros?|book|autores?|romance|literatura)\b/,HQs:/\b(quadrinhos|hqs?|comics?|graphic novel)\b/,Mangás:/\bmangas?\b/,
  Cinema:/\b(cinemas?|movie|filmes?|film|oscars?)\b/,Séries:/\b(serie|series|temporada|episodio|episode|season|tv)\b/,Animes:/\banimes?\b/,
  'Board games':/\b(board ?games?|tabuleiro)\b/,RPG:/\b(rpg|ttrpg|tormenta|pathfinder|dandd|dungeons)\b/,
  TCG:/\b(tcg|trading card|magic the gathering|mtg)\b/,Magic:/\b(magic the gathering|mtg)\b/,'D&D':/\b(dandd|dungeons and dragons)\b/,
  Celulares:/\b(iphone\w*|android|smartphones?|celulares?|galaxy|xiaomi|motorola)\b/
};
export function enrich(x,text,flags,platforms){
  const [games,tech,hardware,apple,ai,screen,sale]=flags;
  const area=x.area||(tech||ai?'Tecnologia':screen&&!/\b(games?|jogos?|steam|xbox|ps5|switch)\b/.test(text)?'Tela':'Games');
  const categories=new Set([area,x.topic].filter(Boolean));
  if(subjects['Action figures'].test(text)||/\b(iron studios|prime 1 studio|tsume art|xm studios|kotobukiya|garage kits?|sideshow collectibles|estatuas? (colecionaveis|de resina|custom)|statue review|bonecos? colecionaveis)\b/.test(text))categories.add('Colecionismo');
  if(games&&!x.area||/\b(videogames?|steam|xbox|ps5|playstation|nintendo)\b/.test(text)){
    if(area!=='Tela'||x.area)categories.add('Games');
  }
  if(hardware||apple||ai||tech&&!x.area)categories.add('Tecnologia');
  if(screen&&/\b(filmes?|movie|animes?|temporada|series?|cinema)\b/.test(text))categories.add('Tela');
  if(/\b(quadrinhos|mangas|hqs|livros|comics)\b/.test(text))categories.add('Leituras');
  if(/\b(board games?|ttrpg|dandd|magic the gathering)\b/.test(text))categories.add('Mesa');
  if(/\b(trilha sonora|soundtrack|vinyl|vinil|orquestra)\b/.test(text))categories.add('Música');
  if(hardware||x.topic==='Hardware'){categories.add('Informática');categories.add('Hardware')}
  if(apple)categories.add('Apple');
  if(ai)categories.add('Inteligência artificial');
  if(sale)categories.add('Promoções');
  if(x.topic==='D&D')categories.add('RPG');
  if(x.topic==='Magic')categories.add('TCG');
  for(const section of Object.keys(areas)){
    if(!categories.has(section))continue;
    for(const topic of areas[section]){
      if((subjects[topic]||platforms[topic])?.test(text+' '+x.source.toLowerCase()))categories.add(topic);
    }
  }
  return {area,categories:[...categories]};
}
export function videoKind(x,title,fallback){
  const intro=(x.summary||'').toLowerCase();
  if(isShort(x))return 'Shorts';
  if(/\b(gameplay|partida|jogatina|actual play|playthrough|campanha de rpg|sessao \d+|one shot)\b/.test(title)||x.source==='Dado Viciado'||x.area==='Mesa'&&/\b(ep|episodio)\s*\d+/.test(title))return 'Partidas e campanhas';
  if(/\b(podcast|motherchip|mesacast|live do caos|livestream)\b/.test(title)||x.live&&x.area!=='Música')return 'Podcasts e lives';
  if(/\b(ensaio|essay|videoessay|retrospectiva|a filosofia|o significado|a historia de|a psicologia|por que|why)\b/.test(title)||x.source==='Quadrinhos na Sarjeta'&&!/\b(noticias|entrevista|trailer)\b/.test(title))return 'Ensaios';
  if(/\b(como jogar|aprenda|regras|tutorial)\b/.test(title))return 'Tutoriais e dicas';
  if(/\b(recomenda|recomendacoes|indicacoes|leituras|rodizio do sushi)\b/.test(title))return 'Recomendações';
  if(/\b(trailer|teaser|preview oficial)\b/.test(title))return 'Trailers';
  if(/\b(entrevista|interview|in conversation|bate papo|conversa com)\b/.test(title+' '+intro))return 'Entrevistas';
  if(/\b(documentario|documentary|making of|behind the scenes)\b/.test(title))return 'Documentários';
  if(x.area==='Música'&&(/\b(ao vivo|live|concert|performance|sessions?|concerto|performs|plays|full show)\b/.test(title)||x.source==='KEXP'))return 'Apresentações e performances';
  return fallback;
}
// A cada seis horas, alternar a prioridade das editorias com material recente.
export function balance(list,prefs){
  const fields=Object.keys(areas),offset=Math.floor(Date.now()/21600000)%fields.length;
  function score(x){
    const age=Math.max(0,(Date.now()-Date.parse(x.date))/36e5);
    const turn=(fields.indexOf(x.area)-offset+fields.length)%fields.length;
    const penalty=/rumou?r|reportedly|supostamente|cupom|patrocinado|sponsored/i.test(x.title)?36:0;
    return Number(x.priority||0)*9+Number(prefs[x.area]||0)*24-turn*3-age-penalty;
  }
  return list.map(x=>[x,score(x)]).sort((a,b)=>b[1]-a[1]).map(([x])=>x);
}
export function alternate(list){
  const rows=[...list];
  for(let i=2;i<rows.length;i++){
    if(rows[i].source!==rows[i-1].source||rows[i].source!==rows[i-2].source)continue;
    const next=rows.slice(i+1,i+9).findIndex(x=>x.source!==rows[i].source);
    if(next>=0)rows.splice(i,0,...rows.splice(i+next+1,1));
  }
  return rows;
}

// Os destaques também ocupam vagas entre as primeiras vinte escolhas.
export function diversify(list,picks=[]){
  const totals=new Map(),top=[],later=[];
  const used=x=>totals.get(x.source)||0;
  for(const x of picks)totals.set(x.source,used(x)+1);
  for(const x of list){
    if(top.length+picks.length<20&&used(x)<2){
      top.push(x);totals.set(x.source,used(x)+1);
    }else later.push(x);
  }
  return [...top,...later];
}
export const isShort=x=>!!x.short||/#shorts?\b/i.test(x.title)||x.url?.includes('/shorts/');
export function allowedVideo(x,channels){
  if(!x.video||!channels)return true;
  const c=channels[x.source];
  return !!c&&(!isShort(x)||c.shorts)&&(!x.live||c.lives);
}

// O idioma é uma escolha editorial do canal. Títulos em inglês também aparecem em canais brasileiros.
export function videoPriority(channel,id){
  if(channel?.priority_videos?.includes(id))return 1;
  return Number(channel?.priority??(channel?.language==='pt'?1:0));
}
