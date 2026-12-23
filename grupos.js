// Apenas os códigos opacos saem da curadoria. Nunca persistir nomes no navegador.
let app;
export function setupGroups(context){app=context}
export const canGroup=()=>!!app?.owner();
export const validGroup=code=>/^[0-9a-f]{12}$/.test(code||'');
export function groupLink(address,code){
  if(!validGroup(code))return address;
  const u=new URL(address);
  if(u.origin!=='https://nogrifo.com.br'&&!(u.origin==='https://www.universogryphon.com.br'&&(/^\/(?:ir\/|(?:obra|ensaio|extra)\/[^/]+\/)?$/.test(u.pathname))))return address;
  u.searchParams.set('via','wa');
  u.searchParams.set('g',code);
  return u.href;
}
async function request(action='list',group_key=null,group_name=null){
  if(!canGroup()||!await app.ensureSession()||!canGroup())throw Error();
  const rows=await app.api('/rest/v1/rpc/ug_wa_groups',{method:'POST',body:JSON.stringify({action,group_key,group_name}),signal:AbortSignal.timeout(10000)});
  if(!canGroup()||!Array.isArray(rows))throw Error();
  return rows;
}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function groupPicker(root,onChange){
  if(!canGroup())return;
  root.classList.add('wa-picker');
  root.innerHTML=`<label>Grupo do WhatsApp<select disabled><option value="">Carregando grupos…</option></select></label><small></small>`;
  const select=root.querySelector('select'),note=root.querySelector('small');
  select.onchange=()=>onChange(select.value);
  async function load(){
    try{
      const rows=await request();
      if(!select.isConnected)return;
      const active=rows.filter(g=>g.active&&validGroup(g.code));
      select.replaceChildren(new Option('Sem grupo',''),...active.map(g=>new Option(g.name,g.code)));
      select.disabled=!active.length;
      note.textContent=active.length?'O grupo identifica as visitas. Confirme a conversa ao enviar no WhatsApp.':'Cadastre os grupos em Curadoria → Central de links.';
    }catch{
      select.replaceChildren(new Option('Sem grupo',''));
      note.innerHTML='Grupos indisponíveis. <button type="button" class="tool">Tentar novamente</button>';
      note.querySelector('button').onclick=()=>{note.textContent='Carregando…';load()};
    }
  }
  load();
}
export function manageGroups(root,refresh){
  if(!canGroup())return;
  root.innerHTML=`<details class="ng-breakdown"><summary>Grupos do WhatsApp <span></span></summary>
    <small>Use um apelido que só você verá. Não precisa de telefone nem de convite. Arquivar retira o grupo das opções de envio e preserva os links e o histórico.</small>
    <form><label>Nome do grupo<input maxlength="60" autocomplete="off" placeholder="Ex. Clube do vinil" required></label>
      <div class="ng-actions"><button class="ng-primary">Cadastrar grupo</button><button type="button" hidden>Cancelar</button></div></form>
    <small role="status"></small><div data-groups></div><a href="#painel/acessos">Ver visitas por grupo →</a></details>`;
  const $=s=>root.querySelector(s),form=$('form'),field=$('input'),submit=$('.ng-primary'),cancel=$('form [type=button]'),message=$('[role=status]'),list=$('[data-groups]');
  let editing=null,busy=false;
  function edit(row){
    editing=row?.code||null;
    field.value=row?.name||'';
    submit.textContent=row?'Salvar nome':'Cadastrar grupo';
    cancel.hidden=!row;
    message.textContent='';
    if(row)field.focus();
  }
  function render(rows){
    $('summary span').textContent=' · '+rows.filter(r=>r.active).length+' ativos';
    list.replaceChildren();
    for(const row of rows){
      const el=document.createElement('div');
      el.innerHTML=`<strong>${esc(row.name)}${row.active?'':' · Arquivado'}</strong><div class="ng-actions"><button type="button">Renomear</button><button type="button">${row.active?'Arquivar':'Reativar'}</button></div>`;
      const [rename,toggle]=el.querySelectorAll('button');
      rename.onclick=()=>edit(row);
      toggle.onclick=()=>run(row.active?'archive':'restore',row.code);
      list.append(el);
    }
  }
  async function run(action,key,name){
    if(busy)return;
    busy=true;message.textContent=action==='list'?'Carregando…':'Salvando…';
    root.querySelectorAll('input,button').forEach(el=>el.disabled=true);
    try{
      const rows=await request(action,key,name);
      if(!root.isConnected)return;
      render(rows);edit(null);
      message.textContent=({create:'Grupo cadastrado.',rename:'Nome atualizado.',archive:'Grupo arquivado.',restore:'Grupo reativado.'})[action]||'';
      if(action!=='list')refresh();
    }catch(e){
      message.textContent=/unique|duplicate|23505/i.test(e.message)?'Já existe um grupo com esse nome. Confira também os arquivados.':'Não foi possível atualizar os grupos. ';
      if(action==='list'){
        const retry=document.createElement('button');
        retry.textContent='Tentar novamente';retry.onclick=()=>run('list');message.append(retry);
      }
    }finally{
      busy=false;root.querySelectorAll('input,button').forEach(el=>el.disabled=false);
    }
  }
  form.onsubmit=e=>{
    e.preventDefault();
    const name=field.value.trim().replace(/\s+/g,' ');
    if(!name){message.textContent='Digite um nome.';return}
    run(editing?'rename':'create',editing,name);
  };
  cancel.onclick=()=>edit(null);
  run('list');
}
