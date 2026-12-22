import {extract} from './metadata.js';

import {publicURL,article,agent,maximum} from './public-http.js';
export {publicURL,publicIP} from './public-http.js';

// Fixed provider URLs only. No account headers or cookies go to a publisher.
async function provider(url,signal,limit){
  const response=await fetch(url,{redirect:'error',signal,headers:{'User-Agent':agent}});
  if(!response.ok||!response.body)throw Error();
  const decoder=new TextDecoder();
  let text='';
  for await(const chunk of response.body){
    text+=decoder.decode(chunk,{stream:true});
    if(text.length>=limit)break;
  }
  return text.slice(0,limit);
}
async function media(u,signal,youtube){
  const endpoint=youtube?'https://www.youtube.com/oembed':'https://vimeo.com/api/oembed.json';
  const [info,page]=await Promise.all([
    provider(endpoint+'?format=json&url='+encodeURIComponent(u.href),signal,32768).then(JSON.parse).catch(()=>({})),
    youtube?provider(u.href,AbortSignal.any([signal,AbortSignal.timeout(5000)]),2*maximum).then(html=>extract(html,u,true)).catch(()=>({})):{}
  ]);
  const title=info.title||page.title;
  if(!title||/^(?:- )?(YouTube|Before you continue to YouTube|Sign in)$/i.test(title))throw Error();
  return {title,source:info.author_name||page.source,date:page.date||info.upload_date?.slice(0,10),
    image:info.thumbnail_url,section:page.section};
}
export async function lookup(raw,video,signal){
  let u=publicURL(raw);
  const youtube=u.hostname==='www.youtube.com'&&u.pathname==='/watch'&&/^[\w-]{11}$/.test(u.searchParams.get('v')||'');
  if(youtube)u=new URL('https://www.youtube.com/watch?v='+u.searchParams.get('v'));
  let data;
  if(video&&(youtube||u.hostname==='vimeo.com'))data=await media(u,signal,youtube);
  else for(let i=0;i<4;i++){
    const {location,html}=await article(u,signal);
    if(location){u=publicURL(location,u);continue}
    if(!html)throw Error();
    data=extract(html,u,video);break;
  }
  if(!data)throw Error();
  try{data.image=publicURL(data.image,u).href}catch{delete data.image}
  return data;
}
