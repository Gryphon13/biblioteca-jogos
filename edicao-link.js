// Só o link inserido pela Central pode ser retirado automaticamente.
import {taggedLink} from './audiencia.js?v=ug167';

const site='https://www.universogryphon.com.br/';
// O aviso acompanha a pauta durante a sessão, sem armazenar legendas ou erros de rede.
const issues=new Map();
export const editionIssue=id=>issues.get(id)||'';
export const clearEditionIssue=id=>issues.delete(id);
export const dateGuard=row=>row.updated_at?'&updated_at=eq.'+encodeURIComponent(row.updated_at):'';
const tooLong='Encurte a legenda para incluir o link do site sem ultrapassar 2.200 caracteres.';
export const conflict='Esta pauta mudou em outra aba. Copie o que escreveu antes de reabrir.';
function variants(addresses){
  return [...new Set(addresses.flatMap(url=>{
    const parsed=new URL(url);
    if(parsed.pathname!=='/')parsed.pathname=parsed.pathname.endsWith('/')?parsed.pathname.slice(0,-1):parsed.pathname+'/';
    else if(parsed.hash)parsed.hash=parsed.hash.endsWith('/')?parsed.hash.slice(0,-1):parsed.hash+'/';
    return [url,parsed.href].flatMap(s=>[s,s.replace(/^https:\/\/www\./,'https://'),s.replace(/^https:\/\//,''),s.replace(/^https:\/\/www\./,'')]);
  }))];
}
function locate(text,url){
  // Pontuação externa pode delimitar um endereço. Não trocar o prefixo de outro.
  const tokens=[...text.matchAll(/\S+/g)];
  for(let i=tokens.length-1;i>=0;i--){
    const m=tokens[i],part=m[0].replace(/^[([{"'“‘«]+/u,'');
    if(part.startsWith(url)&&/^[)\]}"'”’».,;:!?…]*$/u.test(part.slice(url.length)))
      return m.index+m[0].length-part.length;
  }
}
// Uma colagem pode substituir o endereço por outro idêntico em um só evento.
export function touchesEditionLink(field,url,inputType=''){
  if(!url||inputType.startsWith('history')||field.selectionStart===field.selectionEnd)return false;
  const i=locate(field.value,url);
  return i!=null&&field.selectionStart<i+url.length&&field.selectionEnd>i;
}
export function hasSingleEditionLink(text,url){
  const i=url?locate(text,url):undefined;
  return i!=null&&locate(text.slice(0,i),url)==null;
}
export function essayCaption(c,link){
  if(!/^#contraponto\/ler\/[^/?#]+$/.test(c.section)||!link)return;
  if(c.firstComment)return;
  const url=taggedLink(link,'ig');
  // Nunca substituir “Link na bio.” se a frase fizer parte do próprio ensaio.
  const caption=c.firstComment==null?c.caption.replace('Link na bio.',url):
    c.caption.includes(url)?c.caption:c.caption+'\n\n'+url;
  if(caption.length<=2200)c.caption=caption;
}

// Só substitua o endereço equivalente deste ensaio. A mensagem pode ter sido
// editada à mão, inclusive para retirar o link ou indicar outra publicação.
export function essayWhatsApp(c,preview){
  const text=c.whatsapp;
  if(c.kind!=='Contraponto'||!/^#contraponto\/ler\/[\w-]+$/.test(c.section))return text;
  const addresses=[site+c.section];
  if(preview?.page)addresses.push(preview.page);
  if(preview?.temporary)addresses.push(preview.temporary);
  if(preview?.url?.startsWith('https://nogrifo.com.br/'))addresses.push(preview.url);
  const urls=variants(addresses.flatMap(u=>[u,taggedLink(u,'wa'),taggedLink(u,'ig')]));
  const replacement=preview?.url&&taggedLink(preview.url,'wa');
  let pending=false;
  const result=text.replace(/\S+/g,token=>{
    // Exigir o par completo para não cortar um endereço que termine em "_".
    const left=token.match(/^[([{"'“‘«]*([*_<]+)/u)?.[1]||'';
    const right=[...left].reverse().join('').replaceAll('<','>');
    for(const url of urls){
      const start=locate(token,left+url+right);
      if(start==null)continue;
      if(!replacement){pending=true;return token}
      const at=start+left.length;
      return token.slice(0,at)+replacement+token.slice(at+url.length);
    }
    return token;
  });
  return pending?null:result;
}
export function editionMessage(c,link,post){
  const text=c.whatsapp;
  const address=link?taggedLink(link,'wa'):post;
  if(!address)return text;
  for(const url of variants([site+c.section,site+'?via=wa'+c.section])){
    const at=locate(text,url);
    if(at!=null)return link?text.slice(0,at)+address+text.slice(at+url.length):text;
  }
  const aliases=[address];
  if(link)aliases.push(link,taggedLink(link,'ig'),site+'?via=ig'+c.section);
  if(c.grifoId||c.extraId){
    const page=site+'extra/'+(c.grifoId?'grifo-'+c.grifoId:c.extraId)+'/';
    aliases.push(page,taggedLink(page,'ig'),taggedLink(page,'wa'));
  }
  return /https?:/.test(text)||variants(aliases).some(u=>locate(text,u)!=null)?text:text+'\n'+address;
}

export function editionText(content,link){
  const c={...content};
  const route=c.grifoId?'#escolhas/'+c.grifoId:c.extraId?'#extras/'+c.extraId:'';
  if(!route||c.section!==route)return c;
  const direct=site+c.section;
  const page=site+'extra/'+(c.grifoId?'grifo-'+c.grifoId:c.extraId)+'/';
  // Sem uma marca explícita da Central, até o último parágrafo pertence ao autor.
  const old=c.editionLink;
  // Só trocar o endereço inteiro. Outro link escrito pelo autor pode ter o mesmo prefixo.
  const find=url=>locate(c.caption,url);
  const tracked=old||c.manualEditionLink;
  if(tracked&&find(tracked)==null)return c; // O autor retirou ou editou o endereço.
  if(!link){
    if(old){
      const i=find(old);
      // Se o autor incorporou o endereço numa frase, mantenha a frase intacta.
      const left=c.caption.slice(0,i),right=c.caption.slice(i+old.length);
      const paragraph=/(?:\r?\n\r?\n|^)(?:Veja no site · )?$/;
      const standalone=!right||/^\r?\n\r?\n/.test(right)||/^\r?\n(?:#[^\s#]+\s*)+$/u.test(right);
      if(!paragraph.test(left)||!standalone||locate(left,old)!=null)return c;
      c.caption=left.replace(paragraph,'')+right;
      delete c.editionLink;
    }
    return c;
  }
  const url=taggedLink(link,'ig');
  const previous=tracked||variants([url,link,direct,page,taggedLink(page,'ig'),site+'?via=ig'+c.section]).find(s=>find(s)!=null);
  if(previous){
    const i=find(previous);
    if(!old&&/(?:^|\n)[ \t]*$/.test(c.caption.slice(0,i))&&/^[ \t]*(?:\r?\n|$)/.test(c.caption.slice(i+previous.length))){
      c.manualEditionLink=previous;
      return c;
    }
    if(/^(?:https:\/\/)?nogrifo\.com\.br\//.test(previous)&&!url.startsWith('https://nogrifo.com.br/'))return c;
    if(!previous.includes('#')&&new URL(url).hash)return c;
    c.caption=c.caption.slice(0,i)+url+c.caption.slice(i+previous.length);
    if(old)c.editionLink=url;
    else c.manualEditionLink=url; // Reconhecer o atalho ao reabrir, sem removê-lo ao despublicar.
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
  issues.delete(row.id);
  const content=editionText(row.content,link);
  if(content.caption===row.content.caption&&content.manualEditionLink===row.content.manualEditionLink)return;
  try{
    if(content.caption.length>2200)throw Error(tooLong);
    if(!await app.ensureSession())throw Error();
    const [updated]=await app.api('/rest/v1/ug_divulgacao?id=eq.'+encodeURIComponent(row.id)+'&status=eq.draft&revision=eq.'+row.revision+dateGuard(row),
      {method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({content})});
    if(!updated)throw Error(conflict);
    return updated;
  }catch(err){
    const note=[tooLong,conflict].includes(err?.message)?err.message:'Não consegui salvar o link. Confira a conexão e reabra a pauta.';
    issues.set(row.id,note);
    throw Error(note);
  }
}

// A publicação também pode ocorrer fora do editor de divulgação.
export async function updateDrafts(app,key,row,visible){
  const rows=await app.api('/rest/v1/ug_divulgacao?select=id,revision,status,updated_at,content&status=eq.draft&content->>'+key+'=eq.'+encodeURIComponent(row.id));
  const failed=[];
  for(const draft of rows){
    const c=draft.content;
    if(c[key]!==row.id||!c.caption)continue;
    if(visible&&key==='grifoId'&&row.revision!==c.grifoRevision)continue;
    try{await saveEditionLink(app,draft,visible?site+c.section:null)}
    catch(err){failed.push((c.headline||draft.id)+' · '+err.message)}
  }
  if(failed.length)app.toast('Confira o link na Central · '+failed.join(' · '));
}
