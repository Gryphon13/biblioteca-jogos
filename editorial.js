export const areas={
  Games:['PlayStation','Xbox','Nintendo','PC','Mobile','Consoles e portáteis','Controles e acessórios'],
  Música:['Rock','Metal','Jazz','Clássica','Vinil','Áudio e Hi-Fi'],
  Leituras:['Livros','HQs','Mangás'],
  Tela:['Cinema','Séries','Animes'],
  Mesa:['Board games','RPG','TCG','Magic','D&D'],
  Colecionismo:['Estátuas','Action figures','Customs e pintura'],
  Tecnologia:['Inteligência artificial','Sistemas operacionais','Aplicativos e softwares','Internet','Segurança digital','Programação','Ciência e inovação','Empresas de tecnologia','Apple'],
  Hardware:['Processadores','Placas de vídeo','Placas-mãe','Memória e armazenamento','Gabinetes, fontes e refrigeração','Monitores','Mouse e teclado','Notebooks e computadores','Áudio para PC','Periféricos e acessórios'],
  'Áudio e Eletrônicos':['Celulares e tablets','Relógios e acessórios','TVs e projetores','Home theater','Áudio e Hi-Fi','Fones de ouvido','Toca-discos','Áudio portátil','Casa conectada']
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
// Cada assunto pode aparecer em mais de uma área sem duplicar a matéria.
const audio='Áudio e Eletrônicos';
const subjectsByArea={
  Tecnologia:[
    ['Sistemas operacionais',/\b(windows|ubuntu|linux|macos|ios|ipados|android \d+|sistema operacional|chromeos)\b/],
    ['Aplicativos e softwares',/\b(software|aplicativos?|apps?|navegador|chrome|firefox|whatsapp|telegram|office|excel|photoshop)\b/],
    ['Internet',/\b(internet|redes sociais|banda larga|fibra optica|5g|starlink|wi fi|wifi|provedores?)\b/],
    ['Segurança digital',/\b(seguranca digital|ciberseguranca|vazamento|malware|ransomware|phishing|vulnerabilidad\w*|hacker\w*|privacidade|security)\b/],
    ['Programação',/\b(programacao|developer\w*|desenvolvedores?|javascript|python|github|codex|coding|typescript|linux kernel)\b/],
    ['Ciência e inovação',/\b(ciencia|pesquisadores|cientistas|science|robotica|quantica|quantum|nasa|espacial)\b/],
    ['Empresas de tecnologia',/\b(big techs?|startup\w*|aquisicao|demiss\w*|receita|trimestre|faturamento|antitruste|ceo|lucro)\b/]
  ],
  Hardware:[
    ['Processadores',/\b(processador\w*|processors?|cpus?|ryzen|core ultra|threadripper|xeon)\b/],
    ['Placas de vídeo',/\b(placas? de video|graphics cards?|gpus?|geforce|radeon|rtx\w*|vram|gddr\w*)\b/],
    ['Placas-mãe',/\b(placas? mae|motherboards?|chipsets?|mainboards?)\b/],
    ['Memória e armazenamento',/\b(memoria\w*|ssd\w*|nvme|ram|ddr\w*|dram|storage|hard drives?|hdds?|microsd)\b/],
    ['Gabinetes, fontes e refrigeração',/\b(gabinetes?|coolers?|refrigeracao|heatsink|fontes? de alimentacao|power supply|psu|pc cases?|cooling)\b/],
    ['Monitores',/\b(monitores|monitors|monitor(?! audio)|displayport)\b/],
    ['Mouse e teclado',/\b(mouse\w*|teclados?|keyboards?|gaming mice|keycaps?)\b/],
    ['Notebooks e computadores',/\b(notebooks?|laptops?|computador\w*|computers?|desktops?|macbook\w*|mac mini|imac|mac studio|mini pc|pc gamer)\b/],
    ['Periféricos e acessórios',/\b(perifericos?|peripherals?|webcams?|thunderbolt|usb hub|docking station|placa de captura)\b/]
  ],
  [audio]:[
    ['Celulares e tablets',/\b(iphone\w*|ipads?|smartphones?|celulares?|tablets?|galaxy [saz]\w*|galaxy tab|pixel \d+|redmi|motorola|poco [fx]\w*)\b/],
    ['Relógios e acessórios',/\b(smart ?watch\w*|relogios?|apple watch|galaxy watch|smart ?bands?|smart ring|oura ring|aneis inteligentes)\b/],
    ['TVs e projetores',/\b(televisores?|televisao|smart tvs?|hdtv|projetor\w*|projectors?|qled|micro rgb|mini led|oled tvs?|tvs)\b/],
    ['Home theater',/\b(home (cinema|theat(er|re))|receivers?|subwoofers?|sound ?bars?|dolby atmos|surround|dts x|avr\w*|blu ray)\b/],
    ['Áudio e Hi-Fi',/\b(hi ?fi|high fidelity|audiofil\w*|audiophile\w*|caixas? (acusticas?|de som)|loudspeakers?|speakers?|amplificadores?|amplifiers?|preamp\w*|dacs?|phono|stereo|estereo|streamer de audio)\b/],
    ['Fones de ouvido',/\b(fones?|headphones?|headsets?|earphones?|earbuds?|intra ?auricular\w*|over ear|in ear|iems?|airpods\w*|galaxy buds|tws|anc|wh 1000\w*)\b/],
    ['Toca-discos',/\b(vitrolas?|toca ?discos?|turntables?|record players?|phono|capsula\w* fonografic\w*|agulha\w* (para|de) (vinil|toca discos))\b/],
    ['Áudio portátil',/\b(caixa\w* (de som )?(bluetooth|portat\w*)|bluetooth speakers?|portable speakers?|digital audio players?|walkman|boombox|jbl (flip|go|charge))\b/],
    ['Casa conectada',/\b(casa (conectada|inteligente)|smart home|alexa|echo dot|homekit|automacao residencial|smartthings|robo aspirador|fechadura inteligente)\b/]
  ]
};
function equipment(x,text,categories){
  const add=(area,topic)=>{categories.add(area);categories.add(topic)};
  const techStory=['Tecnologia','Hardware',audio].includes(x.area)||!x.area&&categories.has('Tecnologia');
  for(const [area,rules] of Object.entries(subjectsByArea)){
    if(area==='Tecnologia'&&!techStory)continue;
    for(const [topic,pattern] of rules)if(pattern.test(text))add(area,topic);
  }
  const consoleName=/\b(ps[345]|playstation|xbox|nintendo|switch|steam deck|rog ally|legion go|pulse elite|pulse explore|dualsense|joy con|psvr2?)\b/.test(text);
  const accessory=/\b(controles?|controllers?|joysticks?|gamepads?|dualsense|joy cons?|volante\w*|pedais|racing wheel|psvr2?|pulse elite|pulse explore|arcade stick)\b/.test(text);
  const gamesGear=consoleName||/\b(gamers?|gaming|jogar|videogames?|games?|jogos?)\b/.test(text);
  const headset=categories.has('Fones de ouvido')||/\bpulse (elite|explore)\b/.test(text);
  if(headset)add(audio,'Fones de ouvido');
  if(/\b(pulse elite|pulse explore|dualsense|psvr2?)\b/.test(text))categories.add('PlayStation');
  if(gamesGear&&/\b(consoles?|portateis|portatil|handheld|steam deck|rog ally|legion go|ps5 pro|switch 2|ps6)\b/.test(text))add('Games','Consoles e portáteis');
  if((accessory&&(gamesGear||x.area==='Games'||/\b(gamepads?|joysticks?)\b/.test(text)))||(headset&&consoleName))add('Games','Controles e acessórios');
  if(categories.has('Mouse e teclado'))add('Hardware','Periféricos e acessórios');
  if((headset||categories.has('Áudio e Hi-Fi'))&&(/\bpc\b/.test(text)||!consoleName&&/\b(headsets?|gamer|gaming)\b/.test(text)))add('Hardware','Áudio para PC');
  if(techStory&&/\btv\b/.test(text)&&!/(apple tv|tv shows?|tv series)/.test(text))add(audio,'TVs e projetores');
  if(categories.has('TVs e projetores')&&gamesGear)categories.add('Games');
  if(categories.has('Toca-discos')){add(audio,'Áudio e Hi-Fi');add('Música','Vinil')}
  if(x.topic==='Áudio e Hi-Fi'||categories.has('Áudio e Hi-Fi')||categories.has('Fones de ouvido')&&!gamesGear&&!consoleName){
    add(audio,'Áudio e Hi-Fi');categories.add('Música');
  }
  if(x.topic==='Hardware')categories.add('Hardware');
  const priority=categories.has('Controles e acessórios')||categories.has('Consoles e portáteis')?'Games':
    categories.has('Áudio para PC')?'Hardware':categories.has(audio)?audio:categories.has('Hardware')?'Hardware':'';
  if(!priority)return;
  if(priority==='Games'&&categories.has('Controles e acessórios')&&!categories.has('Mouse e teclado')&&!categories.has('Áudio para PC'))categories.delete('Hardware');
  if(!x.area&&!gamesGear&&priority!=='Games')categories.delete('Games');
  if(!areas.Tecnologia.some(t=>t!=='Apple'&&categories.has(t)))categories.delete('Tecnologia');
  return priority;
}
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
  if(hardware)categories.add('Hardware');
  if(apple)categories.add('Apple');
  if(ai)categories.add('Inteligência artificial');
  if(sale)categories.add('Promoções');
  if(x.topic==='D&D')categories.add('RPG');
  if(x.topic==='Magic')categories.add('TCG');
  const primary=equipment(x,text,categories);
  for(const section of Object.keys(areas)){
    if(!categories.has(section))continue;
    for(const topic of areas[section]){
      if((subjects[topic]||platforms[topic])?.test(text+' '+x.source.toLowerCase()))categories.add(topic);
    }
  }
  return {area:primary&&(!x.area||area==='Tecnologia'||x.topic==='Áudio e Hi-Fi'||(area==='Hardware'&&primary==='Games'))?primary:area,categories:[...categories]};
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
