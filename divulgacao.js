import {needsPostLink,publishedLink,postLink} from './supabase/functions/ug-instagram/story-link.js?v=ios143';
import {takePost,extraWarning} from './extra-post.js?v=ios142';
import {publicEdition} from './edicoes.js?v=ios135';
import {protect,discard} from './edicao.js?v=ios136';
import {libraryTools} from './cartoes.js?v=ios147';
import {pageURL,preferredLink} from './compartilhar.js?v=ios147';
import {themeDraft,pauta,replaceMissingPhotos,musicMode,musicQuery,musicURL,hashtagCount,suggestedCaption,storyCaption,oneLine,fullSentence} from './pauta.js?v=ios146';
import {studioLink} from './links.js?v=ios147';
import {campaign,taggedLink} from './audiencia.js?v=ios144';
import {rankEditor,freshRanking,rankingMessage,withoutRankShortcut} from './ranking.js?v=ios146';
import {paint,checkRank} from './ranking-art.js?v=ios146';
import {money,shortDate,deadline} from './arte.js?v=ios146';
const today=()=>new Date(Date.now()-10800000).toISOString().slice(0,10);
const week=()=>Math.floor((Date.parse(today())-4*86400000)/604800000);
const fresh=date=>date&&date>=new Date(Date.now()-86400000).toISOString().slice(0,10);
const statusNames={draft:'Rascunho',approved:'Aprovado',archived:'Arquivado',idea:'Sugestão'};
const external=url=>/^https:\/\/[^\s]+$/i.test(url||'');
async function edition(name){
  if(['portal','releases','store'].includes(name))return publicEdition(name);
  for(const base of ['https://raw.githubusercontent.com/Gryphon13/biblioteca-jogos/edicoes/','']){
    try{
      const res=await fetch(base+'data/'+name+'.json',{cache:'no-cache',credentials:'omit',signal:AbortSignal.timeout(11000)});
      if(res.ok)return await res.json();
    }catch{/* Tentar a edição incluída no site */}
  }
  return null;
}
function catalog(base,psn,xbox){
  const result=new Map();
  for(const source of [base,psn,xbox]){
    if(!source)continue;
    for(const row of source.games){
      const checked=source===base?source.checked?.[row.shop]:source.checked;
      if(!fresh(checked)||row.member||!row.discount||!row.price||(row.until&&Date.parse(row.until)<=Date.now()))continue;
      const history=source.history?.[row.id]||[];
      const low=history.length>1&&history.some(([,p])=>p>row.price)&&history.every(([,p])=>p>=row.price);
      const {title,shop,id,url,price,discount,currency,until}=row;
      result.set(id,{title,shop,id,url,price,discount,currency,until,low});
    }
  }
  return result;
}
function offerCaption(item){
  return item.title+' — '+money(item)+' · '+[item.shop,item.platform,item.discount&&item.discount+'% de desconto'].filter(Boolean).join(' · ');
}
function suggestions(ctx,prices,releases,news,articles,stats,assets,saved,jobs,rules){
  const ideas=[],date=today(),w=week();
  function add(key,kind,headline,subtitle,section,items,copy,until=''){
    if(!items.length)return;
    const body=copy+'\n\n'+items.map(offerCaption).join('\n')+
      (until?'\n\nAté '+deadline(until)+' (Brasília).' :'');
    const caption=suggestedCaption(body,'\n\nLink na bio. #UniversoGryphon'+(key.startsWith('garimpo')?' #GarimpoDoGryphon':''));
    ideas.push({id:key+'-'+(key==='noticias'||key==='agenda'||key.startsWith('garimpo-')?date:w),status:'idea',content:{kind,headline,subtitle,section,date,items,caption,until,montage:true}});
  }
  const recent=new Set(saved.filter(x=>jobs.some(j=>j.post===x.id&&['sent','queued'].includes(j.state)&&Date.parse(j.updated)>Date.now()-28*86400000)).flatMap(x=>[x.content.headline,x.content.workId,...x.content.items.map(i=>i.title)].filter(Boolean)));
  const pool=(assets?.entries||[]).map(x=>({...prices.get(x.id),...x,line:fullSentence(x.line,148)})).filter(x=>x.line&&x.shop&&!recent.has(x.title));
  const half=new Date(date+'T12:00Z').getUTCDay();
  const slot=w*2+Number(half===0||half>=4);
  function editionOf(key,shop,entries,title,note){
    const seen=new Set();
    const items=entries.filter(x=>!seen.has(x.title)&&seen.add(x.title)).slice(0,5);
    if(items.length!==5)return;
    const until=items.every(r=>r.until)?items.map(r=>r.until).sort()[0]:'';
    const destination=key.match(/^garimpo-(psn|steam|xbox|nintendo|humble)$/)?.[1];
    add(key,'Garimpo do Gryphon',title,shop==='Humble'?'Humble · preços em dólar americano':shop+' · preços em reais',destination?'#ofertas/'+destination:'#ofertas',items,note,until);
    const idea=ideas.at(-1);
    idea.id=key+'-'+(key==='garimpo-extra'?date:slot);
    idea.content.theme=(slot+ideas.length)%4;
    idea.content.caption=idea.content.caption.replace('Link na bio.', 'Notas da crítica por plataforma e do público geral no Metacritic.\n\nQuer ver o que mais entrou em promoção? Encontra lá no Grifo. Link na bio.');
  }
  const offers=pool.filter(x=>x.currency==='BRL');
  const special=offers.filter(x=>x.low&&x.discount>=75&&x.score>=80);
  if(special.length)editionOf('garimpo-extra','Especial',[...special,...offers],'Garimpo extra','Um dos menores preços que já apareceram por aqui me fez voltar às ofertas. Olha o que mais encontrei.');
  const mix=offers.slice().sort((a,b)=>Number(b.low)-Number(a.low)||b.score+b.discount*.45+b.audience*2-a.score-a.discount*.45-a.audience*2);
  const rotated=mix.slice(slot%5).concat(mix.slice(0,slot%5));
  editionOf('garimpo-semana','Várias lojas',rotated,'5 achados da semana','Cinco jogos em promoção. Qual deles você começaria hoje?');
  for(const [key,shop] of Object.entries({psn:'PS Store',steam:'Steam',xbox:'Xbox',nintendo:'Nintendo',humble:'Humble'})){
    const rows=pool.filter(x=>x.shop===shop);
    const offset=(slot%2)*Math.max(0,rows.length-5);
    editionOf('garimpo-'+key,shop,rows.slice(offset).concat(rows.slice(0,offset)),shop+' em oferta','Cinco ofertas da '+shop+'. Qual delas vale o fim de semana?');
  }
  function pick(metric,rows){
    const top=(stats?.items||[]).filter(s=>s.metric===metric).sort((a,b)=>b.hits-a.hits).map(s=>rows.find(r=>s.label===r.title)).find(Boolean);
    return top||rows[w%rows.length];
  }
  const keyOf=t=>t.toLowerCase().replace(/[^a-z0-9]/g,'');
  const games=ctx.games().map(w=>{
    const shot=pool.find(i=>keyOf(i.title)===keyOf(w.title));
    return {...w,line:shot?.line,shot,cover:shot?.scene||w.cover};
  });
  ideas.push(...pauta({reference:ctx.reference,works:ctx.works(),games,articles,news:news?.items||[],releases:releases||[],
    rules:Object.fromEntries(rules.map(r=>[r.name,r])),date,week:w,pick,recent,saved}));
  return ideas;
}
function warning(data,prices){
  if(data.rankingVersion)return checkRank(data);
  if(data.until&&Date.parse(data.until)<=Date.now()||data.items.some(i=>i.until&&Date.parse(i.until)<=Date.now()))return 'O prazo desta seleção acabou.';
  if(['#inicio','#noticias'].includes(data.section)&&data.date!==today())return 'As notícias são de outra data. Confira a pauta de hoje.';
  if(data.section==='#lancamentos'&&data.items.some(x=>x.date<today()))return 'A agenda mudou. Escolha novas datas.';
  if(data.items.some(i=>i.price!=null)){
    if(!data.until&&!fresh(data.date))return 'Seleção antiga. Prepare um novo Garimpo com os valores atuais.';
    if(!prices)return 'Conferindo os preços…';
    const changed=data.items.find(i=>prices.get(i.id)?.price!==i.price||prices.get(i.id)?.currency!==i.currency);
    if(changed)return 'Preço alterado ou indisponível para '+changed.title+'. Atualize a seleção.';
  }
  return '';
}
export async function mountStudio(root,ctx){
  const {app,request,esc,isAdmin}=ctx;
  root.innerHTML=`<section id="ug-studio"><a class="ug-link" href="#painel">‹ Curadoria</a> · <a class="ug-link" href="#painel/links">Central de links ↗</a>
    <div class="ug-head"><span>Área privada</span><h1>Central de divulgação</h1></div><section id="studio-cards" class="cr-box"></section>
    <p>Revise as artes e a legenda. A data é só um lembrete. Para publicar, confirme o envio agora para @universo.gryphon ou finalize o post pelo iPhone.</p>
    <details id="ig-week"><summary>Programação editorial sugerida</summary>
    <p>Segunda · No radar e Garimpo<br>Terça · Garimpo por loja<br>Quarta · Da minha estante<br>Quinta · Na vitrola e Garimpo<br>Sexta · Jogos à mesa e o que jogar no fim de semana?<br>Sábado · Vale o play?<br>Domingo · Contraponto</p>
    <small>Independentes e edições extras entram quando houver novidades. A pauta não agenda publicações sozinha.</small></details>
    <p id="studio-reminders" hidden></p><div class="studio-layout"><aside><label for="studio-essay">Tema da semana</label>
    <select id="studio-essay" disabled><option>Buscando ensaios publicados…</option></select>
    <button class="tool" type="button" id="studio-compose" disabled>Preparar para revisão</button>
    <button type="button" id="new-rank" class="tool">Criar ranking</button><label for="studio-list">Sua pauta</label>
    <select id="studio-list" disabled><option>Buscando rascunhos…</option></select>
    <small id="studio-info" role="status">Conferindo as sugestões da semana…</small></aside>
    <div id="studio-editor"></div><details id="ig-history"></details></div></section>`;
  libraryTools(root.querySelector('#studio-cards')).catch(()=>{});
  const box=root.firstElementChild,$=q=>box.querySelector(q),select=$('#studio-list'),editor=$('#studio-editor');
  let saved=[],ideas=[],current,prices,story=false,dirty=false,busy=false,loaded=false,file=null;
  const active=()=>isAdmin()&&box.isConnected;
  const source=()=>saved.find(r=>r.id===current?.id)||ideas.find(r=>r.id===current?.id);
  const pending=()=>ideas.filter(r=>!saved.some(s=>s.id===r.id));
  const storyTexts=new Map(),storyEdits=new Map();
  protect(box,()=>dirty||storyEdits.size>0);
  let jobs=[],peak=19,reserves=[],kits=[],storyKits=[],historyReady=false;
  const jobFor=id=>jobs.find(j=>j.post===id);
  const locked=id=>['queued','running','sending','sent','uncertain'].includes(jobFor(id)?.state);
  const dateTime=d=>new Date(d).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  const schedule=()=>{
    let next=Date.parse(today()+'T'+String(peak).padStart(2,'0')+':00:00-03:00');
    if(next<Date.now()+900000)next+=86400000;
    while(jobs.some(j=>j.state==='queued'&&Math.abs(Date.parse(j.due)-next)<3600000))next+=3600000;
    return next;
  };
  async function instagram(body){
    if(!await app.ensureSession()||!active())throw Error('Entre novamente.');
    return app.api('/functions/v1/ug-instagram',{method:'POST',body:JSON.stringify(body)});
  }
  const collabLabels={solo:'Só @universo.gryphon',pending:'Convite pendente',confirmed:'Colaboração confirmada'};
  const collabOptions=Object.entries(collabLabels).map(([v,label])=>`<option value="${v}">${label}</option>`).join('');
  const collabInfo=j=>j.state==='sent'?collabLabels[j.collaboration]||'Sem registro':
    j.collaboration==='pending'&&['queued','running','sending'].includes(j.state)?'Com convite a @fabiosouza.psi':'';
  function refreshPublish(){
    const j=jobFor(current.id),block=locked(current.id);
    const states={queued:'Agendado para',running:'Preparando na Meta',sending:'Enviando',sent:j?.manual?'Publicado pelo celular':'Publicado',uncertain:'A conferir',failed:'Falha',canceled:'Cancelado'};
    $('#ig-receipt').innerHTML=j?`<b>${states[j.state]} · ${dateTime(j.state==='queued'?j.due:j.updated)}</b> ${esc(j.result||'')} ${esc(collabInfo(j))}
      ${/^https:\/\/(www\.)?instagram\.com\//.test(j.link)?`<a class="ug-link" href="${esc(j.link)}" target="_blank" rel="noopener">Ver publicação ↗</a>`:''}`:'';
    if(block)$('#ig-swap').hidden=true;
    $('#ig-cancel').hidden=busy||j?.state!=='queued';
    const c=current.content,music=musicMode(c),track=c.music||{};
    const savedPost=!dirty&&['draft','approved'].includes(current.status);
    const unavailable=block||story||!historyReady||!savedPost;
    const problem=!!$('#studio-alert').textContent||!!(c.extraId||c.grifoId)&&current.status!=='approved';
    $('#ig-delivery-box').hidden=story||j?.state==='sent';
    $('#ig-delivery').disabled=block||busy||!historyReady||current.status==='archived';
    $('#ig-invite').disabled=$('#ig-delivery').disabled;
    $('#ig-invite-hint').textContent=c.inviteProfessional===true?
      (music||c.delivery==='manual'?'No iPhone, convide @fabiosouza.psi ao publicar.':'Ao publicar, a Central enviará o convite a @fabiosouza.psi.')+' Aceite pelo perfil profissional e confirme no histórico.':
      'A publicação fica apenas em @universo.gryphon.';
    $('#ig-collab-record').hidden=story||j?.state!=='sent';
    if(j?.state==='sent'&&$('#ig-outcome').dataset.saved!==j.collaboration){
      $('#ig-outcome').value=j.collaboration;
      $('#ig-outcome').dataset.saved=j.collaboration;
    }
    $('#ig-update').disabled=busy||!j||$('#ig-outcome').value===j.collaboration;
    $('#ig-music').hidden=!music;
    for(const input of box.querySelectorAll('[data-music]'))input.readOnly=$('#ig-delivery').disabled;
    $('#ig-track-copy').disabled=!track.title?.trim();
    const listen=$('#ig-listen');
    listen.hidden=!musicQuery(track)&&!track.url;
    listen.href=musicURL(track);
    listen.textContent=musicURL(track)===track.url?'Ouvir referência ↗':'Buscar gravação ↗';
    const excessTags=hashtagCount(c.caption)>5;
    $('#ig-form').hidden=c.delivery==='manual'||music||unavailable||problem||excessTags;
    $('#ig-phone').hidden=block||story||current.status==='archived';
    $('#studio-story-tools').hidden=!story||current.status==='archived';
    for(const group of editor.querySelectorAll('[data-feed-only]'))group.hidden=story;
    $('#ig-history').hidden=story;
    $('#story-save').hidden=!storyEdits.has(current.id)||current.status==='idea';
    $('#studio-copy').hidden=story;
    const post=publishedLink(j,current.id,current.revision);
    if(c.rankingVersion&&needsPostLink(c)){
      const field=$('#studio-wa');
      if(field.dataset.post!==(post||'')){
        field.value=rankingMessage(c.whatsapp,post);
        field.dataset.post=post||'';
      }
      $('#studio-wa-hint').hidden=!!post;
      if(!field.value.trim())$('#studio-copy-wa').disabled=true;
    }
    const showLink=!!post||(c.grifoId?!!grifoLink:!needsPostLink(c));
    $('#studio-link').hidden=!showLink;
    $('#studio-link').textContent=post?'Copiar link da publicação':'Copiar link do Story';
    $('#story-sticker-name').parentElement.hidden=!showLink;
    $('#story-sticker-name').textContent=post?'Ver publicação':$('#story-sticker-name').dataset.label;
    $('#story-sticker').hidden=!showLink;
    $('#studio-files p').hidden=story||!showLink;
    const longStory=$('#story-text').value.length>90;
    $('#story-save').disabled=busy||current.status==='idea'||longStory||!oneLine($('#story-text').value)||!storyEdits.has(current.id);
    $('#story-text').readOnly=busy;
    $('#story-email').disabled=!story||!savedPost||busy||problem||longStory||!file;
    const storySent=storyKits.find(k=>k.post===current.id&&k.revision===current.revision)?.accepted;
    $('#story-hint').textContent=!savedPost?'Volte ao Feed e salve o rascunho para enviar o Story.':
      problem?($('#studio-alert').textContent?'':'Conclua a revisão no Feed para enviar a arte.'):storySent?'Story enviado em '+dateTime(storySent)+' (Brasília).':
      post?'O e-mail inclui o link da publicação no Instagram.':
      showLink?'Você recebe a arte, a legenda curta e o endereço para a figurinha de link. A publicação fica com você.':
      'Você recebe a arte e a legenda do Story.';
    for(const b of box.querySelectorAll('[data-format]'))b.disabled=busy;
    $('#ig-email').disabled=unavailable||busy||problem||excessTags||music&&!track.title?.trim();
    $('#ig-record').hidden=story||block||!['draft','approved'].includes(current.status);
    $('#ig-manual').disabled=!savedPost||!historyReady||busy||block||!!(c.extraId||c.grifoId)&&problem;
    $('#ig-record-hint').textContent=dirty?'Salve as alterações para registrar o post.':'Só atualiza o histórico do feed. A postagem não será repetida.';
    const sent=kits.find(k=>k.post===current.id&&k.revision===current.revision)?.accepted;
    $('#ig-hint').textContent=!savedPost?'Salve o rascunho para enviar a versão atual ao seu e-mail.':
      music&&!track.title?.trim()?'Informe a faixa antes de enviar por e-mail.':
      sent?'Enviado ao seu e-mail em '+dateTime(sent)+' (Brasília).':'O envio para seu e-mail mantém o estado da pauta.';
    if(block){
      for(const id of ['studio-reset','studio-approve','studio-archive','studio-save'])$('#'+id).hidden=true;
    }
    for(const input of box.querySelectorAll('#studio-head,#studio-text,#studio-wa,#studio-line,#studio-slide,#studio-tag'))input.readOnly=block||busy||current.status==='archived';
    for(const input of box.querySelectorAll('#studio-photo,#studio-theme,#studio-restore,#studio-type'))input.disabled=block||busy||current.status==='archived';
    if($('#ranking-panel'))$('#ranking-panel').disabled=block||busy||current.status==='archived';
    for(const v of box.querySelectorAll('#rank-score,#rank-award'))v.disabled=block||busy||current.status==='archived';
    $('#ig-reminder').hidden=block||story||current.status==='archived';
    $('#ig-slot').textContent=c.reminderAt?'Lembrete para '+dateTime(c.reminderAt)+' (Brasília). Não publica sozinho.':'Só aparece na Central. Salve a pauta para guardar o lembrete.';
    $('#ig-clear-date').hidden=!c.reminderAt;
    $('#ig-send').textContent=current.status==='approved'?'Publicar agora':'Aprovar e publicar agora';
  }
  async function history(){
    jobs=await request('ug_envios?select=post,revision,state,due,updated,result,link,manual,collaboration&order=updated.desc');
    if(!active())return;
    historyReady=true;
    $('#ig-history').innerHTML=jobs.length?`<summary>Histórico de envios · ${jobs.length}</summary>`+jobs.map(j=>`<p><button class="ug-link" data-history="${esc(j.post)}">${esc(saved.find(s=>s.id===j.post)?.content.headline||j.post)}</button> · ${dateTime(j.due)} · ${{queued:'Agendado',running:'Preparando',sending:'Enviando',sent:j?.manual?'Publicado pelo celular':'Publicado',uncertain:'A conferir',failed:'Falha',canceled:'Cancelado'}[j.state]} ${esc(collabInfo(j))}</p>`).join(''):'';
    box.querySelectorAll('[data-history]').forEach(b=>b.onclick=()=>{if(!busy&&(!dirty||confirm(discard))&&saved.some(s=>s.id===b.dataset.history))edit(b.dataset.history)});
    if(current)list();
    controls();
    if(jobs.some(j=>['running','sending'].includes(j.state)||j.state==='queued'&&Date.parse(j.due)<Date.now()))setTimeout(()=>{if(active())history().catch(()=>{})},12000);
  }
  function feedImages(content){
    const images=[],canvas=document.createElement('canvas');
    for(let i=0;i<=pictures.length;i++){
      paint(canvas,content,false,i,pictures,customImage);
      images.push(canvas.toDataURL('image/jpeg',.92).split(',')[1]);
    }
    if(images.length>20)throw Error('O limite é de 20 imagens, contando a capa.');
    return images;
  }
  async function sendStory(){
    if(!active()||!story||busy||dirty||$('#studio-story-tools').hidden||$('#story-email').disabled)return;
    const {id,revision}=current;
    const msg=$('#story-message');
    busy=true;select.disabled=true;$('fieldset').disabled=true;controls();
    msg.textContent='Preparando o Story…';
    try{
      const canvas=$('canvas');
      if(canvas.width!==1080||canvas.height!==1920)throw Error('Aguarde a prévia vertical.');
      const pages=[canvas.toDataURL('image/jpeg',.92).split(',')[1]];
      const {accepted,postLinked}=await instagram({action:'story',id,revision,pages,storyCaption:oneLine($('#story-text').value),sticker:$('#story-sticker-name').textContent});
      storyKits.unshift({post:id,revision,accepted});
      msg.textContent=postLinked?'Envio aceito pela Brevo com a arte e o link da publicação no Instagram.':'Envio aceito pela Brevo. Confira a arte no seu e-mail.';
    }catch(e){msg.textContent=e.message||'Não foi possível enviar. Confira seu e-mail antes de repetir.'}
    finally{
      busy=false;
      if(active()){select.disabled=false;$('fieldset').disabled=false;controls()}
    }
  }
  async function updateCollab(){
    const job=jobFor(current.id),collaboration=$('#ig-outcome').value;
    if(!active()||busy||story||job?.state!=='sent'||job.collaboration===collaboration)return;
    if(!confirm('Registrar “'+collabLabels[collaboration]+'” para “'+current.content.headline+'”? Isso só altera o histórico e as estatísticas do site.'))return;
    const msg=$('#ig-message');
    busy=true;select.disabled=true;$('fieldset').disabled=true;
    try{
      const result=await instagram({action:'collaboration',id:job.post,revision:job.revision,previous:job.collaboration,collaboration});
      job.collaboration=result.collaboration;
      msg.textContent='Histórico atualizado. Nenhum envio ao Instagram.';
      await history().catch(()=>{});
    }catch(e){msg.textContent=e.message||'Não foi possível atualizar o histórico.'}
    finally{busy=false;select.disabled=false;$('fieldset').disabled=false;controls()}
  }
  async function phone(action){
    const {id,content,revision}=current;
    if(!active()||busy||dirty||locked(id)||$('#ig-'+action).disabled)return;
    if(action==='email'?story||$('#ig-phone').hidden:$('#ig-record').hidden)return;
    const email=action==='email',link=$('#ig-permalink').value.trim();
    const collaboration=$('#ig-actual').value;
    if(!email&&!confirm('Você já publicou “'+content.headline+'” no Instagram? '+collabLabels[collaboration]+'. O registro bloqueará novos envios desta pauta.'))return;
    busy=true;select.disabled=true;$('fieldset').disabled=true;controls();
    const msg=$('#ig-message');
    msg.textContent=email?'Preparando as artes e a legenda…':'Registrando no histórico…';
    try{
      if(email){
        const pages=feedImages(content);
        if(pages.reduce((n,s)=>n+s.length,0)>18000000)throw Error('As imagens ultrapassam o tamanho do e-mail. Baixe o ZIP da versão aprovada.');
        const {accepted}=await instagram({action,id,revision,pages});
        kits.unshift({post:id,revision,accepted});
        msg.textContent='Envio aceito pela Brevo. Confira seu e-mail com a legenda e '+(pages.length===1?'a arte.':pages.length+' artes numeradas.')+' Nada foi publicado no Instagram.';
      }else{
        const result=await instagram({action,id,revision,link,collaboration});
        current.status='approved';current.revision=result.revision;
        saved=saved.map(row=>row.id===id?structuredClone(current):row);
        jobs.unshift({post:id,revision:result.revision,link:postLink(link),manual:true,collaboration,state:'sent',updated:new Date().toISOString(),result:'Publicação manual confirmada por você.'});
        msg.textContent='Publicação registrada no histórico. Nenhum novo envio ao Instagram.';
        await history().catch(()=>{});
      }
    }catch(e){msg.textContent=e.message||'Não foi possível concluir. Confira o histórico e o e-mail antes de tentar novamente.'}
    finally{
      busy=false;select.disabled=false;$('fieldset').disabled=false;
      if(active()){list();controls()}
    }
  }
  async function enqueue(cancel=false){
    if(!active()||busy||dirty)return;
    const {id,content}=current;
    let revision=current.revision;
    if(!cancel){
      if(locked(id)||story||$('#ig-form').hidden)return;
      if([content.until,...content.items.map(i=>i.until)].some(v=>v&&Date.parse(v)<=Date.now()))return app.toast('A promoção termina antes deste horário.');
    }
    if(!cancel&&content.delivery==='manual')return;
    if(!confirm(cancel?'Cancelar o envio agendado?':`Publicar “${content.headline}” com ${pictures.length+1} ${pictures.length?'imagens':'imagem'} no feed de @universo.gryphon agora${content.inviteProfessional===true?', convidando @fabiosouza.psi como colaborador':', sem colaboração'}?`))return;
    busy=true;select.disabled=true;$('fieldset').disabled=true;
    const msg=$('#ig-message');msg.textContent=cancel?'Cancelando…':'Conferindo o perfil e preparando o envio…';
    try{
      if(cancel)await instagram({action:'cancel',id,revision});
      else{
        await instagram({action:'status'});
        const images=feedImages(content);
        if(current.status==='draft'){
          const rows=await app.api('/rest/v1/ug_divulgacao?id=eq.'+id+'&revision=eq.'+revision+'&status=eq.draft',{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({status:'approved'})});
          if(!rows?.length)throw Error('A versão mudou. Recarregue para revisar.');
          revision=rows[0].revision;current=structuredClone(rows[0]);saved=saved.map(s=>s.id===id?rows[0]:s);preview();
        }
        await instagram({action:'queue',id,revision,inviteProfessional:content.inviteProfessional===true,pages:images});
      }
      msg.textContent=cancel?'Agendamento cancelado.':'Envio registrado. Acompanhe a confirmação no histórico.';
    }catch(e){msg.textContent=e.message||'Falha ao registrar o envio.'}
    finally{
      busy=false;select.disabled=false;$('fieldset').disabled=false;
      if(active()){list();await history().catch(()=>{});controls()}
    }
  }
  function list(){
    const rows=[...saved,...pending()];
    const reminders=saved.filter(r=>r.content.reminderAt&&r.status!=='archived'&&!locked(r.id))
      .sort((a,b)=>Date.parse(a.content.reminderAt)-Date.parse(b.content.reminderAt));
    const note=$('#studio-reminders');
    note.hidden=!reminders.length;
    note.textContent='Lembretes em Brasília · '+reminders.map(r=>dateTime(r.content.reminderAt)+' · '+r.content.headline).join(' / ');
    const groupOf=row=>jobFor(row.id)?.state==='sent'?'sent':row.status;
    select.innerHTML=['draft','idea','approved','sent','archived'].map((state,i)=>{
      const group=rows.filter(r=>groupOf(r)===state);
      return !group.length?'':`<optgroup label="${['Para revisar','Sugestões da semana','Aprovados','Publicados no Instagram','Arquivo'][i]}">${group.map(({id,content:c})=>`<option value="${esc(id)}">${esc(c.kind)} · ${esc(c.headline)} · ${shortDate(c.date)}</option>`).join('')}</optgroup>`;
    }).join('');
    select.disabled=busy||!rows.length;
    if(current)select.value=current.id;
    else if(select.value&&(loaded||rows.some(r=>groupOf(r)==='draft')))edit(select.value);
    else if(loaded)editor.textContent='Sem ideias disponíveis agora. Recarregue para tentar novamente.';
  }
  let grifoSource,grifoLink,extraSource,customImage,rankingTools,autosave,writing=Promise.resolve();
  let page=0,pages=[],pictures=[],batch=null;
  function replacement(){
    const rows=current.content.items,prior=rows[page-1];
    if(!prior?.audience)return;
    return reserves.find(i=>i.shop===prior.shop&&i.currency===prior.currency&&!rows.some(r=>r.title===i.title));
  }
  function preview(){
    const canvas=$('canvas'),content=current.content;
    $('#studio-pager').hidden=story||!pictures.length;
    const n=story?0:page;
    for(const b of box.querySelectorAll('[data-page]'))b.setAttribute('aria-pressed',String(+b.dataset.page===n));
    for(const b of box.querySelectorAll('[data-format]'))b.setAttribute('aria-pressed',String(b.dataset.format===(story?'story':'feed')));
    $('#studio-size').textContent=story?'1080 × 1920 · Story':pictures.length?'1080 × 1350 · '+(n+1)+' de '+(pictures.length+1):'1080 × 1350 · Feed';
    $('#studio-phrase').hidden=!n;
    $('#studio-tools').hidden=story||!content.editorial;
    $('#studio-slide-field').hidden=!n;
    const item=!n&&content.albumCover?content.albumCover:content.items[n?n-1:0];
    if(content.rankingVersion){
      $('#studio-tools details').hidden=!n||!!item.question;
      $('#studio-type').hidden=true;
      $('#rank-score-wrap').hidden=!n||!!item.question;
      $('#rank-score').value=item.score??'';
      $('#rank-award').value=item.award||'';
    }
    if(content.editorial){
      $('#studio-restore').hidden=!item.originalScene;
      if($('#studio-slide').value!==item.title)$('#studio-slide').value=item.title;
      $('#studio-tag-name').textContent=n?'Referência da página':'Subtítulo da capa';
      const tag=(n?item.tag:content.subtitle)||'';
      if($('#studio-tag').value!==tag)$('#studio-tag').value=tag;
      if(content.extraId||content.montage)$('#studio-tools details').hidden=!n;
      $('#studio-picture').textContent=content.montage&&!n?'Montagem com as fotos das páginas':content.albumCover?(n?'Foto da página '+n:'Foto da capa'):content.extraId?'Imagem deste cartão':content.rankingVersion?'Imagem deste item':n<=1?'A capa e a página 1 usam a mesma foto.':'Foto da página '+n;
    }
    $('#ig-swap').hidden=!n||!replacement()||locked(current.id)||current.status==='archived'||busy;
    if(n){
      $('#studio-phrase b').textContent=content.items[n-1].title;
      if($('#studio-line').value!==content.items[n-1].line)$('#studio-line').value=content.items[n-1].line;
    }
    paint(canvas,content,story,n,pictures,customImage);
    file=null;pages=[];
    const token=batch={},name=current.id;
    const blob=(node,suffix)=>new Promise(resolve=>node.toBlob(buffer=>resolve(buffer&&new File([buffer],name+'-'+suffix+'.png',{type:'image/png'}))));
    const suffix=i=>String(i+1).padStart(2,'0');
    blob(canvas,story?'story':suffix(n)).then(result=>{
      if(batch!==token||!active())return;
      file=result;
      controls();
    });
    if(pictures.length&&!story&&(current.status==='approved'||content.rankingVersion&&current.status==='draft')&&!dirty&&!loadingPhotos&&!pictureError&&!checkRank(content)){
      const make=async()=>{
        const files=[],offscreen=document.createElement('canvas');
        for(let index=0;index<=pictures.length;index++){
          if(batch!==token||!active())return;
          paint(offscreen,content,false,index,pictures,customImage);
          const part=await blob(offscreen,suffix(index));
          if(!part)return;
          files.push(part);
        }
        if(batch===token){pages=files;controls()}
      };
      make();
    }
  }
  const scenes=new Map();let loading=0;
  let pictureError=false,loadingPhotos=false;
  function loadPictures(){
    pictureError=false;
    const slides=current.content.items.filter(i=>i.scene);
    const custom=current.content.albumCover?.scene||(current.content.rankingVersion&&current.content.layout==='custom'&&current.content.coverPhoto);
    if(custom)slides.push({scene:custom});
    customImage=null;
    const target=current,seq=++loading;
    loadingPhotos=!!slides.length;
    if(!slides.length)return;
    const c=target.content;
    const original=c.extraId?request('ug_extra?select=title,body,published_at,updated_at,jpeg&id=eq.'+encodeURIComponent(c.extraId)).then(async ([row])=>{
      if(!row?.jpeg)return null;
      const img=new Image();img.src='data:image/jpeg;base64,'+row.jpeg;await img.decode();
      return {row,img};
    }):null;
    const loadImage=async item=>{
      if(c.extraId&&item.scene==='extra:'+c.extraId)return (await original)?.img;
      if(item.scene.startsWith('tipo:'))return null;
      const photo=item.scene.match(/^cp:([\w-]+)(?::(\d+))?$/);
      if(photo){
        const [data]=await request('cp_images?select=jpeg&position=eq.'+(photo[2]||0)+'&article=eq.'+photo[1]);
        const img=new Image();img.src='data:image/jpeg;base64,'+data.jpeg;await img.decode();return img;
      }
      if(item.scene.startsWith('data:image/jpeg;base64,')){
        const img=new Image();img.src=item.scene;await img.decode();return img;
      }
      if(external(item.scene)){
        if(scenes.has(item.scene))return scenes.get(item.scene);
        const img=new Image();
        const isbn=item.scene.match(/^https:\/\/covers\.openlibrary\.org\/b\/isbn\/(\d{9}[0-9X])-L\.jpg/i)?.[1];
        const {src}=await instagram({action:'scene',url:item.scene}).catch(err=>{
          if(!isbn)throw err;
          return instagram({action:'scene',url:'https://images-na.ssl-images-amazon.com/images/P/'+isbn+'.01.L.jpg'});
        });
        if(!src)throw Error("Imagem indisponível");
        img.src=src;await img.decode();
        if(scenes.size>=10)scenes.delete(scenes.keys().next().value);
        scenes.set(item.scene,img);
        return img;
      }
      if(!/^covers\/[a-z0-9._ ()%-]+\.(jpe?g|png|webp)$/i.test(item.scene))throw Error();
      const img=new Image();img.src=item.scene;
      await img.decode();return img;
    };
    Promise.allSettled([...slides.map(loadImage),original]).then(async images=>{
      const sourceImage=images.pop();
      if(seq!==loading||target!==current||!active())return;
      extraSource=sourceImage.value?.row;
      if(c.extraId&&sourceImage.status==='rejected')throw Error();
      const valid=()=>seq===loading&&target===current&&active()&&!busy&&!dirty&&source()?.status==='idea';
      const replacement=await replaceMissingPhotos(target,images,loadImage,valid);
      if(replacement&&valid()){
        const idea=source();
        idea.content=replacement;
        idea.alternates=[];
        edit(idea.id);
        return;
      }
      if(seq!==loading||target!==current||!active())return;
      loadingPhotos=false;
      const failed=images.flatMap((v,i)=>v.status==='rejected'?[i+1]:[]);
      pictureError=failed.length?failed.join(', '):false;
      if(custom)customImage=images.pop().value||null;
      pictures=failed.length&&!target.content.editorial?[]:images.map(v=>v.value||null);
      if(c.extraId)pictures.extraCover=sourceImage.value?.img;
      rankingTools?.framing();preview();controls();
    }).catch(()=>{if(seq===loading&&target===current&&active()){loadingPhotos=false;pictureError=true;if(target.content.editorial){pictures=Array(slides.length).fill(null);preview()}controls()}});
  }
  // O carrossel reutiliza os campos. Confira também as páginas fora da tela.
  function excess(c){
    if((c.rankingVersion||c.grifoId)&&new Blob([JSON.stringify(c)]).size>2195000)return 'As fotos ultrapassam o espaço disponível. Use imagens menores.';
    if(c.caption.length>2200)return 'Encurte a legenda do feed.';
    if(c.headline.length>(c.extraId?180:64))return 'Encurte o título da arte.';
    if(c.whatsapp?.length>2000)return 'Encurte a mensagem para WhatsApp.';
    if(c.editorial&&c.subtitle?.length>72)return 'Encurte o subtítulo da capa.';
    const index=c.items.findIndex(i=>i.line?.length>(c.extraId?550:c.editorial?180:148)||
      c.editorial&&(i.title?.length>104||i.tag?.length>72));
    if(index>=0)return 'Confira o limite de texto na página '+(index+1)+' do carrossel.';
    for(const input of box.querySelectorAll('[data-music]')){
      if(input.value.length>Number(input.dataset.limit??input.maxLength))return 'Confira o limite nos dados da trilha sonora.';
    }
    return '';
  }
  function controls(){
    if(!current||!active())return;
    const c=current.content;
    const grifoNote=c.grifoId&&(!grifoSource?'Conferindo a edição do Grifo nosso…':grifoSource.revision!==c.grifoRevision?'Grifo nosso alterado. Confira a revisão antes de aprovar.':'');
    const note=grifoNote|| (pictureError?'Falha na imagem da página '+pictureError+'. Tente de novo ou substitua a foto.':c.items.some(i=>i.scene)&&(loadingPhotos||pictures.length!==c.items.length)?'Carregando cenas…':c.extraId?extraWarning(c,extraSource):warning(c,prices));
    if(c.extraId){
      const boxReview=$('#extra-review');
      boxReview.hidden=loadingPhotos||!extraSource?.published_at||!extraWarning(c,extraSource)||locked(current.id)||current.status==='archived';
      if(!boxReview.hidden&&!boxReview.querySelector('pre').textContent)boxReview.querySelector('pre').textContent=extraSource.title+'\n\n'+extraSource.body;
    }
    $('#ig-retry').hidden=!pictureError;
    const approved=current.status==='approved'&&!dirty;
    const archived=current.status==='archived';
    const published=jobFor(current.id)?.state==='sent';
    $('#studio-state').textContent=published?'Publicado no Instagram':dirty?'Alterações não salvas':statusNames[current.status];
    const overflow=excess(c);
    $('#studio-alert').textContent=overflow||note||(dirty&&current.status==='approved'?'Salvar esta alteração devolve o post à revisão.':'');
    const tags=hashtagCount(c.caption);
    $('#studio-hashtags').textContent=tags+' / 5 hashtags';
    $('#ig-tags').textContent=tags>5&&!locked(current.id)&&!archived?'Use até 5 hashtags antes de enviar ou publicar a legenda do feed.':'';
    const valid=!overflow&&c.items.every(i=>!i.scene||i.line?.trim()&&i.title?.trim())&&c.caption.trim()&&c.headline.trim();
    $('#studio-save').hidden=archived||(!dirty&&current.status!=='idea');
    $('#studio-save').disabled=c.rankingVersion?!!overflow||!c.headline.trim():!valid;
    $('#studio-approve').hidden=archived||current.status!=='draft'||dirty;
    $('#studio-approve').disabled=!valid||!!note||tags>5;
    if($('#studio-copy-wa'))$('#studio-copy-wa').disabled=(!approved&&!(c.rankingVersion&&!dirty&&current.status==='draft'))||busy;
    $('#studio-files').hidden=!(approved||c.rankingVersion&&current.status==='draft'&&!dirty)||!!note||!!overflow||!file;
    const blocked=!!(c.extraId||c.grifoId)&&(!approved||!!note||!!overflow);
    $('#studio-zip').hidden=blocked||!pages.length;
    $('#studio-all').hidden=blocked||!pages.length||!navigator.canShare?.({files:pages});
    $('#studio-download').textContent=story?'Salvar Story':pictures.length?'Salvar página '+(page+1):'Salvar arte';
    $('#studio-share').hidden=blocked||!file||!navigator.canShare?.({files:[file]});
    $('#studio-reset').hidden=dirty||!(approved||archived);
    $('#studio-archive').hidden=archived||dirty;
    refreshPublish();
    $('#studio-replace').hidden=!(note&&prices&&c.items.some(r=>r.price!=null)&&!dirty&&!archived&&ideas.some(x=>x.content.items[0]?.shop===c.items[0].shop));
  }
  function edit(id,working=null,start=0){
    current=structuredClone([...saved,...ideas].find(r=>r.id===id));
    if(working)current.content=working;
    grifoSource=null;grifoLink='';extraSource=null;rankingTools=null;customImage=null;
    const c=current.content;
    dirty=!!working;page=start;pictures=[];pages=[];story=false;pictureError=false;
    select.value=id;
    const readonly=current.status==='archived'?'readonly':'';
    const sticker=c.kind==='Contraponto'?(c.music?.title?'Ler com música':'Ler o ensaio'):c.section?.startsWith('#ofertas')?'Ver ofertas':
      c.section==='#games'||c.workId==='no-dawn'?'Conhecer No Dawn':c.section==='#lancamentos'?'Ver agenda':c.workId?'Abrir ficha':'Ver no site';
    editor.innerHTML=`<div class="studio-art">
        <div class="studio-switch"><button data-format="feed">Feed · 4:5</button><button data-format="story">Story · 9:16</button></div>
        <canvas aria-label="Prévia de ${esc(c.headline)}"></canvas>
        <div id="studio-pager" class="studio-switch" role="group" aria-label="Páginas do carrossel" hidden>
        <button data-page="0">Capa</button>${c.items.map((item,i)=>`<button aria-label="${esc(item.title)}" data-page="${i+1}">${i+1}</button>`).join('')}</div>
        <small id="studio-size"></small>
      </div>
      <fieldset><strong id="studio-state"></strong>
        <div id="studio-story-tools" hidden>
          <label>Legenda do Story<textarea id="story-text" rows="2" maxlength="90" data-counter="story-length" aria-describedby="story-count" placeholder="Uma frase curta"></textarea></label>
          <small id="story-count"><span class="char-count" id="story-length"></span>Uma linha, sem parágrafos</small>
          <button type="button" class="tool" id="story-copy">Copiar legenda</button>
          <button type="button" class="tool" id="story-save">Salvar legenda</button>
          <small id="story-status" role="status"></small>
          <button type="button" class="tool" id="story-email" disabled>Enviar Story por e-mail</button>
          <small>Adesivo de link · <strong id="story-sticker-name" data-label="${sticker}">${sticker}</strong></small>
          <button type="button" class="tool" id="story-sticker">Copiar texto do adesivo</button>
          <small id="story-hint"></small>
          <small id="story-message" role="status"></small>
        </div>
        <div class="studio-feed" data-feed-only>
        <button class="tool" id="ig-swap" hidden>Trocar este jogo</button>
        <div id="studio-tools" hidden>
          ${c.rankingVersion?'<div id="rank-score-wrap"><label>Nota<input type="number" id="rank-score" min="0" step="any"></label><label>Prêmio ou destaque<input id="rank-award" maxlength="40"></label></div>':''}
          <label id="studio-slide-field">Título da página<input id="studio-slide" maxlength="104"></label>
          <label><span id="studio-tag-name"></span><input id="studio-tag" maxlength="72"></label>
          <label>Paleta<select id="studio-theme"><option value="azul">Azul</option><option value="vinho">Bordô</option><option value="bosque">Verde</option><option value="ocre">Cobre</option></select></label>
          <details><summary>Trocar foto</summary><small id="studio-picture"></small>
          <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Escolher foto" id="studio-photo">
          <button type="button" id="studio-type" class="tool">Usar só texto</button> <button type="button" id="studio-restore" class="tool">Restaurar imagem</button></details>
        </div>
        <label id="studio-phrase" hidden>Frase · <b></b><textarea id="studio-line" rows="3" maxlength="${c.extraId?550:c.editorial?180:148}" ${readonly}></textarea></label>
      <div id="ig-receipt"></div><div id="ng-story">Salve a pauta para gerar um atalho.</div>
      <label>Título da arte<input maxlength="${c.extraId?180:64}" id="studio-head" value="${esc(c.headline)}" ${readonly}></label>
      ${c.rankingVersion?'<fieldset id="ranking-panel"></fieldset>':''}
      <label id="feed-caption">Legenda do feed<textarea id="studio-text" aria-describedby="studio-count ig-tags" data-counter="studio-length" maxlength="2200" rows="10" ${readonly}>${esc(c.caption)}</textarea></label>
      <small id="studio-count"><span class="char-count" id="studio-length"></span><span id="studio-hashtags"></span></small>
      <small id="ig-tags" role="status"></small>
      ${c.whatsapp||c.rankingVersion?`<label>Mensagem para WhatsApp<textarea id="studio-wa" rows="5" maxlength="2000" ${readonly}>${esc(c.whatsapp||'')}</textarea></label>
      ${c.rankingVersion?'<small id="studio-wa-hint">O link entra depois da publicação, quando você registrar o endereço do post no Instagram.</small>':''}
      <button class="tool" id="studio-copy-wa" type="button">${c.rankingVersion?'Copiar mensagem':'Copiar mensagem aprovada'}</button>`:''}
      <div id="ig-delivery-box">
        <label>Como publicar<select id="ig-delivery"><option value="manual">Manual · iPhone</option><option value="automatic">Pelo site · confirmar na hora</option><option value="music">Com trilha sonora · iPhone</option></select></label>
        <label>Colaboração no feed<select id="ig-invite" aria-describedby="ig-invite-hint">
          <option value="solo">Só @universo.gryphon</option>
          <option value="invite">Convidar @fabiosouza.psi</option>
        </select></label>
        <small id="ig-invite-hint"></small>
        <small>Quer música no carrossel? Escolha a opção com trilha e adicione a faixa no iPhone antes de publicar.</small>
        <div id="ig-music" hidden>
          <small>Você adiciona a música no Instagram antes de compartilhar. Estes dados vão no e-mail. Revise à parte as menções à música nas artes e na legenda.</small>
          <label>Nome da faixa<input data-music="title" maxlength="200" placeholder="Escolha uma faixa"></label>
          <div class="ig-credits"><label>Compositor<input data-music="composer" maxlength="160"></label>
          <label>Intérprete<input data-music="artist" maxlength="160"></label></div>
          <label>Link da gravação (opcional)<input type="url" data-music="url" maxlength="600" placeholder="YouTube, Spotify, Apple Music ou Tidal"></label>
          <div class="ug-actions"><button class="tool" id="ig-track-copy">Copiar faixa para buscar</button><a class="ug-link" id="ig-listen" target="_blank" rel="noopener noreferrer"></a></div>
        </div>
      </div>
      <details><summary>Conferir seleção e fontes</summary>
      <p>Seleção de ${shortDate(c.date)}${c.until?' · até '+deadline(c.until)+' (Brasília)':''}</p>
      ${c.items.map(i=>`<p>${external(i.url)?`<a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer">${esc(i.title)} ↗</a>`:esc(i.title)} ${i.price!=null?money(i):''} ${i.low?'· Menor preço observado no site':''}
      ${i.audience?`<br>Metacritic · ${esc(i.platform)} · ${i.score}/100 · Público geral ${i.audience}/10 · base histórica<br><a href="${esc(i.source)}" target="_blank" rel="noopener">Fonte da cena e do resumo ↗</a>`:''}
      ${external(i.meta)?`<br><a href="${esc(i.meta)}" target="_blank" rel="noopener noreferrer">Metacritic · ${esc(i.platform)} · ${esc(i.score)}/100 ↗</a>`:''}</p>`).join('')}
      <a ${c.grifoId?'hidden':''} class="ug-link" href="${esc(c.section)}" target="_blank" rel="noopener">Abrir seção ↗</a></details>
      ${c.extraId?'<details hidden id="extra-review"><summary>Revisar com o texto publicado</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere;font:inherit"></pre><button type="button" class="tool">Conferi o texto e as artes</button></details>':''}
      </div>
      <div data-feed-only class="gn-actions">${c.grifoId?'<a href="#painel/grifos" class="ug-link">Grifo nosso · Abrir Curadoria</a><button class="tool" id="gn-review" hidden>Comparar revisões</button>':'<button class="tool" id="gn-convert">Criar Grifo nosso com esta pauta</button>'}</div>
      <p id="studio-alert" role="status"></p><button id="ig-retry" class="tool" hidden>Recarregar cenas</button>
      <div class="studio-feed" data-feed-only>
      <div class="ug-actions">
        <button id="studio-save" class="tool">Salvar rascunho</button>
        <button id="studio-approve" class="tool">Aprovar só para exportar</button>
        <button id="studio-replace" class="tool">Preparar nova seleção</button>
        <button id="studio-reset" class="tool">Voltar a rascunho</button>
        <button id="studio-archive" class="tool">Arquivar</button></div>
      <div id="ig-record" hidden>
        <label>Como publicou no Instagram?<select id="ig-actual">${collabOptions}</select></label>
        <small>Confirme só quando @universo.gryphon e @fabiosouza.psi aparecerem juntos no post.</small>
        <label>Link do post para o Story (opcional)<input type="url" id="ig-permalink" placeholder="https://www.instagram.com/p/…"></label>
        <button type="button" class="tool" id="ig-manual" aria-describedby="ig-record-hint">Já publiquei no Instagram</button>
        <small id="ig-record-hint"></small>
      </div>
      <div id="ig-collab-record" hidden>
        <label>Colaboração com @fabiosouza.psi<select id="ig-outcome">${collabOptions}</select></label>
        <small>Confira os dois nomes no Instagram antes de confirmar. Este registro não altera a publicação.</small>
        <button type="button" class="tool" id="ig-update" disabled>Atualizar colaboração no histórico</button>
      </div>
      <button class="tool" id="ig-cancel" hidden>Cancelar agendamento</button>
      <div id="ig-reminder">
        <label>Lembrete na Central · horário de Brasília<input type="datetime-local" id="ig-date"></label>
        <div class="ug-actions"><button type="button" class="tool" id="ig-suggest">Sugerir horário</button>
        <button type="button" class="tool" id="ig-clear-date">Retirar lembrete</button></div>
        <small id="ig-slot"></small>
      </div>
      <div id="ig-form" hidden>
        <button type="button" class="tool" id="ig-send">Aprovar e publicar</button>
      </div>
      <div id="ig-phone" hidden>
        <button class="tool" id="ig-email">Enviar artes e legenda por e-mail</button>
        <small id="ig-hint"></small>
      </div>
      </div>
      <small role="status" id="ig-message"></small>
      <div id="studio-files" hidden><p data-feed-only>Para publicar manualmente, salve os arquivos. No Story, cole o endereço no adesivo de link.</p>
      <div class="ug-actions"><button class="tool" id="studio-download">Salvar arte</button>
      <button class="tool" id="studio-zip">Baixar carrossel (.zip)</button><button class="tool" id="studio-all">Compartilhar carrossel</button><button class="tool" id="studio-share">Compartilhar arte</button>
      <button class="tool" id="studio-copy">Copiar legenda do feed</button>
      <button class="tool" id="studio-link">Copiar link do Story</button></div></div>
      </fieldset>`;
    if(c.extraId)$('#extra-review button').onclick=()=>{
      if(!extraSource?.published_at||busy||locked(id))return;
      c.extraStamp=extraSource.updated_at;delete c.extraStale;
      change();preview();
    };
    $('#story-email').onclick=sendStory;
    const field=$('#story-text'),feedback=$('#story-status');
    field.value=storyEdits.get(id)??storyTexts.get(id)??storyCaption(c);
    function storyCount(){
      const text=oneLine(field.value);
      $('#story-copy').disabled=!text;
      $('#story-save').disabled=busy||current.status==='idea'||field.value.length>90||!text||!storyEdits.has(id);
    }
    field.oninput=()=>{
      field.value=field.value.replace(/[\r\n]+/g,' ');
      if(field.value===(storyTexts.get(id)??storyCaption(c)))storyEdits.delete(id);else storyEdits.set(id,field.value);storyCount();refreshPublish();
      feedback.textContent=current.status==='idea'?'Salve a pauta primeiro para guardar esta legenda.':'Alteração só no Story. Salve para usar em outro aparelho.';
    };
    storyCount();
    $('#story-save').onclick=async()=>{
      const caption=oneLine(field.value);
      if(!caption||busy||current.status==='idea'||!field.reportValidity())return;
      $('#story-save').disabled=true;
      try{
        if(!await app.ensureSession()||!active())throw Error();
        const rows=await app.api('/rest/v1/ug_story_captions?on_conflict=post',{method:'POST',body:JSON.stringify({post:id,caption}),headers:{Prefer:'resolution=merge-duplicates,return=representation'}});
        if(rows?.[0]?.caption!==caption)throw Error();
        storyTexts.set(id,caption);
        if(oneLine(storyEdits.get(id))===caption)storyEdits.delete(id);
        feedback.textContent='Legenda do Story salva. O feed continua igual.';
      }catch{feedback.textContent='Não consegui salvar. O texto continua aqui para você copiar.'}
      finally{if(field.isConnected)storyCount()}
    };
    async function storyCopy(text,caption=false){
      if(!text)return;
      try{await navigator.clipboard.writeText(text);feedback.textContent=caption?'Legenda do Story copiada.':'Texto do adesivo copiado.'}
      catch{
        if(!caption)return prompt('Copie o texto do adesivo',text);
        field.focus();field.select();field.setSelectionRange(0,field.value.length);
        feedback.textContent='Texto selecionado. Toque em Copiar.';
      }
    }
    $('#story-copy').onclick=()=>storyCopy(oneLine(field.value),true);
    $('#story-sticker').onclick=()=>storyCopy($('#story-sticker-name').textContent);
    box.querySelectorAll('[data-format]').forEach(b=>b.onclick=()=>{
      if(busy)return;
      story=b.dataset.format==='story';
      $('#ig-message').textContent='';$('#story-message').textContent='';
      preview();controls();
    });
    function change(){
      $('#ig-message').textContent='';
      $('#story-message').textContent='';
      c.headline=$('#studio-head').value;
      c.caption=$('#studio-text').value;
      dirty=JSON.stringify(c)!==JSON.stringify(source().content);
      if(c.rankingVersion&&dirty&&!locked(id)&&current.status!=='archived'){
        const note=$('[data-auto]');
        clearTimeout(autosave);
        note.textContent='Alterações em andamento…';
        autosave=setTimeout(()=>{
          const body=JSON.stringify({post:id,revision:0,content:c,saved_at:new Date().toISOString()});
          writing=writing.then(async()=>{
            if(!active()||!await app.ensureSession())return;
            await app.api('/rest/v1/ug_rank_versions?on_conflict=post,revision',{method:'POST',headers:{Prefer:'resolution=merge-duplicates'},body});
            note.textContent='Cópia automática salva. Salve o rascunho para confirmar.';
          }).catch(()=>{note.textContent='Sem cópia automática. Salve o rascunho.'});
        },1400);
      }
      controls();
    }
    if(c.rankingVersion){
      $('#rank-score').oninput=e=>{
        if(!page)return;
        c.items[page-1].score=e.target.value===''?null:Number(e.target.value);
        change();rankingTools.sequence();preview();
      };
      $('#rank-award').oninput=e=>{if(page){c.items[page-1].award=e.target.value;change();preview()}};
      rankingTools=rankEditor($('#ranking-panel'),c,{id,esc,request,toast:app.toast,change,preview,photo:rankPhoto,
        reset:(start=0)=>edit(id,c,start),restore:data=>edit(id,structuredClone(data)),goto:i=>{story=false;page=i;preview();controls()},
        pics:()=>pictures,custom:()=>customImage,saveCopy:newRanking});
      if(working)change();
    }
    $('#ig-invite').value=c.inviteProfessional===true?'invite':'solo';
    $('#ig-actual').value=c.inviteProfessional===true?'pending':'solo';
    $('#ig-invite').onchange=e=>{
      c.inviteProfessional=e.target.value==='invite';
      $('#ig-actual').value=c.inviteProfessional?'pending':'solo';
      change();
    };
    $('#ig-outcome').onchange=refreshPublish;
    $('#ig-update').onclick=updateCollab;
    $('#ig-delivery').value=c.delivery==='manual'?'manual':musicMode(c)?'music':'automatic';
    $('#ig-delivery').onchange=e=>{c.delivery=e.target.value;change()};
    for(const input of box.querySelectorAll('[data-music]')){
      const key=input.dataset.music;
      input.value=c.music?.[key]||'';
      input.oninput=()=>{c.music={...c.music,[key]:input.value.trim()};change()};
    }
    $('#ig-track-copy').onclick=async()=>{
      const query=musicQuery(c.music);
      try{await navigator.clipboard.writeText(query);app.toast('Faixa copiada para buscar no Instagram.')}
      catch{prompt('Copie para buscar no Instagram',query)}
    };
    $('#ig-email').onclick=()=>phone('email');
    $('#ig-manual').onclick=()=>phone('manual');
    for(const btn of box.querySelectorAll('[data-page]'))btn.onclick=()=>{page=Number(btn.dataset.page);preview();controls()};
    $('#studio-theme').value=c.palette||'azul';
    $('#studio-theme').onchange=e=>{c.palette=e.target.value;change();preview()};
    $('#studio-slide').oninput=e=>{if(page){c.items[page-1].title=e.target.value;rankingTools?.sequence();change();preview()}};
    $('#studio-tag').oninput=e=>{if(page)c.items[page-1].tag=e.target.value;else c.subtitle=e.target.value;change();preview()};
    const reloadScene=()=>{pictures=Array(c.items.length).fill(null);change();loadPictures();preview();controls()};
    const photoItem=()=>!page&&c.albumCover?c.albumCover:c.items[Math.max(page-1,0)];
    $('#studio-type').onclick=()=>{
      const item=photoItem();
      item.originalScene??=item.scene;item.scene='tipo:frase';reloadScene();
    };
    $('#studio-restore').onclick=()=>{
      const item=photoItem();
      if(item.originalScene){item.scene=item.originalScene;delete item.originalScene;reloadScene()}
    };
    $('#studio-photo').onchange=async e=>{
      const photo=e.target.files[0],item=photoItem();
      if(!photo||busy||locked(id)||current.status==='archived')return;
      e.target.value='';
      try{
        if(c.rankingVersion){
          const jpeg=await rankPhoto(photo);
          if(current.content!==c||busy||locked(id))return;
          item.originalScene??=item.scene;item.scene=jpeg;reloadScene();return;
        }
        const img=await createImageBitmap(photo);
        const canvas=document.createElement('canvas'),scale=Math.min(1,1350/Math.max(img.width,img.height));
        canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);
        canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);img.close();
        let jpeg=canvas.toDataURL('image/jpeg',.87);
        for(const quality of [.78,.66,.52,.38])if(jpeg.length>385000)jpeg=canvas.toDataURL('image/jpeg',quality);
        if(jpeg.length>385000||jpeg.length<100)throw Error();
        if(current.content!==c||busy||locked(id))return;
        item.originalScene??=item.scene;item.scene=jpeg;reloadScene();
      }catch{app.toast('Não consegui abrir essa foto. Tente uma imagem menor em JPEG ou PNG.')}
    };
    $('#studio-line').oninput=e=>{
      if(!page||busy)return;
      c.items[page-1].line=e.target.value;
      change();preview();
    };
    $('#ig-swap').onclick=()=>{
      const old=c.items[page-1],next=replacement();
      if(!next||busy||locked(current.id)||!confirm('Trocar '+old.title+' por '+next.title+'? Confira a legenda e o prazo antes de aprovar.'))return;
      c.items[page-1]=next;
      const until=c.items.every(i=>i.until)?c.items.map(i=>i.until).sort()[0]:'';
      const text=$('#studio-text');
      if(c.montage)text.value=text.value.replace(offerCaption(old),()=>offerCaption(next));
      else text.value=text.value.replace(old.title+' — '+money(old),()=>next.title+' — '+money(next));
      if(c.until)text.value=text.value.replace('Até '+deadline(c.until)+' (Brasília).',until?'Até '+deadline(until)+' (Brasília).':'');
      c.until=until;
      pictures=[];page=0;change();preview();loadPictures();
    };
    $('#ig-retry').onclick=()=>{loadPictures();controls()};
    const reminder=$('#ig-date');
    const localDate=t=>new Date(t-10800000).toISOString().slice(0,16);
    if(c.reminderAt)reminder.value=localDate(Date.parse(c.reminderAt));
    reminder.onchange=()=>{
      if(reminder.value)c.reminderAt=new Date(reminder.value+'-03:00').toISOString();
      else delete c.reminderAt;
      change();
    };
    $('#ig-suggest').onclick=()=>{reminder.value=localDate(schedule());reminder.onchange()};
    $('#ig-clear-date').onclick=()=>{reminder.value='';reminder.onchange()};
    $('#ig-send').onclick=()=>enqueue();
    $('#ig-cancel').onclick=()=>enqueue(true);
    $('#studio-head').oninput=()=>{change();preview()};
    $('#studio-text').oninput=()=>{change();if(!dirty)preview()};
    $('#studio-save').onclick=()=>persist('draft');
    $('#studio-archive').onclick=()=>persist('archived');
    $('#studio-reset').onclick=()=>persist('draft');
    $('#studio-approve').onclick=()=>{
      if(confirm('Aprovar a arte e a legenda desta versão? Você fará a publicação no Instagram.'))persist('approved');
    };
    $('#studio-replace').onclick=()=>{
      const idea=ideas.find(x=>x.content.items[0]?.shop===c.items[0].shop);
      if(idea&&confirm('Preparar outro rascunho com os descontos atuais? Esta versão continua salva.')){
        const copy={...idea,id:idea.id+'-'+Date.now()};
        ideas.unshift(copy);list();edit(copy.id);
      }
    };
    function download(file){
      if(!ready())return;
      const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    };
    $('#studio-download').onclick=()=>download(file);
    $('#studio-zip').onclick=async()=>{
      const group=pages;
      if(!ready()||!group.length)return;
      const result=await bundle(group,current.id);
      if(group===pages)download(result);
    };
    async function share(files){
      if(!ready())return;
      try{await navigator.share({files})}
      catch(e){if(e.name!=='AbortError')app.toast('Salve a arte para publicar pelo Instagram.')}
    };
    $('#studio-share').onclick=()=>share([file]);
    $('#studio-all').onclick=()=>share(pages);
    async function copy(text){
      if(!ready())return;
      try{await navigator.clipboard.writeText(text);app.toast('Copiado.')}
      catch{prompt('Copie o texto',text)}
    }
    if($('#studio-wa')){
      $('#studio-wa').oninput=e=>{c.whatsapp=e.target.value;change()};
      $('#studio-copy-wa').onclick=()=>copy(c.rankingVersion&&needsPostLink(c)?
        rankingMessage(c.whatsapp,publishedLink(jobFor(id),id,current.revision)):
        c.grifoId&&!/https?:/.test(c.whatsapp)?[c.whatsapp,grifoLink?taggedLink(grifoLink,'wa'):publishedLink(jobFor(id),id,current.revision)].filter(Boolean).join('\n'):c.whatsapp);
    }
    $('#studio-copy').onclick=()=>story?storyCopy(oneLine(field.value),true):copy(c.caption);
    if(!c.grifoId){
      $('#gn-convert').onclick=()=>ctx.convertGrifo(current).catch(()=>app.toast('Não consegui abrir a edição.'));
    }
    if(c.grifoId){
      const info=$('#ng-story');
      info.textContent='Conferindo a edição…';
      const gid=encodeURIComponent(c.grifoId);
      request('ug_grifo_desk?id=eq.'+gid+'&select=revision,content').then(([row])=>{
        if(!info.isConnected||!active()||current.content!==c)return;
        if(!row){info.textContent='Grifo ausente. Material bloqueado.';return}
        grifoSource=row;
        const review=$('#gn-review');
        review.hidden=row.revision===c.grifoRevision||locked(id)||current.status==='archived';
        review.onclick=()=>{
          const parts=row.content;
          if(!confirm('Versão atual do site em revisão · '+parts.headline+'\n'+parts.subtitle+'\n\n'+parts.items.map(i=>i.title+'\n'+i.line).join('\n\n')+
            '\n\nManter os textos e as fotos desta adaptação para Instagram? Para usar os novos cartões, crie outra divulgação na Curadoria.'))return;
          c.grifoRevision=row.revision;review.hidden=true;change();
        };
        controls();
      }).catch(()=>{info.textContent='Reabra a pauta para conferir a edição.'});
      request('ug_grifos?id=eq.'+gid+'&select=updated_at,revision').then(async ([live])=>{
        if(!live||live.revision!==c.grifoRevision){
          info.textContent='Sem link do site para esta revisão. Você pode publicar primeiro no Instagram.';return;
        }
        const link=await preferredLink(pageURL('escolhas/'+c.grifoId),'pick',Date.parse(live.updated_at));
        if(info.isConnected&&current.content===c){
          grifoLink=link;info.textContent='Link da edição · '+link;controls();
        }
      }).catch(()=>{info.textContent='Link indisponível.'});
    }
    else if(needsPostLink(c))$('#ng-story').hidden=true;
    else if(c.extraId){
      const storyLink=$('#ng-story');
      storyLink.hidden=true;
      const direct='https://www.universogryphon.com.br/#extras/'+c.extraId;
      preferredLink(direct,'extra',Date.parse(c.extraStamp)).then(address=>{
        if(storyLink.isConnected&&address!==direct)storyLink.dataset.share=address+'?via=ig';
      });
    }
    else if(current.status!=='idea')studioLink($('#ng-story'),app,current.id,async url=>{
      try{await navigator.clipboard.writeText(url);app.toast('Link copiado.')}catch{prompt('Copie o link',url)}
    });
    $('#studio-link').onclick=()=>{
      const post=publishedLink(jobFor(id),id,current.revision);
      if(post)return copy(post);
      if(c.grifoId)return grifoLink&&copy(taggedLink(grifoLink,'ig'));
      if(!needsPostLink(c))return copy($('#ng-story').dataset.share||campaign('ig-gryphon',c.section));
    };
    preview();controls();loadPictures();
  }
  function ready(){
    controls();
    return active()&&!busy&&!$('#studio-files').hidden;
  }
  async function persist(status){
    if(!active()||busy||excess(current.content)||status==='approved'&&(dirty||warning(current.content,prices)))return;
    busy=true;select.disabled=true;$('fieldset').disabled=true;
    try{
      if(!await app.ensureSession()||!active())throw Error();
      clearTimeout(autosave);
      async function write(row,next){
        const insert=row.status==='idea';
        const path=insert?'':'?id=eq.'+encodeURIComponent(row.id)+'&revision=eq.'+row.revision;
        const body=insert?{id:row.id,content:row.content}:{content:row.content,status:next};
        const rows=await app.api('/rest/v1/ug_divulgacao'+path,{method:insert?'POST':'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(body)});
        if(!rows?.length)throw Error();
        return rows[0];
      }
      let row=await write(current,status);
      if(current.status==='idea'&&status==='archived')row=await write(row,status);
      if(!active())return;
      saved=[row,...saved.filter(s=>s.id!==row.id)];
      const keepStory=story;
      edit(row.id);list();
      if(keepStory){story=true;preview();controls()}
      app.toast(status==='approved'?'Aprovado. Você já pode salvar a arte.':status==='archived'?'Arquivado.':'Rascunho salvo.');
    }catch{if(active())app.toast('Não foi possível salvar. Confira a conexão e recarregue para ver a última versão.')}
    finally{busy=false;select.disabled=false;if($('fieldset'))$('fieldset').disabled=false;controls()}
  }
  async function rankPhoto(file){
    const img=await createImageBitmap(file);
    const cv=document.createElement('canvas'),f=Math.min(1,1000/Math.max(img.width,img.height));
    cv.width=img.width*f;cv.height=img.height*f;
    cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);img.close();
    for(let q=.93;q>.25;q-=.05){
      const data=cv.toDataURL('image/jpeg',q);
      if(data.length<99000&&data.length>100)return data;
    }
    throw Error();
  }
  async function newRanking(content,model=false){
    if(!active()||busy||dirty&&content!==current?.content&&!model&&!confirm(discard))return;
    const id='ranking-'+crypto.randomUUID(),copy=structuredClone(content);
    copy.date=today();copy.delivery='manual';
    if(model)copy.headline='Modelo · '+copy.kind;
    copy.whatsapp=withoutRankShortcut(copy.whatsapp);
    try{
      if(!await app.ensureSession())throw Error();
      const [row]=await app.api('/rest/v1/ug_divulgacao',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({id,content:copy})});
      if(!active()||!row?.id)return;
      saved.unshift(row);list();
      if(model)app.toast('Modelo salvo na pauta. Duplique para usar.');else edit(row.id);
    }catch{app.toast('Não foi possível criar o rascunho.')}
  }
  $('#new-rank').onclick=()=>newRanking(freshRanking(today()));
  select.onchange=()=>{
    if(dirty&&!confirm(discard))select.value=current.id;
    else edit(select.value);
  };
  try{
    saved=await request('ug_divulgacao?select=*&order=updated_at.desc');
    if(!active())return;
    for(const row of await request('ug_story_captions?select=post,caption').catch(()=>[]))storyTexts.set(row.post,row.caption);
    [kits,storyKits]=await Promise.all(['ug_kit_email','ug_story_email'].map(table=>request(table+'?select=post,revision,accepted').catch(()=>[])));
    if(!active())return;
    await history();
    if(!active())return;
    const requested=takePost();
    list();
    if(requested&&current?.id!==requested&&saved.some(x=>x.id===requested))edit(requested);
    const [base,psn,xbox,releases,news,assets,articles,stats,rules]=await Promise.all([
      ...['store','psn','xbox','releases','portal','garimpo'].map(edition),
      request('cp_articles?select=id,content,status&status=eq.published&order=published_at.desc').catch(()=>[]),
      request('rpc/ug_dashboard','POST',{days:30}).catch(()=>null),request('ug_news_sources?select=*').catch(()=>[])
    ]);
    if(!active())return;
    prices=catalog(base,psn,xbox);
    const hours=stats?.items?.filter(i=>i.metric==='hour'&&+i.label>=9&&+i.label<=22&&i.hits>=5).sort((a,b)=>b.hits-a.hits);
    if(hours?.length)peak=Number(hours[0].label);
    reserves=(assets?.entries||[]).map(i=>({...prices.get(i.id),...i,line:fullSentence(i.line,148)})).filter(i=>i.shop&&i.line);
    ideas=suggestions(ctx,prices,releases,news,articles,stats,assets,saved,jobs,rules);
    const essay=$('#studio-essay'),compose=$('#studio-compose');
    essay.replaceChildren(...articles.map(a=>new Option(a.content.title,a.id)));
    essay.disabled=compose.disabled=!articles.length;
    if(!articles.length)essay.add(new Option('Sem ensaios disponíveis',''));
    compose.onclick=async()=>{
      if(!active()||busy||!essay.value||dirty&&!confirm(discard))return;
      const row=articles.find(a=>a.id===essay.value);
      const url=taggedLink(await preferredLink(pageURL('contraponto/ler/'+row.id),'article'),'wa');
      if(!active()||busy||essay.value!==row.id)return;
      const draft=themeDraft(row,ctx.related('cp:'+row.id),today(),week(),url);
      if(!saved.some(r=>r.id===draft.id))ideas=[draft,...ideas.filter(i=>i.id!==draft.id)];
      list();edit(draft.id);
    };
    loaded=true;list();controls();
    $('#studio-info').textContent=pending().length+' sugestões · Garimpo na segunda e na quinta, com extras para quedas de preço.';
  }catch{
    if(!active())return;
    $('#studio-info').innerHTML='Não foi possível carregar toda a pauta. <button class="ug-link">Tentar de novo</button>';
    $('#studio-info button').onclick=()=>{if(!dirty||confirm(discard))mountStudio(root,ctx)};
  }
}

// ZIP sem recomprimir os PNGs. Nomes ASCII e arquivos pequenos gerados pela Central.
async function bundle(files,name){
  const body=[],directory=[];
  let offset=0,size=0;
  for(const file of files){
    const bytes=new Uint8Array(await file.arrayBuffer());
    const filename=new TextEncoder().encode(file.name);
    let crc=-1;
    for(const byte of bytes){
      crc^=byte;
      for(let b=0;b<8;b++)crc=crc&1?(crc>>>1)^0xedb88320:crc>>>1;
    }
    const header=new Uint8Array(30+filename.length),v=new DataView(header.buffer);
    v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);
    v.setUint16(12,33,true);v.setUint32(14,~crc,true);
    v.setUint32(18,bytes.length,true);v.setUint32(22,bytes.length,true);
    v.setUint16(26,filename.length,true);header.set(filename,30);
    const entry=new Uint8Array(46+filename.length),d=new DataView(entry.buffer);
    d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);
    entry.set(header.subarray(4,30),6);d.setUint32(42,offset,true);entry.set(filename,46);
    body.push(header,bytes);directory.push(entry);
    size+=entry.length;offset+=header.length+bytes.length;
  }
  const end=new Uint8Array(22),v=new DataView(end.buffer);
  v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);
  v.setUint32(12,size,true);v.setUint32(16,offset,true);
  return new File([...body,...directory,end],name+'.zip',{type:'application/zip'});
}
