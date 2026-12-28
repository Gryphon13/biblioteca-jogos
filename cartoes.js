// O índice não contém o texto de pesquisas, parâmetros de campanha nem nomes de grupos.
const raw='https://raw.githubusercontent.com/Gryphon13/nogrifo/main/';
const cache=new Map();
let app;
export function setupCards(context){app=context}
function read(name){
  if(!cache.has(name)){
    const task=fetch(raw+name+'.json',{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-cache',signal:AbortSignal.timeout(4800)})
      .then(r=>{if(!r.ok)throw Error();return r.json()}).catch(()=>{cache.delete(name);return null});
    cache.set(name,task);
    setTimeout(()=>cache.delete(name),180000);
  }
  return cache.get(name);
}
export async function mediaRoute(url,kind){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(url));
  const key=Array.from(new Uint8Array(bytes,0,8),n=>n.toString(16).padStart(2,'0')).join('');
  return (kind==='video'?'#analises':'#inicio')+'?ref='+key;
}
export async function fromMedia(key){
  if(!/^[a-f0-9]{16}$/.test(key))return;
  const row=await read('midia/'+key);
  if(!Array.isArray(row)||!/^https:\/\//.test(row[0]))return;
  const [url,title,source,image,video,date]=row;
  if(await mediaRoute(url,video?'video':'news')!==(video?'#analises':'#inicio')+'?ref='+key)return;
  return {url,title,source,image,video,date};
}
const valid=code=>/^[a-z0-9]+(-[a-z0-9]+)*$/.test(code||'')&&code.length<=60;
export async function smartLink(address,route,kind,version){
  if(typeof location==='undefined'||!['www.universogryphon.com.br','universogryphon.com.br'].includes(location.hostname))return address;
  const u=new URL(address);
  if(u.origin==='https://nogrifo.com.br')return address;
  const media=['video','news'].includes(kind);
  if(!media&&!route)return address;
  const index=await read('catalogo');
  if(!index?.routes)return address;
  if(media)route=await mediaRoute(address,kind);
  const code=index.routes[route];
  // O catálogo só confirma as versões cujo cartão reproduz título, resumo e foto.
  if(route.startsWith('#extras/')&&(!version||index.extraVersions?.[code]!==String(version)))return address;
  if(route.startsWith('#escolhas/')&&version&&valid(code)){
    const data=await read('detalhes');
    const image=data?.[index.aliases?.[code]||code]?.[2];
    if(image!=='https://www.universogryphon.com.br/extra/grifo-'+route.split('/')[1]+'/'+version+'-0.jpg')return address;
  }
  return valid(code)?'https://nogrifo.com.br/'+code:address;
}
export async function saveCard(code,changes){
  if(!valid(code)||!app?.owner()||!await app.ensureSession()||!app.owner())throw Error();
  return app.api('/rest/v1/ug_preview_cards?on_conflict=code',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},
    body:JSON.stringify({code,...changes,updated:new Date().toISOString()})});
}
export async function listCovers(code,rows){
  if(!code||!app?.owner())return;
  const covers=rows.map(x=>x.cover||x.reference_cover).filter(x=>/^https:\/\/|^covers\//.test(x)).slice(0,4)
    .map(url=>new URL(url,'https://www.universogryphon.com.br/').href);
  if(!covers.length)return;
  const data=await app.api('/rest/v1/ug_preview_cards?select=covers&code=eq.'+encodeURIComponent(code));
  if(JSON.stringify(data?.[0]?.covers)!==JSON.stringify(covers))await saveCard(code,{covers});
}
export function cardTools(root,url){
  if(!app?.owner()||!url.startsWith('https://nogrifo.com.br/'))return;
  const slug=new URL(url).pathname.split('/')[1];
  if(!valid(slug))return;
  root.innerHTML='<div class="ug-send"><button type="button" class="tool" data-preview-edit>Ver e editar prévia</button><button type="button" class="tool" data-get-qr>QR Code</button></div><div class="ug-qr"></div>';
  root.querySelector('[data-preview-edit]').onclick=()=>editCard(slug).catch(()=>app.toast('Não foi possível abrir a prévia.'));
  root.querySelector('[data-get-qr]').onclick=async()=>{
    const {showQR}=await import('./links.js?v=ug167');
    showQR(root.querySelector('.ug-qr'),slug);
  };
}
async function editCard(slug){
  if(!app.owner()||!await app.ensureSession())return;
  const [index,details,{pictureEditor,pictureFields}]=await Promise.all([read('catalogo'),read('detalhes'),import('./indicacoes.js?v=ios128')]);
  const code=index?.aliases?.[slug]||slug;
  if(!Array.isArray(details?.[code]))return app.toast('A prévia curta ainda está sendo preparada. O endereço continua disponível.');
  const [title,summary,cover,note,stamp]=details[code];
  const [saved={}]=await app.api('/rest/v1/ug_preview_cards?code=eq.'+code+'&select=*');
  if(!app.owner())return;
  const box=document.createElement('dialog');
  box.className='account-dialog ug-selection';
  box.setAttribute('aria-label','Prévia do link');
  box.innerHTML=`<header><h2>Prévia do link</h2><button type="button" aria-label="Fechar">×</button></header>
    <form class="ug-form"><small>Simulação do WhatsApp · As alterações valem só para o compartilhamento.</small>
      ${pictureFields('ng-frame',true)}
      <div class="ug-sample"><strong></strong><p></p><small>nogrifo.com.br</small></div>
      <label>Título<input name="heading" maxlength="155"></label>
      <label>Descrição<textarea name="summary" maxlength="240"></textarea></label>
      <button type="button" data-comment class="ug-pin">Usar meu comentário público</button>
      <label>Atalho · nogrifo.com.br/<input name="alias" pattern="[a-z0-9]+(-[a-z0-9]+)*" maxlength="60" autocapitalize="none" spellcheck="false"></label>
      <small>Os endereços anteriores continuam funcionando. A nova prévia entra no ar na próxima sincronização.</small>
      <div class="ug-send"><button type="submit" class="tool">Salvar prévia</button><button type="button" class="tool" data-reset-card>Restaurar automática</button></div>
      <small role="status"></small></form>`;
  document.body.append(box);box.onclose=()=>box.remove();box.querySelector('header button').onclick=()=>box.close();
  const f=box.querySelector('form'),{heading,summary:description,alias}=f.elements,status=f.querySelector('[role=status]');
  const photo=pictureEditor(f,app.uploadCover);
  let stored=saved.picture||null;
  const base=cover||'https://www.universogryphon.com.br/icon-512.png';
  function render(){
    f.querySelector('.ug-sample strong').textContent=heading.value||title;
    f.querySelector('.ug-sample p').textContent=description.value||summary;
  }
  function load(data){
    stored=data.picture||null;heading.value=data.heading||'';heading.placeholder=title;
    description.value=data.summary||'';description.placeholder=summary;alias.value=data.alias||code;
    photo.reset({image:base},{item:{image:base,annotation:{image:stored}}},true);
    render();
  }
  f.oninput=render;
  f.querySelector('[data-reset-card]').onclick=()=>{load({});status.textContent='Confira e salve para restaurar a prévia original.'};
  const use=f.querySelector('[data-comment]');
  const comment=app.publicComment?.(Object.keys(index.routes).find(r=>index.routes[r]===slug||index.routes[r]===code))||note;
  use.hidden=!comment;
  use.onclick=()=>{description.value=comment;description.dispatchEvent(new Event('input',{bubbles:true}))};
  f.onsubmit=async e=>{
    e.preventDefault();
    const name=alias.value.trim()||code;
    if(!valid(name)||name!==code&&((index.codes.includes(name)||index.aliases[name])&&index.aliases[name]!==code||/^(404|index|www|arte|admin|ir|login|api|divulgacao|painel|fonte|health)$/.test(name))){
      status.textContent='Escolha outro nome para o atalho.';return;
    }
    f.inert=true;
    try{
      const link={},choice=photo.read(link);
      let picture=stored;
      const img=f.querySelector('[data-preview-frame] img');
      if(img&&(choice&&img.src.startsWith('blob:')||link.image_frame&&link.image_frame.join()!=='50,50,100')){
        const [x,y,zoom]=link.image_frame||[50,50,100];
        const source=new Image();source.crossOrigin='anonymous';source.referrerPolicy='no-referrer';source.src=img.src;
        try{await source.decode()}catch{throw Error('Esse servidor não permite recorte. Envie a foto pelo aparelho.')}
        const canvas=document.createElement('canvas');canvas.width=960;canvas.height=540;
        const factor=Math.max(960/source.width,540/source.height)*zoom/100,w=source.width*factor,h=source.height*factor;
        canvas.getContext('2d').drawImage(source,(960-w)*x/100,(540-h)*y/100,w,h);
        const blob=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',.86));
        if(!blob||blob.size>590000)throw Error('Imagem grande demais. Escolha outra foto.');
        picture=await app.uploadCover(blob,'previa-'+crypto.randomUUID());
      }else if(choice)picture=await choice();
      await saveCard(code,{generated_route:details[code][5]||null,generated_volumes:details[code][6]||null,alias:name===code?null:name,heading:heading.value.trim()||null,summary:description.value.trim()||null,picture});
      status.textContent='Salvo. Aguarde a publicação antes de enviar o novo endereço.';
      cache.clear();
    }catch(err){status.textContent=err.message.startsWith('Esse servidor')?err.message:'Não foi possível salvar. Confira a imagem e a disponibilidade do atalho.'}
    finally{f.inert=false}
  };
  box.showModal();load(saved);
  if(saved.updated&&stamp!==saved.updated)status.textContent='Atualização aguardando publicação.';
}
export async function libraryTools(root){
  if(!root||!app?.owner())return;
  const [index,details]=await Promise.all([read('catalogo'),read('detalhes')]);
  if(!index?.codes||!details||!root.isConnected)return;
  const edits=await app.api('/rest/v1/ug_preview_cards?select=code,updated').catch(()=>[]);
  const pending=new Set(edits.filter(r=>details[r.code]?.[4]!==r.updated).map(r=>r.code));
  root.innerHTML=`<details><summary>Prévias e QR Codes · ${Object.keys(index.warnings).length} para revisar · ${pending.size} aguardando publicação</summary>
    <label>Buscar título ou atalho<input type="search"></label><select aria-label="Estado da prévia"><option>Todos</option><option>Revisar</option><option>Aguardando publicação</option></select>
    <div data-results></div><button class="tool" data-next>Ver mais</button></details>`;
  const search=root.querySelector('input'),filter=root.querySelector('select'),list=root.querySelector('[data-results]'),more=root.querySelector('[data-next]');
  let limit=10;
  const names=Object.fromEntries(Object.entries(index.routes).map(([r,c])=>[index.aliases[c]||c,c]));
  function draw(){
    list.replaceChildren();
    const rows=index.codes.filter(k=>[true,!!index.warnings[k],pending.has(k)][filter.selectedIndex]&&
      [k,names[k],details[k]?.[0]].join(' ').toLowerCase().includes(search.value.toLowerCase()));
    for(const k of rows.slice(0,limit)){
      const el=document.createElement('article'),label=document.createElement('strong'),a=document.createElement('a'),tools=document.createElement('div');
      label.textContent=details[k]?.[0]||k;
      a.href='https://nogrifo.com.br/'+(names[k]||k);a.textContent='/'+(names[k]||k);a.target='_blank';a.rel='noopener noreferrer';
      const info=document.createElement('small');info.textContent=pending.has(k)?'Aguardando publicação':index.warnings[k]||'Publicado';
      el.className='ug-card-entry';el.append(label,a,info,tools);cardTools(tools,a.href);list.append(el);
    }
    more.hidden=rows.length<=limit;
  }
  search.oninput=filter.onchange=()=>{limit=10;draw()};
  more.onclick=()=>{limit+=10;draw()};draw();
}
