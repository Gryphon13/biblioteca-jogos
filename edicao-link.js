// Só o link inserido pela Central pode ser retirado automaticamente.
import {taggedLink} from './audiencia.js?v=ios144';

const site='https://www.universogryphon.com.br/';
export function essayCaption(c,link){
  if(!/^#contraponto\/ler\/[^/?#]+$/.test(c.section)||!link)return;
  const caption=c.caption.replace('Link na bio.',taggedLink(link,'ig'));
  if(caption.length<=2200)c.caption=caption;
}

export function editionMessage(c,link,post){
  const text=c.whatsapp;
  const address=link?taggedLink(link,'wa'):post;
  for(const url of [site+c.section,site+'?via=wa'+c.section]){
    if(text.split(/\s+/).includes(url))return text.replace(url,address||'').trim();
  }
  return !address||/https?:/.test(text)?text:text+'\n'+address;
}

export function editionText(content,link){
  const c={...content};
  const route=c.grifoId?'#escolhas/'+c.grifoId:c.extraId?'#extras/'+c.extraId:'';
  if(!route||c.section!==route)return c;
  const direct=site+c.section;
  const page=site+'extra/'+(c.grifoId?'grifo-'+c.grifoId:c.extraId)+'/';
  // Nas pautas antigas do Extra, o endereço automático era o último parágrafo.
  const legacy=c.extraId&&[direct,page,taggedLink(direct,'ig'),taggedLink(page,'ig')]
    .find(s=>c.caption.endsWith('\n\n'+s));
  const old=c.editionLink||legacy;
  // Só trocar o endereço inteiro. Outro link escrito pelo autor pode ter o mesmo prefixo.
  const tokens=[...c.caption.matchAll(/\S+/g)];
  const locate=url=>tokens.findLast(m=>m[0]===url)?.index;
  if(old&&locate(old)==null)return c; // O autor retirou ou editou o endereço.
  if(!link){
    if(old){
      const i=locate(old);
      c.caption=c.caption.slice(0,i).replace(/(?:\r?\n\r?\n|^)(?:Veja no site · )?$/,'')+c.caption.slice(i+old.length);
      delete c.editionLink;
    }
    return c;
  }
  const url=taggedLink(link,'ig');
  const previous=old||[url,link,direct,page,taggedLink(page,'ig'),site+'?via=ig'+c.section].find(s=>locate(s)!=null);
  if(previous){
    if(old&&old.startsWith('https://nogrifo.com.br/')&&!url.startsWith('https://nogrifo.com.br/'))return c;
    if(old&&!new URL(old).hash&&new URL(url).hash)return c;
    const i=locate(previous);
    c.caption=c.caption.slice(0,i)+url+c.caption.slice(i+previous.length);
    if(old)c.editionLink=url;
  }else{
    const at=c.caption.search(/(?:\r?\n)+(?:#[^\s#]+\s*)+$/u);
    const end=at<0?c.caption.length:at;
    c.caption=c.caption.slice(0,end)+'\n\nVeja no site · '+url+c.caption.slice(end);
    c.editionLink=url;
  }
  return c;
}

export async function saveEditionLink(app,row,link){
  if(row.status!=='draft')return;
  const content=editionText(row.content,link);
  if(content.caption===row.content.caption)return;
  if(content.caption.length>2200)throw Error('Encurte a legenda para incluir o link do site.');
  if(!await app.ensureSession())throw Error();
  const [updated]=await app.api('/rest/v1/ug_divulgacao?id=eq.'+encodeURIComponent(row.id)+'&status=eq.draft&revision=eq.'+row.revision,
    {method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({content})});
  if(!updated)throw Error();
  return updated;
}

// A publicação também pode ocorrer fora do editor de divulgação.
export async function updateDrafts(app,key,row,visible){
  const rows=await app.api('/rest/v1/ug_divulgacao?select=id,revision,status,content&status=eq.draft&content->>'+key+'=eq.'+encodeURIComponent(row.id));
  const failed=[];
  for(const draft of rows){
    const c=draft.content;
    if(c[key]!==row.id||!c.caption)continue;
    if(visible&&key==='grifoId'&&row.revision!==c.grifoRevision)continue;
    try{await saveEditionLink(app,draft,visible?site+c.section:null)}
    catch{failed.push(c.headline||draft.id)}
  }
  if(failed.length)app.toast('Confira o link na Central · '+failed.join(' · '));
}
