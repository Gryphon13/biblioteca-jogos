export function publicPost(value){
  const raw=String(value??'').trim();
  const valuePart=raw.match(/^\[[^\]]*\]\((https:\/\/[^\s]+)\)$/i)?.[1]||raw;
  let u;
  try{u=new URL(valuePart)}catch{return ''}
  if(u.username||u.password)return '';
  // "Copiar link" inclui a referência do compartilhamento e parâmetros UTM.
  return u.origin==='https://fabiosouzagyp.substack.com'&&/^\/p\/[a-z0-9_-]+\/?$/i.test(u.pathname)?
    u.origin+u.pathname.replace(/\/$/,''):'';
}

// A marcação de origem só é aplicada na saída do site.
export function substackTarget(href,placement,essay){
  const post=publicPost(href);
  const subscription=href==='https://fabiosouzagyp.substack.com/embed'||href==='https://fabiosouzagyp.substack.com/subscribe';
  if(!post&&!subscription)return null;
  if(placement==='ensaio'){
    if(!/^[a-zA-Z0-9_-]{1,100}$/.test(essay||''))return null;
  }else if(!subscription||!['inicio','sobre','contraponto'].includes(placement))return null;
  const target=new URL(post||href);
  target.search=new URLSearchParams({utm_source:'universogryphon.com.br',utm_medium:'referral',
    utm_campaign:'contraponto',utm_content:(post?'ler_':'receber_')+(essay||placement)});
  return {url:target.href,action:post?'post':'receive'};
}
