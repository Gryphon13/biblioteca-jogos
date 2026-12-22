import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readingCovers} from '../capas.js';
const host='https://www.universogryphon.com.br/';
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const norm=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function entries(works,games,texts){
  const pages=new Map();
  function add(id,title,summary,image,essay=false){
    if(!id||!title||/[/#?]/.test(id))return;
    const route=(essay?'contraponto/ler/':'obra/')+encodeURIComponent(id);
    const slug=norm(essay?title:id).replaceAll(' ','-').slice(0,75).replace(/-+$/,'')||'item';
    const path=(essay?'ensaio/':'obra/')+slug+'-'+Buffer.from(id).toString('base64url').slice(-12)+'/';
    if(pages.has(route))return;
    const cover=/^https:\/\/[^\s]+$/.test(image)?image:/^covers\/[\w.-]+$/.test(image)?host+image:host+'icon-512.png';
    pages.set(route,{route,path,title,summary:summary.replace(/\s+/g,' ').trim().slice(0,220)||title,cover});
  }
  for(const w of works)if(w.published)add(w.id,w.title,[w.kind,w.creator,w.description].filter(Boolean).join(' · '),readingCovers(w)[0]);
  for(const {data:g} of games)if(g?.title&&!g.deletedAt)add('game:'+norm(g.title),g.title,'Biblioteca de jogos · Universo Gryphon',g.cover);
  for(const a of texts)if(a.status==='published'){
    const d=a.content;
    add(a.id,d.title,d.subtitle||d.transcript||d.original||'Contraponto · Fábio Souza',d.cover,true);
  }
  return [...pages.values()];
}
export function html(p){
  const title=escape(p.title),url=host+p.path;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · Universo Gryphon</title><link rel="canonical" href="${url}">
<meta property="og:title" content="${title}"><meta property="og:url" content="${url}">
<meta property="og:description" content="${escape(p.summary)}"><meta property="og:image" content="${escape(p.cover)}">
<meta property="og:type" content="article"><meta property="og:site_name" content="Universo Gryphon">
<meta name="twitter:card" content="summary_large_image"><script defer src="/publicacao/abrir.js"></script>
</head><body><h1>${title}</h1><p>${escape(p.summary)}</p><a href="/#${escape(p.route)}">Abrir no Universo Gryphon</a></body></html>`;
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
  const pages=entries(...data);
  if(new Set(pages.map(p=>p.path.toLowerCase())).size!==pages.length)throw Error('Conflito de endereços');
  for(const p of pages){
    const dir=resolve(out,p.path);
    await mkdir(dir,{recursive:true});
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
