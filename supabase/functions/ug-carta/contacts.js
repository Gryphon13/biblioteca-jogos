// A lista da Carta é a única assinatura que esta integração pode modificar.
const list=3;
const enc=new TextEncoder();
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const b64=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const unpack=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
async function sign(text){
  const key=await crypto.subtle.importKey('raw',enc.encode(service),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(text)));
}
export async function ref(email){
  return Array.from(await sign('ug-letter/ref/'+email.trim().toLowerCase()),x=>x.toString(16).padStart(2,'0')).join('');
}
// A confirmação leva o endereço cifrado apenas no fragmento. O banco recebe a referência.
async function key(){
  return crypto.subtle.importKey('raw',await sign('ug-letter/confirmation/v1'),'AES-GCM',false,['encrypt','decrypt']);
}
export async function seal(token,email){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(token)},await key(),enc.encode(email));
  return token+'.'+b64([...iv,...new Uint8Array(data)]);
}
export async function open(token,code){
  const bytes=unpack(code);
  return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData:enc.encode(token)},await key(),bytes.slice(12)));
}
async function request(path,body){
  const r=await fetch('https://api.brevo.com/v3/contacts'+path,{
    method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(8000),
    headers:{'api-key':Deno.env.get('CP_BREVO_KEY'),'Content-Type':'application/json'},
    body:body?JSON.stringify(body):undefined
  });
  if(!body&&r.status===404)return null;
  if(!r.ok)throw Object.assign(Error('contacts'),{status:r.status});
  return r.status===204?{}:r.json();
}
export async function listOK(){
  const info=await request('/lists/'+list);
  return info?.id===list&&info.name==='Carta do Grifo';
}
const listed=c=>c?.listIds?.includes(list);
export async function register(email){
  if(!await listOK())throw Error('list');
  const path='/'+encodeURIComponent(email);
  let c=await request(path);
  if(c?.emailBlacklisted)throw Error('blocked');
  if(!listed(c)){
    if(c)await request('/lists/'+list+'/contacts/add',{emails:[email]});
    else await request('',{email,listIds:[list]});
    c=await request(path);
  }
  if(!listed(c)||!Number.isSafeInteger(c.id)||c.email.toLowerCase()!==email||c.emailBlacklisted)throw Error('pending');
  return c.id;
}
async function lookup(id){
  if(!Number.isSafeInteger(id)||id<=0)throw Error('contact');
  return request('/'+id+'?identifierType=contact_id');
}
export async function destination(row){
  const c=await lookup(row.contact);
  if(listed(c)&&!c.emailBlacklisted&&c.email&&await ref(c.email)===row.ref)return c.email;
}
export async function cancel(op,token){
  const row=await op('cancel_lookup',{token});
  if(row.contact){
    const c=await lookup(row.contact);
    if(listed(c)){
      await request('/lists/'+list+'/contacts/remove',{emails:[c.email]});
      if(listed(await lookup(row.contact)))throw Error('remove');
    }
  }
  return op('cancel',{token});
}
