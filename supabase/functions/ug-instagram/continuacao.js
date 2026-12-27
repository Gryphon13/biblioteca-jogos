// A continuação fica inteira no rascunho. Só separamos os blocos para copiar no celular.
export const marker='(continua no primeiro comentário)';
// Só o bloco final de hashtags é móvel. Não confundir títulos, links ou tags no meio do texto.
export function trailingTags(text){
  const value=text?.trimEnd()||'';
  // A pontuação pertence ao texto. Um espaço em “movimento #cinema”
  // não inicia um rodapé. Conserve vírgulas e traços entre as tags.
  const match=value.match(/(?:^\s*|[\r\n][ \t]*|[.!?…)][”’"']*\s+)([#＃][\p{L}\p{M}\p{N}_]+(?:(?:\s+|\s*[,\-–—]\s*)[#＃][\p{L}\p{M}\p{N}_]+)*)$/u);
  return match?{body:value.slice(0,-match[1].length).trimEnd(),tags:match[1].replace(/\s+/gu,' ')}:{body:value,tags:''};
}
export function tagHint(comment){
  return trailingTags(comment).tags?'Coloque as hashtags na legenda, na mesma linha de “'+marker+'”, depois do aviso.':'';
}
export function splitAt(text,limit){
  if(text.length<=limit)return [text,''];
  const head=text.slice(0,limit+1);
  let at=head.lastIndexOf('\n');
  if(at<limit/2)at=Math.max(...['. ','! ','? '].map(mark=>head.lastIndexOf(mark)+1));
  if(at<limit/2)at=head.search(/\s+\S*$/u);
  if(at<1)at=limit-Number(/[\uD800-\uDBFF]/.test(text[limit-1]));
  return [text.slice(0,at).trimEnd(),text.slice(at).trimStart()];
}
export function comments(value){
  const result=[];
  let rest=value?.trim()||'';
  while(rest){
    const [part,tail]=splitAt(rest,2200);
    result.push(part);
    rest=tail;
  }
  return result;
}
export function continuationWarning(c){
  if(c.kind!=='Contraponto')return '';
  if(c.firstComment!=null&&typeof c.firstComment!=='string')return 'Confira o primeiro comentário.';
  if(!c.firstComment?.trim()&&trailingTags(c.caption).body.replace(/[.!?…]+$/u,'').trimEnd().endsWith(marker))
    return 'Preencha o primeiro comentário ou retire a indicação de continuação da legenda.';
  if(c.firstComment?.trim()&&c.delivery==='automatic')return 'Para incluir o primeiro comentário, escolha a publicação pelo iPhone.';
  return '';
}
