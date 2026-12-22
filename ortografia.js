// Consulta local das raízes e flexões do VERO. Sem transferir o texto do editor.
const clean=w=>w.toLowerCase().normalize('NFC');
export function dictionary(dic,aff){
  const roots=new Map(),suffix=new Map(),prefix=new Map(),cache=new Map();
  for(const line of dic.split(/\r?\n/)){
    const [w,flags='']=line.split('/');
    if(!w||flags.includes('ý'))continue;
    roots.set(clean(w),flags);
  }
  for(const line of aff.split(/\r?\n/)){
    if(!/^[PS]FX /.test(line))continue;
    const [op,flag,strip,add,test]=line.trim().split(/\s+/);
    if(!test)continue;
    const map=op==='SFX'?suffix:prefix,k=add.split('/')[0].replace(/^0$/,'');
    if(!map.has(k))map.set(k,[]);
    map.get(k).push([flag,strip==='0'?'':strip,new RegExp(op==='SFX'?test+'$':'^'+test)]);
  }
  function compound(root,flag){
    for(let i=1;i<Math.min(root.length,7);i++){
      const matches=prefix.get(root.slice(0,i));
      if(matches)for(const [f,r,test] of matches){
        const stem=r+root.slice(i),flags=roots.get(stem);
        if(flags?.includes(flag)&&flags.includes(f)&&test.test(stem))return true;
      }
    }
    return false;
  }
  function valid(w){
    if(roots.has(w))return true;
    if(cache.has(w))return cache.get(w);
    if(cache.size>20000)cache.clear();
    for(let i=w.length;i>=0;i--){
      const ending=suffix.get(w.slice(i));
      if(ending)for(const [f,r,test] of ending){
        const root=w.slice(0,i)+r;
        if((roots.get(root)?.includes(f)||compound(root,f))&&test.test(root)){cache.set(w,true);return true}
      }
      const start=prefix.get(w.slice(0,i));
      if(start)for(const [f,r,test] of start){
        const root=r+w.slice(i);
        if(roots.get(root)?.includes(f)&&test.test(root)){cache.set(w,true);return true}
      }
    }
    cache.set(w,false);return false;
  }
  function suggest(word){
    const w=clean(word),out=new Set();
    function check(t){if(t!==w&&valid(t))out.add(word[0]===word[0].toUpperCase()?t[0].toUpperCase()+t.slice(1):t)}
    for(const [a,b] of [['s','c'],['c','s'],['ç','ss'],['ss','ç'],['s','z'],['z','s'],['x','ch'],['ch','x'],['g','j'],['j','g'],['s','ss']]){
      for(let i=w.indexOf(a);i>=0;i=w.indexOf(a,i+1))check(w.slice(0,i)+b+w.slice(i+a.length));
    }
    for(let i=0;i<=w.length&&out.size<5;i++){
      const left=w.slice(0,i),right=w.slice(i+1);
      if(i<w.length)check(left+right);
      if(right)check(left+right[0]+w[i]+right.slice(1));
      for(const c of 'áàãâéêíóõôúçaeiosrtunmdplcvbgfhjqxzkwy'){
        check(left+c+right);check(left+c+w.slice(i));
      }
    }
    return [...out].slice(0,4);
  }
  return text=>{
    const errors=[],seen=new Set();
    const known=new Map([['deçadas','décadas'],['supreende','surpreende'],['inflluências','influências'],['odisséia','odisseia']]);
    for(const hit of text.matchAll(/(?<![\p{L}])(?:à todos|The Legenda of)(?![\p{L}])/giu)){
      const fix=hit[0].toLowerCase()==='à todos'?(hit[0][0]==='À'?'A todos':'a todos'):'The Legend of';
      errors.push({word:hit[0],index:hit.index,options:[fix]});
      if(errors.length===8)return errors;
    }
    for(const {0:word,index} of text.matchAll(/https?:\/\/\S+|[\w.+-]+@\S+|[\p{L}\p{N}_]+/gu)){
      const correction=known.get(clean(word));
      if(correction&&!seen.has(word)){
        seen.add(word);
        errors.push({word,index,options:[word[0]===word[0].toUpperCase()?correction[0].toUpperCase()+correction.slice(1):correction]});
        if(errors.length===8)break;
        continue;
      }
      if(!/^\p{L}{3,32}$/u.test(word)||word===word.toUpperCase()||seen.has(word)||valid(clean(word)))continue;
      seen.add(word);errors.push({word,index,options:suggest(word)});
      if(errors.length===8)break;
    }
    return errors;
  };
}
if(typeof self!=='undefined'&&typeof document==='undefined'){
  let review;
  async function open(ext){
    const r=await fetch('./vendor/vero/pt.'+ext+'.gz?v=128',{cache:'force-cache'});
    if(!r.ok)throw Error();
    const data=await r.arrayBuffer();
    if(new Uint8Array(data)[0]!==31)return new TextDecoder().decode(data);
    return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  }
  self.onmessage=async({data:{id,value}})=>{
    try{
      review??=Promise.all(['dic','aff'].map(open)).then(([d,a])=>dictionary(d,a));
      self.postMessage({id,errors:(await review)(value)});
    }catch{review=null;self.postMessage({id,failed:true})}
  };
}
