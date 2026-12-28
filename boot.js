// Carregado antes do app: aplica o tema salvo (evita piscar) e define a configuração pública do Supabase.
// A chave abaixo é a "publishable", feita para ficar no navegador. Nunca coloque aqui a chave secret/service_role.
window.APP_CONFIG={communityEmail:true,supabaseUrl:"https://yasqxdskeawmpexwwmjj.supabase.co",publishableKey:"sb_publishable_uv9mC4MnKO0SMSDt-N6Opg_SgfjOC24"};
// Alguns navegadores lançam SecurityError já ao ler window.localStorage.
// A área temporária desaparece ao sair e não tenta contornar o bloqueio.
for(const area of ['localStorage','sessionStorage']){
  try{window[area].getItem('biblioteca-jogos-theme-v1')}
  catch{
    const data=new Map();
    Object.defineProperty(window,area,{configurable:true,value:{
      get length(){return data.size},
      key:i=>Array.from(data.keys())[i]??null,
      getItem:k=>data.get(String(k))??null,
      setItem:(k,v)=>data.set(String(k),String(v)),
      removeItem:k=>data.delete(String(k)),
      clear:()=>data.clear()
    }});
    document.documentElement.dataset.temporaryStorage='true';
  }
}
if(document.documentElement.dataset.temporaryStorage){
  document.addEventListener('DOMContentLoaded',()=>{
    const notice=document.createElement('p');
    notice.setAttribute('role','status');
    notice.className='storage-notice';
    notice.textContent='Armazenamento bloqueado. As alterações locais podem se perder ao sair ou recarregar. Habilite o armazenamento antes de editar.';
    document.body.prepend(notice);
  },{once:true});
}
try {
  const theme = localStorage.getItem('biblioteca-jogos-theme-v1');
  document.documentElement.dataset.theme = ['original', 'dark', 'light', 'console'].includes(theme) ? theme : 'dark';
} catch { document.documentElement.dataset.theme = 'dark'; }
