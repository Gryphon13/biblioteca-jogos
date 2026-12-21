const day=86400000;
const zone='America/Sao_Paulo';
const localDay=t=>Date.parse(new Date(t).toLocaleDateString('sv-SE',{timeZone:zone})+'T00:00:00Z');
export function reminder(info,now){
  const reading=info.profile==='fabiosouza.psi';
  const expiry=Date.parse(info.expires_at);
  const days=(localDay(expiry)-localDay(now))/day;
  const level=info.status==='invalid'?'invalid':!Number.isFinite(expiry)?
    (info.rotation==='no_expiry'||info.rotation?.startsWith('first_')?null:'unknown'):
    now>=expiry?'expired':days<=2?'urgent':days<=7?'week':null;
  if(!level||info.last_notice===level)return;
  if(reading){
    const warning=level==='invalid'?'A Meta recusou o acesso de leitura.':
      level==='unknown'?'Não foi possível confirmar a validade do acesso com a Meta.':
      level==='expired'?'O prazo da autorização terminou.':
      'A autorização vence em '+new Date(expiry).toLocaleDateString('pt-BR',{timeZone:zone})+' (horário de Brasília). A renovação automática ainda não foi confirmada.';
    return {level,subject:'Contraponto · Confira a conexão do @fabiosouza.psi',
      message:warning+'\n\nPara manter a importação semanal dos textos do @fabiosouza.psi, confira a autorização “Contraponto Leitura”. Você pode pedir ao Codex para reconectar o perfil. Nunca envie senhas ou chaves pelo chat ou por e-mail.\n\nOs textos já salvos no Contraponto não serão afetados.'};
  }
  const when=new Date(expiry).toLocaleDateString('pt-BR',{timeZone:zone});
  const date=(info.estimated?'Previsão de vencimento em ':'Vencimento em ')+when+' (horário de Brasília).';
  const warning=level==='invalid'?'A Meta recusou o acesso ao @universo.gryphon.':
    level==='expired'?'O prazo de acesso ao @universo.gryphon chegou ao fim.':
    'O acesso ao @universo.gryphon vence '+(days===0?'hoje':days===1?'amanhã':'em '+days+' dias')+'.';
  const subject=level==='invalid'||level==='expired'?'Reconecte o Instagram':'Renove o acesso ao Instagram até '+when;
  const failed=info.rotation&&info.rotation!=='rotated'?'A renovação automática ainda não foi confirmada. ':'';
  const message=[warning,failed+date,'','Para continuar publicando pela Central, renove a autorização do perfil. Você pode pedir ao Codex para reconectar o @universo.gryphon usando a configuração “Universo Gryphon Feed”. Não envie senhas ou chaves por e-mail ou no chat.','','Os posts publicados continuam no Instagram. Antes de agendar novos envios, confira a conexão e o histórico na Central.'].join('\n');
  return {level,subject,message};
}

// O valor inicial, aleatório e mantido nos segredos do servidor, também protege
// a chave rotativa. Trocar o valor inicial reinicia o ciclo com o novo acesso.
const bytes=s=>new TextEncoder().encode(s);
export async function fingerprint(seed){
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes(seed))),n=>n.toString(16).padStart(2,'0')).join('');
}
async function key(seed){
  if(!seed)throw new Error('Sem chave');
  const raw=await crypto.subtle.digest('SHA-256',bytes('ug-ig-rotation-v1:'+seed));
  return crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
}
export async function seal(seed,value){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(seed),bytes(value));
  return btoa(String.fromCharCode(...iv,...new Uint8Array(data)));
}
export async function current(seed,info){
  if(!info?.sealed||info.credential_id!==await fingerprint(seed))return seed;
  const data=Uint8Array.from(atob(info.sealed),c=>c.charCodeAt(0));
  const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12)},await key(seed),data.slice(12));
  return new TextDecoder().decode(clear);
}
export function shouldRotate(info,now){
  if(!info.attempted_at)return true;
  if(now-Date.parse(info.attempted_at)<day)return false;
  if(info.rotation==='no_expiry')return now-Date.parse(info.attempted_at)>=7*day;
  if(!info.expires_at)return true;
  return Date.parse(info.expires_at)-now<=10*day||(!info.renewed_at&&info.rotation?.startsWith('first_'));
}
const app='1841681290451319';
const host='https://graph.facebook.com/v25.0/';
async function meta(path,query,auth){
  // A Meta documenta a troca por GET. Nunca propagar URLs, respostas ou erros brutos.
  const r=await fetch(host+path+'?'+new URLSearchParams(query),{
    headers:auth?{Authorization:'Bearer '+auth}:{},redirect:'error',signal:AbortSignal.timeout(9000)
  });
  const data=await r.json();
  if(!r.ok||data.error)throw Object.assign(new Error('Meta'),{code:Number(data.error?.code||r.status)});
  return data;
}
export async function inspect(value,secret,reading){
  const {data}=await meta('debug_token',{input_token:value},app+'|'+secret);
  if(!data?.is_valid||String(data.app_id)!==app||!data.scopes?.includes('instagram_basic')||
      data.scopes.includes('instagram_content_publish')===reading)throw new Error('Permissão');
  if(data.expires_at==null)throw new Error('Prazo ausente');
  return Number(data.expires_at)*1000;
}
export async function rotate(info,now,seed,secret,value,verify){
  const reading=info.profile==='fabiosouza.psi';
  const result={attempted_at:new Date(now).toISOString()};
  let stage='inspect';
  try{
    const expires=await inspect(value,secret,reading);
    if(reading&&expires===0)return {...result,expires_at:null,estimated:false,rotation:'no_expiry',last_notice:null};
    if(!Number.isFinite(expires)||expires<=now)throw new Error('Validade');
    result.expires_at=new Date(expires).toISOString();
    result.estimated=false;
    stage='exchange';
    const {access_token:next}=await meta('oauth/access_token',{grant_type:'fb_exchange_token',
      client_id:app,client_secret:secret,set_token_expires_in_60_days:'true',fb_exchange_token:value});
    if(!next||next===value)throw new Error('Sem troca');
    stage='validate';
    const [end]=await Promise.all([inspect(next,secret,reading),verify(next)]);
    if(!(end>expires&&end>now+10*day&&end<=now+61*day))throw new Error('Prazo inválido');
    return {...result,sealed:await seal(seed,next),expires_at:new Date(end).toISOString(),
      renewed_at:result.attempted_at,rotation:'rotated',last_notice:null};
  }catch(e){
    result.rotation=(info.attempted_at?'':'first_')+stage+'_'+Number(e.code||0);
    return result;
  }
}
