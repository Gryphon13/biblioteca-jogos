import {cardTools,libraryTools} from './cartoes.js?v=ios128';
import {groupLink,groupPicker,manageGroups} from './grupos.js?v=ios128';
// No Grifo. A zona pública só resolve um endereço por vez.
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const base='https://www.universogryphon.com.br/';
const sections={inicio:'Capa',noticias:'Últimas notícias',analises:'Vídeos',ofertas:'Todas as ofertas',lancamentos:'Agenda','lancamentos/radar':'No radar',games:'Independentes · No Dawn',
 'games-biblioteca':'Jogos',colecoes:'LPs',livros:'Leituras',mesa:'Board games',indica:'Na mira do Grifo',escolhas:'Grifo nosso · Arquivo',
 comunidade:'Comunidade',sobre:'Sobre',contato:'Contato',contraponto:'Contraponto','contraponto/trilhas':'Trilhas','contraponto/autor':'Autor'};
for(const store of ['PSN','Steam','Xbox','Nintendo','Humble'])sections['ofertas/'+store.toLowerCase()]='Ofertas · '+store;
const networks={ig:'Instagram',wa:'WhatsApp',fb:'Facebook',yt:'YouTube',ss:'Substack',qr:'QR Code'};
const sources={google:'Google',outros:'Outros sites',direto:'Origem desconhecida',...Object.fromEntries(Object.values(networks).map(x=>[x.toLowerCase(),x])),qr:'QR Code'};
const normalize=t=>String(t).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const stamp=d=>new Date(d).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'});
const today=d=>new Date(d-10800000).toISOString().slice(0,10);
const choices=map=>Object.entries(map).map(([k,v])=>`<option value="${esc(k)}">${esc(v)}</option>`).join('');
const num=n=>n.toLocaleString('pt-BR');
const btn=(action,text)=>`<button type="button" data-ng="${action}">${text}</button>`;
export const slugify=t=>normalize(t).replace(/[^a-z0-9]+/g,'-').slice(0,60).replace(/^-|-$/g,'');
export function shortURL(slug,ready,via=''){
  const u=new URL(ready?'https://nogrifo.com.br/'+slug:base+'ir/');
  if(!ready)u.searchParams.set('l',slug);
  if(via==='grifo'||Object.hasOwn(networks,via))u.searchParams.set('via',via);
  return u.href;
}
export const linkState=(r,now=Date.now())=>!r.active?'Pausado':r.expires&&Date.parse(r.expires)<=now?'Encerrado':!r.valid?'Revisar':'Ativo';
export function metrics(rows,period,now=Date.now()){
  const since=period?today(now-(period-1)*86400000):'';
  let hits=0;const channels={};
  for(const {stats} of rows)for(const [day,key,n] of stats){
    if(day<since)continue;
    hits+=n;channels[key]=(channels[key]||0)+n;
  }
  return {hits,channels:Object.entries(channels).sort((a,b)=>b[1]-a[1])};
}
function bars(data){
  return data.channels.map(([k,n])=>`<div class="ng-source"><span>${esc(sources[k]||k)}</span><meter min="0" max="${data.hits}" value="${n}"></meter><b>${num(n)}</b></div>`).join('')||'<small>Nenhum acesso no período.</small>';
}
export async function loadLinks(app){
  if(!app.owner()||!await app.ensureSession()||!app.owner())throw Error();
  const data=await app.api('/rest/v1/rpc/ng_catalog',{method:'POST',body:'{}'});
  if(!app.owner()||!data?.service)throw Error();
  return data;
}
export async function studioLink(root,app,id,copy){
  try{
    const {service,links}=await loadLinks(app);
    const r=links.find(x=>x.origin==='post:'+id);
    if(!root.isConnected)return;
    if(!r){root.innerHTML='<a class="ug-link" href="#painel/links">Criar link na Central →</a>';return}
    const state=linkState(r),url=shortURL(r.slug,service.ready,'ig');
    root.innerHTML=`<span>No Grifo · ${state}</span> <a class="ug-link" href="#painel/links/${r.slug}">Gerenciar /${r.slug}</a>`;
    if(state==='Ativo'){
      root.insertAdjacentHTML('beforeend',' <button type="button" class="tool">Copiar para o Instagram</button>');
      root.querySelector('button').onclick=()=>copy(url);
      const extra=document.createElement('div');root.append(extra);cardTools(extra,url);
      root.dataset.share=url;
    }
  }catch{root.textContent='Atalhos indisponíveis. O link direto continua disponível.'}
}
export async function showQR(root,slug,ready=true){
  root.innerHTML='<canvas aria-label="QR Code do atalho"></canvas><div class="ug-send"><a class="ug-link">Baixar PNG</a><a class="ug-link">Baixar SVG</a></div>';
  const canvas=root.querySelector('canvas'),[png,svg]=root.querySelectorAll('a');
  try{
    const vector=await drawQR(canvas,shortURL(slug,ready,'qr'));
    png.download='nogrifo-'+slug+'.png';png.href=canvas.toDataURL('image/png');
    svg.download='nogrifo-'+slug+'.svg';svg.href='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(vector);
  }catch{root.textContent='Não foi possível gerar o código.'}
}
export async function drawQR(canvas,url){
  const {default:qr}=await import('./vendor/qr.mjs');
  const code=qr(0,'M');
  code.addData(url);code.make();
  const n=code.getModuleCount(),cell=Math.ceil(960/(n+8));
  canvas.width=canvas.height=cell*(n+8);
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='#081322';
  let path='';
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(code.isDark(y,x)){
    ctx.fillRect((x+4)*cell,(y+4)*cell,cell,cell);
    path+='M'+(x+4)+' '+(y+4)+'h1v1h-1z';
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n+8} ${n+8}" width="1024" height="1024" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path fill="#081322" d="${path}"/></svg>`;
}
export async function manageLinks(root,app){
  let rows,service,library=[],selected=location.hash.split('/')[2]||'',period=30,query='',group='',sort='recent',via='grifo',saving=false;
  const $=s=>root.querySelector(s);
  const data=async()=>{const d=await loadLinks(app);rows=d.links;service=d.service;if(root.isConnected)app.linkCounts?.(rows)};
  try{await data()}catch{
    root.innerHTML='<div class="cr-box">Não foi possível abrir os links. '+btn('retry','Tentar novamente')+'</div>';
    $('button').onclick=()=>manageLinks(root,app);return;
  }
  if(!root.isConnected)return;
  const message=t=>{$('#ng-msg').textContent=t;app.toast(t)};
  const reset=()=>{selected='';via='grifo';history.replaceState({},'','#painel/links')};
  const active=()=>rows.find(r=>r.slug===selected);
  const status=r=>`<span class="ng-state ${({Ativo:'cr-mint',Pausado:'cr-amber',Revisar:'cr-rose'})[linkState(r)]||'cr-muted'}">${linkState(r)}</span>`;
  function screen(){
    root.innerHTML=`<section class="cr-box">
     <div class="cr-bar"><div><div class="eyebrow">NO GRIFO</div><h2>Central de links</h2></div><button data-ng="new" class="ng-primary">＋ Novo link</button></div>
     <small>${service.ready?'nogrifo.com.br · Domínio ativo':'No Grifo em ativação. Por enquanto, os links usam o endereço do Universo Gryphon e continuarão válidos.'} <a href="#painel/integracoes">Integrações →</a></small>
     <div class="ng-metrics"></div>
     <details class="ng-breakdown"><summary>Comparar origens</summary><div id="ng-sources"></div><small>Contamos aberturas, sem identificar pessoas. Use o link de cada rede quando a origem não for informada pelo aplicativo.</small></details>
    </section>
    <section class="cr-box" id="ng-groups"></section><section class="cr-box" id="ng-gallery"></section>
    <div id="ng-msg" role="status"></div><div id="ng-focus"></div>
    <section class="cr-box"><div class="cr-bar"><h2>Meus links</h2><select id="ng-period" aria-label="Período dos acessos"><option value="30">Últimos 30 dias</option><option value="7">Últimos 7 dias</option><option value="1">Hoje</option><option value="0">Desde o início</option></select></div>
     <div class="ng-search"><input id="ng-query" type="search" placeholder="Buscar título ou atalho" aria-label="Buscar título ou atalho">
      <select id="ng-filter" aria-label="Filtrar links">${choices({'':'Todos',list:'Listas compartilhadas',permanent:'Permanentes',campaign:'Campanhas',Ativo:'Ativos',Pausado:'Pausados',Encerrado:'Encerrados',Revisar:'Para revisar'})}</select>
      <select id="ng-sort" aria-label="Ordenar links">${choices({recent:'Recentes',popular:'Mais acessados',name:'A a Z'})}</select></div>
      <div id="ng-rows"></div></section>`;
    $('#ng-period').value=period;$('#ng-period').onchange=e=>{period=+e.target.value;list();if(!$('#ng-form'))detail()};
    $('#ng-filter').value=group;$('#ng-filter').onchange=e=>{group=e.target.value;list()};
    $('#ng-sort').value=sort;$('#ng-sort').onchange=e=>{sort=e.target.value;list()};
    $('#ng-query').value=query;$('#ng-query').oninput=e=>{query=e.target.value;list()};
    libraryTools($('#ng-gallery')).catch(()=>{});
    manageGroups($('#ng-groups'),()=>{if(active()&&!$('#ng-form'))detail()});
    list();detail();
  }
  function list(){
    const summary=metrics(rows,period),review=rows.filter(r=>linkState(r)==='Revisar').length;
    $('.ng-metrics').innerHTML=[[summary.hits,'Aberturas','blue'],[rows.filter(r=>linkState(r)==='Ativo').length,'Ativos','mint'],[review,'Revisar',review?'rose':'purple']].map(([n,t,h])=>`<div><b class="cr-${h}">${num(n)}</b><span>${t}</span></div>`).join('');
    $('#ng-sources').innerHTML=bars(summary);
    const found=rows.filter(r=>(!group||r.kind===group||linkState(r)===group)&&normalize(r.title+' /'+r.slug+' '+r.target).includes(normalize(query.trim()))).map(r=>({...r,hits:metrics([r],period).hits}));
    if(sort==='popular')found.sort((a,b)=>b.hits-a.hits);
    if(sort==='name')found.sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
    $('#ng-rows').innerHTML=found.map(r=>`<article class="ng-row" data-slug="${r.slug}"><button data-ng="open" aria-label="Gerenciar ${esc(r.title)}"><strong>${esc(r.title)}</strong><span class="cr-blue">/${r.slug}</span><small>${status(r)} · ${r.kind==='list'?'Lista compartilhada':r.kind==='campaign'?'Campanha':'Permanente'}${r.expires?' até '+stamp(Date.parse(r.expires)-1):''}</small></button><div class="ng-num"><b>${num(r.hits)}</b><small>acessos</small></div><div class="ng-ops">${linkState(r)==='Ativo'?btn('copy','Copiar'):''}${btn('open','Detalhes')}</div></article>`).join('')||'<p class="cr-empty">Nenhum link corresponde aos filtros.</p>';
  }
  function reveal(){const el=$('#ng-focus');el.scrollIntoView({block:'start'});el.querySelector('input,button')?.focus({preventScroll:true})}
  function detail(){
    const r=active(),el=$('#ng-focus');
    if(!r){if(!el.querySelector('form'))el.replaceChildren();return}
    const url=shortURL(r.slug,service.ready,via);
    const online=linkState(r)==='Ativo';
    el.innerHTML=`<section class="cr-box"><div class="cr-bar"><h3>${esc(r.title)}</h3>${btn('close','Fechar')}</div>
      <small>${status(r)} · Criado em ${stamp(r.created)}${r.origin?' · Automático':''}</small>
      <p class="ng-target">Destino · <a href="${esc(base+r.target)}" target="_blank" rel="noopener">${esc(r.kind==='list'?'Abrir lista filtrada':sections[r.target.slice(1)]||(r.target.startsWith('#obra/')?'Abrir ficha':'Ler ensaio'))} ↗</a></p>
      ${online?`<label>Canal de divulgação<select id="ng-via">${choices({grifo:'Minha divulgação',...networks,'':'Link sem marca'})}</select></label>
      <div data-picker></div>
      <input aria-label="Link para compartilhar" readonly value="${esc(url)}">
      <div class="ng-actions">${btn('sharecopy','Copiar link')}<a data-group-wa target="_blank" rel="noopener noreferrer">WhatsApp ↗</a>${btn('qr','QR Code')}${navigator.share?btn('share','Compartilhar'):''}</div>
      <div id="ng-qr"></div>`:'<p>O atalho está indisponível. Os acessos anteriores continuam no histórico.</p>'}
      <h3>Acessos no período · ${num(metrics([r],period).hits)}</h3>${bars(metrics([r],period))}
      <div class="ng-actions">${r.kind==='list'?btn('remove-list','Excluir atalho'):btn('edit','Editar')+btn('alias','Criar outro atalho')}${btn('toggle',r.active?'Pausar':'Reativar')}</div>
    </section>`;
    if(online){
      const network=$('#ng-via'),input=el.querySelector('input[readonly]');
      network.value=via;network.onchange=e=>{via=e.target.value;detail();$('#ng-via').focus()};
      const update=code=>{
        if(code)network.value=via='wa';
        input.value=groupLink(shortURL(r.slug,service.ready,via),code);
        const wa=groupLink(shortURL(r.slug,service.ready,'wa'),code);
        const intro=r.slug==='nodawn'?'Curte jogo de cartas? Dá uma olhada no No Dawn.':r.title;
        el.querySelector('[data-group-wa]').href='https://wa.me/?text='+encodeURIComponent(intro+' Encontra lá no Grifo. '+wa);
      };
      update('');
      groupPicker(el.querySelector('[data-picker]'),update);
    }
  }
  async function form(mode){
    const editing=mode==='edit',r=mode==='new'?null:active();
    const el=$('#ng-focus');
    el.innerHTML=`<form class="cr-box" id="ng-form"><div class="cr-bar"><h3>${editing?'Editar atalho':'Novo link'}</h3>${btn('cancel','Cancelar')}</div>
      <label>Título<input name="title" required maxlength="155" value="${esc(r?.title)}" placeholder="Ex. Noite de jogos"></label>
      <label>Atalho <span class="ng-prefix">nogrifo.com.br/<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxlength="60" autocapitalize="none" spellcheck="false" ${editing?'readonly':''} value="${editing?r.slug:''}" placeholder="noite"></span></label>
      <small>${editing?'O endereço permanece o mesmo para quem já recebeu o link.':'Use letras minúsculas, números e hífens. Você poderá mudar o destino depois.'}</small>
      <label>Destino no Universo Gryphon<select name="section">${choices({...sections,custom:'Ensaio, jogo ou ficha do acervo'})}</select></label>
      <div id="ng-custom"><label>Buscar obra ou ensaio<input type="search" placeholder="Título, artista ou autor"></label><label>Resultado<select name="ngitem"></select></label></div>
      <div class="ng-pair"><label>Tipo<select name="kind"><option value="permanent">Permanente</option><option value="campaign">Campanha</option></select></label>
      <label id="ng-end">Último dia (opcional)<input name="expiry" type="date"></label></div>
      <p role="alert" class="cr-rose"></p><button type="submit" class="ng-primary">${editing?'Salvar alterações':'Criar link'}</button></form>`;
    const f=$('#ng-form'),{slug,title,section,kind,expiry}=f.elements,item=f.elements.namedItem('ngitem');
    const err=f.querySelector('[role=alert]');
    let typed=editing;
    slug.oninput=()=>{typed=!!slug.value};
    title.oninput=()=>{if(!typed)slug.value=slugify(title.value)};
    const dest=r?.target||'#inicio';
    section.value=Object.hasOwn(sections,dest.slice(1))?dest.slice(1):'custom';
    kind.value=r?.kind||'permanent';
    expiry.value=r?.expires?today(Date.parse(r.expires)-1):'';
    kind.onchange=()=>{$('#ng-end').hidden=kind.value!=='campaign'};kind.onchange();
    const search=$('#ng-custom input');
    search.oninput=()=>{
      const records=library.filter(x=>normalize(x.title+' '+x.creator).includes(normalize(search.value)));
      item.innerHTML=records.map(x=>`<option value="${esc(x.id.startsWith('cp:')?'#contraponto/ler/'+x.id.slice(3):'#obra/'+x.id)}">${esc(x.kind+' · '+x.title+' · '+(x.creator||''))}</option>`).join('');
      if(!search.value&&dest!=='#inicio'&&section.value==='custom'&&r&&!Object.hasOwn(sections,dest.slice(1)))item.value=dest;
    };
    section.onchange=async()=>{
      const custom=section.value==='custom';
      $('#ng-custom').hidden=!custom;item.required=custom;
      if(!custom)return;
      if(library.length){search.oninput();return}
      item.innerHTML='<option value="">Buscando o acervo…</option>';
      try{
        const list=[];
        for(;;){
          const part=await app.api('/rest/v1/ug_linkable?select=id,title,kind,creator&order=title,id&limit=500&offset='+list.length);
          list.push(...part);if(part.length<500)break;
        }
        library=list;search.oninput();
      }catch{err.textContent='Não consegui carregar o acervo. Escolha uma seção ou tente novamente.'}
    };
    section.onchange();reveal();
    f.onsubmit=async e=>{
      e.preventDefault();
      let expires=kind.value==='campaign'&&expiry.value?new Date(Date.parse(expiry.value+'T00:00:00-03:00')+86400000).toISOString():null;
      if(editing&&r.expires&&expiry.value===today(Date.parse(r.expires)-1)&&kind.value==='campaign')expires=r.expires;
      if(expires&&Date.parse(expires)<=Date.now()&&expires!==r?.expires){err.textContent='Escolha uma data de hoje em diante.';return}
      const body={title:title.value.trim(),kind:kind.value,target:section.value==='custom'?item.value:'#'+section.value,expires};
      if(!editing)body.slug=slug.value;
      if(!body.title||!body.target){err.textContent='Escolha o título e o destino.';return}
      await save(editing?r:null,body,err);
    };
  }
  async function save(r,changes,err){
    if(saving)return;
    saving=true;
    try{
      if(!await app.ensureSession()||!app.owner())throw Error('Entre novamente para continuar.');
      const path=r?'?slug=eq.'+r.slug+'&updated=eq.'+encodeURIComponent(r.updated):'';
      const changed=await app.api('/rest/v1/ug_links'+path,{method:r?'PATCH':'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(changes)});
      if(!changed?.length)throw Error('O link mudou em outro aparelho. Atualize a página.');
      selected=changed[0].slug;
      await data();screen();reveal();message('Atalho salvo.');
    }catch(e){
      const text=/duplicate|unique/i.test(e.message)?'Este atalho já existe. Escolha outro nome.':/outro aparelho|Entre novamente/.test(e.message)?e.message:'Não foi possível salvar. Confira o atalho, a conexão e o destino.';
      if(err)err.textContent=text;else message(text);
    }finally{saving=false}
  }
  root.onclick=async e=>{
    const b=e.target.closest('[data-ng]');if(!b||saving)return;
    const action=b.dataset.ng,slug=b.closest('[data-slug]')?.dataset.slug||selected;
    const r=rows.find(x=>x.slug===slug);
    if(action==='open'){selected=slug;via='grifo';detail();reveal();return}
    if(action==='close'){reset();detail();return}
    if(action==='cancel'){$('#ng-focus').replaceChildren();detail();return}
    if(['new','edit','alias'].includes(action))return form(action);
    if(!r)return;
    if(action==='remove-list'&&r.kind==='list'){
      if(!confirm('Excluir /'+slug+' e suas estatísticas? Quem recebeu esse atalho perderá o acesso por ele. A coleção ficará intacta.'))return;
      saving=true;
      try{
        if(!await app.ensureSession()||!app.owner())throw Error();
        const removed=await app.api('/rest/v1/ug_links?kind=eq.list&slug=eq.'+slug+'&updated=eq.'+encodeURIComponent(r.updated),{method:'DELETE',headers:{Prefer:'return=representation'}});
        if(!removed?.length)throw Error();
        reset();await data();screen();message('Atalho excluído.');
      }catch{message('Não foi possível confirmar a exclusão. Atualize a página.')}
      finally{saving=false}
      return;
    }
    if(action==='toggle'){
      if(r.active&&!confirm('Pausar /'+r.slug+'? O histórico será preservado.'))return;
      return save(r,{active:!r.active});
    }
    const url=action==='copy'?shortURL(slug,service.ready,'grifo'):$('#ng-focus input[readonly]')?.value;
    if(action==='qr'){
      await showQR($('#ng-qr'),slug,service.ready);
    }else if(action==='share')await navigator.share({url}).catch(error=>{
      if(error.name!=='AbortError')message('Use Copiar link para compartilhar este endereço.');
    });
    else if(['copy','sharecopy'].includes(action)){
      try{await navigator.clipboard.writeText(url);message('Link copiado.')}
      catch{if(action==='copy'){selected=slug;via='grifo';detail();reveal()}$('#ng-focus input[readonly]')?.select();message('Selecione Copiar no aparelho.')}
    }
  };
  screen();if(active())reveal();
}
