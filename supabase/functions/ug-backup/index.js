import {saved,confirmChange,confirmation} from './review.js';
import {columns,contents} from './export.js';
import postgres from 'npm:postgres@3.4.7';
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
// Uma fotografia consistente, sem expor o esquema privado na API REST.
// Identificadores vêm exclusivamente da lista fixa do exportador.
async function snapshot(owner){
  const db=postgres(Deno.env.get('SUPABASE_DB_URL'),{prepare:false,max:1,connect_timeout:8});
  try{
    return await db.begin('isolation level repeatable read read only',async sql=>{
      const data={};
      for(const [name,fields] of Object.entries(columns)){
        const schema=['ug_letter_issues','ug_letter_history','ug_wa_groups'].includes(name)?'private':'public';
        const table=({cp_replies:'cp_comments',own_contributions:'contributions'})[name]||name;
        const where=({games:sql`where owner_id=${owner}`,own_contributions:sql`where author=${owner}`,cp_replies:sql`where reply is not null`})[name]||sql``;
        const rows=await sql`select row_to_json(t)::text as doc from
          (select ${sql(fields.split(','))} from ${sql(schema+'.'+table)} ${where} order by 1) t`;
        data[name]=rows.map(r=>JSON.parse(r.doc));
      }
      const objects=await sql`select name,metadata->>'mimetype' as type,(metadata->>'size')::int as size,metadata->>'eTag' as tag
        from storage.objects where bucket_id='covers' order by name`;
      return {data,objects};
    });
  }finally{await db.end({timeout:1})}
}
async function download(obj,i,files){
  const parts=obj.name.split('/');
  if(parts.some(v=>!v||v==='.'||v==='..'||v.includes('\\')))throw Error();
  const r=await fetch(base+'/storage/v1/object/authenticated/covers/'+parts.map(encodeURIComponent).join('/'),{
    headers:{apikey:key,Authorization:'Bearer '+key},redirect:'error',signal:AbortSignal.timeout(25000)});
  if(!r.ok)throw Error();
  const bytes=new Uint8Array(await r.arrayBuffer());
  if(bytes.length!==obj.size||(obj.tag&&r.headers.get('etag')&&obj.tag!==r.headers.get('etag')))throw Error();
  const ext=({'image/jpeg':'jpg','image/webp':'webp','image/png':'png'})[obj.type]||'bin';
  const file='covers/'+String(i+1).padStart(6,'0')+'.'+ext;
  files[file]=[bytes,{level:0}];
  const sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
  return {file,name:obj.name,type:obj.type,size:bytes.length,sha256};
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
    const body=await req.json().catch(()=>null);
    if(mac&&!body)return fail(400);
    if(body?.action){
      if(body.action!==(mac?'saved':'accept'))return fail();
      const db=postgres(Deno.env.get('SUPABASE_DB_URL'),{prepare:false,max:1,connect_timeout:8});
      try{
        const result=await db.begin(async sql=>{
          const [row]=await sql`select saved_at,warning,review from private.ug_backup_health where singleton for update`;
          const {review,error}=mac?saved(row,body):confirmChange(row.review,body);
          if(error)return {error};
          const receipt=confirmation(review,body.exportedAt);
          const [written]=await sql`update private.ug_backup_health set saved_at=${review.stamp},warning=${receipt.hold},
            review=${db.json(review)} where singleton returning review->>'stamp' as stamp`;
          if(written?.stamp!==review.stamp)throw Error('Confirmação do backup incompleta');
          return mac?receipt:{accepted:true};
        });
        return result.error?fail(result.error):Response.json(result,{headers});
      }finally{await db.end({timeout:1})}
    }
    const stamp=new Date().toISOString(),{data,objects}=await snapshot(owner);
    if(!data.games.length||!data.works.length){
      // A exportação recusada não vale como entrega e não apaga outros alertas.
      const db=postgres(Deno.env.get('SUPABASE_DB_URL'),{prepare:false,max:1,connect_timeout:8});
      try{
        await db`update private.ug_backup_health set review=review||jsonb_build_object('empty',coalesce(review->>'empty',${stamp}::text),
            'emptyLast',greatest(review->>'emptyLast',${stamp}::text))
          where singleton and (saved_at is null or saved_at<${stamp}::timestamptz)`;
      }finally{await db.end({timeout:1})}
      return fail(503);
    }
    const files={},covers=[];
    for(let i=0;i<objects.length;i+=4) covers.push(...await Promise.all(objects.slice(i,i+4).map((o,j)=>download(o,i+j,files))));
    for(const [k,v] of Object.entries(contents(data,stamp,covers)))files[k]=strToU8(v);
    const zip=zipSync(files,{level:1});
    return new Response(zip,{headers:{...headers,'Content-Type':'application/zip','Content-Disposition':'attachment; filename="universo-gryphon.zip"'}});
  }catch(e){console.error('Falha na cópia',e.name,e.code);return fail(503)}
});
