import {markup} from '../carta-layout.js?v=ios131';
const state=document.querySelector('p'),week=new URLSearchParams(location.search).get('edicao');
try{
  const {supabaseUrl,publishableKey}=window.APP_CONFIG;
  const r=await fetch(supabaseUrl+'/functions/v1/ug-carta',{method:'POST',credentials:'omit',
    headers:{apikey:publishableKey,'Content-Type':'application/json'},body:JSON.stringify({action:'archive',week})});
  if(!r.ok)throw Error();
  const {issues,issue}=await r.json();
  state.textContent=week&&!issue?'Esta edição não está disponível.':issues.length?'':'Ainda não há edições publicadas.';
  if(issue){
    document.title=issue.subject;
    const article=document.querySelector('article');
    if(issue.layout)article.innerHTML=markup(issue.layout);
    else article.textContent=issue.body;
  }
  for(const v of issues){
    const a=document.createElement('a');a.textContent=v.subject;a.href='?edicao='+encodeURIComponent(v.week);
    document.querySelector('nav').append(a);
  }
}catch{state.textContent='O arquivo está indisponível. Tente novamente mais tarde.'}
