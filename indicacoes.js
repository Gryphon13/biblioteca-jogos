export function editorialURL(raw){
  const u=new URL(raw.trim());
  if(u.protocol!=='https:'||u.username||u.password||!u.hostname.includes('.')||u.href.length>1800)throw Error();
  const site=u.hostname.replace(/^(www\.|m\.|music\.)/,'');
  if(['youtu.be','youtube.com','youtube-nocookie.com'].includes(site)){
    const id=site==='youtu.be'?u.pathname.slice(1).split('/')[0]:u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]+)/)?.[1];
    if(!/^[\w-]{11}$/.test(id||''))throw Error();
    return {url:'https://www.youtube.com/watch?v='+id,image:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg',youtube:true};
  }
  for(const name of [...u.searchParams.keys()])if(/^(utm_|fbclid$|gclid$|igsh$|mc_eid$|mc_cid$)/i.test(name))u.searchParams.delete(name);
  return {url:u.href,site};
}

export function videoOrder(links){
  return links.filter(x=>x.video&&x.slot).sort((a,b)=>
    (Date.parse(b.featured_at)||0)-(Date.parse(a.featured_at)||0)||a.slot-b.slot).slice(0,4);
}

export function mergeLinks(items,links){
  const existing=new Set(items.map(x=>x.url));
  return [...links.filter(x=>!existing.has(x.url)),...items];
}
