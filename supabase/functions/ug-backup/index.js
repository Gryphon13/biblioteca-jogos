import {columns,contents} from './export.js';
import {digest} from './device.js';
import {zipSync,strToU8} from 'npm:fflate@0.8.2';

const base=Deno.env.get('SUPABASE_URL'),key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const origin='https://www.universogryphon.com.br';
const headers={'Cache-Control':'private, no-store','Access-Control-Allow-Origin':origin,
  'Access-Control-Allow-Headers':'authorization,apikey,content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
async function read(path,token=key){
  const r=await fetch(base+path,{headers:{apikey:key,Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(25000)});
  if(!r.ok)throw Error('Leitura indisponível');
  return r.json();
}
async function deviceOK(token){
  if(!/^[0-9a-f]{64}$/.test(token)||!digest)return false;
  const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
  const hash=Array.from(new Uint8Array(raw),v=>v.toString(16).padStart(2,'0')).join('');
  return hash===digest;
}
async function table(name,owner){
  const order=({cp_history:'id,revision',cp_images:'article,position',ug_hidden_video:'work,video'})[name]||columns[name].split(',')[0];
  const path='/rest/v1/'+name+'?select='+columns[name]+'&order='+order+(name==='games'?'&owner_id=eq.'+encodeURIComponent(owner):'');
  const rows=[];
  for(;;){
    const batch=await read(path+'&limit=200&offset='+rows.length);
    if(!Array.isArray(batch))throw Error();
    rows.push(...batch);
    if(batch.length<200)return rows;
  }
}
Deno.serve(async req=>{
  const fail=(status=403)=>new Response(null,{headers,status});
  if(req.method==='OPTIONS')return fail(204);
  if(req.method!=='POST'||(req.headers.has('origin')&&req.headers.get('origin')!==origin))return fail();
  try{
    const mac=await deviceOK(req.headers.get('x-ug-backup')||'');
    const auth=req.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
    if(!mac&&!auth)return fail();
    const id=mac?null:await read('/auth/v1/user',auth).then(u=>u.id).catch(()=>null);
    if(!mac&&!id)return fail();
    const owner=(await read('/rest/v1/library_owner?select=owner_id&limit=1'))[0]?.owner_id;
    if(!owner||(!mac&&id!==owner))return fail();
    const data={},names=Object.keys(columns),stamp=new Date().toISOString();
    for(let i=0;i<names.length;i+=4)await Promise.all(names.slice(i,i+4).map(async name=>{data[name]=await table(name,owner)}));
    if(!data.games.length||!data.works.length)throw Error();
    const files=Object.fromEntries(Object.entries(contents(data,stamp)).map(([k,v])=>[k,strToU8(v)]));
    const zip=zipSync(files,{level:1});
    return new Response(zip,{headers:{...headers,'Content-Type':'application/zip','Content-Disposition':'attachment; filename="universo-gryphon.zip"'}});
  }catch{return fail(503)}
});
