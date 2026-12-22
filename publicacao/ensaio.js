import {startVisits} from '../audiencia.js?v=ios125';
const essay=document.querySelector('main').dataset.publicArticle;
for(const link of document.querySelectorAll('main > a')){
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
const owner=()=>{
  try{return JSON.parse(localStorage.getItem('biblioteca-jogos-session-v1'))?.user?.id==='e5723e52-41e4-46cd-85cb-37ae533251d4'}
  catch{return true}
};
startVisits({api,owner,essay});
