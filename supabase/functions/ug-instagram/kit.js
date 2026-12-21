// A confirmação de publicação manual nunca chama a Meta.
export const withMusic=c=>c.delivery?c.delivery==='music':['Contraponto','Na vitrola'].includes(c.kind);
export function postLink(input){
  const raw=String(input||'').trim();
  if(!raw)return null;
  const path=raw.match(/^https:\/\/(?:www\.)?instagram\.com\/(?:universo\.gryphon\/)?((?:p|reel)\/[a-zA-Z0-9_-]{4,80})\/?(?:[?#].*)?$/i);
  return path?'https://www.instagram.com/'+path[1]+'/':false;
}
export function kit(content,pages){
  const n=1+content.items.filter(i=>i.scene).length;
  if(!Array.isArray(pages)||pages.length!==n||n>6||
    pages.some(s=>typeof s!=='string'||s.length>2800000||!s.startsWith('/9j/')||s.length%4!==0||/[^A-Za-z0-9+/=]/.test(s)))return null;
  const music=withMusic(content)?content.music:null;
  if(withMusic(content)&&!music?.title?.trim())return null;
  const song=music?[music.title,music.composer,music.artist].filter(Boolean).join(' · '):'';
  const search=music?[music.title,music.artist||music.composer].filter(Boolean).join(' '):'';
  const listen=music&&(/^https:\/\/(?:www\.|music\.|open\.)?(?:youtube\.com|youtu\.be|spotify\.com|music\.apple\.com|tidal\.com)\//i.test(music.url)?music.url:
    'https://music.youtube.com/search?q='+encodeURIComponent(search));
  const name=content.headline.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').slice(0,50);
  const attachment=pages.map((content,i)=>({name:String(i+1).padStart(2,'0')+'-'+name+'.jpg',content}));
  const body=[
    content.kind+' · '+content.headline,
    'No iPhone, salve '+(n===1?'a imagem no Fotos.':'as '+n+' imagens no Fotos. A primeira é a capa.'),
    'No Instagram, confira se está em @universo.gryphon. Toque em +, escolha Publicação e '+(n===1?'selecione a imagem.':'selecione as imagens de 01 a '+String(n).padStart(2,'0')+', nessa ordem. Mantenha o formato vertical 4:5.'),
    music?'Antes de compartilhar, toque em Adicionar música e procure por “'+search+'”. Confira a gravação e escolha o trecho. A música deve ser adicionada no Instagram.':'',
    music?'Sugestão de escuta\n'+song+'\n'+listen:'',
    'Copie a legenda abaixo, incluindo as hashtags.',
    content.caption.trim(),
    'Depois de publicar, toque em “Já publiquei no Instagram” na Central para registrar o envio e evitar duplicidade.'
  ].filter(Boolean).join('\n\n');
  return {body,attachment};
}
