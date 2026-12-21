function requiredSetting(name: string) {
  const value = Deno.env.get(name)
  if (!value) throw new Error('Falta configurar ' + name)
  return value
}
const secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const encoder=new TextEncoder();
const key=crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
async function tag(type:string,value:string){
  const sig=await crypto.subtle.sign('HMAC',await key,encoder.encode('contact/'+type+'/'+value));
  return Array.from(new Uint8Array(sig).slice(0,16),x=>x.toString(16).padStart(2,'0')).join('');
}
const origins=new Set(["https://gryphon13.github.io","https://www.universogryphon.com.br","https://universogryphon.com.br"]);
Deno.serve(async req=>{
  const origin=req.headers.get('origin')||'';
  if(!origins.has(origin))return new Response(null,{status:403});
  const headers={Vary:'Origin','Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
  const respond=(status:number)=>new Response(null,{headers,status});
  if(req.method==='OPTIONS')return respond(204);
  if(req.method!=='POST'||req.headers.get('apikey')!==requiredSetting("UG_CONTACT_API_KEY"))return respond(403);
  if(!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length'))>14000)return respond(400);
  const data=await req.json().catch(()=>null);
  if(!data||data.website||typeof data.email!=='string'||typeof data.message!=='string'||typeof data.name!=='string')return respond(400);
  const name=data.name.trim(),message=data.message.trim(),email=data.email.trim().toLowerCase();
  if(!/^[a-z0-9._%+~-]+@[a-z0-9.-]+\.[a-z]{2,63}$/.test(email)||email.length>254||name.length>70||/[\r\n]/.test(name)||message.length<10||message.length>2500)return respond(400);
  try{
    const network=req.headers.get('cf-connecting-ip')||req.headers.get('x-forwarded-for')?.split(',')[0].trim()||'shared';
    const allow=await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/rpc/ug_contact_allow',{
      method:'POST',headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'},
      body:JSON.stringify({sender_tag:await tag('mail',email),network_tag:await tag('net',network)})
    });
    if(!allow.ok)return respond(503);
    if(await allow.json()!==true)return respond(429);
    const sent=await fetch('https://api.brevo.com/v3/smtp/email',{
      method:'POST',headers:{'api-key':Deno.env.get('CP_BREVO_KEY')!,'Content-Type':'application/json'},
      body:JSON.stringify({sender:{name:'Universo Gryphon',email:requiredSetting("UG_SENDER")},
        to:[{email:requiredSetting("UG_CONTACT_TO")}],replyTo:{email},
        subject:'Fale com o Gryphon · Mensagem do site',
        textContent:['Mensagem recebida pelo site Universo Gryphon','Nome informado: '+(name||'Não informado'),'E-mail informado (não verificado): '+email,'',message].join('\n')})
    });
    if(!sent.ok){console.error('Brevo status',sent.status);return respond(502)}
    return respond(204);
  }catch{return respond(503)}
});
