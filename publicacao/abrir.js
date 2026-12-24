const target=new URL(document.querySelector('a').href);
for(const [k,v] of new URLSearchParams(location.search)){
  if(['via','g','utm_source','utm_content'].includes(k))target.searchParams.set(k,v);
}
// Preserve só a categoria do site de origem na passagem pela prévia do Extra.
if(target.hash.startsWith('#extras/')&&!target.searchParams.has('utm_source')&&document.referrer){
  try{
    const host=new URL(document.referrer).hostname;
    const channels={instagram:['instagram.com'],whatsapp:['whatsapp.com','wa.me'],google:['google.com','google.com.br'],
      facebook:['facebook.com','fb.com'],youtube:['youtube.com','youtu.be'],substack:['substack.com'],
      busca:['bing.com','duckduckgo.com','search.yahoo.com']};
    const channel=Object.keys(channels).find(key=>channels[key].some(d=>host===d||host.endsWith('.'+d)));
    if(channel)target.searchParams.set('utm_source',channel);
    else if(host!==location.hostname)target.searchParams.set('utm_source','outros');
  }catch{}
}
location.replace(target.href);
