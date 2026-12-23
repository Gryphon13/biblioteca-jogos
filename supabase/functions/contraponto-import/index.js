import {instagramPost,knownPosts} from './source.js';
import {current} from '../ug-instagram/access.js';
// Supabase Edge Function. Authenticated once per job via cp_claim. Never return captions, URLs or credentials.
const userId = "17841480498928198";
const handle = "fabiosouza.psi";
const seed = Deno.env.get("CONTRAPONTO_INSTAGRAM_TOKEN");
const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const rest = Deno.env.get("SUPABASE_URL") + "/rest/v1/";
const api = "https://graph.facebook.com/v25.0/";
async function db(path, params) {
  const response = await fetch(rest + path, {
    method:params ? "POST" : "GET",
    headers:{apikey:service, Authorization:"Bearer " + service, "Content-Type":"application/json"},
    body:params ? JSON.stringify(params) : undefined, signal:AbortSignal.timeout(12000)
  });
  if (!response.ok) throw Error("db-"+response.status);
  return response.json();
}
async function graph(token,path) {
  const response = await fetch(api+userId+path, {
    headers:{Authorization:"Bearer "+token},redirect:"error",signal:AbortSignal.timeout(12000)
  });
  const value = await response.json();
  if (!response.ok || value.error) throw Error("meta-"+response.status+"-"+Number(value.error?.code||0)+"-"+Number(value.error?.error_subcode||0));
  return value;
}
async function image(media){
  const url = new URL(media.media_type==="VIDEO" ? media.thumbnail_url : media.media_url);
  if (url.protocol!=="https:" || !/\.(cdninstagram\.com|fbcdn\.net)$/.test(url.hostname)) throw Error("image-host");
  const response = await fetch(url,{redirect:"error",signal:AbortSignal.timeout(9000)});
  if(!response.ok || Number(response.headers.get("content-length"))>4000000) throw Error("image-size");
  const bytes = new Uint8Array(await response.arrayBuffer());
  if(bytes.length>4000000 || bytes[0]!==255 || bytes[1]!==216)throw Error("image-type");
  let out="";
  for(let i=0;i<bytes.length;i+=16384)out+=String.fromCharCode(...bytes.subarray(i,i+16384));
  return btoa(out);
}
const failure = err => /^(meta-[0-9-]+|db-\d+|image-[a-z]+|account|media)$/.test(err.message)?err.message:"request";
Deno.serve(async req=>{
  const ticket=req.headers.get("x-cp-ticket")||"";
  if(req.method!=="POST"||!/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(ticket))return new Response(null,{status:403});
  try{
    if(!await db("rpc/cp_claim",{ticket_id:ticket}))return new Response(null,{status:403});
    const [state]=await db("ug_ig_access?profile=eq."+handle+"&select=credential_id,sealed");
    const token=await current(seed,state);
    const profile=await graph(token,"?fields=id,username");
    if(profile.id!==userId||profile.username!==handle)throw Error("account");
    const items=await graph(token,"/media?limit=50&fields=id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,children{media_type,media_url,thumbnail_url}");
    if(!Array.isArray(items.data))throw Error("media");
    const known=new Set();
    for(let offset=0;;){
      const rows=await db("cp_articles?select=id,source:content->>source&order=id&limit=500&offset="+offset);
      if(!rows.length)break;
      for(const code of knownPosts(rows))known.add(code);
      offset+=rows.length;
    }
    const stats={seen:items.data.length,existing:0,added:0,errors:[]};
    for(const item of items.data){
      const post=instagramPost(item.permalink);
      if(!post){stats.errors.push("format");continue}
      const {slug}=post;
      if(known.has(slug)){stats.existing++;continue}
      if(stats.added>=4)break;
      try{
        const photos=[];
        const gallery=item.children?.data||[item];
        let size=0;
        for(const media of gallery){
          const jpg=await image(media);
          size+=jpg.length;
          if(size>17000000)throw Error("image-size");
          photos.push(jpg);
        }
        const original=item.caption||"";
        const tags=Array.from(original.matchAll(/#([\p{L}\p{N}_]+)/gu),m=>m[1]).slice(0,6);
        const fields={title:original.split("\n").map(s=>s.trim()).find(s=>s&&!s.startsWith("#"))?.slice(0,110)||"Novo ensaio · "+item.timestamp.slice(0,10),
          original,source:post.url,
          date:new Date(item.timestamp).toLocaleDateString("sv-SE",{timeZone:"America/Sao_Paulo"}),
          tags:tags.join(", ")||"A classificar"};
        if(await db("rpc/cp_append_draft",{slug,fields,photos})){known.add(slug);stats.added++}
      }catch(err){stats.errors.push(failure(err))}
    }
    return Response.json(stats);
  }catch(err){return Response.json({error:failure(err)},{status:502})}
});
