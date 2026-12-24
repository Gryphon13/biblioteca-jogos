import {startVisits} from '../audiencia.js?v=ios144';
const essay=document.querySelector('main').dataset.publicArticle;
if(essay)for(const link of document.querySelectorAll('main > a')){
  const target=new URL(link.href);
  if(target.origin!==location.origin)continue;
  for(const [key,value] of new URLSearchParams(location.search)){
    if(['via','g','utm_source','utm_content','utm_medium','utm_campaign','utm_term'].includes(key))target.searchParams.set(key,value);
  }
  link.href=target.href;
}
const {supabaseUrl,publishableKey}=window.APP_CONFIG;
const api=(path,{method,body,keepalive})=>fetch(supabaseUrl+path,{method,body,keepalive,
  credentials:'omit',referrerPolicy:'no-referrer',headers:{apikey:publishableKey,'Content-Type':'application/json'}});
// Só excluir visitas do curador quando a sessão for validada no servidor.
async function register(){
  let token;
  try{token=JSON.parse(localStorage.getItem('biblioteca-jogos-session-v1'))?.access_token}
  catch{return}
  if(token){
    const response=await fetch(supabaseUrl+'/rest/v1/rpc/ug_curador',{method:'POST',body:'{}',
      credentials:'omit',referrerPolicy:'no-referrer',headers:{apikey:publishableKey,Authorization:'Bearer '+token,'Content-Type':'application/json'}});
    if(!response.ok||await response.json()!==false)return;
  }
  startVisits({api,owner:()=>false,essay});
}
register().catch(()=>{});
