// Só a Central privada usa estas pautas. As frases continuam editáveis até a aprovação.
import {destinations,platformNames,localRelease} from './agenda.js?v=ios59';
import {areas} from './editorial.js?v=ios67';
import {sourceRule,newsOrder} from './noticias.js?v=ios70';
import {shortDate} from './arte.js?v=ios145';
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
  return {title:clip(title,104),line:fullSentence(line)||((clean(line).length<=180&&!/…|\.\.\./.test(line))?clean(line):''),scene,tag:clip(tag,52),url};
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
export function pauta({works,games,articles,news,releases,rules,date,week,pick,recent,saved=[]}){
  const rows=[];
  function add(key,kind,headline,subtitle,section,items,caption,palette='azul'){
    if(!items.length||items.some(i=>!i.line))return;
    const id=key+'-'+(['agenda','noticias'].includes(key)?date:week);
    rows.push({id,status:'idea',content:{editorial:true,kind,headline:clip(headline,64),subtitle,section,items,date,palette,
      caption:suggestedCaption(caption,footer(kind))}});
  }
  const unique=(values,key)=>{const seen=new Set();return values.filter(v=>!seen.has(v[key])&&seen.add(v[key]))};
  const today=Date.parse(date);
  const headlines=unique(news.map(n=>({...n,summary:fullSentence(n.summary)})).filter(n=>!n.video&&onTopic(n)&&/^https:\/\/[^\s#]{1,1792}$/i.test(n.image)&&Date.parse(n.date)>today-86400000&&n.title.length<105)
    .map(n=>({...n,...(rules[n.source]||sourceRule(n.source))})).filter(n=>n.language==='pt'&&pt(n.title+' '+(n.summary||''))&&pt(n.summary))
    .sort(newsOrder),'source').slice(0,12).map(n=>card(n.title,n.summary,n.image,n.source,n.url));
  const selected=headlines.slice(0,4);
  add('noticias','Notícias','Pra ler hoje','Seleção de '+shortDate(date),'#noticias',selected,newsText(selected));
  if(selected.length)rows.at(-1).alternates=headlines.slice(4);
  const planned=releases.map(localRelease).map(x=>({...x,summary:fullSentence(x.summary)})).filter(x=>x.date>=date&&x.title.length<70&&x.image&&pt(x.summary)).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,5);
  add('agenda','No radar','O que vem por aí?','Lançamentos   ·   Datas previstas','#lancamentos',
    planned.map(x=>card(x.title,x.summary,source(x),shortDate(x.date)+'  ·  '+x.platform,destinations(x,platformNames(x.platform)).primary)),
    'Qual desses vocês estão esperando?\n\n'+planned.map(x=>shortDate(x.date)+' · '+x.title+' · '+x.platform).join('\n')+'\n\nAs datas ainda podem mudar.');
  // Um mesmo ensaio pode ter outro título na arte e outro número de semana.
  const used=new Set(saved.filter(r=>r.status!=='archived').map(r=>r.content.section));
  const essays=articles.filter(r=>!used.has('#contraponto/ler/'+r.id));
  const essay=essays.length?pick('article',essays.map(r=>({...r.content,id:r.id}))):null;
  if(essay){
    const first=essay.original?.split(/\n|#/).filter(s=>s.trim()).slice(0,2)||[];
    const music=[essay.track,essay.composer,essay.artist].filter(Boolean).join(' · ');
    const cards=first.map((s,i)=>card(i?'Um trecho do ensaio':essay.title,s,i||!essay.images?'tipo:frase':'cp:'+essay.id,'Fábio Souza',essay.substack_url));
    if(music)cards.push(card('Pra ouvir enquanto lê',music,'tipo:musica','Trilha de leitura',essay.youtube));
    add('coluna','Contraponto',essay.title,'Fábio Souza   ·   Psicanálise e cultura','#contraponto/ler/'+essay.id,cards,
      (fullSentence(first[0],320)||essay.title)+'\n\nO texto completo está no Contraponto.'+(music?'\n\nMinha escolha pra leitura foi '+music+'.':''),'vinho');
    if(rows.at(-1)?.id==='coluna-'+week)rows.at(-1).content.music={title:essay.track||'',composer:essay.composer||'',artist:essay.artist||'',url:essay.youtube||essay.spotify||essay.apple||''};
  }
  const screen=['Anime','Filme','Série'];
  const sets=[
    ['board','Jogos à mesa','mesa',['Board game'],'Como se joga?','Por que levar pra mesa?','Você prefere uma partida a dois ou com a turma toda?','bosque'],
    ['album','Na vitrola','colecoes',['LP'],'O disco','Pra ouvir com calma','Qual faixa você colocaria pra alguém que nunca ouviu esse disco?','vinho'],
    ['book','Da minha estante','livros',['Livro','HQ','Mangá'],'A obra','Por onde começar?','Se você já leu, que passagem ainda lembra? Sem entregar o final, hein.','ocre'],
    ['tela','Vale o play?','indica',screen,'A história','Por que assistir?','Você indicaria pra quem?','vinho'],
    ['game','Fim de semana','games-biblioteca',['Game'],'O jogo','Por que jogar?','Você jogaria de novo ou uma vez já foi suficiente?','azul']
  ];
  for(const [key,kind,section,kinds,first,why,ask,palette] of sets){
    const library=key==='game'?games:works.filter(x=>kinds.includes(x.kind)&&(key==='tela'?x.recommended:x.collected));
    const candidates=library.filter(w=>(key!=='album'||!(w.genres||[]).some(g=>/^infantil$/i.test(g.trim())))&&
      !recent.has(w.title)&&source(w)!=='tipo:obra'&&!/^data:/.test(source(w))&&w.title.length<=64&&w.title!=='Untitled'&&
      (key!=='game'||w.line&&pt(w.line)));
    const w=pick(key,candidates);
    if(!w)continue;
    const tag=clip([w.creator||w.game?.console||w.kind,...(w.genres||[]).slice(0,2)].filter(Boolean).join(' · '),58);
    const note=clean(w.personal_note);
    const desc=clean(w.description||w.line);
    const lead=pt(desc)?desc:pt(note)?note:tag;
    const genres=w.genres||[];
    const angle=({board:'O que muda a partida é a escolha de quando agir. Experimente observar o que os outros estão preparando antes de decidir sua jogada.',
      album:'Escolha uma faixa e depois ouça o disco desde o começo. O que mudou quando você ouviu a mesma música depois da anterior?',
      book:'Antes de avançar, volte ao começo e veja o que o título já entrega. A leitura muda quando a gente sabe o que procurar.',
      tela:'Repare no que a primeira cena conta antes mesmo de alguém falar. O que ela deixa de fora?',
      game:'Experimente uma abordagem diferente na próxima partida. Que escolha você faria de outro jeito?'})[key];
    const details=desc.split(/(?<=[.!?])\s+/).filter(Boolean);
    const hooks={
      'Carcassonne':'Você pode começar uma cidade vizinha e ligá-la à cidade de outro jogador. Quem tiver mais cavaleiros fica com os pontos. Em caso de empate, os dois pontuam.',
      'Dixit 2º Edição':'Se todo mundo adivinhar sua carta, você não pontua. Se ninguém acertar, também não. A graça é descobrir quem vai entender sua referência.',
      'Lateralus':'Comece por Parabol e deixe entrar Parabola, sem colocar no aleatório. Depois me diga se dá pra ouvir uma sem a outra.'
    };
    const hook=hooks[w.title]||(pt(note)&&note!==lead?note:details.length>1&&pt(details.at(-1))?details.at(-1):angle);
    const introduction=lead===desc&&details.length>1&&hook===details.at(-1)?details.slice(0,-1).join(' '):lead;
    const cards=[card(first,introduction,source(w),tag,w.link),card(why,hook,'tipo:frase',w.title,w.link),card('E você?',ask,'tipo:pergunta',w.title,w.link)];
    add(key,kind,w.title,tag,'#'+section,cards,w.title+'\n\n'+(fullSentence(lead,270)||cards[0].line)+'\n\n'+ask,palette);
    if(w.id&&rows.at(-1)?.id===key+'-'+week)rows.at(-1).content.workId=w.id;
    if(key==='album'&&rows.at(-1)?.id===key+'-'+week)rows.at(-1).content.music={artist:w.creator||''};
  }
  const indie=works.find(w=>w.id==='no-dawn');
  if(indie)add('indie','Independentes','Conhecem No Dawn?','PixelLocus   ·   Jogo de cartas','#games',[
    card('Uma partida no escuro','Um amigo meu está fazendo um jogo de cartas. São seis linhagens de vampiros, cada uma com seu próprio jeito de jogar.','covers/no-dawn.webp','No Dawn',indie.link),
    card('Nobres','Aurelio compra uma carta e faz o adversário perder dois pontos de Vitae. A mesma jogada mexe nas duas reservas.','https://nodawntcg.com/assets/launch/card-aurelio-torretti.0ab7e42aa94d.webp','Aurelio Torretti',indie.link),
    card('Sombras','Lucretia consegue passar pela defesa sem ser bloqueada. Qual das duas linhagens combina mais com você?','https://nodawntcg.com/assets/launch/card-lucretia-voss.5de764cf961c.webp','Lucretia Voss',indie.link)
  ],'Quem gosta de Magic e de Vampiro vai entender por que estou de olho no jogo que meu amigo está fazendo. Já coloquei as seis linhagens e o trailer no site.','vinho');
  return rows;
}

// O seletor só recebe ensaios publicados e conexões já aprovadas.
export function themeDraft(row,links,date,week,url){
  if(row?.status!=='published')throw Error('Escolha um ensaio publicado.');
  const code=Array.from(row.id,c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('');
  return {id:'tema-'+week+'-'+code,status:'idea',content:essayMaterials(row,links,date,url)};
}

// A prévia privada só monta os textos. A publicação depende de confirmação.
export function essayMaterials(row,links,date,url){
  const d=row.content,section='#contraponto/ler/'+row.id;
  const paragraphs=[d.expanded||d.transcript||d.original,d.subtitle].filter(Boolean).join('\n').split(/\n+|(?<=[.!?])\s+/);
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
  const body=['*'+d.title+'*',quotes[0],related.length?'Em diálogo com '+related.map(x=>x.work.title).join(', ')+'.':''].filter(Boolean).join('\n\n');
  return {kind:'Contraponto',editorial:true,headline:clip(d.title,64),
    date,palette:'vinho',subtitle:'Fábio Souza   ·   Psicanálise e cultura',section,music,items,
    whatsapp:body+'\n\n'+url,caption:suggestedCaption(body.replaceAll('*',''),'\n\nLeia no Contraponto. Link na bio.\n\n#Contraponto #UniversoGryphon')};
}
