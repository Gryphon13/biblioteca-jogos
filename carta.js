const site='https://www.universogryphon.com.br/';
export function signup(app){
  const form=document.getElementById('carta-form');
  if(!form)return;
  const status=form.querySelector('[role=status]');
  status.textContent='Inscrições temporariamente pausadas.';
  app.api('/functions/v1/ug-carta',{access:false,method:'POST',body:JSON.stringify({action:'health'})}).then(data=>{
    if(data?.ready===true){
      form.elements.email.disabled=form.querySelector('button').disabled=false;
      status.textContent='';
    }
  }).catch(()=>{});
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
    ['Contraponto',articles.map(a=>[a.content.title,site+'?via=carta#contraponto/ler/'+encodeURIComponent(a.id)])],
    ['Na mira do Grifo',picks.map(a=>[a.title,site+'?via=carta#obra/'+encodeURIComponent(a.id)])],
    ['Vídeos indicados',videos.map(a=>[a.annotation?.headline||a.title,a.url])],
    ['Notícias fixadas',news.map(a=>[a.annotation?.headline||a.title,a.url])]
  ];
  return ['Carta do Grifo',...groups.filter(([,rows])=>rows.length).map(([name,rows])=>
    name+'\n'+rows.map(([title,url])=>title+'\n'+url).join('\n\n')),'Até a próxima!\nUniverso Gryphon\n'+site].join('\n\n');
}
export async function review(root,app){
  const call=async(action,params={})=>{
    if(!app.owner()||!await app.ensureSession()||!app.owner())throw Error('Entre como curador.');
    const data=await app.api('/functions/v1/ug-carta',{method:'POST',body:JSON.stringify({action,...params})});
    if(!data?.week||!app.owner())throw Error('Edição indisponível.');
    return data;
  };
  let state;
  async function suggest(){
    const since=new Date(Date.now()-7*86400000).toISOString();
    const articles=await app.api('/rest/v1/cp_articles?select=id,content->>title,published_at&status=eq.published&published_at=gte.'+since+'&order=published_at.desc',{access:false});
    return digest(articles.map(a=>({id:a.id,content:{title:a.title}})),app.letterPicks());
  }
  root.textContent='Conferindo a edição da semana…';
  try{state=await call('review')}catch(e){root.textContent=e.message;return}
  if(!root.isConnected)return;
  root.innerHTML=`<h2>Carta do Grifo</h2><p data-count></p>
    <form class="ug-form">
      <label>Assunto<input name="subject" maxlength="150" required></label>
      <label>Texto do e-mail<textarea name="body" rows="14" maxlength="16000" required></textarea></label>
      <small>O rodapé inclui o cancelamento individual em um clique. A Carta é independente do Substack.</small>
      <div class="ug-actions"><button class="tool" type="button" data-build>Atualizar seleção</button>
      <button class="tool" type="submit">Salvar rascunho</button></div>
      <details><summary>Prévia do e-mail</summary><h3></h3><div data-preview></div>
      <small>Universo Gryphon · Carta do Grifo<br>Cancelar inscrição em um clique</small>
      <div class="ug-actions"><button class="primary-button" data-send type="button">Confirmar envio…</button></div></details>
      <p role="status"></p></form>`;
  const $=q=>root.querySelector(q),form=$('form'),{subject,body}=form.elements,send=$('[data-send]'),status=$('[role=status]');
  let busy=false;
  function refresh(){
    const {week,issue,count,available,accepted}=state;
    const locked=!!issue?.approved;
    const edits=subject.value.trim()!==issue?.subject||body.value.trim()!==issue?.body;
    $('[data-count]').textContent='Semana de '+week.split('-').reverse().join('/')+' · '+count+' inscrições confirmadas · '+available+' envios disponíveis com margem de segurança';
    $('h3').textContent=subject.value;$('[data-preview]').textContent=body.value;
    for(const el of form.elements)el.disabled=locked||busy;
    send.textContent=locked?'Retomar pendentes ('+state.reserved+')':'Confirmar envio…';
    send.disabled=busy||edits||!issue?.version||(locked?(!state.reserved||state.reserved>state.resumeAvailable):(!count||count>available));
    if(!busy)status.textContent=locked?(state.reserved?state.reserved+' sem tentativa. ':'Edição encerrada. ')+'A Brevo aceitou '+accepted+' de '+issue.audience+' envios.':
      edits?'Salve a versão antes de enviar.':!count?'Ainda não há inscrições confirmadas.':count>available?
      'Envio bloqueado. A cota gratuita disponível é insuficiente.':'Versão salva. Revise a prévia antes de confirmar.';
  }
  async function run(action){
    if(busy||!root.isConnected)return;
    busy=true;refresh();
    status.textContent=action==='send'?'Enviando a edição aprovada…':'Preparando…';
    const {week,issue,count}=state;
    try{
      if(action==='build'){
        body.value=await suggest();body.dispatchEvent(new Event('input',{bubbles:true}));
      }else{
        state=await call(action,{week,version:issue?.version??null,...(action==='save'?
          {subject:subject.value,body:body.value}:action==='resume'?{count:state.reserved,approval:'RETOMAR'}:{count,approval:'ENVIAR'})});
      }
      busy=false;refresh();
    }catch(e){busy=false;refresh();status.textContent=e.message||'Não foi possível atualizar a edição.'}
  }
  subject.value=state.issue?.subject||'Carta do Grifo · '+state.week.split('-').reverse().join('/');
  body.value=state.issue?.body||'';
  form.oninput=refresh;
  form.onsubmit=e=>{e.preventDefault();run('save')};
  $('[data-build]').onclick=()=>{if(!body.value||confirm('Substituir o texto na tela pela seleção atual?'))run('build')};
  send.onclick=()=>{
    if(state.issue?.approved){
      if(!send.disabled&&confirm('Retomar apenas os '+state.reserved+' envios ainda não iniciados?'))run('resume');
      return;
    }
    if(!send.disabled&&confirm('Enviar “'+state.issue.subject+'” agora para '+state.count+' assinantes da Carta do Grifo? Essa edição só pode ser enviada uma vez.'))run('send');
  };
  refresh();
  if(!state.issue?.version)await run('build');
}
