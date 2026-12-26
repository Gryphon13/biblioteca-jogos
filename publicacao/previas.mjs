import {publicPost} from './substack.js';
import {articleBody,prose,plainProse,extraPhotoName,extraSubtitle,shortExcerpt} from './texto.js';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readingCovers} from '../capas.js';
const host='https://www.universogryphon.com.br/';
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const norm=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const description=text=>shortExcerpt(text.replace(/\s+/g,' '),220);
export function entries(works,games,texts,seed=[]){
  const pages=new Map();
  function add(id,title,summary,image,essay=null){
    if(!id||!title||/[/#?]/.test(id))return;
    const route=(essay?'contraponto/ler/':'obra/')+encodeURIComponent(id);
    const slug=norm(essay?title:id).replaceAll(' ','-').slice(0,75).replace(/-+$/,'')||'item';
    const path=(essay?'ensaio/':'obra/')+slug+'-'+Buffer.from(id).toString('base64url').slice(-12)+'/';
    if(pages.has(route))return;
    const cover=/^https:\/\/[^\s]+$/.test(image)?image:/^covers\/[\w.-]+$/.test(image)?host+image:host+'icon-512.png';
    pages.set(route,{route,path,title,summary:description(summary)||title,cover,essay:essay&&{id,body:articleBody(essay),subtitle:essay.subtitle,post:publicPost(essay.substack_url)}});
  }
  for(const w of works)if(w.published)add(w.id,w.title,[w.kind,w.creator,w.description].filter(Boolean).join(' · '),readingCovers(w)[0]);
  // A Biblioteca recupera a arte local por id quando a ficha não tem capa própria.
  const covers=new Map(seed.filter(g=>g.cover).map(g=>[g.id,g.cover]));
  const titles=new Map();
  for(const {data:g} of games){
    if(!g?.title||g.deletedAt)continue;
    const id='game:'+norm(g.title);
    const current=titles.get(id)||{title:g.title};
    if(/^https:\/\/[^\s]+$|^covers\/[\w.-]+$/.test(g.cover))current.cover ||= g.cover;
    current.fallback ||= covers.get(g.id);
    titles.set(id,current);
  }
  for(const [id,g] of titles)add(id,g.title,'Biblioteca de jogos · Universo Gryphon',g.cover||g.fallback);
  for(const a of texts)if(a.status==='published'){
    const d=a.content;
    add(a.id,d.title,d.subtitle||d.transcript||d.original||'Contraponto · Fábio Souza',d.cover,d);
  }
  return [...pages.values()];
}
export function grifoPages(rows){
  return rows.filter(r=>r.published_at).map(r=>{
    const c=r.content,version=Date.parse(r.updated_at);
    if(!/^[a-f0-9-]{36}$/.test(r.id)||!version||!c.items?.length)throw Error('Grifo inválido');
    const path='extra/grifo-'+r.id+'/';
    return {route:'escolhas/'+r.id,path,title:c.headline,summary:description(c.subtitle||c.items[0].line),version,
      cover:host+path+version+'-0.jpg',grifo:c};
  });
}
export function extraPages(rows){
  return rows.filter(r=>r.published_at).map(r=>{
    if(!/^[a-f0-9-]{36}$/.test(r.id)||!r.jpeg?.startsWith('/9j/'))throw Error('Extra inválido');
    const version=Date.parse(r.updated_at);
    const path='extra/'+r.id+'/';
    return {route:'extras/'+r.id,path,title:r.title,summary:description(extraSubtitle(r.body)||plainProse(r.body))||r.title,
      cover:host+path+extraPhotoName(r),extra:r,version};
  });
}
export async function extraPhoto(jpeg){
  const {default:sharp}=await import('sharp');
  return sharp(Buffer.from(jpeg,'base64'),{limitInputPixels:4000000})
    .resize({width:1000,height:1000,fit:'inside',withoutEnlargement:true})
    .jpeg({quality:76,mozjpeg:true}).toBuffer();
}
export function html(p){
  const title=escape(p.title),url=host+p.path;
  const essay=p.essay;
  const policy=p.extra||p.grifo?"style-src 'self'; img-src 'self'; ":essay?"style-src 'self'; connect-src https://yasqxdskeawmpexwwmjj.supabase.co; ":'';
  const open=`<a href="/#${escape(p.route)}">Abrir no Universo Gryphon</a>`;
  const body=p.grifo?`<main class="cp-reader"><header>Grifo nosso</header><h1>${title}</h1>${open}<p>${escape(p.summary)}</p>
    <img src="${p.version}-0.jpg" alt="${escape(p.grifo.albumCover.alt||title)}" width="100%"></main>`:p.extra?`<main class="cp-reader"><header>Grifo Extra · Fábio Souza</header><h1>${title}</h1>
    ${open}<img src="${extraPhotoName(p.extra)}" width="100%" alt="${escape(p.extra.alt||'')}"><article class="cp-page">${prose(p.extra.body)}</article></main>`:essay?`<main class="cp-reader" data-public-article="${escape(essay.id)}">
    <header>Contraponto · Fábio Souza</header><h1>${title}</h1>
    ${essay.subtitle?`<p class="intro">${escape(essay.subtitle)}</p>`:''}
    ${open}<article class="cp-page">${prose(essay.body)}</article>
    <footer>${essay.post?`<a data-substack href="${escape(essay.post)}" target="_blank" rel="noopener noreferrer">Ler no Substack ↗</a>`:''}
    <a data-receive href="https://fabiosouzagyp.substack.com/embed" target="_blank" rel="noopener noreferrer">Receba o próximo ensaio ↗</a></footer>
    ${open}</main>`:
    `<h1>${title}</h1><p>${escape(p.summary)}</p>${open}`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; ${policy}base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · Universo Gryphon</title><link rel="canonical" href="${url}">
<meta property="og:title" content="${title}"><meta property="og:url" content="${url}">
<meta property="og:description" content="${escape(p.summary)}"><meta property="og:image" content="${escape(p.cover)}">
${essay?`<meta property="og:image:alt" content="${title}"><meta name="twitter:image" content="${escape(p.cover)}">`:''}<meta property="og:type" content="article"><meta property="og:site_name" content="Universo Gryphon">
<meta name="twitter:card" content="summary_large_image">${p.extra||p.grifo?`<meta name="ug-version" content="${p.version}"><link rel="stylesheet" href="/publicacao/ensaio.css?v=ios125"><script defer src="/publicacao/abrir.js?v=ios144"></script>`:essay?
  '<link rel="stylesheet" href="/publicacao/ensaio.css?v=ios125"><script defer src="/boot.js?v=ios27"></script><script type="module" src="/publicacao/ensaio.js?v=ios144"></script>':
  '<script defer src="/publicacao/abrir.js?v=ios144"></script>'}
</head><body>${body}</body></html>`;
}
async function build(out){
  const config=await readFile('boot.js','utf8');
  const key=config.match(/publishableKey:"([^"]+)"/)[1];
  async function all(path){
    const list=[];
    for(;;){
      const response=await fetch('https://yasqxdskeawmpexwwmjj.supabase.co/rest/v1/'+path+'&order=id&limit=250&offset='+list.length,{headers:{apikey:key},signal:AbortSignal.timeout(30000)});
      if(!response.ok)throw Error('Falha na consulta pública '+response.status);
      const part=await response.json();
      if(!part.length)return list;
      list.push(...part);
    }
  }
  const data=await Promise.all(['works?published=eq.true&select=id,title,kind,creator,description,cover,reference_cover,editions,published','game_cards?select=data','cp_articles?status=eq.published&select=id,status,content'].map(all));
  if(data.some(x=>!x.length))throw Error('Consulta vazia');
  const pages=entries(...data,JSON.parse(await readFile('data/games.json','utf8')));
  const extras=await all('ug_extra?published_at=not.is.null&select=id,title,body,alt,jpeg,published_at,updated_at');
  pages.push(...extraPages(extras),...grifoPages(await all('ug_grifos?select=id,content,published_at,updated_at')));
  await mkdir(resolve(out,'extra'),{recursive:true});
  if(new Set(pages.map(p=>p.path.toLowerCase())).size!==pages.length)throw Error('Conflito de endereços');
  for(const p of pages){
    const dir=resolve(out,p.path);
    await mkdir(dir,{recursive:true});
    if(p.grifo){
      for(const [i,item] of [p.grifo.albumCover,...p.grifo.items].entries()){
        if(!item.scene.startsWith('data:image/jpeg;base64,/9j/'))throw Error('Foto de grifo inválida');
        await writeFile(resolve(dir,p.version+'-'+i+'.jpg'),await extraPhoto(item.scene.split(',')[1]));
      }
    }
    if(p.extra)await writeFile(resolve(dir,extraPhotoName(p.extra)),await extraPhoto(p.extra.jpeg));
    // O robô do WhatsApp pode usar a capa mesmo sem acesso à loja.
    if(p.essay&&p.cover.startsWith('https://store-images.s-microsoft.com/image/')){
      const res=await fetch(p.cover,{redirect:'error',signal:AbortSignal.timeout(12000)}).catch(()=>null);
      const size=Number(res?.headers.get('content-length'));
      if(res?.ok&&size>0&&size<=2000000&&res.headers.get('content-type')?.startsWith('image/jpeg')){
        const bytes=await res.arrayBuffer().then(b=>Buffer.from(b)).catch(()=>null);
        if(bytes?.length===size&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255){
          await writeFile(resolve(dir,'capa.jpg'),bytes);
          p.cover=host+p.path+'capa.jpg';
        }
      }
    }
    if(p.route.startsWith('contraponto/ler/')&&p.cover===host+'icon-512.png'){
      const id=p.route.split('/').pop();
      const res=await fetch('https://yasqxdskeawmpexwwmjj.supabase.co/rest/v1/cp_images?select=jpeg&position=eq.0&article=eq.'+id,{headers:{apikey:key},signal:AbortSignal.timeout(15000)});
      if(!res.ok)throw Error('Falha ao consultar imagem');
      const img=(await res.json())[0]?.jpeg;
      if(img?.startsWith('/9j/')){
        await writeFile(resolve(dir,'capa.jpg'),Buffer.from(img,'base64'));
        p.cover=host+p.path+'capa.jpg';
      }
    }
    await writeFile(resolve(dir,'index.html'),html(p));
  }
  await writeFile(resolve(out,'previas.json'),JSON.stringify(Object.fromEntries(pages.map(p=>[p.route,p.path]))));
  await writeFile(resolve(out,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+['',...pages.map(p=>p.path)].map(path=>'<url><loc>'+host+path+'</loc></url>').join('\n')+'\n</urlset>\n');
  console.log(pages.length,'prévias públicas');
}
if(import.meta.url===pathToFileURL(process.argv[1]).href)await build(process.argv[2]||'.');
