function requiredSetting(name) {
  const value = Deno.env.get(name)
  if (!value) throw new Error('Falta configurar ' + name)
  return value
}
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
const db=async(path,method='GET',obj)=>{
 const r=await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/'+path,{method,headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json',Prefer:'return=representation'},body:obj&&JSON.stringify(obj)})
 if(!r.ok)throw Error('database')
 return r.json()
}
const fields='title subtitle original expanded extra transcript source tags date track composer artist album orchestra year conductor note start youtube spotify apple tidal cover gallery quote references'.split(' ')
Deno.serve(async req=>{
 const key=req.headers.get('x-contraponto')||''
 if(req.method!=='POST'||key.length!==54)return new Response(null,{status:403})
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))),x=>x.toString(16).padStart(2,'0')).join('')
 if(digest!==requiredSetting("CP_OBSIDIAN_DIGEST"))return new Response(null,{status:403})
 try{
  const {op,id,revision,changes,stamp,versions}=await req.json()
  if(op==='list')return Response.json(await db('cp_desk?select=*&order=id'),{headers:{'Cache-Control':'no-store'}})
  if(op==='done'){
   await db('rpc/cp_synced','POST',{versions})
   return Response.json(true)
  }
  if(!/^[\w-]{1,80}$/.test(id)||!Number.isInteger(revision))throw Error()
  if(op==='new'&&/^mac-[a-f0-9]{32}$/.test(id)&&revision===0){
   const d=Object.fromEntries(Object.entries(changes).filter(([k,v])=>fields.includes(k)&&typeof v==='string'))
   if(!d.title||!d.original)throw Error()
   await db('cp_articles','POST',{id,content:d,status:'draft'})
   return Response.json(true)
  }
  const path='cp_desk?id=eq.'+id+'&revision=eq.'+revision
  const [row]=await db(path+'&select=*')
  if(!row||row.conflict||row.status==='archived')return new Response(null,{status:409})
  const content={...row.content}
  for(const [k,v] of Object.entries(changes)){
    if(!fields.includes(k)||typeof v!=='string'||v.length>180000||((k==='source'||k==='original')&&row.content.source?.startsWith('https://www.instagram.com/')))throw Error()
    content[k]=v
  }
  const patch=op==='conflict'?{conflict:{content,stamp},resolved:null}:op==='edit'?{content,status:'draft',resolved:null}:null
  if(!patch)throw Error()
  const [saved]=await db(path,'PATCH',patch)
  return saved?Response.json(saved):new Response(null,{status:409})
 }catch{return new Response(null,{status:400})}
})
