import {smartLink,cardTools} from './cartoes.js?v=ios147';
import {canGroup,groupPicker,groupLink} from './grupos.js?v=ios137';
import {trackShare,taggedLink} from './audiencia.js?v=ug156';
// Derive links from public routes only. Never copy the browser URL or session.
const site='https://www.universogryphon.com.br/#';
const paths=new Map(Object.entries({
  games:'nodawn','games-biblioteca':'jogos',colecoes:'lps',mesa:'mesa',livros:'livros',
  escolhas:'arquivo',indica:'indica',contato:'contato',contraponto:'contraponto',
  inicio:'noticias',analises:'videos',lancamentos:'agenda','lancamentos/radar':'radar',
  ofertas:'ofertas','ofertas/psn':'psn','ofertas/steam':'steam','ofertas/xbox':'xbox',
  'ofertas/nintendo':'nintendo','ofertas/humble':'humble'
}));
let previews={};
const originalRoute=new Map();
let refreshing;
function refreshPreviews(){
  if(refreshing)return refreshing;
  refreshing=fetch('/previas.json',{cache:'no-cache',signal:AbortSignal.timeout(2500)}).then(r=>r.ok?r.json():null).then(index=>{
    if(!index||typeof index!=='object')return;
    previews=index;
    for(const [route,path] of Object.entries(index))originalRoute.set(site.slice(0,-1)+path,'#'+route);
    for(const b of document.querySelectorAll('[data-public-url]')){
      if(b.dataset.shareKind==='extra')continue;
      if(b.dataset.publicUrl.startsWith(site)){b.dataset.originalHash=b.dataset.publicUrl.slice(site.length-1);b.dataset.publicUrl=pageURL(b.dataset.publicUrl.slice(site.length))||b.dataset.publicUrl;}
    }
  }).catch(()=>{}).finally(()=>{refreshing=null});
  return refreshing;
}
if(typeof window!=='undefined'&&typeof document!=='undefined'&&document.querySelector?.('meta[property="og:url"]'))refreshPreviews();
export function pageURL(page){
  if(Object.hasOwn(previews,page)&&/^(obra|ensaio|extra)\/[\p{L}\p{N}_-]+\/$/u.test(previews[page]))return site.slice(0,-1)+previews[page];
  if(paths.has(page))return 'https://nogrifo.com.br/'+paths.get(page);
  if(/^(sobre|comunidade|contraponto\/(trilhas|autor)|(?:obra|escolhas|extras|contraponto\/ler)\/[^/?#]+)$/.test(page))return site+page;
  return '';
}
// A Central pode ter ficado aberta desde antes da publicação do ensaio.
export async function essayPreview(section){
  if(!/^#contraponto\/ler\/[\w-]+$/.test(section))return null;
  const route=section.slice(1);
  if(!Object.hasOwn(previews,route)&&typeof document!=='undefined')await refreshPreviews();
  const address=pageURL(route);
  const page=address.startsWith(site.slice(0,-1)+'ensaio/')?address:'';
  const best=await preferredLink(page||site+route,'article');
  // O endereço com # abre o ensaio no navegador, mas entrega a capa geral aos robôs.
  // O atalho automático já redireciona, mas ainda não tem a imagem do ensaio.
  if(/^https:\/\/nogrifo\.com\.br\/ler-[a-f0-9]{8}(?:-\d+)?\/?$/i.test(best))
    return {page,url:page,temporary:best};
  const short=best.startsWith('https://nogrifo.com.br/')?best.replace(/\/?$/,'/'):'';
  return {page,url:short||page};
}
export function collectionURL(link){
  const hash=link.slice(site.length);
  return link.startsWith(site)&&/^(games-biblioteca|livros|colecoes|mesa|indica)(\?|$)/.test(hash)?pageURL(hash)||link:'';
}

const filters={
  inicio:['tema','assunto','fonte','formato','foco','ref'],analises:['tema','assunto','fonte','formato','foco','arquivo','ref'],
  lancamentos:['periodo','plataforma'],ofertas:['loja','plataforma','categoria','condicao','precos','faixa','ordem','acervo']
};
export function feedURL(page,values){
  if(!Object.hasOwn(filters,page))return '';
  const params=new URLSearchParams();
  for(const key of filters[page]){
    const value=values[key];
    if(value&&value!=='Para você')params.set(key,value);
  }
  if(!params.size)return pageURL(page);
  if(page==='ofertas'&&params.size===1&&params.has('loja')){
    const shop=params.get('loja');
    const url=pageURL('ofertas/'+(shop==='PS Store'?'psn':shop.toLowerCase()));
    if(url)return url;
  }
  if(page==='lancamentos'&&values.periodo==='No radar'&&params.size===1)return pageURL('lancamentos/radar');
  return site+page+'?'+params;
}
export function feedRoute(raw){
  const [page]=raw.split('?');
  if(!Object.hasOwn(filters,page)||page===raw)return {page:raw};
  const params=new URLSearchParams(raw.slice(page.length+1));
  return {page,read(key,allowed){
    const value=params.get(key);
    if(!value||!filters[page].includes(key))return '';
    // Dynamic source names arrive after the initial route, when the feeds load.
    if(key==='ref')return /^[a-f0-9]{16}$/.test(value)?value:'';
    if(key==='fonte'||key==='loja')return /^[^<>\u0000-\u001f]{1,120}$/u.test(value)?value:'';
    return allowed?.includes(value)?value:'';
  }};
}
// Some clipboard targets concatenate separate Web Share fields. Repair known
// old routes, without blindly truncating a valid title, ID or query.
export function repairRoute(raw){
  if(/^sobreUniverso(?:%20)?Gryphon$/.test(raw))return 'sobre';
  if(raw==='comunidadeIndica%C3%A7%C3%B5es')return 'comunidade';
  const page=raw.split('?')[0];
  const suffix={livros:'Leituras',colecoes:'LPs',mesa:'Board games','games-biblioteca':'Biblioteca de jogos',
    indica:'Na mira do Grifo',inicio:'Últimas notícias',analises:'Vídeos',lancamentos:'Agenda de lançamentos',ofertas:'Ofertas'}[page];
  if(typeof suffix==='string'&&raw.includes('?')){
    for(const ending of [encodeURIComponent(suffix),encodeURIComponent(suffix.replaceAll(' ',''))]){
      if(raw.endsWith(ending)&&!raw.endsWith('='+ending))return raw.slice(0,-ending.length);
    }
  }
  for(const view of ['contraponto','contraponto/trilhas','contraponto/autor']){
    if(raw===view+'Contraponto')return view;
  }
  return raw;
}
export function legacyItem(value,rows,caption){
  const compact=v=>v.replace(/\s+/g,'');
  return rows.find(row=>row.id&&value.startsWith(row.id)&&value!==row.id&&
    [caption(row),row.title,row.content?.title].some(t=>t&&compact(value.slice(row.id.length))===compact(t)));
}
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function safe(url){
  try{
    const u=new URL(url);
    return u.protocol==='https:'&&!u.username&&!u.password;
  }catch{return false}
}
export function shareButton(url,title,label='',text='',kind='page'){
  if(!safe(url))return '';
  const name=esc('Compartilhar '+title);
  return `<button type="button" class="ug-public-share${label?' tool':''}" data-public-url="${esc(url)}" data-original-hash="${esc(originalRoute.get(url)||'')}" data-share-kind="${esc(kind)}" data-share-title="${esc(title)}" data-share-text="${esc(text)}" title="${name}" aria-label="${name}">
    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V2m-5 5 5-5 5 5M7 10H4v11h16V10h-3"/></svg>${esc(label)}</button>`;
}

export async function preferredLink(url,kind,version){
  const u=new URL(url);
  const extra=u.origin==='https://www.universogryphon.com.br'&&u.pathname.match(/^\/extra\/([\w-]+)\/$/);
  const route=extra?.[1]?.startsWith('grifo-')?'#escolhas/'+extra[1].slice(6):extra?'#extras/'+extra[1]:originalRoute.get(url)||(url.startsWith(site)?u.hash:'');
  const best=await smartLink(url,route,kind,version).catch(()=>url);
  // O índice aberto na aba pode ser anterior à publicação. Confirme a página
  // da própria edição, inclusive a foto, antes de entregar o link ao WhatsApp.
  if(kind!=='pick'||!version||best!==url||!/^#escolhas\/[a-f0-9-]{36}$/.test(route))return best;
  const path='/extra/grifo-'+route.slice(10)+'/';
  const page=site.slice(0,-2)+path;
  const res=await fetch(path,{cache:'no-cache',signal:AbortSignal.timeout(3000)});
  if(!res.ok&&res.status!==404)throw Error('Não foi possível consultar a prévia.');
  if(res.ok&&(await res.text()).includes('<meta property="og:image" content="'+page+version+'-0.jpg">'))return page;
  return site+route.slice(1);
}
export async function sharePublic(url,title,text='',kind='page',paragraphs=[],version){
  if(!safe(url))return;
  // A aba pode estar aberta desde antes da geração da página do novo ensaio.
  if((kind==='article'&&url.startsWith(site+'contraponto/ler/')||kind==='pick'&&version&&url.startsWith(site+'escolhas/'))&&typeof document!=='undefined'){
    const route=url.slice(site.length);
    if(!Object.hasOwn(previews,route))await refreshPreviews();
    url=pageURL(route)||url;
  }
  const direct=url;
  try{url=await preferredLink(url,kind,version)}
  catch{alert('Não foi possível consultar o link. Confira a conexão e tente novamente.');return}
  if(kind==='pick'&&version&&url.startsWith(site+'escolhas/')){
    alert('A prévia com a capa está em preparação. Tente compartilhar novamente em alguns minutos.');
    return;
  }
  const shortened=direct!==url;
  const media=shortened&&['news','video'].includes(kind);
  const marked=taggedLink(url);
  const personal=canGroup();
  const outside=personal&&marked===url;
  const section={news:'inicio',video:'analises',offer:'ofertas',release:'lancamentos'}[kind]||'inicio';
  url=marked;
  let wa=personal?taggedLink(url,'wa'):url,copyUrl=url;
  if(kind==='extra'&&!personal&&new URL(wa).searchParams.get('via')==='leitor'){
    const target=new URL(wa);target.searchParams.set('utm_source','whatsapp');wa=target.href;
  }
  const record=channel=>trackShare(channel,kind,title);
  if(navigator.share&&!personal&&!media){
    // Only the URL belongs on the native clipboard. Keep the invitation for WhatsApp.
    try{await navigator.share({url});record('native');return}
    catch(error){if(error.name==='AbortError')return}
  }
  const box=document.createElement('dialog');
  box.className='account-dialog ug-selection ug-send-public';
  box.setAttribute('aria-label','Compartilhar');
  box.innerHTML=`<header><h2>Compartilhar</h2><button type="button" aria-label="Fechar">×</button></header>
    <p></p><input aria-label="Link para compartilhar" readonly>
    <div class="ug-send"><button class="tool" type="button">Copiar link</button>
    ${personal&&navigator.share?'<button class="tool" data-native type="button">Outros apps</button>':''}
    ${personal?'</div><div data-picker></div><small data-external></small><div class="ug-send"><button class="tool" type="button" data-copy-wa>Copiar para WhatsApp</button>':''}
    <a class="tool" target="_blank" rel="noopener noreferrer">WhatsApp ↗</a></div><small role="status"></small>`;
  const input=box.querySelector('input'),status=box.querySelector('[role=status]');
  box.querySelector('p').textContent=title;
  if(kind==='extra'&&new URL(url).hash.startsWith('#extras/'))box.querySelector('p').append(' · prévia em preparação');
  if(personal&&kind==='article'&&new URL(url).hash.startsWith('#contraponto/ler/')){
    box.querySelector('p').append(document.createElement('br'),'A página com a capa ainda não está disponível. Este link abre o ensaio, mas pode mostrar o ícone do site. Para usar a capa, tente novamente mais tarde.');
  }
  if(personal&&url.startsWith('https://nogrifo.com.br/')){
    const tools=document.createElement('div');input.after(tools);cardTools(tools,url);
  }
  if(shortened){
    const original=document.createElement('button');original.className='ug-pin';original.type='button';
    original.textContent=media?'Copiar link da fonte original':'Copiar endereço completo';
    original.onclick=()=>copy(media?direct:taggedLink(direct));
    box.append(original);
  }
  input.value=url;
  input.onclick=()=>input.select();
  box.querySelector('a').href='https://wa.me/?text='+encodeURIComponent((text||title)+'\n'+wa);
  box.querySelector('a').onclick=()=>record('whatsapp');
  box.querySelector('button').onclick=()=>box.close();
  const copy=async address=>{
    if(!address.includes('\n'))input.value=address;
    try{await navigator.clipboard.writeText(address);record('copy');status.textContent=personal&&address===wa?'Link para WhatsApp copiado.':'Link copiado.'}
    catch{
      let field=input;
      if(address.includes('\n')){
        field=document.createElement('textarea');field.readOnly=true;field.value=address;
        field.setAttribute('aria-label','Mensagem para WhatsApp');input.after(field);
        field.onblur=()=>field.remove();
      }
      field.focus();field.select();status.textContent='Use a opção Copiar do seu aparelho.';
    }
  };
  box.querySelector('.ug-send button').onclick=()=>copy(copyUrl);
  if(personal){
    const message=kind==='extra'?document.createElement('textarea'):null;
    function updateWhatsApp(){
      box.querySelector('a').href='https://wa.me/?text='+encodeURIComponent(message?message.value:(text||title)+'\n'+wa);
    }
    if(message){
      const label=document.createElement('label');
      label.textContent='Mensagem para WhatsApp';
      message.rows=7;message.value=title+'\n\n'+(text?text+'\n\n':'')+wa;
      const pick=document.createElement('select');
      pick.setAttribute('aria-label','Trecho do texto para WhatsApp');
      pick.add(new Option('Escolher trecho para WhatsApp…',''));
      paragraphs.forEach((p,i)=>pick.add(new Option((i+1)+'. '+p.slice(0,72),String(i))));
      pick.onchange=()=>{
        if(pick.value==='')return;
        message.value=title+'\n\n'+paragraphs[Number(pick.value)]+'\n\n'+wa;
        updateWhatsApp();
      };
      if(paragraphs.length)label.append(pick);
      message.oninput=updateWhatsApp;label.append(message);box.querySelector('[data-picker]').after(label);updateWhatsApp();
    }
    groupPicker(box.querySelector('[data-picker]'),code=>{
      const target=groupLink(outside?pageURL(section):url,code);
      const previous=wa;
      wa=code?(outside?url+'\nNo Universo Gryphon · '+target:target):taggedLink(url,'wa');
      copyUrl=code&&!outside?target:url;
      input.value=copyUrl;
      box.querySelector('[data-external]').textContent=code&&outside?'O WhatsApp leva o link original e o da seção. Só a abertura do Universo Gryphon conta como visita.':'';
      if(message)message.value=message.value.replace(previous,()=>wa);
      updateWhatsApp();
      status.textContent='';
    });
    box.querySelector('[data-copy-wa]').onclick=()=>copy(message?message.value:wa);
    const native=box.querySelector('[data-native]');
    if(native)native.onclick=async()=>{
      try{await navigator.share({url:copyUrl});box.close()}
      catch(error){if(error.name!=='AbortError')status.textContent='Use Copiar link.'}
    };
  }
  box.onclose=()=>box.remove();
  document.body.append(box);
  box.showModal();
}

if(typeof document!=='undefined')document.addEventListener('click',event=>{
  const button=event.target.closest('button.ug-public-share');
  if(!button||button.dataset.shareKind==='extra')return;
  const {publicUrl,shareTitle,shareText,shareKind}=button.dataset;
  sharePublic(publicUrl,shareTitle,shareText,shareKind,[],button.dataset.grifoVersion);
});
