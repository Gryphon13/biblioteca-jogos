// No Grifo · chave pública do navegador. O destino só vem do catálogo.
const home='https://www.universogryphon.com.br/';
const params=new URLSearchParams(location.search);
const code=document.querySelector('meta[name="ug-code"]')?.content||(location.pathname==='/ir/'?params.get('l')||'':location.pathname.replace(/^\/|\/$/g,'')||'inicio').toLowerCase();
const names={ig:'instagram',wa:'whatsapp',fb:'facebook',yt:'youtube',ss:'substack',qr:'qr'};
const state=document.querySelector('[role=status]'),retry=document.querySelector('button');
function origin(){
  const via=params.get('via');
  if(Object.hasOwn(names,via))return names[via];
  const explicit=params.get('utm_source');
  if(Object.values(names).includes(explicit))return explicit;
  let host;
  try{host=new URL(document.referrer).hostname}catch{return 'direto'}
  for(const item of [...Object.values(names),'google']){
    if(host===item+'.com'||host.endsWith('.'+item+'.com'))return item;
  }
  return host==='youtu.be'?'youtube':host==='google.com.br'||host.endsWith('.google.com.br')?'google':'outros';
}
function unavailable(){state.textContent='Este atalho não existe, está pausado ou a campanha terminou.'}
async function go(){
  if(!/^[a-z0-9-]{1,60}$/.test(code))return unavailable();
  retry.hidden=true;
  const via=origin();
  let measure=navigator.doNotTrack!=='1'&&!navigator.globalPrivacyControl;
  try{if(localStorage.getItem('ug-sem-metricas')==='1')measure=false}catch{measure=false}
  try{
    const res=await fetch('https://yasqxdskeawmpexwwmjj.supabase.co/rest/v1/rpc/ng_go',{
      method:'POST',headers:{apikey:'sb_publishable_uv9mC4MnKO0SMSDt-N6Opg_SgfjOC24','Content-Type':'application/json'},
      body:JSON.stringify({code,via,measure}),signal:AbortSignal.timeout(8500),referrerPolicy:'no-referrer'
    });
    if(!res.ok)throw Error();
    const target=await res.json();
    if(!target||!target.startsWith('#'))return unavailable();
    const dest=new URL(home);
    if(via!=='direto')dest.searchParams.set('utm_source',via);
    if(via==='instagram'&&params.get('via')==='ig')dest.searchParams.set('utm_content','ig-gryphon');
    // Only explicit campaign codes indicate a publisher. Referrers alone do not.
    const tag=params.get('via');
    if(tag==='leitor')dest.searchParams.set('via','leitor');
    else if(tag==='grifo'||Object.hasOwn(names,tag))dest.searchParams.set('via','grifo');
    const group=params.get('g');
    if(tag==='wa'&&/^[a-f0-9]{12}$/.test(group||''))dest.searchParams.set('g',group);
    dest.hash=target;
    location.replace(dest.href);
  }catch{state.textContent='Não foi possível consultar o atalho. Confira a conexão e tente de novo.';retry.hidden=false}
}
retry.onclick=go;
if(document.prerendering)document.addEventListener('prerenderingchange',go,{once:true});else go();
