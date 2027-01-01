const clickLabel=n=>Number(n)===1?'clique':'cliques';
import {validGroup,groupPicker,groupLink} from './grupos.js?v=ios137';
import {substackTarget} from './publicacao/substack.js?v=ios128';
// Aggregate public actions without sending search terms, destinations or visitor IDs.
const pages={
  contato:'Contato',inicio:'Início',noticias:'Notícias',extras:'Grifo Extra',carta:'Carta do Grifo',fontes:'Fontes e créditos',
  analises:'Vídeos', 'acervo-videos':'Acervo de vídeos',radar:'No radar',favoritos:'Favoritos',lancamentos:'Agenda',ofertas:'Ofertas',
  games:'Jogos independentes',biblioteca:'Biblioteca de jogos',colecoes:'LPs',livros:'Leituras',mesa:'Jogos de mesa',
  instagram:'No Instagram',sobre:'Sobre',escolhas:'Grifo nosso',indica:'Na mira do Grifo',comunidade:'Comunidade',contraponto:'Contraponto'
};
const sources={instagram:'Instagram',whatsapp:'WhatsApp',facebook:'Facebook',youtube:'YouTube',
  substack:'Substack',google:'Google',busca:'Outras buscas','no-dawn':'Divulgação de No Dawn',
  qr:'QR Code',direto:'Direto ou sem origem',outros:'Outros sites',app:'Tela de início'};
const placements={'ig-bio':'Bio do Universo Gryphon','ig-pessoal':'Story pessoal','ig-profissional':'Story profissional','ig-gryphon':'Story do Universo Gryphon'};
const key='ug-ultima-visita',optout='ug-sem-metricas';
const protectedBrowser=()=>globalThis.document?.documentElement?.dataset?.temporaryStorage==='true'||navigator.doNotTrack==='1'||navigator.globalPrivacyControl===true;
const disabled=()=>{try{return protectedBrowser()||localStorage.getItem(optout)==='1'}catch{return true}};
// Só o idioma principal, sem região, escrita ou lista de preferências.
export function languageKey(tag){
  const code=String(tag||'').toLowerCase().match(/^([a-z]{2,3})(?:-|$)/)?.[1];
  return code && !['mul','zxx','mis'].includes(code)?code:'und';
}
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
export function sourceOf(search,referrer,standalone){
  const params=new URLSearchParams(search);
  const src=params.get('utm_source')?.toLowerCase();
  if(src==='instagram'){
    const tag=params.get('utm_content');
    if(tag==='link_in_bio')return 'ig-bio';
    if(Object.hasOwn(placements,tag))return tag;
  }
  if(Object.hasOwn(sources,src))return src;
  if(params.get('via')==='ig')return 'instagram';
  if(standalone)return 'app';
  if(!referrer)return 'direto';
  let ref;
  try{ref=new URL(referrer)}catch{return 'direto'}
  if(ref.protocol==='android-app:')return androidSource(ref);
  const host=ref.hostname;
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
  const id=hash.slice(1).replace(/^(colecoes|livros|mesa|indica|games-biblioteca|inicio|analises|lancamentos|ofertas)\?.*$/,'$1');
  if(hash.startsWith('#inicio?'))return 'noticias';
  if(id==='analises'&&new URLSearchParams(hash.split('?')[1]).get('arquivo')==='acervo')return 'acervo-videos';
  if(id==='lancamentos/radar')return 'radar';
  if(/^extras\/[\w-]+$/.test(id))return 'extras';
  if(id.startsWith('ofertas/'))return 'ofertas';
  if(id.startsWith('escolhas/'))return 'escolhas';
  if(id.startsWith('obra/'))return /^obra\/game(:|%3A)/i.test(id)?'biblioteca':'colecoes';
  if(id==='games-biblioteca')return 'biblioteca';
  if(/^contraponto\/(ensaios|trilhas|salvos|autor|ler\/[\w-]+)$/.test(id))return 'contraponto';
  return Object.hasOwn(pages,id)&&!['acervo-videos','radar','carta','fontes'].includes(id)?id:null;
}
let sendOpen,sendShare,articleHash='';
let shareTag=()=>'';
export function taggedLink(url,tag=shareTag()){
  if(!tag)return url;
  const u=new URL(url);
  if(u.origin!=='https://nogrifo.com.br'&&!(u.origin==='https://www.universogryphon.com.br'&&/^\/(?:(?:obra|ensaio|extra)\/[^/]+\/)?$/.test(u.pathname)))return url;
  u.searchParams.set('via',tag);
  return u.href;
}
// Use public labels only. Never collect a raw hash, search term or list of IDs.
function landing(hash,section,channel){
  const kind=hash.startsWith('#obra/')?'work':hash.startsWith('#escolhas/')?'pick':hash.startsWith('#contraponto/ler/')?'article':'page';
  if(kind==='page'){
    const names={'#noticias':'Últimas notícias','#games':'No Dawn','#lancamentos/radar':'No radar','#contraponto/trilhas':'Trilhas do Contraponto',
      '#contraponto/autor':'Autor do Contraponto','#ofertas/psn':'Ofertas da PS Store','#ofertas/xbox':'Ofertas do Xbox',
      '#ofertas/steam':'Ofertas da Steam','#ofertas/nintendo':'Ofertas da Nintendo','#ofertas/humble':'Ofertas da Humble'};
    const types=new URLSearchParams(hash.split('?')[1]).getAll('tipo');
    const books=section==='livros'&&types.length===1&&['Livro','HQ','Mangá'].includes(types[0]);
    sendShare(channel,kind,books?types[0]+'s':names[hash]||pages[section]);
    return;
  }
  // Work sheets and essays can finish loading after the first page view.
  const title=()=>Array.from(document.querySelectorAll('button.ug-public-share[data-share-kind="'+kind+'"]'))
    .find(b=>b.dataset.originalHash===hash||b.dataset.publicUrl==='https://www.universogryphon.com.br/'+hash)?.dataset.shareTitle;
  const ready=title();
  if(ready)return sendShare(channel,kind,ready);
  const observer=new MutationObserver(()=>{const label=title();if(label)finish(label)});
  const timeout=setTimeout(fallback,15000);
  function fallback(){finish({work:'Ficha sem título confirmado',pick:'Grifo sem título confirmado',article:'Texto sem título confirmado'}[kind])}
  function finish(label){
    observer.disconnect();clearTimeout(timeout);
    window.removeEventListener('pagehide',fallback);
    window.removeEventListener('hashchange',fallback);
    sendShare(channel,kind,label);
  }
  observer.observe(document.body,{subtree:true,childList:true});
  window.addEventListener('pagehide',fallback);
  window.addEventListener('hashchange',fallback);
}
export function trackShare(channel,kind,title){
  sendShare?.(channel,kind,title);
}
export function trackOpen(kind,id){
  if(id&&sendOpen)sendOpen(kind,id);
}
export function siteRoot({origin,pathname}){
  if(origin==='https://gryphon13.github.io')return pathname==='/biblioteca-jogos/';
  return ['https://www.universogryphon.com.br','https://universogryphon.com.br'].includes(origin)&&pathname==='/';
}
export function startVisits({api,owner,essay}){
  const standalone=essay&&/^\/ensaio\/[\w-]+\/(?:index\.html)?$/.test(location.pathname)
    &&siteRoot({origin:location.origin,pathname:'/'});
  const secondary=siteRoot({origin:location.origin,pathname:'/'})&&
    ({'/carta/arquivo.html':'carta','/fontes.html':'fontes'})[location.pathname];
  const live=siteRoot(location)||standalone||secondary;
  const route=()=>secondary?'#'+secondary:standalone?'#contraponto/ler/'+essay:location.hash;
  shareTag=()=>owner()?'grifo':live&&!disabled()?'leitor':'';
  if(!live)return;
  const entry=new URL(location.href);
  const tag=entry.searchParams.get('via');
  const shared=['leitor','grifo','wa'].includes(tag);
  const group=entry.searchParams.get('g');
  if(shared&&!standalone){
    entry.searchParams.delete('g');
    entry.searchParams.delete('via');
    history.replaceState(history.state,'',entry.href);
  }
  let lastHash, lastTime=0, arrival=true;
  const send=(rpc,body)=>api('/rest/v1/rpc/'+rpc,{method:'POST',access:false,keepalive:true,referrerPolicy:'no-referrer',
    body:JSON.stringify(body)}).catch(()=>{});
  sendShare=(channel,kind_key,title)=>{
    // A share sheet may put the page in the background before resolving.
    if(disabled()||owner()||!title)return;
    const item_label=Array.from(title.replace(/\s+/g,' ').trim()).slice(0,150).join('');
    if(!item_label||/@|:\/\/|www\.|[<>]|\d{11,}/i.test(item_label))return;
    send('ug_share',{channel,kind_key,item_label});
  };
  sendOpen=(kind_key,item_key)=>{
    if(disabled()||owner()||document.visibilityState!=='visible')return;
    send('ug_open',{kind_key,item_key});
  };
  let readingTimer,visitSource='direto',read=false,clicked=false;
  const originKey='ug-origem-visita';
  const landingEssay=route().match(/^#contraponto\/ler\/([\w-]+)$/)?.[1];
  const campaign=entry.searchParams.get('utm_source')?.toLowerCase();
  const via=tag==='ig'&&!Object.hasOwn(sources,campaign)?'instagram':campaign;
  const channel=tag==='leitor'?'leitor':tag==='wa'||tag==='grifo'&&via==='whatsapp'?
    (validGroup(group)?group:'whatsapp'):['instagram','facebook','youtube','substack','qr'].includes(via)?via:tag==='grifo'?'grifo':'';
  let counted=false;
  function pathEvent(event,item){
    if(location.hostname==='gryphon13.github.io'||!landingEssay||item!==landingEssay||!channel||owner()||disabled()||document.visibilityState!=='visible')return;
    if(event==='visit'){if(counted)return;counted=true}
    if(counted)send('ug_path',{item,channel,event});
  }
  function substackEvent(kind_key,item_key,placement_key){
    if(disabled()||owner()||document.visibilityState!=='visible')return;
    // Uma leitura com saída conta só uma vez, em qualquer ordem dos eventos.
    const reading=kind_key==='reading';
    const paired_read=!!item_key&&(reading?clicked&&!read:read&&!clicked);
    if(item_key){
      if(reading)read=true;
      else clicked=true;
    }
    if(reading||kind_key==='post')pathEvent(kind_key,item_key);
    send('ug_substack',{kind_key,item_key,placement_key,first_source:visitSource==='qr'?'outros':visitSource,paired_read});
  }
  function measureReading(id,hash,extra){
    clearInterval(readingTimer);
    let seconds=0;
    readingTimer=setInterval(()=>{
      if(route()!==hash||owner()||disabled()){clearInterval(readingTimer);return}
      if(document.visibilityState!=='visible')return;
      const page=document.querySelector(extra?'.extra-reader .extra-prose':'.cp-reader .cp-page');
      if(!page)return;
      const rect=page.getBoundingClientRect();
      if(rect.top>=innerHeight||rect.bottom<=0||!rect.height)return;
      seconds++;
      if(seconds>=30&&(innerHeight-rect.top)/rect.height>=.75){
        clearInterval(readingTimer);
        if(extra)send('ug_extra_count',{...extra,event_kind:'reading'});
        else substackEvent('reading',id,'ensaio');
      }
    },1000);
  }
  function article(){
    const hash=route();
    const id=hash.match(/^#contraponto\/ler\/([\w-]+)$/)?.[1];
    if(!id||document.querySelector('.cp-reader')?.dataset.publicArticle!==id)return;
    if(hash===articleHash||document.visibilityState!=='visible')return;
    articleHash=hash;
    read=clicked=false;
    pathEvent('visit',id);
    trackOpen('article',id);
    if(document.querySelector('.cp-reader .cp-page')?.getBoundingClientRect)measureReading(id,hash);
  }
  document.addEventListener('ug-article',article);
  function outbound(e){
    if(e.type==='auxclick'&&e.button!==1)return;
    const a=e.target.closest('a[href]');
    if(!a)return;
    const {hostname,pathname}=a;
    if(a.hasAttribute('data-receive')||a.hasAttribute('data-substack')){
      if(owner()||disabled()||e.defaultPrevented)return;
      const reader=a.closest('.cp-reader'),id=reader?.dataset.publicArticle||'';
      if(reader&&(!id||route()!=='#contraponto/ler/'+id))return;
      const place=reader?'ensaio':pageOf(route());
      const target=substackTarget(a.href,place,id);
      if(!target)return;
      // Só estes dois destinos públicos podem receber a origem, nunca a URL da visita.
      const clean=a.href;
      a.rel='noopener';
      a.referrerPolicy='origin';
      a.href=target.url;
      setTimeout(()=>{a.href=clean;a.rel='noopener noreferrer';a.removeAttribute('referrerpolicy')},0);
      substackEvent(target.action,id,place);
      return;
    }
    if(hostname==='store.steampowered.com'&&/^\/app\/5745740(?:\/|$)/.test(pathname))trackOpen('indie','steam');
    else if(['nodawntcg.com','www.nodawntcg.com'].includes(hostname))trackOpen('indie','site');
    else if(a.closest('.ug-gallery')&&hostname==='www.youtube.com')trackOpen('indie','trailer');
  }
  document.addEventListener('click',outbound,true);
  document.addEventListener('auxclick',outbound,true);
  function count(){
    if(document.visibilityState!=='visible'||disabled()||owner())return;
    const hash=route(),extraId=hash.match(/^#extras\/([\w-]+)$/)?.[1];
    let section_key=secondary||pageOf(hash);
    if(extraId&&document.querySelector('.extra-reader')?.dataset.publicExtra!==extraId)return;
    if(hash.startsWith('#obra/')){
      const sheet=document.querySelector('#ug-body');
      if(!sheet?.dataset.linkedSection||sheet.dataset.linkedRoute!==hash)return;
      section_key=sheet.dataset.linkedSection;
    }
    if(hash!==articleHash)articleHash='';
    article();
    if(hash===lastHash)return;
    lastHash=hash;
    if(!section_key)return;
    const now=Date.now();
    try{lastTime=Number(sessionStorage.getItem(key))||lastTime}catch{}
    const first=!lastTime||now-lastTime>=1800000||now<lastTime;
    const incoming=arrival&&(standalone||secondary||entry.hash===hash);
    const origin=incoming&&tag==='wa'?'whatsapp':sourceOf(incoming?location.search:'',incoming?document.referrer:'',
      navigator.standalone||matchMedia('(display-mode: standalone)').matches);
    const first_source=first?origin:null;
    if(first){
      visitSource=Object.hasOwn(placements,first_source)?'instagram':first_source;
      try{sessionStorage.setItem(originKey,visitSource)}catch{}
    }else if(arrival){
      try{
        const stored=sessionStorage.getItem(originKey);
        if(Object.hasOwn(sources,stored))visitSource=stored;
      }catch{}
    }
    const fromShare=incoming&&first&&shared;
    lastTime=now;arrival=false;
    try{sessionStorage.setItem(key,String(now))}catch{}
    const page={section_key,first_source};
    if(first)page.lang_key=languageKey(navigator.language||navigator.languages?.[0]);
    send('ug_count',page);
    if(extraId){
      const source=incoming?(Object.hasOwn(placements,origin)?'instagram':origin):'interno';
      const linkKind=!incoming||!shared?'unmarked':tag==='leitor'?'reader':'owner';
      const extra={item_id:extraId,source_key:source,link_kind:linkKind,
        group_code:linkKind==='owner'&&source==='whatsapp'&&validGroup(group)?group:null};
      send('ug_extra_count',{...extra,event_kind:first&&incoming?'arrival':'view'});
      measureReading(extraId,hash,extra);
    }else if(fromShare){
      const wa=validGroup(group)?'owner_wa:'+group:'owner_wa';
      const channel=tag==='leitor'?'visit':first_source==='whatsapp'?wa:'owner';
      if(standalone)sendShare(channel,'article',document.querySelector('h1').textContent);
      else landing(hash,section_key,channel);
    }
  }
  window.addEventListener('hashchange',()=>{
    if(lastHash!==route()){lastHash=undefined;clearInterval(readingTimer);articleHash=''}
    count();
  });
  document.addEventListener('ug-public-page',count);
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

const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const short=day=>day.slice(5).split('-').reverse().join('/');
const sum=(rows,field='hits')=>rows.reduce((n,row)=>n+Number(row[field]),0);
function bars(title,rows,total=sum(rows),note=''){
  const row=({label,hits})=>{
    const percent=total?100*hits/total:0;
    return `<div class="aud-row"><span>${esc(label)}</span><b>${fmt(hits)}</b><small>${Math.round(percent)}%</small>
      <div><i style="width:${percent}%"></i></div></div>`;
  };
  return `<section><h3>${title}</h3>${note?`<small>${esc(note)}</small>`:''}${rows.length?rows.slice(0,5).map(row).join(''):'<small>Sem registros neste período.</small>'}
    ${rows.length>5?`<details><summary>Mais ${rows.length-5}</summary>${rows.slice(5).map(row).join('')}</details>`:''}</section>`;
}
function languagePanel(rows,visits){
  const reported=rows.filter(r=>languageKey(r.label)!=='und');
  const languages=reported.map(({label,hits})=>{
    let name=label.toUpperCase();
    try{
      const translated=new Intl.DisplayNames('pt-BR',{type:'language',fallback:'none'}).of(label);
      if(translated)name=translated[0].toUpperCase()+translated.slice(1);
    }catch{}
    return {label:name,hits};
  });
  const known=sum(languages);
  const note=known?`Idioma informado em ${fmt(known)} de ${fmt(visits)} visitas. Percentuais sobre as visitas com idioma informado.`:
    'Só entram na contagem as visitas que informaram o idioma desde a atualização do site.';
  return bars('Idioma preferido do navegador',languages,known,note);
}
function chart(title,points,hourly=false){
  const max=Math.max(1,...points.map(x=>x.value));
  const peak=points.filter(x=>x.value===max);
  const note=peak.length?`<small>Pico de ${fmt(max)} ${max===1?'visita':'visitas'} · ${peak.slice(0,3).map(x=>x.name).join(', ')}${peak.length>3?' e mais '+(peak.length-3):''}</small>`:'';
  return `<section class="aud-chart"><h3>${title}</h3>${note}
    <div tabindex="0" role="group" aria-label="${title}">${points.map(({name,value})=>`<div${hourly&&value===max?' data-peak':''}>
    <b>${value==null?'–':fmt(value)}</b><i style="height:${Math.round(78*(value||0)/max)}px"></i><small>${name}</small></div>`).join('')}</div></section>`;
}
function groupReport(groups,wa,rank){
  if(!groups)return '';
  const general=Math.max(0,wa-sum(groups));
  const count=n=>fmt(n)+(n===1?' visita':' visitas');
  return `<section class="wa-report"><h3>Visitas por grupo do WhatsApp</h3>
    ${groups.map(g=>`<details><summary><span>${esc(g.name)}${g.active?'':' · Arquivado'}</span><b>${count(g.hits)}</b></summary>
      ${bars('Conteúdos mais acessados',rank(g.items),g.hits)}</details>`).join('')}
    <p>Sem grupo <b>${count(general)}</b></p>
    <small>${groups.length?'Abra um grupo para ver até dez conteúdos. O link encaminhado mantém a atribuição original.':'Cadastre um grupo para acompanhar suas próximas divulgações.'} <a href="#painel/links">Gerenciar grupos →</a></small></section>`;
}
function sharePanel(shares,allVisits){
  if(!shares)return '<section><h3>Compartilhamentos</h3><small>Não foi possível consultar os compartilhamentos. Tente atualizar.</small></section>';
  const types={extra:'Grifo Extra',page:'Página',work:'Ficha',article:'Contraponto',pick:'Grifo nosso',news:'Notícia',video:'Vídeo',release:'Agenda',offer:'Oferta'};
  const methods={native:'Menu do aparelho',copy:'Link copiado',whatsapp:'WhatsApp aberto'};
  const channels=Object.entries(methods).map(([key,label])=>({label,hits:Number(shares.methods?.[key]||0)}));
  const total=sum(channels);
  const rank=list=>(list||[]).map(r=>({label:types[r.category]+' · '+r.label,hits:r.hits}));
  const visits=Number(shares.visits||0);
  const own=Number(shares.owner_visits||0),wa=Number(shares.owner_whatsapp||0);
  const percent=n=>allVisits?(100*n/allVisits).toLocaleString('pt-BR',{maximumFractionDigits:1})+'% das visitas no período':'';

  return `<section><h3>Compartilhamentos · ${fmt(total)} ${total===1?'ação':'ações'}</h3>
    <small>O menu do aparelho, a cópia do link e a abertura do WhatsApp são contados separadamente. O envio e a entrega não são confirmados. Seus testes com a conta de curadoria ficam de fora.</small>
    ${total?`<div class="aud-columns">${bars('Mais compartilhados',rank(shares.ranking),total)}${bars('Como compartilharam',channels,total)}</div>`:'<p>Sem ações registradas neste período.</p>'}
    <h3>Visitas por links compartilhados</h3>
    <div class="aud-totals">
      <div>Minhas divulgações<b>${fmt(own)}</b><small>${percent(own)}</small></div>
      <div>Links de leitores<b>${fmt(visits)}</b><small>${percent(visits)}</small></div>
    </div>
    <div class="aud-columns">${bars('Meus links',rank(shares.owner_landings),own)}${bars('Links de leitores',rank(shares.landings),visits)}</div>
    <h3>Das minhas divulgações, quantas vieram pelo WhatsApp?</h3>
    <p><strong>${fmt(wa)} de ${fmt(own)} visitas</strong> · Use “Copiar para WhatsApp” ou escolha WhatsApp na <a href="#painel/links">Central de links</a> antes de divulgar.</p>
    ${wa?bars('Meus links no WhatsApp',rank(shares.whatsapp_landings),wa):''}
    ${groupReport(shares.wa_groups,wa,rank)}
    <small>Contamos sessões iniciadas por links marcados. O aplicativo nem sempre informa o canal. A atribuição usa o grupo escolhido ao criar o link. Não temos acesso às conversas ou aos destinatários.</small></section>`;
}
function instagramPosts(posts){
  if(!Array.isArray(posts))return '<p>Histórico do Instagram indisponível. Tente atualizar.</p>';
  const count=(state,manual)=>posts.filter(p=>p.collaboration===state&&p.manual===manual).length;
  const labels={confirmed:'Em colaboração',pending:'Convite pendente',solo:'Só Universo Gryphon'};
  return `<section><h3>Publicações no Instagram</h3>
    <small>Registros da Central por data de publicação ou confirmação manual, em Brasília. A colaboração com @fabiosouza.psi depende da sua confirmação no histórico.</small>
    <div class="aud-columns">${Object.entries(labels).map(([state,label])=>{
      const manual=count(state,true),site=count(state,false);
      return `<p>${label} <strong>${fmt(manual+site)}</strong><br><small>Pelo iPhone ou app · ${fmt(manual)}<br>Pelo site · ${fmt(site)}</small></p>`;
    }).join('')}</div>
    ${posts.length?`<details><summary>Ver publicações do período (${posts.length})</summary>${posts.map(p=>
      `<p>${short(p.day)} · ${esc(p.headline)}<br><small>${p.manual?'Manual':'Pelo site'} · ${labels[p.collaboration]}</small></p>`).join('')}</details>`:''}
    <small>Esses números contam posts. Não medem as visualizações no Instagram nem atribuem visitas a um dos perfis.</small></section>`;
}
function substackPanel(data,periodEnd){
  if(!data)return '<p>Não foi possível consultar as saídas para o Substack.</p>';
  const rows=data.counts||[],essays=data.essays||[];
  const covered=data.since&&periodEnd>=data.since;
  const clicks=r=>Number(r.post)+Number(r.subscribe);
  const total=items=>items.reduce((n,r)=>n+clicks(r),0);
  const places={inicio:'Início',sobre:'Sobre',contraponto:'Contraponto',ensaio:'Fim do ensaio'};
  function group(items,field,names){
    return Object.entries(names).map(([key,label])=>({label,hits:total(items.filter(r=>r[field]===key))}))
      .filter(r=>r.hits).sort((a,b)=>b.hits-a.hits);
  }
  function ratio(items){
    const n=sum(items,'measured'),paired=sum(items,'paired');
    if(!n||paired>n)return '—';
    return (100*paired/n).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';
  }
  const value=n=>covered?fmt(n):'—';
  const ranked=essays.map(e=>({...e,items:rows.filter(r=>r.essay===e.id)}))
    .sort((a,b)=>total(b.items)-total(a.items)||b.views-a.views);
  return `<section class="aud-sub"><h3>Do Gryphon para o Substack</h3>
    <div class="aud-columns">
      <p><strong>${value(sum(rows,'post'))}</strong> ${clickLabel(sum(rows,'post'))} em “Ler no Substack”</p>
      <p><strong>${value(sum(rows,'subscribe'))}</strong> ${clickLabel(sum(rows,'subscribe'))} para receber o próximo ensaio</p>
      <p><strong>${ratio(rows)}</strong> das leituras estimadas com saída</p>
    </div>
    <small>${data.since?'Saídas registradas a partir de '+short(data.since)+'/'+data.since.slice(0,4)+'.':'Aguardando os primeiros registros.'}
      Cada leitura com clique em um dos botões conta uma vez no percentual. Cliques podem se repetir e não confirmam chegada ou assinatura.</small>
    ${total(rows)?`<div class="aud-columns">${bars('Origem das visitas que geraram cliques',group(rows,'source',sources),total(rows),'Participação no total de cliques')}
      ${bars('Onde clicaram em “Receba”',group(rows.map(r=>({...r,post:0})),'placement',places))}</div>`:''}
    <h4>Por ensaio</h4>
    ${ranked.map(e=>{
      const bySource=group(e.items,'source',sources);
      return `<details><summary><span>${esc(e.title)}</span><b>${value(total(e.items))} ${clickLabel(total(e.items))}</b></summary>
        <p>${fmt(e.views)} aberturas · ${fmt(e.readings)} leituras estimadas</p>
        <p>Ler no Substack · ${value(sum(e.items,'post'))} &nbsp; Receba · ${value(sum(e.items,'subscribe'))}</p>
        <p>Leituras com saída · ${ratio(e.items)} <small>(${fmt(sum(e.items,'paired'))} de ${fmt(sum(e.items,'measured'))} medidas)</small></p>
        ${bySource.length?bars('Origem dos cliques',bySource):''}</details>`;
    }).join('')}
    <small>As aberturas e leituras incluem o histórico do período. O percentual usa apenas leituras com a nova medição.</small>
  </section>`;
}
function extraPanel(rows){
  if(!Array.isArray(rows))return '';
  const labels={owner:'Meus links',reader:'Links de leitores',unmarked:'Sem marca de compartilhamento'};
  const names={...sources,interno:'Navegação no site'};
  const byText=new Map();
  for(const row of rows){
    if(!byText.has(row.id))byText.set(row.id,{title:row.title,items:[]});
    byText.get(row.id).items.push(row);
  }
  const ranked=[...byText.values()].map(({title,items})=>({title,items,views:sum(items,'views')}))
    .sort((a,b)=>b.views-a.views||a.title.localeCompare(b.title,'pt-BR'));
  const amount=(n,one,many)=>fmt(n)+' '+(n===1?one:many);
  const counts=items=>[amount(sum(items,'views'),'abertura','aberturas'),amount(sum(items,'readings'),'leitura estimada','leituras estimadas'),amount(sum(items,'arrivals'),'visita iniciada','visitas iniciadas')].join(' · ');
  const byLink=(items,key)=>sum(items.filter(r=>r.channel===key),'arrivals');
  return `<section class="wa-report"><h3>Grifo Extra</h3>
    <p>${counts(rows)}</p>
    <small>Uma abertura conta quando o texto aparece. Estimamos a leitura após 30 segundos com o texto visível e 75% alcançados. O arquivo não conta como texto aberto.</small>
    <h4>Visitas que começaram em um texto</h4>
    <div class="aud-columns">${Object.entries(labels).map(([key,label])=>`<p>${label} <strong>${fmt(byLink(rows,key))}</strong></p>`).join('')}</div>
    <h4>Textos publicados por aberturas</h4>
    ${ranked.map(({title,items},i)=>`<details><summary><span>${i+1}. ${esc(title)}</span><b>${fmt(sum(items,'views'))}</b></summary>
      <p>${counts(items)}</p>
      ${items.slice().sort((a,b)=>b.views-a.views).map(r=>`<p><strong>${esc(names[r.source]||'Outros')}${r.group_name?' · '+esc(r.group_name):''}</strong>${r.source==='interno'?'':' · '+esc(labels[r.channel])}<br><small>${counts([r])}</small></p>`).join('')}
    </details>`).join('')||'<p>Sem aberturas de textos publicados no período.</p>'}
    <small>Abra um título para ver as origens. A marca identifica quem gerou o link, inclusive se ele foi encaminhado. O aplicativo nem sempre informa a origem.</small></section>`;
}
export function renderAudience({extras,totals,daily,items,since,details_since,shares,posts,substack,paths}){
  const detail=metric=>(items||[]).filter(r=>r.metric===metric);
  const grouped=(metric,labels)=>(totals||[]).filter(r=>r.metric===metric).map(r=>({
    hits:r.hits,label:metric==='country'?country(r.bucket):labels[r.bucket]||'Outros'}));
  const n=daily.length/2, previous=daily.slice(0,n), current=daily.slice(n);
  const period=({1:'ontem',7:'7 dias anteriores',21:'21 dias anteriores',30:'30 dias anteriores',90:'90 dias anteriores'})[n];
  const comparable=since&&previous[0].day>=since;
  function tile(title,field){
    const count=sum(current,field),base=sum(previous,field);
    const delta=base?((count-base)*100/base).toLocaleString('pt-BR',{maximumFractionDigits:1,signDisplay:'exceptZero'})+'%':count?'+'+fmt(count):'0';
    return `<div>${title}<b>${fmt(count)}</b><small>${comparable?`${delta} · ${fmt(base)} antes`:'Sem período anterior completo'}</small></div>`;
  }
  const hours=new Map(detail('hour').map(r=>[r.label,r.hits]));
  const timed=sum(detail('hour'));
  const instagram=detail('placement').map(r=>({label:placements[r.label],hits:r.hits}));
  const general=(totals||[]).find(r=>r.metric==='origin'&&r.bucket==='instagram')?.hits||0;
  if(general>sum(instagram))instagram.push({label:'Instagram sem identificação do link',hits:general-sum(instagram)});
  const indie=Object.fromEntries(detail('indie').map(r=>[r.label,r.hits]));
  const actions={ficha:'Ficha do jogo',steam:'Abrir a Steam',site:'Site oficial',trailer:'Trailer'};
  const ranking={article:'Contraponto',game:'Jogos',album:'LPs',book:'Livros, HQs e mangás',board:'Jogos de mesa'};
  const range=rows=>rows.length===1?short(rows[0].day):short(rows[0].day)+' a '+short(rows.at(-1).day);
  return `<p class="aud-period">${range(current)} · Comparação com ${period} (${range(previous)})</p>
    <div class="aud-totals">${tile('Visitas','visits')}${tile('Páginas vistas','views')}</div>
    <section><h3>Contraponto e divulgação</h3>
      <div class="aud-columns">
        <p><strong>${fmt(sum(detail('reading')))}</strong> leituras estimadas<br><small>${fmt(sum(detail('article')))} aberturas de ensaios</small></p>
        <p><strong>${fmt(sum(detail('receive')))}</strong> ${clickLabel(sum(detail('receive')))} em “Receba o próximo ensaio” no histórico</p>
        <p><strong>${shares?fmt(Number(shares.visits||0)+Number(shares.owner_visits||0)):'—'}</strong> visitas por links compartilhados</p>
      </div>
      <small>Estimamos uma leitura após 30 segundos com o texto visível e ao alcançar 75% dele. O clique abre o Substack e não confirma uma assinatura.</small>
      ${detail('reading').length?bars('Ensaios mais lidos',detail('reading'),sum(detail('reading'))):''}
    </section>
    ${extraPanel(extras)}
    ${substackPanel(substack,current.at(-1).day)}
    ${Array.isArray(paths)?`<section class="wa-report"><h3>Divulgação por ensaio</h3>
      <small>Aberturas por link, leituras estimadas e cliques para ler no Substack. Reabrir o link pode contar outra vez.</small>
      ${paths.map(p=>`<p><strong>${esc(p.title)}</strong> · ${esc(({qr:'QR Code',grifo:'Minha divulgação',leitor:'Link de leitor'})[p.channel]||sources[p.channel]||p.channel)}
        <br>${fmt(p.visits)} aberturas · ${fmt(p.readings)} leituras · ${fmt(p.posts)} ${clickLabel(p.posts)} no Substack</p>`).join('')||'<p>Sem aberturas medidas no período.</p>'}</section>`:''}
    ${instagramPosts(posts)}
    ${sharePanel(shares,sum(current,'visits'))}
    ${n>1?chart('Visitas por dia',current.map(({day,visits})=>({name:short(day),value:!since||day<since?null:visits}))):''}
    ${timed?chart('Visitas por horário · Brasília',Array.from({length:24},(_,i)=>{
      const h=String(i).padStart(2,'0');return {name:h+'h',value:hours.get(h)||0};
    }),true):'<p>O gráfico por horário aparecerá na próxima visita registrada.</p>'}
    <small>Deslize os gráficos para ver mais. ${timed?fmt(timed)+' de '+fmt(sum(current,'visits'))+' visitas com horário. ':''}${n>1?'O traço indica dias sem histórico. ':''}O dia de hoje ainda está em andamento.</small>
    <small>Antes da separação, as visualizações de Notícias estavam somadas ao Início. As novas seções só têm dados desde a atualização.</small>
    <div class="aud-columns">${bars('Seções por visualizações',grouped('page',pages))}
    ${bars('Origem das visitas',grouped('origin',sources))}${bars('País das visitas',grouped('country'))}
    ${languagePanel(detail('language'),sum(current,'visits'))}
    ${bars('Instagram por link',instagram.sort((a,b)=>b.hits-a.hits))}</div>
    <section class="aud-dawn"><h3>No Dawn · Cliques</h3>
    <div>${Object.entries(actions).map(([key,label])=>`<span>${label}<b>${fmt(indie[key]||0)}</b></span>`).join('')}</div>
    <small>A Steam registra as adições à lista de desejos. Aqui contamos os cliques para abrir a loja.</small></section>
    <h3>Textos e fichas mais abertos</h3><small>${details_since?'Detalhamento a partir de '+short(details_since)+'. ':''}Uma abertura não garante a leitura até o fim.</small>
    <div class="aud-columns">${Object.entries(ranking).map(([key,title])=>bars(title,detail(key))).join('')}</div>
    <small>Contamos uma visita por aba e uma nova após 30 minutos sem mudar de seção. A mesma pessoa pode voltar. A navegação da curadoria fica de fora. Dias e horas seguem o horário de Brasília.</small>`;
}
export function bindAudience(box,app){
  const period=box.querySelector('select'),result=box.querySelector('[role=status]');
  let request=0;
  async function load(){
    const current=++request;
    result.textContent='Consultando acessos…';
    try{
      if(!await app.ensureSession()||!app.owner())throw Error();
      const body=JSON.stringify({days:Number(period.value)});
      const report=rpc=>app.api('/rest/v1/rpc/'+rpc,{method:'POST',body});
      const [data,shares,posts,substack,paths]=await Promise.all([report('ug_dashboard'),report('ug_shares').catch(()=>null),report('ug_feed_report').catch(()=>null),report('ug_substack_report').catch(()=>null),report('ug_path_report').catch(()=>null)]);
      if(current===request&&box.isConnected&&app.owner()){
        result.innerHTML=renderAudience({...data,shares,posts,substack,paths});
        result.querySelectorAll('.aud-chart>div').forEach(el=>{
          const peak=el.querySelector('[data-peak]');
          el.scrollLeft=peak?peak.offsetLeft-(el.clientWidth-peak.offsetWidth)/2:el.scrollWidth;
        });
      }
    }catch{if(current===request)result.textContent='Não foi possível consultar os acessos. Confira sua conta e tente atualizar.'}
  }
  box.ontoggle=()=>{if(box.open)load()};
  const destination=box.querySelector('[data-destination]');
  let chosenGroup='';
  destination.onchange=()=>{
    for(const input of box.querySelectorAll('[data-campaign]')){
      const url=taggedLink(campaign(input.dataset.campaign,destination.value),'grifo');
      input.value=input.dataset.campaign==='whatsapp'?groupLink(url,chosenGroup):url;
    }
  };
  groupPicker(box.querySelector('[data-aud-group]'),code=>{chosenGroup=code;destination.onchange()});
  for(const input of box.querySelectorAll('input[readonly]')){
    input.onclick=()=>input.select();
    input.nextElementSibling.onclick=async()=>{
      try{await navigator.clipboard.writeText(input.value);app.toast('Link copiado')}
      catch{input.focus();input.select();app.toast('Link selecionado. Toque em Copiar.')}
    };
  }
  period.onchange=load;
  box.querySelector('[data-refresh-audience]').onclick=load;
}
export function campaign(id,destination){
  const ig=Object.hasOwn(placements,id);
  const tag=ig?'instagram&utm_content='+(id==='ig-bio'?'link_in_bio':id):id;
  const section=destination|| (id==='no-dawn'?'#games':id==='ig-profissional'?'#contraponto':'');
  return 'https://www.universogryphon.com.br/?utm_source='+tag+section;
}
export const audiencePanel=`<details id="ug-audience"><summary>Acessos ao site</summary>
  <div class="ug-actions"><select aria-label="Período dos acessos"><option value="1">Hoje</option>
    <option value="7" selected>Últimos 7 dias</option><option value="21">Últimos 21 dias</option><option value="30">Últimos 30 dias</option><option value="90">Últimos 90 dias</option></select>
    <button type="button" class="tool" data-refresh-audience>Atualizar</button></div>
  <details class="aud-links"><summary>Links para divulgar</summary><p>Escolha a página de destino e copie o link do canal onde vai postar.</p>
    <label for="aud-destino">Destino</label><select id="aud-destino" data-destination>
      <option value="">Padrão de cada canal</option>
      ${Object.entries(pages).filter(([k])=>!['favoritos','comunidade'].includes(k)).map(([k,name])=>`<option value="#${k}">${name}</option>`).join('')}
    </select>
    <div data-aud-group></div>
    ${[...Object.keys(placements),'whatsapp','facebook','no-dawn','substack','youtube'].map(id=>`<label for="aud-${id}">${placements[id]||sources[id]}</label><div><input id="aud-${id}" data-campaign="${id}" readonly value="${esc(taggedLink(campaign(id),'grifo'))}"><button type="button" class="tool" aria-label="Copiar link · ${placements[id]||sources[id]}">Copiar</button></div>`).join('')}
  </details>
  <div role="status"></div>
</details>`;
