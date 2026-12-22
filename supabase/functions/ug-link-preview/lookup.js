import {extract} from './metadata.js';

const maximum=768*1024;
const agent='UniversoGryphon/1.0 (+https://www.universogryphon.com.br)';
export function publicURL(raw,base){
  if(typeof raw!=='string'||!raw.trim()||raw.length>1800)throw Error();
  const u=new URL(raw,base);
  if(u.protocol!=='https:'||u.port||u.username||u.password||u.href.length>1800||
    !/^(?:[a-z0-9-]{1,63}\.)+[a-z]{2,63}$/.test(u.hostname)||
    /\.(?:local|localhost|internal|lan|home|onion|invalid|test|arpa)$/.test(u.hostname))throw Error();
  u.hash='';
  return u;
}
export function publicIP(address){
  if(!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(address))return false;
  const [a,b,c,d]=address.split('.').map(Number);
  if(Math.max(a,b,c,d)>255||a===0||a===10||a===127||a>=224)return false;
  if(a===100&&b>=64&&b<=127||a===169&&b===254||a===172&&b>=16&&b<=31)return false;
  if(a===192&&(b===168||b===0||b===88&&c===99))return false;
  if(a===198&&(b===18||b===19||b===51&&c===100)||a===203&&b===0&&c===113)return false;
  return true;
}

async function address(hostname,signal){
  try{
    const answers=await Deno.resolveDns(hostname,'A',{signal});
    return answers.find(publicIP);
  }catch{
    // Some hosted runtimes lack native DNS. Only the hostname leaves here.
    const response=await fetch('https://cloudflare-dns.com/dns-query?type=A&name='+encodeURIComponent(hostname),{
      signal,redirect:'error',headers:{Accept:'application/dns-json'}
    });
    if(!response.ok)throw Error();
    const {Answer=[]}=await response.json();
    return Answer.find(a=>a.type===1&&publicIP(a.data))?.data;
  }
}

// HTTP/1.0 with no compression keeps the input bounded and avoids chunk framing.
// Pin each hop to a public address but verify the certificate against the DNS name.
async function article(u,signal){
  const ip=await address(u.hostname,signal);
  if(!ip||signal.aborted)throw Error();
  let socket=await Deno.connect({hostname:ip,port:443});
  const close=()=>{try{socket.close()}catch{/* already closed */}};
  signal.addEventListener('abort',close,{once:true});
  try{
    signal.throwIfAborted();
    socket=await Deno.startTls(socket,{hostname:u.hostname,alpnProtocols:['http/1.1']});
    signal.throwIfAborted();
    const request=['GET '+u.pathname+u.search+' HTTP/1.0','Host: '+u.hostname,'User-Agent: '+agent,
      'Accept: text/html, application/xhtml+xml','Accept-Encoding: identity','Connection: close','',''];
    const bytes=new TextEncoder().encode(request.join('\r\n'));
    for(let offset=0;offset<bytes.length;)offset+=await socket.write(bytes.subarray(offset));
    const buffer=new Uint8Array(maximum);
    let used=0,start=0,charset='utf-8';
    while(used<maximum){
      const n=await socket.read(buffer.subarray(used));
      if(!n)break;
      used+=n;
      if(start)continue;
      const head=new TextDecoder('windows-1252').decode(buffer.subarray(0,Math.min(used,32768)));
      const end=head.indexOf('\r\n\r\n');
      if(end<0){if(used>=32768)throw Error();continue}
      start=end+4;
      const [status,...lines]=head.slice(0,end).split('\r\n');
      const code=Number(status.split(' ')[1]);
      const headers=new Headers();
      for(const line of lines){
        const i=line.indexOf(':');
        if(i>0)headers.append(line.slice(0,i),line.slice(i+1).trim());
      }
      if([301,302,303,307,308].includes(code))return {location:headers.get('location')};
      const type=headers.get('content-type')||'';
      if(code!==200||!/^(?:text\/html|application\/xhtml\+xml)\b/i.test(type)||
        headers.has('transfer-encoding')||!/^identity$/i.test(headers.get('content-encoding')||'identity'))throw Error();
      if(/charset=["']?(?:iso-8859-1|windows-1252)/i.test(type))charset='windows-1252';
    }
    if(!start)throw Error();
    return {html:new TextDecoder(charset).decode(buffer.subarray(start,used))};
  }finally{
    signal.removeEventListener('abort',close);
    close();
  }
}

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
