import {articleBody} from './publicacao/texto.js?v=ios138';
import {marker,splitAt,trailingTags} from './supabase/functions/ug-instagram/continuacao.js?v=ug165';
import {cardImage} from './nodawn-cartas.js?v=ug158';
import {tableFacts} from './acervo.js?v=ug167';
// Só a Central privada usa estas pautas. As frases continuam editáveis até a aprovação.
import {destinations,platformNames,localRelease} from './agenda.js?v=ug156';
import {areas} from './editorial.js?v=ios67';
import {sourceRule,newsOrder} from './noticias.js?v=ios70';
import {shortDate,essayByline} from './arte.js?v=ug163';
const hashtag=/[#＃][\p{L}\p{M}\p{N}_]+/gu;
export const hashtagCount=text=>text.match(hashtag)?.length||0;
// Preserve os títulos e reserve as tags da seção apenas nas sugestões novas.
export function suggestedCaption(body,footer){
  let available=5-hashtagCount(footer);
  return body.replace(hashtag,tag=>available-- > 0?tag:tag.slice(1))+footer;
}
export const musicMode=c=>c.delivery?c.delivery==='music':['Contraponto','Na vitrola'].includes(c.kind);
export const musicQuery=({title,artist,composer}={})=>[title,artist||composer].filter(Boolean).join(' ').trim();
export function musicURL(m={}){
  if(/^https:\/\/(?:www\.|music\.|open\.)?(?:youtube\.com|youtu\.be|spotify\.com|music\.apple\.com|tidal\.com)\//i.test(m.url))return m.url;
  return 'https://music.youtube.com/search?q='+encodeURIComponent(musicQuery(m));
}
const clean=v=>String(v||'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
const pt=v=>/\b(o|aos|que|para|pela|pelos|não|tem|seu|sua|uma|por|com|jogo|você|mais|sobre|dos|das|entre|aqui|quando|depois|essa|antes|neste|chega|novo|jogadores|filme|lançamento|esta|foi|são|em|está|como|da|do|no|na)\b|[ãõç]/i.test(v)&&!(/\b(the|how|their|here's|from|you|new|this|will|and|with|your|his|was|that|into|are)\b/i.test(v)&&!/[ãõç]|\b(para|com|que|dos|das|uma|pela|por)\b/i.test(v));
function clip(v,n=164){
  const s=clean(v);
  if(s.length<=n)return s;
  const a=s.slice(0,n-1).replace(/\s+\S*$/,'');
  const i=Math.max(a.lastIndexOf('. '),a.lastIndexOf('? '),a.lastIndexOf('! '));
  return i>66?a.slice(0,i+1):a+'…';
}
export function fullSentence(value,max=180){
  const text=clean(value).replace(/([.!?])(?=[A-ZÁÉÍÓÚÃÕÇ])/gu,'$1 ');
  let result='';
  for(const part of text.split(/(?<=[.!?])\s+/u)){
    if(!part||/…|\.\.\./.test(part)||!/[.!?]$/.test(part)||part.length<8)break;
    const next=(result+' '+part).trim();
    if(next.length>max)break;
    result=next;
  }
  return result;
}
export function storyCaption(c){
  if(c.rankingVersion)return 'Veja a lista completa no feed.';
  if(c.extraId)return c.headline.length<=90?c.headline:c.kind;
  if(c.section==='#lancamentos')return 'Qual desses vocês estão esperando?';
  if(c.section?.startsWith('#ofertas'))return 'Qual desses vale colocar na biblioteca?';
  if(c.kind==='Contraponto')return c.music?.title?'Já experimentou ler um texto com a trilha que escolhi?':'Um texto meu pra ler com calma.';
  if(c.kind==='Independentes')return 'Curte jogo de cartas? Dá uma olhada no No Dawn.';
  if(c.kind==='Notícias')return 'Qual dessas notícias chamou sua atenção?';
  return ({'Jogos à mesa':'Quem jogaria uma partida com você?','Na vitrola':'Por qual faixa você começaria?','Da minha estante':'Já leu? Quero saber o que achou.','Vale o play?':'Já viu? Me conta o que achou.','Fim de semana':'O que vocês vão jogar no fim de semana?'})[c.kind]||'Encontra lá no Grifo.';
}
export const oneLine=value=>String(value??'').replace(/\s+/gu,' ').trim();
const source=x=>x.cover||x.reference_cover||x.heroImage||x.image||'tipo:obra';
function card(title,line,scene,tag,url){
  // O ponto de uma abreviatura (Op., S., etc.) faz parte do nome da faixa.
  const body=scene==='tipo:musica'?oneLine(line):fullSentence(line)||((clean(line).length<=180&&!/…|\.\.\./.test(line))?clean(line):'');
  return {title:clip(title,104),line:body,scene,tag:clip(tag,52),url};
}
// Na pauta automática, a prioridade da fonte não é suficiente para definir o assunto.
const sectionNames=new Set(Object.keys(areas));
const culture=/\b(jogos?|games?|videogames?|esports|steam|xbox|playstation|ps[45]|nintendo|switch|rpg|tabuleiro|animes?|mangas?|hqs?|quadrinhos|livros?|literatura|editoras?|cinema|filmes?|series?|temporadas?|netflix|streaming|marvel|vingadores|musica|album|albuns|discos?|vinil|bandas?|shows?|orquestra|jazz|rock|colecionismo|action figures?|estatuas?)\b/;
const tech=/\b(tecnologia|hardware|software|internet|seguranca digital|inteligencia artificial|ia|gemini|chatgpt|google|microsoft|apple|android|ios|macos|linux|windows|celular|celulares|iphone|smartphones?|computador|computadores|notebooks?|perifericos|processador|processadores|placas? de video|monitor|monitores|smart tv|fones|audio|hi fi|aplicativos?|apps?)\b/;
function onTopic(n){
  const normalize=t=>t.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const title=normalize(n.title);
  const subject=title+' '+normalize([n.tags,n.topic].join(' '));
  if(/\b(carros?|automoveis|automovel|automotivo|veiculos?|picapes?|suvs?|caminhoes|motocicletas?|motos|montadoras?|sedans?|concessionarias?|formula 1|futebol|loterias?|mega sena|inss|bolsa familia|horoscopo|concursos? publicos?)\b/.test(subject))
    return /\b(filme|cinema|anime|videogame|forza|gran turismo|mario kart|ea sports|gta|jogo de corrida)\b/.test(title);
  return sectionNames.has(n.area)||culture.test(subject)||tech.test(subject);
}
const newsText=items=>'Separei estas leituras de hoje. Qual delas você quer discutir por aqui?\n\n'+items.map(n=>n.title+' · '+n.tag).join('\n');
const footer=kind=>'\n\nEncontra lá no Grifo. Link na bio.\n\n#UniversoGryphon #'+kind.replace(/[^\p{L}]/gu,'');
// Somente sugestões novas. Cada troca leva junto o texto, a origem e o link.
export async function replaceMissingPhotos(row,images,load,valid){
  if(row.status!=='idea'||!row.alternates?.length||!valid())return null;
  const items=row.content.items.slice();
  let changed=false;
  const queue=row.alternates.slice();
  for(const [i,image] of images.entries()){
    if(image.status!=='rejected')continue;
    while(queue.length&&valid()){
      const next=queue.shift();
      if(items.some(n=>n.scene===next.scene||n.title===next.title||n.tag===next.tag))continue;
      try{await load(next)}catch{continue}
      items[i]=next;changed=true;break;
    }
  }
  if(!changed||!valid())return null;
  return {...row.content,items,caption:suggestedCaption(newsText(items),footer('Notícias'))};
}
// Dados da edição e exemplos de decisões para os jogos do acervo.
const tableMoves={
  822:['Duas cidades viram uma','Você pode começar uma cidade vizinha e depois unir as duas. Quem tiver mais cavaleiros leva os pontos. Se empatar, ambos recebem a pontuação inteira.'],
  13:['Onde pôr a aldeia?','Uma aldeia ao lado de um 6 tem mais chances de produzir que uma ao lado de um 2. Mas, se faltar tijolo para a estrada, quem vai aceitar sua troca?'],
  39856:['Uma pista boa demais','Se todos descobrirem a sua carta ou se ninguém acertar, você não pontua como narrador. Pense numa pista que alguém na mesa entenda, mas que deixe os outros na dúvida.'],
  9209:['O custo do desvio','Um bilhete de 8 pontos completo soma 8. Se ficar incompleto, desconta 8. Vale a pena dar a volta antes que alguém feche o caminho?'],
  199792:['Casa ou morador?','Uma construção pode receber de graça o animal correspondente uma vez. Guarde espaço na cidade para aproveitar a dupla.'],
  266192:['Onde gastar os ovos?','Uma ave na quarta coluna custa dois ovos além da comida. Cada ovo guardado vale um ponto. Ainda dá tempo de ativar essa ave antes do fim?'],
  174430:['Qual carta vai primeiro?','Escolha duas cartas. Use a ação de cima de uma e a de baixo da outra. A iniciativa que você escolher pode mudar o lugar dos monstros antes de seu turno.'],
  172225:['O gato volta ao baralho','Com uma carta de desarme, você sobrevive e devolve o gato explosivo à pilha, na posição que escolher. O próximo jogador vai comprar ou pular a vez?'],
  338960:['Descansar ou melhorar?','Na fogueira, recuperar vida ajuda no próximo combate. Melhorar uma carta pode ajudar em todos os seguintes. Quanto risco o grupo aguenta agora?'],
  397598:['Agir ou revelar?','A carta usada para enviar um agente sai da sua mão. Se você esperar para revelá-la, pode ganhar a força que faltava no conflito. Vale ceder o espaço?'],
  103343:['Quem apoia a marcha?','Um exército vizinho pode apoiar a batalha. O problema é que uma ordem de incursão pode tirar esse apoio antes da sua marcha. Em quem dá para confiar?']
};
const when=day=>/^\d{4}-\d\d-\d\d$/.test(day)?day.split('-').reverse().join('/'):'';
const parts=text=>clean(text).split(/(?<=[.!?])\s+/).filter(s=>s&&s.length<=180&&!/…|\.\.\./.test(s));
function collectionCards(w,key,reference){
  const info=key==='board'&&tableFacts(w.title),shot=key==='game'&&w.shot;
  const tag=clip([w.creator||w.game?.console||w.kind,...(w.genres||[]).slice(0,2)].filter(Boolean).join(' · '),60);
  const subtitle=info?info.players+' jogadores  ·  A partir de '+info.age+' anos  ·  '+info.minutes+' min':tag;
  const cards=[];
  function page(title,line,label=tag,url=w.link,photo){
    if(!line||cards.some(i=>i.line===line))return;
    const item=card(title,line,photo||(!cards.length?source(w):'tipo:frase'),label,url);
    if(clean(line).length<=180)item.line=clean(line);
    if(item.line)cards.push(item);
  }
  const desc=clean(w.description||w.line),details=pt(desc)?parts(desc):[];
  const intro={board:'Como se joga?',album:'O disco',book:'Por dentro da obra',tela:'O ponto de partida',game:'O desafio'};
  const move=info&&tableMoves[info.bgg];
  if(details.length)page(intro[key],details.shift(),info?'Complexidade '+info.weight.toLowerCase():tag,shot?.source||w.link);
  if(move)page(...move,w.title);
  if(w.title==='Lateralus'&&key==='album')page('Parabol e Parabola','Ouça Parabol e deixe entrar Parabola sem pausa. A passagem de uma faixa para a outra muda o peso da guitarra.');
  if(details.length)page(({board:'O turno',album:'Na gravação',book:'Uma pista',tela:'A trama',game:'Na partida'})[key],fullSentence(details.join(' '))||details[0],w.title);
  if(key==='album'||key==='book'){
    const edition=w.editions?.find(x=>typeof x==='string'&&x.trim()&&x.length<=180);
    if(edition)page('A edição do acervo',edition,w.title);
  }
  if(key==='tela'&&w.services?.length&&when(w.services_date))
    page('Onde assistir',w.services.join(' · '),'Consulta em '+when(w.services_date));
  if(key!=='game'&&w.personal_note?.trim()&&w.personal_note.length<=180)
    page('Comentário do Gryphon',w.personal_note,w.title);
  const ref=reference?.(w),scores=[];
  if(+w.rating>0&&+w.rating<=5)scores.push('Gryphon · '+w.rating+'/5');
  if(ref)scores.push(ref.name+' · '+ref.value+'/'+ref.scale+(when(ref.day)?' em '+when(ref.day):''));
  if(key==='tela'&&+w.external_score>0&&+w.external_score<=10){
    const label=/^https:\/\/(?:www\.)?imdb\.com\//.test(w.score_url)?'IMDb':/^https:\/\/myanimelist\.net\//.test(w.score_url)?'MyAnimeList':'';
    if(label)scores.push(label+' · '+Number(w.external_score).toLocaleString('pt-BR')+'/10');
  }
  if(shot?.platform&&shot.score>0&&shot.score<=100)scores.push('Metacritic ('+shot.platform+') · '+shot.score+'/100');
  if(scores.length)page('Avaliações',scores.join('   /   '),w.title,ref?.href||w.score_url||w.link);
  return {cards,subtitle};
}
export const collectionShows=[
  ['board','Jogos à mesa','mesa',['Board game'],'bosque'],
  ['album','Na vitrola','colecoes',['LP'],'vinho'],
  ['book','Da minha estante','livros',['Livro','HQ','Mangá'],'ocre'],
  ['tela','Vale o play?','indica',['Anime','Filme','Série'],'vinho'],
  ['game','Fim de semana','games-biblioteca',['Game'],'azul']
];
function collectionContent([key,kind,section,,palette],w,date){
  const caption=[w.title,w.subtitle,...w.cards.map(i=>i.line)].join('\n\n');
  const c={editorial:true,photoEssay:true,kind,headline:clip(w.title,64),subtitle:w.subtitle,section:'#'+section,
    items:w.cards,date,palette,caption:suggestedCaption(caption,footer(kind))};
  if(w.id)c.workId=w.id;
  if(key==='album')c.music={artist:w.creator||''};
  return c;
}
// A escolha manual pode repetir uma obra ou escolher LP infantil. Nunca copiar a ficha inteira nem notas privadas.
export function chosenDraft(work,date,reference){
  const show=collectionShows.find(([, , ,kinds])=>kinds.includes(work.kind));
  if(!show||!work.id||!work.title||work.private||work.game?.private||work.kind!=='Game'&&!work.published)throw Error('Escolha uma obra pública.');
  const {cards,subtitle}=collectionCards(work,show[0],reference);
  if(!cards.length){
    const label=work.creator||work.game?.console||work.game?.platform||work.kind;
    cards.push(card(work.title,label,source(work),work.kind,work.link));
  }
  const content=collectionContent(show,{...work,cards,subtitle},date);
  return {id:'acervo-'+crypto.randomUUID(),status:'idea',content};
}
export function pauta({reference,works,games,articles,news,releases,rules,date,week,pick,recent,saved=[]}){
  const rows=[];
  function add(key,kind,headline,subtitle,section,items,caption,palette='azul'){
    if(!items.length||items.some(i=>!i.line))return;
    const id=key+'-'+(['agenda','noticias'].includes(key)?date:week);
    rows.push({id,status:'idea',content:{editorial:true,photoEssay:true,kind,headline:clip(headline,64),subtitle,section,items,date,palette,
      ...(kind==='Contraponto'?caption:{caption:suggestedCaption(caption,footer(kind))})}});
  }
  const unique=(values,key)=>{const seen=new Set();return values.filter(v=>!seen.has(v[key])&&seen.add(v[key]))};
  const today=Date.parse(date);
  const headlines=unique(news.map(n=>({...n,summary:fullSentence(n.summary)})).filter(n=>!n.video&&onTopic(n)&&/^https:\/\/[^\s#]{1,1792}$/i.test(n.image)&&Date.parse(n.date)>today-86400000&&n.title.length<105)
    .map(n=>({...n,...(rules[n.source]||sourceRule(n.source))})).filter(n=>n.language==='pt'&&pt(n.title+' '+(n.summary||''))&&pt(n.summary))
    .sort(newsOrder),'source').slice(0,12).map(n=>card(n.title,n.summary,n.image,n.source,n.url));
  const selected=unique(unique(headlines,'title'),'scene').slice(0,4);
  add('noticias','Notícias','Pra ler hoje','Seleção de '+shortDate(date),'#noticias',selected,newsText(selected));
  if(selected.length)rows.at(-1).alternates=headlines.filter(h=>!selected.includes(h));
  const planned=unique(unique(releases.map(localRelease).map(x=>({...x,summary:fullSentence(x.summary),platform:platformNames(x.platform).join(', ')})).filter(x=>x.date>=date&&x.title.length<70&&x.image&&pt(x.summary)).sort((a,b)=>a.date.localeCompare(b.date)),'title'),'image').slice(0,5);
  add('agenda','No radar','O que vem por aí?','Lançamentos   ·   Datas previstas','#lancamentos',
    planned.map(x=>({...card(x.title,x.summary,source(x),shortDate(x.date)+'  ·  '+x.platform,destinations(x,platformNames(x.platform)).primary),date:x.date})),
    'Qual desses vocês estão esperando?\n\n'+planned.map(x=>shortDate(x.date)+' · '+x.title+' · '+x.platform).join('\n')+'\n\nAs datas ainda podem mudar.');
  // Um mesmo ensaio pode ter outro título na arte e outro número de semana.
  const used=new Set(saved.filter(r=>r.status!=='archived').map(r=>r.content.section));
  const essays=articles.filter(r=>!used.has('#contraponto/ler/'+r.id));
  const essay=essays.length?pick('article',essays.map(r=>({...r.content,id:r.id}))):null;
  if(essay){
    const first=(essay.expanded||essay.transcript||essay.original||'').split(/\n/).filter(s=>s.trim()&&!/^\s*(?:#|\(\d+\)|https?:)/.test(s))
      .flatMap(parts).filter(s=>s.length>6&&s!==essay.title).slice(0,2);
    const music=[essay.track,essay.composer,essay.artist].filter(Boolean).join(' · ');
    const cards=first.map((s,i)=>card('Trecho '+(i+1),s,
      i<Number(essay.images)?'cp:'+essay.id+(i?':'+i:''):!i&&essay.cover||'tipo:frase','Fábio Souza',essay.substack_url));
    if(music)cards.push(card('Pra ouvir enquanto lê',music,'tipo:musica','Trilha de leitura',essay.youtube));
    add('coluna','Contraponto',essay.title,essay.subtitle?.trim()||essayByline,'#contraponto/ler/'+essay.id,cards,essayFeed(essay),'vinho');
    if(rows.at(-1)?.id==='coluna-'+week){
      const c=rows.at(-1).content;
      c.storySubtitle=c.subtitle;
      c.whatsapp=essayMessage(essay.title,first[0],[],essayURL(essay.id));
      c.music={title:essay.track||'',composer:essay.composer||'',artist:essay.artist||'',url:essay.youtube||essay.spotify||essay.apple||''};
    }
  }
  for(const show of collectionShows){
    const [key,,,kinds]=show;
    const library=key==='game'?games.filter(w=>!w.private&&!w.game?.private):works.filter(x=>kinds.includes(x.kind)&&(key==='tela'?x.recommended:x.collected));
    const candidates=library.filter(w=>(key!=='album'||!(w.genres||[]).some(g=>/^infantil$/i.test(g.trim())))&&
      !recent.has(w.title)&&!recent.has(w.id)&&source(w)!=='tipo:obra'&&!/^data:/.test(source(w))&&w.title.length<=64&&w.title!=='Untitled'&&
      (key!=='game'||w.line&&pt(w.line)));
    const options=unique(candidates,'title').map(w=>({...w,...collectionCards(w,key,reference)})).filter(w=>w.cards.length);
    const rich=options.filter(w=>w.cards.length>=2);
    const w=pick(key,rich.length?rich:options);
    if(!w)continue;
    rows.push({id:key+'-'+week,status:'idea',content:collectionContent(show,w,date)});
  }
  const indie=works.find(w=>w.id==='no-dawn');
  if(indie)add('indie','Independentes','Conhecem No Dawn?','PixelLocus   ·   Jogo de cartas','#games',[
    card('Uma partida no escuro','Em No Dawn, seis linhagens de vampiros disputam a partida. Duas cartas mostram como dá para ameaçar a reserva de Vitae do adversário de jeitos diferentes.','covers/no-dawn.webp','No Dawn',indie.link),
    card('Nobres','Aurelio compra uma carta e faz o adversário perder dois pontos de Vitae. A mesma jogada mexe nas duas reservas.',cardImage('aurelio-torretti'),'Aurelio Torretti',indie.link),
    card('Sombras','Lucretia consegue passar pela defesa sem ser bloqueada. Qual das duas linhagens combina mais com você?',cardImage('lucretia-voss'),'Lucretia Voss',indie.link)
  ],'Comprar uma carta e tirar dois pontos de Vitae ou passar pela defesa sem ser bloqueado? Aurelio e Lucretia são duas das cartas de No Dawn, da PixelLocus. As seis linhagens e o trailer estão no site.','vinho');
  for(const row of rows){
    const c=row.content;
    if(new Set(c.items.map(i=>i.scene).filter(s=>!s.startsWith('tipo:'))).size>1)c.montage=true;
  }
  return rows;
}

// O seletor só recebe ensaios publicados e conexões já aprovadas.
export function themeDraft(row,links,date,week,url){
  if(row?.status!=='published')throw Error('Escolha um ensaio publicado.');
  const code=Array.from(row.id,c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('');
  const content=essayMaterials(row,links,date,url);
  content.photoEssay=true;
  if(row.content.images>1&&content.items[1]?.scene==='tipo:frase'&&content.items[1].title==='Um trecho do ensaio'){
    content.items[1].scene='cp:'+row.id+':1';
    content.montage=true;
  }
  return {id:'tema-'+week+'-'+code,status:'idea',content};
}

// O texto do Instagram é uma cópia editorial. Nunca altere o original para fazê-lo caber.
export function essayFeed(d){
  // Um ensaio importado pode trazer as hashtags antes do texto complementar.
  const original=!d.expanded&&d.extra?.trim()?trailingTags(d.original):null;
  const source=original?.tags?{...d,original:original.body}:d;
  const full=articleBody(source).trim()+(original?.tags?'\n\n'+original.tags:'');
  if(full.length<=2200)return {caption:full||d.title,firstComment:''};
  const {body,tags}=trailingTags(full);
  const footer='\n\n'+marker+(tags?' '+tags:'');
  const limit=2200-footer.length;
  // Se as próprias tags não couberem, preservar o texto e pedir revisão pelo limite da legenda.
  if(limit<2||body.length<=limit)return {caption:body+'\n\n'+tags,firstComment:''};
  const [start,firstComment]=splitAt(body,limit);
  return {caption:start+footer,firstComment};
}

export const essayURL=id=>'https://www.universogryphon.com.br/#contraponto/ler/'+id;
function essayMessage(title,quote,related,url){
  return ['*'+title+'*',quote,related.length?'Em diálogo com '+related.map(x=>x.work.title).join(', ')+'.':'',url].filter(Boolean).join('\n\n');
}

// A prévia privada só monta os textos. A publicação depende de confirmação.
export function essayMaterials(row,links,date,url){
  const d=row.content,section='#contraponto/ler/'+row.id;
  const paragraphs=(d.expanded||d.transcript||d.original||'').split(/\n+|(?<=[.!?])\s+/);
  const quotes=[...new Set(paragraphs.map(p=>fullSentence(p,180)).filter(Boolean))].slice(0,2);
  const music={title:d.track||'',composer:d.composer||'',artist:d.artist||'',url:d.youtube||d.spotify||d.apple||''};
  const items=[card(d.title,quotes[0]||d.title,d.images?'cp:'+row.id:d.cover||'tipo:frase','Fábio Souza',url)];
  if(quotes[1])items.push(card('Um trecho do ensaio',quotes[1],'tipo:frase','Contraponto',url));
  if(music.title)items.push(card('Pra ouvir enquanto lê',music.title,'tipo:musica',music.composer||music.artist||'Trilha de leitura',music.url));
  const related=links.slice(0,3);
  for(const {work,relation} of related){
    const line=fullSentence(relation,180)||(relation?.length<=180&&relation)||[work.kind,work.creator].filter(Boolean).join(' · ');
    items.push(card(work.title,line,'tipo:obra','Em diálogo com o ensaio',url));
  }
  items.push(card('Continue a leitura','Leia o ensaio completo no Contraponto. O link está na bio.','tipo:frase','Universo Gryphon',url));
  const subtitle=d.subtitle?.trim()||essayByline;
  return {kind:'Contraponto',editorial:true,headline:clip(d.title,64),
    date,palette:'vinho',subtitle,storySubtitle:subtitle,section,music,items,
    whatsapp:essayMessage(d.title,quotes[0],related,url),...essayFeed(d)};
}
