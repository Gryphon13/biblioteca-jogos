const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[c]);
export function articleBody(d){
  if(d.expanded)return d.expanded;
  const marker=/\(continua no primeiro coment[aá]rio\)/i;
  if(d.extra?.trim()&&marker.test(d.original)){
    return [d.transcript,d.original.replace(marker,()=>d.extra)].filter(Boolean).join('\n\n');
  }
  return [d.transcript,d.original,d.extra].filter(Boolean).join('\n\n');
}
export function prose(text=''){
  return text.split(/\n+/).filter(line=>line.trim()).map(line=>{
    const match=/^(#{1,5}|>) (.+)/.exec(line);
    const tag=match?(match[1]==='>'?'blockquote':'h3'):'p';
    const html=esc(match?match[2]:line).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/\*([^*]+)\*/g,'<em>$1</em>');
    return `<${tag}>${html}</${tag}>`;
  }).join('');
}

export function plainProse(text=''){
  return text.replace(/^(?:#{1,5}|>) +/gm,'').replace(/\*\*([^*]+)\*\*/g,'$1').replace(/\*([^*]+)\*/g,'$1').trim();
}

export const extraSubtitle=body=>plainProse(body).split(/\r?\n/,1)[0].trim();
export const extraPhotoName=row=>'capa-'+Date.parse(row.updated_at)+'.jpg';

export function shortExcerpt(text='',limit=200){
  const clean=String(text??'').trim();
  if(clean.length<=limit)return clean;
  const start=clean.slice(0,limit);
  const end=start.search(/\s+\S*$/);
  return (end>0?start.slice(0,end):'')+'…';
}
