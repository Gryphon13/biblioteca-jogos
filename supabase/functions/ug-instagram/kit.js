import {comments,continuationWarning} from './continuacao.js';
// A confirmação de publicação manual nunca chama a Meta.
export const withMusic=c=>c.delivery?c.delivery==='music':['Contraponto','Na vitrola'].includes(c.kind);
import {postLink,needsPostLink} from './story-link.js';
export {postLink};
export const MAX_PAGES=20;
export function validPages(pages,n){
  return Number.isInteger(n)&&n>=1&&n<=MAX_PAGES&&Array.isArray(pages)&&pages.length===n&&
    pages.every(s=>typeof s==='string'&&s.length<=2796200&&s.startsWith('/9j/')&&s.length%4===0&&!/[^A-Za-z0-9+/=]/.test(s));
}
export function kit(content,pages,story=false,shortcut=null,caption,sticker){
  const n=story?1:1+content.items.filter(i=>i.scene).length;
  if(!validPages(pages,n)||pages.reduce((bytes,page)=>bytes+page.length,0)>18000000)return null;
  const music=withMusic(content)&&content.music?.title?.trim()?content.music:null;
  if(!story&&withMusic(content)&&!music)return null;
  const song=music?[music.title,music.composer,music.artist].filter(Boolean).join(' · '):'';
  const search=music?[music.title,music.artist||music.composer].filter(Boolean).join(' '):'';
  const listen=music&&(/^https:\/\/(?:www\.|music\.|open\.)?(?:youtube\.com|youtu\.be|spotify\.com|music\.apple\.com|tidal\.com)\//i.test(music.url)?music.url:
    'https://music.youtube.com/search?q='+encodeURIComponent(search));
  const name=content.headline.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').slice(0,50);
  if(story){
    const phrase=String(caption??'').replace(/\s+/gu,' ').trim();
    if(phrase.length>90)return null;
    const post=postLink(shortcut);
    const label=post?'Ver publicação':['Ler com música','Ler o ensaio','Ver ofertas','Conhecer No Dawn','Ver agenda','Abrir ficha','Ver no site'].includes(sticker)?sticker:'';
    const section=/^#[a-zA-Z0-9_/-]+$/.test(content.section)?content.section:'#inicio';
    const link=post||(content.grifoId?shortcut:needsPostLink(content)?null:shortcut||'https://www.universogryphon.com.br/?utm_source=instagram&utm_content=ig-gryphon'+section);
    const body=[
      content.kind+' · '+content.headline,
      'Salve a imagem vertical no Fotos. No Instagram, confira se está em @universo.gryphon e toque em + e em Story. Selecione a imagem sem recortar.',
      link?'Em Figurinhas, escolha Link e cole este endereço.':'',
      link,
      link&&label?'Texto do adesivo · '+label:'',
      phrase?'Legenda do Story':'',
      phrase,
      music?'Se a gravação estiver disponível, use a figurinha Música e procure por “'+search+'”.\n'+song+'\n'+listen:'',
      'Revise o Story e compartilhe quando quiser. Este e-mail não altera a publicação do feed.'
    ].filter(Boolean).join('\n\n');
    return {body,attachment:[{name:'Story-'+name+'.jpg',content:pages[0]}]};
  }
  const essay=content.kind==='Contraponto';
  if(essay&&continuationWarning(content))return null;
  const parts=essay?comments(content.firstComment):[];
  const attachment=pages.map((content,i)=>({name:String(i+1).padStart(2,'0')+'-'+name+'.jpg',content}));
  const body=[
    content.kind+' · '+content.headline,
    'No iPhone, salve '+(n===1?'a imagem no Fotos.':'as '+n+' imagens no Fotos. A primeira é a capa.'),
    'No Instagram, confira se está em @universo.gryphon. Toque em +, escolha Publicação e '+(n===1?'selecione a imagem.':'selecione as imagens de 01 a '+String(n).padStart(2,'0')+', nessa ordem. Mantenha o formato vertical 4:5.'),
    music?'Antes de compartilhar, toque em Adicionar música e procure por “'+search+'”. Confira a gravação e escolha o trecho. A música deve ser adicionada no Instagram.':'',
    music?'Sugestão de escuta\n'+song+'\n'+listen:'',
    content.inviteProfessional===true?'Em Marcar pessoas, convide @fabiosouza.psi como colaborador. Depois aceite pelo perfil profissional e confirme na Central.':'',
    essay?'──────────\nLegenda do carrossel · copie para a publicação':'Copie a legenda abaixo, incluindo as hashtags.',
    content.caption.trim(),
    ...parts.flatMap((text,i)=>['──────────\n'+(i===0?'Primeiro comentário · publique depois do carrossel e fixe':'Comentário '+(i+1)+' de '+parts.length),text]),
    'Depois de publicar, toque em “Já publiquei no Instagram” na Central para registrar o envio e evitar duplicidade.'
  ].filter(Boolean).join('\n\n');
  return {body,attachment};
}
