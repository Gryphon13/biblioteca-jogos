import {lookup} from './lookup.js';

const origins=new Set(['https://www.universogryphon.com.br','https://universogryphon.com.br','https://gryphon13.github.io']);
Deno.serve(async req=>{
  const origin=req.headers.get('origin')||'';
  if(origin&&!origins.has(origin))return new Response(null,{status:403});
  const headers={Vary:'Origin','Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization,apikey,content-type',
    'Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
  const reply=(data,status=200)=>Response.json(data,{headers,status});
  if(req.method==='OPTIONS')return new Response(null,{headers});
  if(req.method!=='POST')return reply({},405);
  const Authorization=req.headers.get('authorization'),owner=Deno.env.get('UG_OWNER_ID');
  if(!Authorization||!owner)return reply({},401);
  try{
    const auth=await fetch(Deno.env.get('SUPABASE_URL')+'/auth/v1/user',{
      headers:{Authorization,apikey:Deno.env.get('SUPABASE_ANON_KEY')},redirect:'error',signal:AbortSignal.timeout(4000)
    });
    if(!auth.ok||(await auth.json()).id!==owner)return reply({},403);
    const {url,video}=await req.json();
    if(typeof url!=='string'||typeof video!=='boolean')return reply({},400);
    const signal=AbortSignal.timeout(7500);
    const result=await Promise.race([lookup(url,video,signal),new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error()),{once:true}))]);
    return reply(result);
  }catch{return reply({},422)}
});
