export const maximum=768*1024;
export const agent='UniversoGryphon/1.0 (+https://www.universogryphon.com.br)';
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
  if(a===192&&(b===168||b===0&&(c===0||c===2)||b===88&&c===99))return false;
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
export async function article(u,signal,imageLimit=0){
  const limit=imageLimit?imageLimit+32768:maximum;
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
      imageLimit?'Accept: image/jpeg, image/png, image/webp':'Accept: text/html, application/xhtml+xml','Accept-Encoding: identity','Connection: close','',''];
    const bytes=new TextEncoder().encode(request.join('\r\n'));
    for(let offset=0;offset<bytes.length;)offset+=await socket.write(bytes.subarray(offset));
    const buffer=new Uint8Array(limit);
    let used=0,start=0,charset='utf-8',mime,length;
    while(used<limit){
      const n=await socket.read(buffer.subarray(used));
      if(!n)break;
      used+=n;
      if(start){if(imageLimit&&used-start>=imageLimit)throw Error();continue}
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
      if(!imageLimit&&[301,302,303,307,308].includes(code))return {location:headers.get('location')};
      const type=headers.get('content-type')||'';
      if(imageLimit){
        mime=type.split(';')[0].trim().toLowerCase();
        length=headers.has('content-length')?Number(headers.get('content-length')):null;
        if(code!==200||!['image/jpeg','image/png','image/webp'].includes(mime)||
          headers.has('transfer-encoding')||!/^identity$/i.test(headers.get('content-encoding')||'identity')||
          length!==null&&(!Number.isSafeInteger(length)||length<1||length>=imageLimit))throw Error();
        continue;
      }
      if(code!==200||!/^(?:text\/html|application\/xhtml\+xml)\b/i.test(type)||
        headers.has('transfer-encoding')||!/^identity$/i.test(headers.get('content-encoding')||'identity'))throw Error();
      if(/charset=["']?(?:iso-8859-1|windows-1252)/i.test(type))charset='windows-1252';
    }
    if(!start)throw Error();
    if(imageLimit){
      if(used<=start||used-start>=imageLimit||length!==null&&length!==used-start)throw Error();
      return {mime,bytes:buffer.subarray(start,used)};
    }
    return {html:new TextDecoder(charset).decode(buffer.subarray(start,used))};
  }finally{
    signal.removeEventListener('abort',close);
    close();
  }
}
