// The browser keeps a timestamp per tab. Only category names reach the counters.
const pages={
  inicio:'Início e notícias',analises:'Vídeos',favoritos:'Favoritos',lancamentos:'Agenda',ofertas:'Ofertas',
  games:'Jogos independentes',biblioteca:'Biblioteca de jogos',colecoes:'LPs',livros:'Leituras',mesa:'Jogos de mesa',
  sobre:'Sobre',escolhas:'Escolhas do Gryphon',indica:'Gryphon indica',comunidade:'Comunidade',contraponto:'Contraponto'
};
const sources={instagram:'Instagram',whatsapp:'WhatsApp',facebook:'Facebook',youtube:'YouTube',
  substack:'Substack',google:'Google',busca:'Outras buscas','no-dawn':'Divulgação de No Dawn',
  direto:'Direto ou sem origem',outros:'Outros sites',app:'Tela de início'};
const key='ug-ultima-visita',optout='ug-sem-metricas';
const protectedBrowser=()=>navigator.doNotTrack==='1'||navigator.globalPrivacyControl===true;
const disabled=()=>{try{return protectedBrowser()||localStorage.getItem(optout)==='1'}catch{return true}};
export function sourceOf(search,referrer,standalone){
  const src=new URLSearchParams(search).get('utm_source')?.toLowerCase();
  if(Object.hasOwn(sources,src))return src;
  if(standalone)return 'app';
  if(!referrer)return 'direto';
  let host;
  try{host=new URL(referrer).hostname}catch{return 'direto'}
  const match=domain=>host===domain||host.endsWith('.'+domain);
  if(!host||host===location.hostname)return 'direto';
  if(match('instagram.com'))return 'instagram';
  if(match('facebook.com')||match('fb.com'))return 'facebook';
  if(match('whatsapp.com')||match('wa.me'))return 'whatsapp';
  if(match('youtube.com')||match('youtu.be'))return 'youtube';
  if(match('substack.com'))return 'substack';
  if(match('nodawntcg.com'))return 'no-dawn';
  if(match('google.com')||match('google.com.br'))return 'google';
  if(match('bing.com')||match('duckduckgo.com')||match('search.yahoo.com'))return 'busca';
  return 'outros';
}
export function pageOf(hash){
  if(hash===''||hash==='#')return 'inicio';
  const id=hash.slice(1);
  if(id==='games-biblioteca')return 'biblioteca';
  if(/^contraponto\/(ensaios|trilhas|salvos|autor|ler\/[\w-]+)$/.test(id))return 'contraponto';
  return Object.hasOwn(pages,id)?id:null;
}
export function startVisits({api,owner}){
  if(location.origin!=='https://gryphon13.github.io'||location.pathname!=='/biblioteca-jogos/')return;
  let lastHash, lastTime=0, arrival=true;
  function count(){
    if(document.visibilityState!=='visible'||disabled()||owner())return;
    const hash=location.hash,section_key=pageOf(hash);
    if(hash===lastHash)return;
    lastHash=hash;
    if(!section_key)return;
    const now=Date.now();
    try{lastTime=Number(sessionStorage.getItem(key))||lastTime}catch{}
    const first=!lastTime||now-lastTime>=1800000||now<lastTime;
    const first_source=first?sourceOf(arrival?location.search:'',arrival?document.referrer:'',
      navigator.standalone||matchMedia('(display-mode: standalone)').matches):null;
    lastTime=now;arrival=false;
    try{sessionStorage.setItem(key,String(now))}catch{}
    api('/rest/v1/rpc/ug_count',{method:'POST',access:false,keepalive:true,referrerPolicy:'no-referrer',
      body:JSON.stringify({section_key,first_source})}).catch(()=>{});
  }
  window.addEventListener('hashchange',count);
  document.addEventListener('visibilitychange',count);
  count();
}
export function privacyControl(input){
  input.checked=disabled();
  input.disabled=protectedBrowser();
  input.onchange=()=>{
    try{localStorage.setItem(optout,input.checked?'1':'0')}catch{input.checked=disabled()}
  };
}
const fmt=n=>n.toLocaleString('pt-BR');
function country(code){
  if(code==='??'||!/^[A-Z]{2}$/.test(code))return 'Não informado';
  try{return new Intl.DisplayNames('pt-BR',{type:'region'}).of(code)}catch{return code}
}
function render(rows){
  const list=m=>rows.filter(r=>r.metric===m);
  const sum=m=>list(m).reduce((n,r)=>n+Number(r.hits),0);
  const visits=sum('origin'),views=sum('page');
  const top=(m,title,labels,total)=>{
    const items=list(m);
    if(!items.length||m==='country'&&items.every(i=>i.bucket==='??'))return '';
    return `<section><h3>${title}</h3>${items.map(({bucket,hits})=>{
      const percentage=Number(hits)*100/total;
      const name=m==='country'?country(bucket):labels[bucket]||'Outros';
      return `<div class="aud-row"><span>${name}</span><b>${fmt(Number(hits))}</b><small>${fmt(Math.round(percentage))}%</small>
        <div><i style="width:${percentage}%"></i></div></div>`;
    }).join('')}</section>`;
  };
  return `<div class="aud-totals"><div><b>${fmt(visits)}</b>Visitas</div><div><b>${fmt(views)}</b>Páginas vistas</div></div>
    ${views?`<div class="aud-columns">${top('page','Seções por visualizações',pages,views)}
    ${top('origin','Origem das visitas',sources,visits)}${top('country','País das visitas',null,visits)}</div>`:'<p>Sem acessos registrados neste período.</p>'}
    <small>Uma visita começa na primeira página da aba ou após 30 minutos sem abrir outra seção. A mesma pessoa pode fazer várias visitas. Os dias seguem o horário de Brasília. Sua navegação com a conta de curadoria fica de fora.</small>`;
}
export function bindAudience(box,app){
  const period=box.querySelector('select'),result=box.querySelector('[role=status]');
  let request=0;
  async function load(){
    const current=++request;
    result.textContent='Consultando acessos…';
    try{
      if(!await app.ensureSession()||!app.owner())throw Error();
      const data=await app.api('/rest/v1/rpc/ug_report',{method:'POST',body:JSON.stringify({days:Number(period.value)})});
      if(current===request&&box.isConnected&&app.owner())result.innerHTML=render(data);
    }catch{if(current===request)result.textContent='Não foi possível consultar os acessos. Confira sua conta e tente atualizar.'}
  }
  box.ontoggle=()=>{if(box.open)load()};
  box.querySelectorAll('input[readonly]').forEach(input=>input.onclick=()=>input.select());
  period.onchange=load;
  box.querySelector('button').onclick=load;
}
export const audiencePanel=`<details id="ug-audience"><summary>Acessos ao site</summary>
  <div class="ug-actions"><select aria-label="Período dos acessos"><option value="1">Hoje</option>
    <option value="7" selected>Últimos 7 dias</option><option value="30">Últimos 30 dias</option><option value="90">Últimos 90 dias</option></select>
    <button type="button" class="tool">Atualizar</button></div>
  <div role="status"></div>
  <details><summary>Links para divulgar</summary><p>Copie cada link no canal indicado para reconhecer a origem da visita mesmo quando o aplicativo não a informa.</p>
    ${['instagram','whatsapp','facebook','no-dawn','substack','youtube'].map(id=>`<label>${sources[id]}<input readonly value="https://gryphon13.github.io/biblioteca-jogos/?utm_source=${id}${id==='no-dawn'?'#games':''}"></label>`).join('')}
  </details>
</details>`;
