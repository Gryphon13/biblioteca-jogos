import {discard,protect,localCopy} from './edicao.js?v=ug168';
import {plain,valid,markup,safe,visible} from './carta-layout.js?v=ios131';
const site='https://www.universogryphon.com.br/';
export function signup(app){
  const form=document.getElementById('carta-form');
  if(!form)return;
  const status=form.querySelector('[role=status]');
  let pending=false,checked=0;
  async function check(){
    if(pending||Date.now()-checked<600000||document.hidden||!form.getClientRects().length)return;
    pending=true;
    try{
      const data=await app.api('/functions/v1/ug-carta',{access:false,method:'POST',body:JSON.stringify({action:'health'})});
      if(data?.pending){setTimeout(visible,1500);return}
      const available=data?.ready===true;
      form.elements.email.disabled=form.querySelector('button').disabled=!available;
      if(!available)status.textContent='Inscrições temporariamente pausadas.';
      else if(!checked||status.hasAttribute('data-paused'))status.textContent='';
      status.toggleAttribute('data-paused',!available);
      checked=Date.now();
    }catch{status.textContent='Não consegui verificar a disponibilidade da Carta.'}
    finally{pending=false}
  }
  const visible=()=>{
    const r=form.getBoundingClientRect();
    if(r.bottom>0&&r.top<innerHeight)check();
  };
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>{if(entries.at(-1)?.isIntersecting)visible()});
    observer.observe(form);
  }else{
    addEventListener('scroll',visible,{passive:true});addEventListener('resize',visible);
    addEventListener('hashchange',visible);requestAnimationFrame(visible);
  }
  document.addEventListener('visibilitychange',visible);
  form.onsubmit=async e=>{
    e.preventDefault();
    const button=form.querySelector('button'),status=form.querySelector('[role=status]');
    if(button.disabled)return;
    button.disabled=true;
    status.textContent='Conferindo…';
    try{
      const data=await app.api('/functions/v1/ug-carta',{access:false,method:'POST',
        body:JSON.stringify({action:'subscribe',email:form.elements.email.value,consent:true,website:form.elements.website.value})});
      if(!data?.ok)throw Error();
      form.reset();
      status.textContent='Se for uma inscrição nova, confirme pelo e-mail em até 48 horas. Confira também o spam.';
    }catch(err){status.textContent=err.message||'Não foi possível fazer o cadastro agora.'}
    finally{button.disabled=false}
  };
}
export function digest(articles,{news,videos,picks}){
  const groups=[
    ['Contraponto',articles.map(a=>[a.content.title,a.content.subtitle,site+'?via=carta#contraponto/ler/'+encodeURIComponent(a.id)])],
    ['Na mira do Grifo',picks.map(a=>[a.title,a.phrase,site+'?via=carta#obra/'+encodeURIComponent(a.id)])],
    ['Vídeos indicados',videos.map(a=>[a.annotation?.headline||a.title,a.annotation?.phrase,a.url])],
    ['Notícias fixadas',news.map(a=>[a.annotation?.headline||a.title,a.annotation?.phrase,a.url])]
  ];
  return ['Carta do Grifo',...groups.filter(([,rows])=>rows.length).map(([name,rows])=>
    name+'\n'+rows.map(([title,note,url])=>[title,note?.trim(),url].filter(Boolean).join('\n')).join('\n\n')),'Até a próxima!\nUniverso Gryphon\n'+site].join('\n\n');
}
const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'});
const weekStart=day=>new Date(Date.parse(day)-6*86400000).toISOString().slice(0,10);
export function weeklyQuery(now=new Date()){
  const day=calendar.format(now),from=weekStart(day);
  return '/rest/v1/cp_articles?select=id,content->>title,content->>subtitle,content->>date,content->>image,content->>artist,content->>track,content->>spotify&status=eq.published'+
    '&content->>date=gte.'+from+'&content->>date=lte.'+day+'&order=content->>date.desc,id';
}
export async function review(root,app){
  const call=async(action,params={})=>{
    if(!app.owner()||!await app.ensureSession()||!app.owner())throw Error('Entre como curador.');
    const data=await app.api('/functions/v1/ug-carta',{method:'POST',body:JSON.stringify({action,...params})});
    if(!data?.week||!app.owner())throw Error('Edição indisponível.');
    return data;
  };
  const $=q=>root.querySelector(q);
  let state,layout,busy=false,suggestions=[],regular,drag,baseline;
  const clone=x=>structuredClone(x);
  const date=x=>x.split('-').reverse().join('/');
  const email='universogryphon@gmail.com';
  const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date());
  const blank=()=>({group:'Em destaque',title:'',source:'',url:'',note:'',image:''});
  const initial=()=>({preheader:'',intro:'Bem-vindo à Carta do Grifo!',blocks:[],closing:'Até a próxima!\nFábio Souza · Universo Gryphon'});
  async function suggest(){
    const now=new Date(),day=calendar.format(now),from=weekStart(day);
    const rows=await app.api(weeklyQuery(now),{access:false}),{picks,videos,news,grifos=[]}=app.letterPicks();
    const media=(group,a)=>({group,title:a.annotation?.headline||a.title,url:a.url,source:a.source||'',
      image:a.annotation?.image||a.image||'',note:a.annotation?.phrase||'',mark:a.annotation?.mark||null});
    suggestions=[
      ...rows.flatMap(a=>[{group:'Contraponto',title:a.title,note:a.subtitle||'',image:a.image||'',url:site+'?via=carta#contraponto/ler/'+encodeURIComponent(a.id)},
        ...(a.track&&safe(a.spotify)?[{group:'Para ouvir enquanto lê',title:[a.track,a.artist].filter(Boolean).join(' · '),url:a.spotify.split('?')[0]}]:[])]),
      ...grifos.filter(g=>{
        const date=calendar.format(new Date(g.published_at));
        return date>=from&&date<=day;
      })
        .map(g=>({group:'Grifo nosso',title:g.headline,note:g.subtitle,url:site+'?via=carta#escolhas/'+g.id})),
      ...picks.map(a=>({group:'Na mira do Grifo',title:a.title,note:a.phrase||'',mark:a.mark||null,image:a.image||'',url:site+'?via=carta#obra/'+encodeURIComponent(a.id)})),
      ...videos.map(a=>media('Vídeos indicados',a)),...news.map(a=>media('Notícias fixadas',a))
    ].filter(b=>b.title&&safe(b.url));
  }
  function edit(doc){
    layout=clone(doc?.layout||initial());
    if(doc&&!doc.layout)layout.intro=doc.body;
    if(!doc&&state.week===regular)layout.blocks=clone(suggestions);
    subject.value=doc?.subject||'Carta do Grifo · '+date(state.week);
    form.elements.intro.value=layout.intro;form.elements.preheader.value=layout.preheader;form.elements.closing.value=layout.closing;
    blocks();refresh();
  }
  root.textContent='Conferindo a edição da semana…';
  try{
    state=await call('review');regular=state.week;
    const week=location.hash.split('/')[2];
    if(week&&week!==regular&&state.issues?.some(v=>v.week===week))state=await call('review',{week});
  }catch(e){root.textContent=e.message;return}
  if(!root.isConnected)return;
  root.innerHTML=`<h2>Carta do Grifo</h2><p data-count></p>
    <div class="ug-actions"><select aria-label="Edição" data-issue></select><button class="tool" data-new>Edição especial</button></div>
    <form class="ug-form">
      <label>Assunto<input name="subject" maxlength="150" required></label>
      <label>Pré-cabeçalho<input name="preheader" maxlength="150" placeholder="Resumo que aparece na caixa de entrada"></label>
      <label>Abertura<textarea name="intro" rows="4" maxlength="2000"></textarea></label>
      <div class="ug-actions"><button type="button" class="tool" data-build>Atualizar seleção</button>
      <button type="button" class="tool" data-add>+ Bloco livre</button></div>
      <div data-blocks></div>
      <label>Adicionar à edição<select data-choice><option value="">Escolher da seleção atual…</option></select></label>
      <label>Despedida<textarea name="closing" rows="3" maxlength="2000"></textarea></label>
      <label>Recuperar versão<select data-history></select></label>
      <p data-warn></p>
      <div class="ug-actions"><button class="primary-button" type="submit">Salvar rascunho</button>
      <button type="button" class="tool" data-proof>Receber prévia por e-mail</button></div>
      <p role="status"></p>
    </form>
    <details data-look><summary>Prévia do e-mail</summary><h3></h3><p data-summary></p>
    <div class="ug-actions"><button class="tool" data-size="375px">Celular</button><button class="tool" data-size="620px">Computador</button></div>
    <div data-preview></div><small>O envio inclui o link individual de cancelamento.</small>
    <button class="primary-button" data-send type="button" disabled>Confirmar envio…</button></details>
    <div data-public hidden><a class="ug-link" target="_blank" rel="noopener">Abrir edição publicada ↗</a>
    <div class="ug-actions"><button class="tool" data-copy>Copiar para divulgar</button><button class="tool" data-qr>QR Code</button></div>
    <a data-download hidden download="carta-do-grifo.png"><canvas></canvas>Baixar QR Code</a></div>`;
  const form=$('form'),subject=form.elements.subject,send=$('[data-send]'),status=$('[role=status]'),proof=$('[data-proof]');
  const snapshot=()=>JSON.stringify([subject.value.trim(),layout]);
  const dirty=()=>baseline!==snapshot();
  let original,copy;
  const changed=()=>!!copy&&original!==snapshot();
  protect(form,changed);
  const changeOK=()=>!changed()||confirm(discard);
  const select=$('[data-issue]');
  function action(label,fn){
    const b=document.createElement('button');b.className='tool';b.type='button';b.textContent=label;b.onclick=fn;return b;
  }
  function blocks(open=-1){
    const host=$('[data-blocks]');host.replaceChildren();
    const list=layout.blocks;
    function move(i,j){
      if(j<0||j>=list.length||i===j||busy||state.issue?.approved)return;
      list.splice(j,0,list.splice(i,1)[0]);blocks();refresh();
      host.children[j]?.querySelector('summary').focus();
    }
    list.forEach((b,i)=>{
      const box=document.createElement('details');box.open=i===open;
      box.innerHTML=`<summary></summary><div class="ug-actions"></div>
        <label>Seção<input data-field="group" maxlength="80"></label>
        <label>Título<input data-field="title" maxlength="300"></label>
        <label>Origem<input data-field="source" maxlength="120"></label>
        <label>Texto ou comentário<textarea rows="4" data-field="note" maxlength="2500"></textarea></label>
        <div class="ug-actions" data-mark></div>
        <label>Link<input data-field="url" maxlength="1800"></label>
        <label>Imagem por link<input data-field="image" maxlength="1800"></label>
        <label>Validade da oferta<input type="date" data-field="until"></label>`;
      const summary=box.querySelector('summary');
      const title=()=>summary.textContent=(i+1)+' · '+(b.hidden?'Oculto · ':'')+(b.title||'Bloco livre');
      title();
      for(const f of box.querySelectorAll('[data-field]')){
        const key=f.dataset.field;f.value=b[key]||'';
        f.oninput=()=>{b[key]=f.value;if(key==='note')b.mark=null;title()};
      }
      const note=box.querySelector('textarea');
      box.querySelector('[data-mark]').append(action('Grifar seleção',()=>{
        if(note.selectionStart===note.selectionEnd)return note.focus();
        b.mark=[note.selectionStart,note.selectionEnd];refresh();
      }),action('Limpar grifo',()=>{b.mark=null;refresh()}));
      const replace=$('[data-choice]').cloneNode(true);replace.removeAttribute('data-choice');
      replace.setAttribute('aria-label','Substituir indicação');replace.options[0].textContent='Substituir por…';
      replace.onchange=()=>{if(replace.value!==''&&confirm('Trocar este bloco pela indicação escolhida?')){list[i]=clone(suggestions[+replace.value]);blocks(i);refresh()}else replace.value=''};
      box.append(replace);
      box.querySelector('.ug-actions').append(action('↑ Subir',()=>move(i,i-1)),action('↓ Descer',()=>move(i,i+1)),
        action(b.hidden?'Mostrar':'Ocultar',()=>{b.hidden=!b.hidden;blocks(i);refresh()}),
        action('Retirar',()=>{if(confirm('Retirar este bloco só desta edição?')){list.splice(i,1);blocks();refresh()}}));
      summary.draggable=!state.issue?.approved;
      summary.ondragstart=e=>{drag=i;e.dataTransfer.setData('text/plain',String(i))};
      summary.ondragend=()=>{drag=null};
      box.ondragover=e=>{if(drag!=null)e.preventDefault()};
      box.ondrop=e=>{if(drag!=null){e.preventDefault();move(drag,i);drag=null}};
      host.append(box);
    });
  }
  function refresh(){
    if(copy&&!busy){
      if(changed())copy.write({subject:subject.value,layout});
      else if(copy.edited)copy.clear();
      copy.edited=changed();
    }
    const {week,issue,count,available,accepted,stats}=state;
    const locked=!!issue?.approved,seen=new Set(),warnings=[];
    const entries=visible(layout),invalid=!valid(layout)||!plain(layout).trim()||!subject.value.trim()||plain(layout).length>16000;
    const expired=entries.some(b=>b.until&&b.until<today());
    for(const b of entries){
      if(!b.url)warnings.push('Sem link em “'+b.title+'”');
      if(b.url&&seen.has(b.url))warnings.push('Link repetido em “'+b.title+'”');
      if(b.url)seen.add(b.url);
      if(!b.until&&/R\$|desconto|oferta/i.test(b.title))warnings.push('Confira a validade de “'+b.title+'”');
    }
    if(expired)warnings.push('Há uma oferta vencida. Retire ou atualize antes de enviar.');
    if(layout.blocks.length>35)warnings.push('A Carta tem '+layout.blocks.length+' blocos. Retire blocos até chegar a 35. Os ocultos também contam.');
    else if(invalid)warnings.push('Confira os títulos, os links HTTPS e os limites de 35 blocos e 16.000 caracteres.');
    $('[data-warn]').textContent=warnings.join(' · ');
    const audience=!locked&&count<10?count+' de 10 inscrições confirmadas para iniciar o envio':count===1?'1 inscrição confirmada':count+' inscrições confirmadas';
    $('[data-count]').textContent=(week===regular?'Semana de ':'Edição de ')+date(week)+' · '+audience+' · '+available+' envios disponíveis com margem de segurança';
    for(const el of form.elements)el.disabled=locked||busy;
    select.disabled=busy;$('[data-new]').disabled=busy;
    $('h3').textContent=subject.value;$('[data-summary]').textContent=layout.preheader;
    const preview=$('[data-preview]');preview.innerHTML=markup(layout);
    preview.querySelectorAll('img').forEach(img=>img.onerror=()=>{img.hidden=true;img.style.display='none';$('[data-warn]').textContent+=' · Imagem indisponível'});
    const batch=Math.min(20,available,(locked?state.reserved:count)||0);
    send.textContent=locked?'Retomar pendentes ('+batch+')':'Confirmar envio ('+batch+')…';
    send.disabled=(!locked&&count<10)||busy||dirty()||!issue?.version||!batch||invalid||expired;
    proof.disabled=busy||dirty()||!issue?.version||locked||!available||invalid;
    form.querySelector('[type=submit]').disabled=busy||locked||invalid;
    if(!busy)status.textContent=locked?'Aceitos pela Brevo · '+accepted+' de '+issue.audience+' · '+state.reserved+' pendentes · '+(state.uncertain||0)+' sem confirmação'+
      (stats?' · Últimos 30 dias · '+(stats.delivered??'—')+' entregas · '+(stats.clicks===1?'1 clique':(stats.clicks??'—')+' cliques'):''):
      dirty()?'Salve a versão antes de enviar.':count<10?'O envio requer pelo menos 10 inscrições confirmadas. Você já pode revisar e receber uma prova.':!available?'Cota gratuita indisponível.':'Versão salva. Revise a prévia antes de confirmar.';
    $('[data-public]').hidden=!(locked&&accepted);
  }
  function load(){
    const list=state.issues||[];
    select.replaceChildren(new Option('Semana atual',regular));
    for(const v of list)if(v.week!==regular)select.add(new Option((v.approved?'Enviada · ':'Rascunho · ')+v.subject,v.week));
    if(![...select.options].some(x=>x.value===state.week))select.add(new Option('Edição especial',state.week));
    select.value=state.week;
    const history=$('[data-history]');history.replaceChildren(new Option('Histórico de rascunhos…',''));
    (state.history||[]).forEach((v,i)=>history.add(new Option(new Date(v.saved).toLocaleString('pt-BR')+' · '+v.subject,i)));
    history.onchange=()=>{if(history.value!==''&&changeOK())edit(state.history[+history.value]);history.value=''};
    copy=null;baseline=null;edit(state.issue?.version?state.issue:null);
    original=snapshot();
    if(!state.issue?.approved)copy=localCopy(app.user(),'carta:'+state.week,app.toast,state.issue?.version);
    if(state.issue?.version)baseline=snapshot();
    const backup=copy?.recover();
    if(backup&&Array.isArray(backup.layout?.blocks))edit(backup);
    $('[data-download]').hidden=true;
    $('[data-public] a').href=site+'carta/arquivo.html?edicao='+state.week;
    refresh();
  }
  async function run(action,week=state.week){
    if(busy||!root.isConnected)return;
    busy=true;refresh();status.textContent='Preparando…';
    const {issue,count}=state;
    try{
      state=await call(action,{week,version:issue?.version??null,...(action==='save'?
        {subject:subject.value.trim(),body:plain(layout).trim(),layout}:action==='resume'?{count:state.reserved,approval:'RETOMAR'}:
        action==='send'?{count,approval:'ENVIAR'}:action==='proof'?{approval:'PROVA'}:{})});
      if(action==='save')copy?.clear();
      busy=false;load();
      if(action==='proof')status.textContent='A Brevo aceitou a prévia para '+email+'.';
    }catch(e){busy=false;refresh();select.value=state.week;status.textContent=e.message||'Não foi possível atualizar a edição.'}
  }
  form.oninput=e=>{if(['intro','preheader','closing'].includes(e.target.name))layout[e.target.name]=e.target.value;refresh()};
  form.onsubmit=e=>{e.preventDefault();if(!state.issue?.approved&&valid(layout))run('save')};
  select.onchange=()=>{if(changeOK())run('review',select.value);else select.value=state.week};
  $('[data-new]').onclick=()=>{
    for(let i=1;i<7;i++){
      const key=new Date(Date.parse(regular)+i*86400000).toISOString().slice(0,10);
      if(!(state.issues||[]).some(x=>x.week===key)){if(changeOK())run('review',key);return}
    }
    status.textContent='As seis edições especiais desta semana já foram usadas.';
  };
  function add(b){if(layout.blocks.length>=35){status.textContent='Limite de 35 blocos.';return}layout.blocks.push(b);blocks(layout.blocks.length-1);refresh()}
  $('[data-add]').onclick=()=>add(blank());
  const choice=$('[data-choice]');
  choice.onchange=()=>{if(choice.value!=='')add(clone(suggestions[+choice.value]));choice.value=''};
  const choices=async()=>{await suggest();choice.length=1;suggestions.forEach((b,i)=>choice.add(new Option(b.group+' · '+b.title,i)))};
  $('[data-build]').onclick=async()=>{
    if(!confirm('Substituir os blocos pela seleção atual e manter a abertura e a despedida?'))return;
    busy=true;refresh();
    try{await choices();layout.blocks=clone(suggestions);blocks()}catch{busy=false;refresh();status.textContent='Falha ao atualizar a seleção.';return}
    busy=false;refresh();
  };
  for(const b of root.querySelectorAll('[data-size]'))b.onclick=()=>{$('[data-preview]').style.maxWidth=b.dataset.size};
  proof.onclick=()=>{if(!proof.disabled&&confirm('Enviar apenas uma prévia para '+email+'?'))run('proof')};
  send.onclick=()=>{
    const n=state.issue?.approved?state.reserved:state.count,size=Math.min(20,state.available,n);
    if(!send.disabled&&confirm((state.issue?.approved?'Retomar':'Aprovar e enviar')+' “'+state.issue.subject+'” para '+size+' de '+n+' destinatários agora? '+(size<n?'Os demais ficam para outro lote. ':'')+'A edição ficará pública no arquivo após o primeiro envio aceito.'))run(state.issue?.approved?'resume':'send');
  };
  $('[data-copy]').onclick=async()=>{await navigator.clipboard.writeText(state.issue.subject+'\n'+$('[data-public] a').href);status.textContent='Chamada copiada.'};
  $('[data-qr]').onclick=async()=>{
    const {drawQR}=await import('./links.js?v=ug167');
    await drawQR($('canvas'),$('[data-public] a').href);const a=$('[data-download]');a.href=$('canvas').toDataURL();a.hidden=false;
  };
  let failed=false;try{await choices()}catch{failed=true}
  load();
  if(failed)status.textContent='Seleção atual indisponível. O rascunho salvo foi preservado.';
}
