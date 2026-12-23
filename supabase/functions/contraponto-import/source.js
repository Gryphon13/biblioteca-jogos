// O código da mídia distingue maiúsculas e minúsculas, mesmo quando o perfil muda.
export function instagramPost(value){
  let u;
  try{u=new URL(value)}catch{return null}
  if(!/^https?:$/.test(u.protocol)||u.port||u.username||u.password||
      !/^(?:www\.|m\.)?instagram\.com$/.test(u.hostname))return null;
  const m=u.pathname.match(/^\/(?:[a-zA-Z0-9_.]+\/)?(p|reel|tv)\/([a-zA-Z0-9_-]+)\/?$/);
  if(!m)return null;
  return {slug:m[2],url:'https://www.instagram.com/'+m[1]+'/'+m[2]+'/'};
}

export function knownPosts(rows){
  const ids=new Set();
  for(const row of rows){
    ids.add(row.id);
    const post=instagramPost(row.source);
    if(post)ids.add(post.slug);
  }
  return ids;
}

export function editorSource(value,previous){
  if(previous&&/^https:\/\/(?:www\.)?instagram\.com\//.test(previous))return previous;
  return instagramPost(value)?.url??value;
}
