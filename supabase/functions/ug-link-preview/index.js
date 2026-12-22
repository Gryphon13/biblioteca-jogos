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
  const Authorization=req.headers.get('authorization');
  if(!Authorization)return reply({message:'Entre novamente para consultar o link.'},401);
  // Same public account ID as the app, scoped to this installation only.
  // Identity always comes from Auth, never from the request body.
  const base=Deno.env.get('SUPABASE_URL');
  const owner=Deno.env.get('UG_OWNER_ID')||(base==='https://yasqxdskeawmpexwwmjj.supabase.co'?'e5723e52-41e4-46cd-85cb-37ae533251d4':null);
  if(!owner)return reply({message:'A consulta de links precisa de configuração.'},503);
  try{
    const auth=await fetch(base+'/auth/v1/user',{
      headers:{Authorization,apikey:Deno.env.get('SUPABASE_ANON_KEY')},redirect:'error',signal:AbortSignal.timeout(4000)
    });
    if(!auth.ok)return reply({message:'Entre novamente para consultar o link.'},401);
    if((await auth.json()).id!==owner)return reply({message:'Consulta restrita ao proprietário.'},403);
  }catch{return reply({message:'Não consegui confirmar sua sessão. Tente novamente.'},503)}
  try{
    const {url,video}=await req.json();
    if(typeof url!=='string'||typeof video!=='boolean')return reply({},400);
    const signal=AbortSignal.timeout(7500);
    const result=await Promise.race([lookup(url,video,signal),new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error()),{once:true}))]);
    return reply(result);
  }catch{return reply({},422)}
});
