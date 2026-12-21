function requiredSetting(name) {
  const value = Deno.env.get(name)
  if (!value) throw new Error('Falta configurar ' + name)
  return value
}
async function get(path){
 const r=await fetch('https://www.youtube.com/'+path,{signal:AbortSignal.timeout(9000),redirect:'error'});
 if(!r.ok)throw Error('YouTube');
 return r.text();
}
const origins=new Set(["https://gryphon13.github.io","https://www.universogryphon.com.br","https://universogryphon.com.br"]);
Deno.serve(async req=>{
  const origin=req.headers.get('origin')||'';
  if(origin&&!origins.has(origin))return new Response(null,{status:403});
  const headers={Vary:'Origin','Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization,apikey,content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
  const reply=(obj,status=200)=>Response.json(obj,{headers,status});
 if(req.method==='OPTIONS')return new Response(null,{headers});
 if(req.method!=='POST')return reply({},405);
 const Authorization=req.headers.get('authorization');
 if(!Authorization)return reply({},401);
 try{
  const r=await fetch(Deno.env.get('SUPABASE_URL')+'/auth/v1/user',{headers:{Authorization,apikey:Deno.env.get('SUPABASE_ANON_KEY')}});
  if(!r.ok||(await r.json()).id!==requiredSetting("UG_OWNER_ID"))return reply({},403);
  const {path}=await req.json();
  if(typeof path!=='string'||!/^(@[\p{L}\p{M}\d._-]{1,80}|channel\/UC[\w-]{22}|(?:user|c)\/[\w.-]{1,80})$/u.test(path))return reply({message:'Confira o endereço do canal.'},400);
  const page=await get(encodeURI(path)).catch(()=>'');
  const channel=path.startsWith('channel/')?path.slice(8):page.match(/"externalId":"(UC[\w-]{22})"/)?.[1]||page.match(/\/channel\/(UC[\w-]{22})" rel="canonical"/)?.[1];
  if(!channel)return reply({message:'Não consegui identificar o canal. Tente o link com /channel/UC…'},422);
  const rss=await get('feeds/videos.xml?channel_id='+channel).catch(()=>'');
  const name=rss.match(/<title>([^<]+)<\/title>/)?.[1]||page.match(/<title>([^<]+) - YouTube<\/title>/)?.[1];
  if(!name)return reply({message:'O YouTube não respondeu. Tente novamente.'},503);
  return reply({channel,name:name.replaceAll('&amp;','&').trim(),latest:rss.split('<entry>')[1]?.match(/<published>([^<]+)/)?.[1]||null});
 }catch{return reply({message:'Não foi possível consultar o canal.'},503)}
});
