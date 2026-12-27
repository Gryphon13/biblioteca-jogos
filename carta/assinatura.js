const match=location.hash.match(/^#(confirmar|sair)\/([0-9a-f-]{36}(?:\.[A-Za-z0-9_-]{40,390})?)$/);
history.replaceState(null,'',location.pathname);
const statusBox=document.querySelector('p'),button=document.querySelector('button');
if(match){
  const cancel=match[1]==='sair';
  statusBox.textContent='Confirme para receber a Carta gratuita do Universo Gryphon de vez em quando. Você pode cancelar a qualquer momento.';
  button.hidden=false;
  button.onclick=async()=>{
    button.hidden=true;
    statusBox.textContent='Processando…';
    try{
      const {supabaseUrl,publishableKey}=window.APP_CONFIG;
      const r=await fetch(supabaseUrl+'/functions/v1/ug-carta',{method:'POST',credentials:'omit',
        headers:{apikey:publishableKey,'Content-Type':'application/json'},
        body:JSON.stringify({action:cancel?'cancel':'confirm',token:match[2]})});
      if(!r.ok)throw Error();
      statusBox.textContent=(await r.json()).ok?(cancel?'Inscrição cancelada.':'Inscrição confirmada. Até a próxima Carta!'):'Link já utilizado ou expirado. Se necessário, faça uma nova inscrição.';
    }catch{statusBox.textContent='Não consegui confirmar. Tente novamente.';button.textContent='Tentar novamente';button.hidden=false}
  };
  if(cancel)button.click();
}else statusBox.textContent='Use o link da mensagem recebida para confirmar ou cancelar sua inscrição.';
