function androidSource(ref){
  const apps={
    'com.whatsapp':'whatsapp','com.whatsapp.w4b':'whatsapp',
    'com.instagram.android':'instagram','com.instagram.lite':'instagram',
    'com.facebook.katana':'facebook','com.facebook.lite':'facebook',
    'com.google.android.youtube':'youtube','com.google.android.googlequicksearchbox':'google'
  };
  const id=ref.hostname.toLowerCase();
  return !ref.username&&!ref.password&&!ref.port&&Object.hasOwn(apps,id)?apps[id]:'outros';
}
const target=new URL(document.querySelector('a').href);
for(const [k,v] of new URLSearchParams(location.search)){
  if(['via','g','utm_source','utm_content'].includes(k))target.searchParams.set(k,v);
}
// Repasse só a categoria, nunca o endereço nem o identificador do aplicativo.
if(!target.searchParams.has('utm_source')&&document.referrer){
  try{
    const ref=new URL(document.referrer);
    if(ref.protocol==='android-app:')target.searchParams.set('utm_source',androidSource(ref));
    else if(target.hash.startsWith('#extras/')){
      const host=ref.hostname;
      const channels={instagram:['instagram.com'],whatsapp:['whatsapp.com','wa.me'],google:['google.com','google.com.br'],
        facebook:['facebook.com','fb.com'],youtube:['youtube.com','youtu.be'],substack:['substack.com'],
        busca:['bing.com','duckduckgo.com','search.yahoo.com']};
      const channel=Object.keys(channels).find(key=>channels[key].some(d=>host===d||host.endsWith('.'+d)));
      if(channel)target.searchParams.set('utm_source',channel);
      else if(host!==location.hostname)target.searchParams.set('utm_source','outros');
    }
  }catch{}
}
location.replace(target.href);
