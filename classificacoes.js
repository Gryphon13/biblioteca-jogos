// Text only. Keep a label's meaning and color independent of the current list order.
const groups={
  blue:['Direito','Assistindo','Shonen','Space opera','PlayStation','PSN','PS Store','PS3','PS4','PS5','PS Vita','Jazz','Ficção científica','Construção de rotas','Psicologia','Compra fechada','Leilão'],
  green:['Áudio e Eletrônicos','Já assisti','Esportes','Xbox Store','Xbox','Xbox One','Xbox Series','Cooperativo','Bossa nova','Educação','Aventura','Tabuleiro modular','Pistas direcionadas'],
  red:['Artes marciais','Guerra','Switch','Switch 2','Nintendo','Rock','Ação','Terror','Eliminação de jogadores','Batata quente'],
  pc:['PC','Apple','macOS'],
  cyan:['Série','Isekai','Documentário','Steam','Tecnologia','Celulares','Eletrônica','Ciência e pesquisa','Gestão de mão','Cartas multiuso','Movimento de área'],
  lilac:['Quero assistir','Sobrenatural','Música','Inteligência artificial','Metal progressivo','Psicanálise','Fantasia','Deck building','Clássica','Ordens simultâneas','Legado'],
  amber:['Hardware','Interrompi','Samurai','Histórico','Leituras','Livro','Livros','Vinil','Sinfônico','História','Alocação de trabalhadores','Negociação','Solo'],
  pink:['Anime','Romance','Comédia','Tela','Cinema','Séries','Animes','Pop','Poesia','Mangá','Mangás','Narração de histórias','Humor'],
  orange:['Distopia','Western','Humble','Mesa','Board games','Board game','RPG','TCG','D&D','Magic','Grunge','Drama','Force sua sorte','Dados','Super-heróis'],
  mint:['Colecionismo','Estátuas','Action figures','Customs e pintura','Animação','Musical','Mistério','Mobile','iOS','Android','Informática','Linux','HQs','HQ','MPB','Literatura','Alianças','Colocação de peças','Coleção de conjuntos'],
  indigo:['Filme','Seinen','Fantasia sombria','Games','Game','Rock progressivo','Metal','Policial','Suspense','Filosofia','Votação','Campanha','Trilha sonora'],
  lime:['Donghua','Psicológico','Áudio e Hi-Fi','Infantil','Arte','Técnico','Não ficção','Infantojuvenil','Maioria de área','Contratos','Jogo em equipe']
};
const key=value=>String(value).trim().toLowerCase();
const tones=new Map(Object.entries(groups).flatMap(([tone,labels])=>labels.map(label=>[key(label),tone])));
const streaming=new Map(Object.entries({
  netflix:'netflix',youtube:'youtube','youtube premium':'youtube',crunchyroll:'crunchyroll',
  'disney+':'cyan','hbo max':'hbo',hbo:'hbo',max:'hbo',
  'prime video':'prime','amazon video':'prime',amazon:'prime','amazon prime video':'prime',
  'apple tv':'pc','apple tv+':'pc','pluto tv':'lime',oldflix:'pink',
  looke:'indigo',netmovies:'lilac',artiflix:'mint'
}));
const providerName=value=>String(value).split(' (')[0];
const providerTone=value=>streaming.get(key(providerName(value)));
export function serviceLabel(value){
  const name=providerName(value);
  const tone=providerTone(name);
  if(!tone)return escapeText(value);
  return `<bdi data-hue="${tone}">${escapeText(name)}</bdi>${escapeText(String(value).slice(name.length))}`;
}
const escapeText=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export const toneFor=value=>tones.get(key(value));
export function label(value){
  const tone=tones.get(key(value))||'indigo';
  return `<bdi data-hue="${tone}">${escapeText(value)}</bdi>`;
}
export function tintSelect(select){
  if(!select)return;
  const tone=select.id==='ug-service'?providerTone(select.value):tones.get(key(select.value));
  if(tone)select.dataset.hue=tone;
  else delete select.dataset.hue;
}

// Use explicit mentions before the feed's broader topic hints (e.g. Mario or NVIDIA).
const platforms=[
  ['PlayStation',/\b(?:playstation|ps[1-5]|psn|ps plus|ps vita|ps store)\b/i],
  ['Xbox',/\b(?:xbox|game pass)\b/i],
  ['Nintendo',/\b(?:nintendo|switch)\b/i],
  ['PC',/\b(?:pc|steam|windows)\b/i],
  ['Mobile',/\b(?:mobile|android|ios|iphone|pocket gamer)\b/i]
];
export function storyLabels(item,section,subject){
  const area=section||item.area;
  if(area==='Colecionismo'){
    const tag=subject||['Customs e pintura','Estátuas','Action figures'].find(k=>item.categories?.includes(k));
    return tag?[tag]:[area];
  }
  const mentioned=text=>platforms.filter(([,pattern])=>pattern.test(text)).map(([name])=>name);
  const names=mentioned(item.title);
  if(area!=='Games'){
    // A tech outlet can also publish a console-specific gaming story.
    if(section||area!=='Tecnologia'||!names.some(n=>['Xbox','Nintendo','PlayStation'].includes(n)))return area?[area]:[];
  }
  if(!names.length)names.push(...mentioned([item.topic,item.tags,item.source].join(' ')));
  if(section==='Games'&&subject&&!names.includes(subject))names.unshift(subject);
  return names.length?names.map(n=>n==='Nintendo'&&/\bswitch\b/i.test(item.title)?'Switch':n):['Games'];
}
