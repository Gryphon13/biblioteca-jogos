import {validPages} from './kit.js';

const site='https://www.universogryphon.com.br/';
const catalog='https://raw.githubusercontent.com/Gryphon13/nogrifo/main/catalogo.json';
const number=i=>String(i+1).padStart(2,'0');

// A Central fornece JPEGs renderizados pelo canvas, nunca o arquivo da câmera.
// Confira o quadro vertical e recuse cabeçalhos com metadados pessoais.
function vertical(page){
  let image;
  try{image=atob(page)}catch{return false}
  const byte=i=>image.charCodeAt(i);
  const word=i=>byte(i)*256+byte(i+1);
  if(word(0)!==0xffd8||word(image.length-2)!==0xffd9)return false;
  let frame=false;
  for(let i=2;i<image.length-4;){
    if(byte(i)!==255)return false;
    const type=byte(i+1),size=word(i+2);
    if(size<2||i+size+2>=image.length)return false;
    if(type===0xe1||type===0xed||type===0xfe)return false;
    if(type===0xc0||type===0xc2){
      if(frame||size<11||word(i+5)!==1920||word(i+7)!==1080)return false;
      frame=true;
    }
    if(type===0xda)return frame&&size>=8&&i+size+2<image.length-2;
    i+=size+2;
  }
  return false;
}

function heading(value){
  return typeof value==='string'&&value.trim()&&!/\p{Cc}/u.test(value);
}

export function storyFrames(content){
  const {items,intro,headline}=content;
  if(content.storyOnly!==true||!heading(headline)||!Array.isArray(items)||!items.length||items.length>5)return null;
  if(items.some(item=>!heading(item?.id)||item.id.length>512||/[/?#]/.test(item.id)||
    item.id.startsWith('cp:')||!heading(item.title)||
    (item.noLink!=null&&typeof item.noLink!=='boolean')))return null;
  if(intro!=null&&(typeof intro!=='object'||Array.isArray(intro)))return null;
  const frames=intro?[intro,...items]:items;
  if(frames.some(f=>f.caption!=null&&(typeof f.caption!=='string'||[...f.caption].length>90||/\p{Cc}/u.test(f.caption))))return null;
  return frames;
}

export function verticalPages(pages,n){
  return validPages(pages,n)&&pages.reduce((total,p)=>total+p.length,0)<=18000000&&pages.every(vertical);
}

async function read(url){
  try{
    const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(3500)});
    if(r.ok)return await r.json();
  }catch{}
}

// O catálogo público nunca recebe identificadores nem parâmetros da pauta.
// A consulta final de visibilidade prevalece mesmo sobre um cartão em cache.
export async function storyLinks({items,intro},db){
  const routes=items.map(({id,noLink})=>noLink?'':'obra/'+encodeURIComponent(id));
  const index=routes.some(Boolean)?await read(catalog):null;
  const codes=routes.map(route=>{
    const code=index?.routes?.['#'+route];
    return typeof code==='string'&&code.length<=60&&/^[a-z0-9]+(-[a-z0-9]+)*$/.test(code)?code:'';
  });
  const previews=routes.some((route,i)=>route&&!codes[i])?await read(site+'previas.json'):null;
  const links=await Promise.all(routes.map(async(route,i)=>{
    if(!route)return '';
    const {id}=items[i];
    const rows=await db('ug_linkable?select=id&id=eq.'+encodeURIComponent(id)+'&limit=1');
    if(!rows.some(row=>row.id===id))return '';
    if(codes[i])return 'https://nogrifo.com.br/'+codes[i]+'?via=ig';
    const path=previews?.[route];
    if(typeof path==='string'&&/^obra\/[\p{L}\p{N}_-]+\/$/u.test(path))return site+path+'?via=ig';
    return site+'?via=ig#'+route;
  }));
  return intro?['',...links]:links;
}

export function storyMail(content,frames,pages,links){
  const blocks=frames.map((frame,i)=>{
    const opening=i===0&&!!content.intro;
    return [number(i)+' · '+(opening?'Abertura':frame.title),frame.caption,
      links[i]?'Adesivo · Abrir ficha\n'+links[i]:opening?'':'Sem link para a ficha.'].filter(Boolean).join('\n\n');
  });
  const body=[content.headline,
    'Salve os anexos no Fotos. No Instagram, confira se está em @universo.gryphon e abra Story. Selecione as imagens na ordem dos números. Use Figurinhas → Link nas imagens com endereço.',
    ...blocks,'Revise e compartilhe quando quiser. Depois, registre a publicação na Central editorial.'].join('\n\n──────────\n\n');
  const attachment=pages.map((content,i)=>({name:number(i)+'-Story.jpg',content}));
  return {body,attachment};
}
