// Arquivos públicos que o portal e a Central de divulgação usam em comum.
const remote='https://raw.githubusercontent.com/Gryphon13/biblioteca-jogos/edicoes/';
const valid={
  portal:data=>Array.isArray(data?.items)&&!!data.items.length,
  releases:data=>Array.isArray(data),
  store:data=>Array.isArray(data?.games)
};
const recent=new Map();
const pending=new Map();
const offline='ug-edicoes-publicas-v1';

async function download(name){
  const path='data/'+name+'.json';
  for(const base of [remote,'']){
    try{
      const response=await fetch(base+path,{cache:'no-cache',credentials:'omit',signal:AbortSignal.timeout(base?5000:11000)});
      if(!response.ok)continue;
      const data=await response.json();
      if(!valid[name](data))continue;
      recent.set(name,{data,until:Date.now()+(base?1800000:60000)});
      // Guarde somente a última edição usada, sem iniciar outro download na instalação.
      if('caches' in globalThis)caches.open(offline).then(cache=>cache.put(path,Response.json(data))).catch(()=>{});
      return data;
    }catch{/* A edição incluída no site continua disponível se a atual falhar. */}
  }
  try{
    const response=await (await caches.open(offline)).match(path);
    const data=await response?.json();
    if(valid[name](data))return data;
  }catch{/* O navegador pode desativar o armazenamento local. */}
  return null;
}

export function publicEdition(name){
  if(!Object.hasOwn(valid,name))throw Error('Edição desconhecida');
  const entry=recent.get(name);
  if(entry?.until>Date.now())return Promise.resolve(entry.data);
  if(!pending.has(name))pending.set(name,download(name).finally(()=>pending.delete(name)));
  return pending.get(name);
}
