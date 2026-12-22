// Only plain metadata is returned. Never render or evaluate the publisher's HTML.
const entities={amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' ',ndash:'–',mdash:'—',hellip:'…',lsquo:'‘',rsquo:'’',ldquo:'“',rdquo:'”'};
function clean(value,limit){
  if(typeof value!=='string')return '';
  const text=value.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi,(all,key)=>{
    if(key[0]!=='#')return Object.hasOwn(entities,key)?entities[key]:all;
    const n=Number(key.slice(1).replace(/^x/i,'0x'));
    return n>0&&n<=0x10ffff?String.fromCodePoint(n):'';
  }).replace(/[\s\u0000-\u001f]+/g,' ').trim();
  return text.length<=limit?text:'';
}
function day(value){
  const d=typeof value==='string'&&value.match(/^(\d{4}-\d\d-\d\d)(?:[ T]|$)/)?.[1];
  return d&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d)?d:'';
}
function structured(html){
  for(const [_,body] of html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script\s*>/gi)){
    try{
      const nodes=[JSON.parse(body)].flat().flatMap(n=>n?.['@graph']||n);
      const row=nodes.find(n=>[n?.['@type']].flat().some(t=>/(?:^|\/)(?:\w*Article|BlogPosting|VideoObject|NewsPosting)$/i.test(t)));
      if(row)return row;
    }catch{/* Other metadata may still be complete. */}
  }
  return {};
}
export function extract(html,base,video=false){
  const row=structured(html);
  const source=html.replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,'');
  const meta=new Map();
  for(const [tag] of source.matchAll(/<meta\s+[^>]{1,8192}>/gi)){
    const attrs=new Map();
    for(const [,name,a,b,c] of tag.matchAll(/\s([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g))
      attrs.set(name.toLowerCase(),a??b??c);
    const key=(attrs.get('property')||attrs.get('name')||attrs.get('itemprop'))?.toLowerCase();
    if(key&&attrs.get('content')&&!meta.has(key))meta.set(key,attrs.get('content'));
  }
  const first=(...keys)=>keys.map(k=>meta.get(k)).find(Boolean);
  const name=obj=>typeof obj==='string'?obj:obj?.name;
  const author=name([row.author].flat()[0])||first('author');
  const publisher=first('og:site_name','application-name')||name(row.publisher);
  const yt=base.hostname==='www.youtube.com';
  const embedded=key=>yt&&html.match(new RegExp('"'+key+'"\\s*:\\s*"([^"]{1,240})"'))?.[1];
  const title=clean(first('og:title','twitter:title')||row.headline||row.name||first('title')||source.match(/<title\b[^>]*>([^<]*)<\/title>/i)?.[1],500);
  const by=clean(video?(author||embedded('ownerChannelName')||publisher):publisher,200);
  const date=[first('article:published_time','datepublished','publishdate','pubdate','date'),row.datePublished,
    row.uploadDate,first('uploaddate'),embedded('publishDate'),embedded('uploadDate'),source.match(/<time\b[^>]*\bdatetime=["']([^"']+)/i)?.[1]].map(day).find(Boolean);
  const section=clean(first('article:section','genre')||[row.articleSection].flat()[0]||row.genre,100);
  const image=[row.image||row.thumbnailUrl].flat()[0];
  const src=clean(first('og:image:secure_url','og:image','twitter:image')||image?.url||image,1800);
  return {title,source:by,date,section,image:src||undefined};
}
