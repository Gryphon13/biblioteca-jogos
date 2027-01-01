import {readingCovers,usableImage} from './capas.js?v=ios120';
import {collectionShows} from './pauta.js?v=ug171';
import {checkPost} from './central.js?v=ug175';
import {drawStory} from './story-arte.js?v=ug170';

const now=()=>new Date(Date.now()-10800000).toISOString().slice(0,10);
const prompts={album:'Girando na vitrola',book:'Lendo agora',board:'Na mesa',tela:'Assistindo agora',game:'Jogando agora'};
const showOf=w=>collectionShows.find(([, , ,kinds])=>kinds.includes(({'RPG de mesa':'Board game',Indie:'Game'})[w.kind]||w.kind));
function trim(s,n){
  if(s.length<=n)return s;
  const parts=Intl.Segmenter?new Intl.Segmenter('pt-BR').segment(s):s;
  let text='';
  for(const part of parts){
    const glyph=part.segment??part;
    if(text.length+glyph.length>=n)break;
    text+=glyph;
  }
  return text.replace(/\s+\S*$/,'')+'…';
}
export function storyEdition(w){
  const g=w.game;
  return g?[g.console||g.platform,{digital:'Digital',fisico:'Físico'}[g.format]].filter(Boolean).join(' · '):w.creator||w.kind;
}
const order=c=>c.intro?[c.intro,...c.items]:c.items;
const imageOf=i=>i.photo||i.snapshot||i.cover;
const titleOf=c=>c.items.length===1?c.items[0].title:c.items.map(i=>i.title).join(' · ');
const initial={call:'Chegou por aqui',note:'',caption:'',zoom:1,x:0,y:0};
export function storyItem(w){
  const [key,board]=showOf(w);
  const meta=[w.year||w.game?.year,w.editions?.[0],w.game?.console||w.game?.platform].filter(Boolean).join(' · ');
  const covers=key==='book'&&w.published?readingCovers(w):[w.cover,w.reference_cover,w.heroImage,w.image].filter(Boolean);
  return {...initial,id:w.id,key,board,title:w.title,author:w.creator||'',meta:trim(meta,100),
    noLink:!!(w.private||w.game?.private||!w.game&&!w.published),
    cover:covers[0]||'',alternate:covers[1]||''};
}
export function storyDraft(items){
  return {id:'story-'+crypto.randomUUID(),status:'idea',content:{storyOnly:true,date:now(),kind:'Story do acervo',headline:titleOf({items}),items}};
}
export function validate(content){
  for(const [n,item] of order(content).entries()){
    if(!item.intro&&!item.title.trim())throw Error('Preencha o título de cada obra em Dados da arte.');
    if(item.note.split(/\r?\n/).filter(t=>t.trim()).length>6)throw Error('Use até seis linhas de texto pessoal por Story.');
    const fields=item.intro?[['title','Título da abertura',64]]:
      [['title','Título',120],['author','Autoria',80],['meta','Edição',100]];
    fields.push(['note','Texto na arte',140],['call','Chamada',40],['caption','Legenda',90]);
    for(const [key,name,max] of fields){
      if((item[key]||'').length>max)throw Error('Página '+(n+1)+' · '+name+' aceita até '+max+' caracteres.');
    }
  }
}
// O carrossel é outra pauta. As imagens e os textos são cópias, sem vínculo com a aprovação.
export function carouselFromStory(c,linkable=false){
  const first=c.items[0],show=collectionShows.find(x=>x[0]===first.key);
  const uniform=c.items.every(i=>i.key===first.key);
  const content={fromStory:true,editorial:true,photoEssay:true,delivery:'manual',kind:uniform?first.board:'Acervo',
    headline:trim(c.intro?.title|| (c.items.length>1?'Minha coleção':first.title),64),
    subtitle:trim(c.intro?.note||first.call,72),date:now(),palette:show?.[4]||'azul',
    caption:order(c).map(i=>[i.title,i.note,i.caption].filter(Boolean).join('\n')).join('\n\n'),
    items:c.items.map(i=>({title:trim(i.title,64),line:i.note||i.caption||i.meta||i.author||i.title,tag:trim(i.author||i.board,72),scene:imageOf(i)}))};
  if(c.intro)content.albumCover={scene:imageOf(c.intro)};
  if(c.items.length===1&&!first.noLink&&linkable){content.workId=first.id;content.section='#'+show[2]}
  return {id:'acervo-'+crypto.randomUUID(),status:'idea',content};
}
export async function prepareCarousel(c,request){
  const first=c.items[0];
  if(c.items.length!==1||first.noLink)return carouselFromStory(c);
  const rows=await request('ug_linkable?select=id&id=eq.'+encodeURIComponent(first.id)+'&limit=1');
  return carouselFromStory(c,rows.some(row=>row.id===first.id));
}
export async function saveStoryRow(app,request,row,status){
  const {id,revision,content}=row,insert=row.status==='idea';
  const path=insert?'':'?id=eq.'+encodeURIComponent(id)+'&revision=eq.'+revision+'&status=eq.'+row.status;
  const body=insert?{id,content}:{content,status};
  try{
    const rows=await app.api('/rest/v1/ug_divulgacao'+path,{method:insert?'POST':'PATCH',
      headers:{Prefer:'return=representation'},body:JSON.stringify(body)});
    if(rows?.length===1&&rows[0].id===id&&rows[0].status===status)return rows[0];
  }catch{/* A confirmação pode ter se perdido depois da gravação. */}
  const found=await checkPost(request,id,status,content).catch(()=>null);
  if(found?.matched)return found.row;
  if(found&&(insert||found.row.revision!==revision))throw Object.assign(Error('Outra versão foi salva. Preserve a sua em um novo rascunho ou reabra a versão salva.'),{conflict:true,saved:found.row});
  throw Error('Não consegui confirmar a gravação. Mantenha esta tela aberta e tente salvar de novo.');
}
async function decode(src){
  const image=new Image();
  image.crossOrigin='anonymous';image.referrerPolicy='no-referrer';image.src=src;
  await image.decode();
  if(!usableImage(image))throw Error('Imagem pequena demais.');
  return image;
}
// O Safari insere EXIF e Photoshop até no JPEG de um canvas vazio. Retire
// APP1, APP13 e COM sem recodificar a imagem ou alterar o perfil ICC.
const prefix='data:image/jpeg;base64,';
export function storyJPEG(src){
  const invalid=()=>{throw Error('Não consegui preparar a imagem JPEG. Confira a foto antes de continuar.')};
  if(!src.startsWith(prefix))invalid();
  const raw=atob(src.slice(prefix.length)),byte=i=>raw.charCodeAt(i);
  const word=i=>byte(i)*256+byte(i+1);
  if(word(0)!==0xffd8||word(raw.length-2)!==0xffd9)invalid();
  let result='',start=0;
  for(let i=2;i<raw.length-4;){
    const type=byte(i+1),size=word(i+2),end=i+size+2;
    if(byte(i)!==255||size<2||end>=raw.length-2)invalid();
    if(type===0xda)return start?btoa(result+raw.slice(start)):src.slice(prefix.length);
    if(type===0xe1||type===0xed||type===0xfe){
      result+=raw.slice(start,i);start=end;
    }
    i=end;
  }
  invalid();
}
// Recriar pelos pixels antes de guardar remove os dados da fotografia original.
// Seis imagens, incluindo a abertura, precisam caber na mesma revisão de 2,2 MB.
export function compact(image){
  const canvas=document.createElement('canvas');
  let scale=Math.min(1,1600/Math.max(image.naturalWidth,image.naturalHeight));
  for(let step=0;step<10;step++){
    canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
    canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
    if(Math.min(canvas.width,canvas.height)<32)throw Error('Escolha uma imagem menos estreita.');
    const g=canvas.getContext('2d');
    g.fillStyle='#111827';g.fillRect(0,0,canvas.width,canvas.height);
    g.drawImage(image,0,0,canvas.width,canvas.height);
    const src=prefix+storyJPEG(canvas.toDataURL('image/jpeg',Math.max(.72,.92-step*.05)));
    if(src.length<339000)return src;
    scale*=.88;
  }
  throw Error('Escolha uma foto menor.');
}
async function loadCover(src,instagram){
  if(/^data:image\/jpeg;base64,/.test(src))return decode(src);
  if(/^https:\/\//.test(src)){
    try{return await decode(src)}catch{
      const photo=await instagram({action:'scene',url:src});
      return decode(photo.src);
    }
  }
  if(!/^\/?covers\//.test(src))throw Error();
  return decode(src);
}
export function storyCollection(ctx){
  return [...(ctx.storyWorks||ctx.works)(),...ctx.games()].filter(w=>w.title&&w.id&&showOf(w));
}
export function mountStory(editor,row,api){
  const {ctx,instagram,active,mounted=active,change,start,end,update,open,refresh,receipt,posted}=api;
  const {esc,app,request}=ctx;
  let c=row.content,index=0,busy=false,conflict=false,review=false,sent=posted,accepted=receipt,links;
  let alternative,duplicateId,before=JSON.stringify(c),seq=0,proof=[],edited=false;
  const images=new Map();
  const $=q=>editor.querySelector(q);
  const pages=()=>order(c);
  const editedNow=()=>edited=before!==JSON.stringify(c);
  const frozen=()=>sent||row.status==='archived'||row.status==='approved'||review;
  const choices=()=>storyCollection(ctx);
  const label=w=>[w.title,storyEdition(w),w.editions?.[0]].filter(Boolean).join(' · ');
  const status=()=>sent?'Publicado':({idea:'Novo Story',approved:'Aprovado',archived:'Arquivado',draft:'Rascunho'})[row.status];
  const note=msg=>{if(mounted())$('[data-note]').textContent=msg};
  const button=(id,title,main=false)=>'<button type="button" class="tool'+(main?' ce-main':'')+'" data-sp="'+id+'">'+title+'</button>';
  const field=(key,title,item,n)=>'<label>'+title+'<input data-field="'+key+'" maxlength="'+n+'" value="'+esc(item[key]||'')+'"></label>';
  const pack=()=>({id:row.id,revision:row.revision});
  function changed(){
    c.headline=titleOf(c);
    change(editedNow()||row.status==='idea'&&!!(c.items[0].photo||c.items[0].note||c.items[0].caption));
    const primary=$('[data-primary]');
    if(primary&&!frozen())primary.innerHTML=row.status==='idea'||edited?button('save','Salvar rascunho',true):button('review','Revisar Story',true);
  }
  async function image(item){
    const src=imageOf(item);
    if(!src)throw Error();
    if(!images.has(src)){
      const load=loadCover(src,instagram).catch(err=>{
        if(item.alternate&&src===item.cover)return loadCover(item.alternate,instagram);
        throw err;
      });
      images.set(src,load.catch(err=>{images.delete(src);throw err}));
    }
    return images.get(src);
  }
  async function preview(){
    const ticket=++seq,item=pages()[index],canvas=$('canvas');
    if(!canvas||!item)return;
    const img=await image(item).catch(()=>null);
    if(ticket!==seq||!active())return;
    canvas.setAttribute('aria-label',description(item,index));
    drawStory(canvas,item,img);
    $('[data-image-warning]').textContent=img?'':item.intro?'Escolha uma foto para a abertura.':'Capa indisponível. Escolha uma foto para esta obra.';
  }
  const description=(item,n)=>['Story '+(n+1),item.board,item.call,item.title,item.author,item.meta,item.note].filter(Boolean).join('. ');
  function navigation(){
    const step=(key,text,arrow)=>button(key,'<span>'+text+'</span><b aria-hidden="true">'+arrow+'</b>').replace('<button ','<button aria-label="'+text+'" ');
    return '<div class="sp-nav">'+step('prev','Anterior','‹')+'<strong>'+(index+1)+' de '+pages().length+'</strong>'+step('next','Próximo','›')+'</div>';
  }
  function editFields(item){
    const calls=item.intro?['Chegaram por aqui','Minhas escolhas']:
      ['Chegou por aqui',prompts[item.key],item.key==='book'?'Relendo':'Redescobrindo','Minha indicação'];
    const position=(key,text,min,max,step=1)=>'<label>'+text+'<input type="range" data-field="'+key+'" value="'+item[key]+'" min="'+min+'" max="'+max+'" step="'+step+'"></label>';
    return '<div class="sp-row"><label class="tool sp-photo">'+(item.photo?'Trocar foto':'Minha fotografia')+
      '<input type="file" data-photo accept="image/*"></label>'+(!item.intro&&item.photo?button('cover','Usar capa da ficha'):'')+'</div>'+
      (item.photo?'<details open><summary>Enquadramento</summary>'+position('zoom','Zoom',1,3,.05)+position('x','Horizontal',-100,100)+position('y','Vertical',-100,100)+'</details>':'')+
      '<label>Chamada<select data-call>'+[...calls,''].map(t=>'<option '+(t===item.call?'selected':'')+' value="'+esc(t)+'">'+(t||'Sem chamada')+'</option>').join('')+
      '<option value="custom" '+(item.call&&!calls.includes(item.call)?'selected':'')+'>Escrever a minha</option></select></label>'+
      '<div data-custom '+(!item.call||calls.includes(item.call)?'hidden':'')+'>'+field('call','Minha chamada',item,40)+'</div>'+
      (item.intro?field('title','Título da abertura',item,64):'<details><summary>Dados da arte</summary>'+field('title','Título',item,120)+field('author','Autoria',item,80)+field('meta','Edição',item,100)+'<small>Estas mudanças valem só para o Story.</small></details>')+
      '<label>Texto na arte · opcional<textarea maxlength="140" data-field="note" rows="3">'+esc(item.note)+'</textarea></label>'+
      field('caption','Legenda · até 90 caracteres',item,90)+
      (item.intro?'':'<small>'+(item.noLink?'Ficha privada. O e-mail vai sem link.':'O link da ficha será conferido após a aprovação.')+'</small>');
  }
  function sequence(item){
    const pos=c.items.indexOf(item);
    return '<details data-sequence><summary>Sequência · '+c.items.length+(c.items.length===1?' obra':' obras')+'</summary>'+
      '<div class="sp-row">'+(pos>0?button('left','Mover antes'):'')+(pos>=0&&pos<c.items.length-1?button('right','Mover depois'):'')+
      (item.intro||c.items.length>1?button('remove',item.intro?'Remover abertura':'Remover obra'):'')+
      (!c.intro?button('intro','＋ Abertura com foto'):'')+'</div>'+
      (c.items.length<5?'<label>Adicionar outra obra<input type="search" data-search placeholder="Título ou autor"></label><div class="sp-results"></div>':'<small>Limite de cinco obras.</small>')+'</details>';
  }
  function render(message='',focus){
    if(!active())return;
    const item=pages()[index],approved=row.status==='approved',archived=row.status==='archived';
    editor.dataset.mode='story-pack';editor.dataset.editing='false';
    editor.innerHTML='<div class="sp-head"><div><small>Story do acervo · '+status()+'</small><h2>'+esc(item.intro?'Abertura':item.board)+'</h2></div>'+
      (frozen()?'':button('add','＋ Outra obra'))+'</div>'+
      '<div class="studio-art ce-frame"><canvas width="1080" height="1920" aria-label="Prévia do Story"></canvas>'+
      '<small data-image-warning role="status"></small>'+navigation()+'</div>'+
      '<div class="sp-tools"><div data-note role="status"></div>'+
      (frozen()?'<div class="sp-saved"><h3>'+esc(item.title||'Abertura')+'</h3><p>'+esc(item.caption||'Sem legenda')+'</p>'+
        (item.caption?button('copy','Copiar legenda'):'')+'<div data-link></div></div>':
        '<fieldset>'+editFields(item)+sequence(item)+'</fieldset>')+
      (frozen()?'':'<div class="sp-top">'+button('preview','Ver prévia')+'</div>')+
      '<div data-primary>'+(approved&&!sent?button('mail','Receber no iPhone',true):review?button('approve','Aprovar Story',true):'')+'</div>'+
      (review?button('cancel','Voltar à edição'):
        (accepted?'<small>Último e-mail aceito em '+esc(new Date(accepted).toLocaleString('pt-BR'))+'.</small>':'')+
        (approved&&!sent?button('register','Já publiquei')+button('edit','Voltar a rascunho'):'')+
        (row.status==='idea'?'':'<details><summary>Mais opções</summary><div class="sp-stack">'+
          button('duplicate','Reutilizar')+button('feed','Preparar carrossel')+
          (sent?'':archived?button('edit','Restaurar rascunho'):button('archive','Arquivar'))+'</div></details>'))+
      '<div data-conflict></div></div>';
    $('[data-sp=prev]').disabled=index===0;
    $('[data-sp=next]').disabled=index===pages().length-1;
    if($('[data-sp=add]'))$('[data-sp=add]').disabled=c.items.length>=5;
    if(!frozen())changed();
    if(conflict){
      $('[data-primary]').hidden=true;
      const other=order(alternative.content);
      const diff=Array.from({length:Math.max(other.length,pages().length)},(_,n)=>{
        const a=pages()[n],b=other[n];
        const changed=[];
        if(!a||!b||a.id!==b.id)changed.push('obra ou posição');
        if(imageOf(a||{})!==imageOf(b||{})||['x','y','zoom'].some(k=>a?.[k]!==b?.[k]))changed.push('foto ou recorte');
        const lines=['title','author','meta','call','note','caption'].filter(k=>a?.[k]!==b?.[k])
          .map(k=>'<p>Nesta aba · '+esc(a?.[k]||'—')+'</p><p>Na Central · '+esc(b?.[k]||'—')+'</p>');
        if(lines.length)changed.push('texto');
        return changed.length?'<strong>Página '+(n+1)+' · '+changed.join(', ')+'</strong>'+lines.join(''):'';
      }).join('');
      $('[data-conflict]').innerHTML='<details open><summary>Comparar versões</summary>'+ (diff||'Confira o estado de aprovação e a revisão salva.')+'</details>'+
        button('texts','Copiar meus textos')+button('duplicate','Salvar como outro rascunho')+button('reload','Reabrir versão salva');
    }
    note(message);preview();
    if(approved&&!item.intro)showLink();
    bind();
    if(focus)reveal($(focus));
  }
  async function showLink(){
    const dest=$('[data-link]');
    dest.textContent='Conferindo a ficha…';
    try{
      links??=(await instagram({action:'storyLinks',...pack()})).links;
      if(!active()||!dest.isConnected)return;
      if(!Array.isArray(links))throw Error();
      dest.innerHTML=links[index]?'<small>'+esc(links[index])+'</small>'+button('link','Copiar link da ficha'):'<small>Sem link público para esta ficha.</small>';
    }catch{if(dest.isConnected)dest.textContent='Não consegui conferir o link da ficha.'}
  }
  function bind(){
    const item=pages()[index];
    if($('[data-search]')){
      $('[data-search]').oninput=e=>{
        const normal=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
        const term=normal(e.target.value.trim());
        const pool=choices().filter(w=>!c.items.some(i=>i.id===w.id)&&normal(label(w)).includes(term));
        const results=$('.sp-results');results.replaceChildren();
        for(const work of pool.slice(0,30)){
          const b=document.createElement('button');b.className='tool';b.type='button';b.textContent=label(work);
          b.onclick=()=>{
            if(busy||!active()||c.items.length>=5)return;
            c.items.push(storyItem(work));index=pages().length-1;render('','[data-photo]');
          };
          results.append(b);
        }
        if(!pool.length)results.textContent='Nenhuma outra obra encontrada.';
      };
    }
    for(const field of editor.querySelectorAll('[data-field]'))field.oninput=()=>{
      item[field.dataset.field]=field.type==='range'?Number(field.value):field.value;
      changed();preview();
    };
    if($('[data-call]'))$('[data-call]').onchange=e=>{
      const custom=e.target.value==='custom';
      $('[data-custom]').hidden=!custom;
      item.call=custom?'':e.target.value;
      const input=$('[data-field=call]');input.value=item.call;
      if(custom)input.focus();
      changed();preview();
    };
    if($('[data-photo]'))$('[data-photo]').onchange=e=>{
      const file=e.target.files[0];if(!file||busy||!mounted())return;
      e.target.value='';
      change(true);
      perform(async()=>{
        const url=URL.createObjectURL(file);
        let img;
        try{
          img=await decode(url);
        }catch{throw Error('Não consegui abrir a foto. Tente uma imagem JPEG ou PNG.')}
        finally{URL.revokeObjectURL(url)}
        if(!active())return;
        const photo=compact(img);
        Object.assign(item,{photo,x:0,y:0,zoom:1});delete item.snapshot;
        render('Foto preparada sem os dados de localização. A capa da ficha foi mantida.');
      },false,'[data-field=zoom]').finally(()=>{if(mounted())changed()});
    };
  }
  async function freezeImages(content){
    for(const i of order(content)){
      if(i.photo||i.snapshot)continue;
      if(i.intro)throw Error('Escolha uma foto para a abertura ou remova a abertura.');
      try{i.snapshot=compact(await image(i))}
      catch{throw Error('Escolha uma fotografia para '+i.title+'. A capa não carregou.')}
    }
    if(new Blob([JSON.stringify(content)]).size>2180000)throw Error('A sequência ficou grande demais. Retire uma obra e salve de novo.');
  }
  async function save(status,duplicate=false){
    const content=structuredClone(c);
    // Permita reabrir para edição uma pauta anterior aos limites.
    if(duplicate||status==='approved'||status==='draft'&&!frozen())validate(content);
    if(status==='draft')await freezeImages(content);
    if(!active())return;
    const target=duplicate?{id:duplicateId??='story-'+crypto.randomUUID(),status:'idea',content:{...content,date:now()}}:{...row,content};
    const result=await saveStoryRow(app,request,target,status).catch(err=>{
      // Compare a mesma foto congelada para gravação, em vez da URL da capa.
      if(err.conflict&&active())c=content;
      throw err;
    });
    if(!active())return;
    conflict=false;review=false;change(false);edited=false;
    update(result);
    if(duplicate)return open(result);
    row=structuredClone(result);c=row.content;before=JSON.stringify(c);links=null;
    render(status==='approved'?'Story aprovado. Nada foi enviado.':status==='archived'?'Story arquivado.':'Rascunho salvo.');
  }
  async function arts(){
    const canvas=document.createElement('canvas'),result=[];
    await document.fonts.ready;
    for(const item of pages()){
      if(!active())throw Error('Reabra a pauta.');
      const img=await image(item).catch(()=>null);
      if(!img)throw Error('Confira a imagem de cada Story.');
      drawStory(canvas,item,img);
      const jpeg=storyJPEG(canvas.toDataURL('image/jpeg',.93));
      if(!jpeg||jpeg.length>2796200)throw Error('Confira o tamanho das imagens antes de enviar.');
      result.push(jpeg);
    }
    canvas.width=canvas.height=1;
    return result;
  }
  function showReview(){
    review=true;index=0;render();
    const panel=document.createElement('section');panel.className='sp-proof';
    panel.innerHTML='<h3 tabindex="-1">Confira a sequência</h3><small>Revise cada arte e legenda. A aprovação vale só para estes Stories.</small>'+
      proof.map((src,n)=>'<figure><img alt="'+esc(description(pages()[n],n))+'" src="data:image/jpeg;base64,'+src+'"><figcaption>'+(n+1)+' · '+esc(pages()[n].caption||'Sem legenda')+'</figcaption></figure>').join('');
    $('.sp-saved').replaceWith(panel);
    panel.scrollIntoView({block:'start'});
  }
  function reveal(target){
    if(!target)return;
    target.focus({preventScroll:true});
    const rect=target.getBoundingClientRect();
    if(rect.top<90||rect.bottom>innerHeight-90)target.scrollIntoView({block:'center',behavior:'instant'});
  }
  const expired='Entre novamente para continuar. Se há alterações sem salvar, guarde seus textos e fotos antes de sair.';
  async function perform(fn,saving=false,focus='[data-primary] button'){
    if(busy||!mounted())return;
    if(!active())return note(expired);
    const previous=document.activeElement;
    busy=true;editor.inert=true;
    start(saving);
    let message='',failed=false;
    try{
      if(!await app.ensureSession()||!active())throw Error(expired);
      message=await fn()||'';
      if(message&&active())note(message);
    }catch(err){
      failed=true;
      message=err.message||'A operação falhou. Confira a conexão.';
      if(err.conflict&&active()){
        alternative=err.saved;
        if(err.saved.id===row.id)update(err.saved);
        else duplicateId=null;
        conflict=true;review=false;render(message);
      }
      if(mounted()){note(message);app.toast(message)}
    }finally{
      busy=false;editor.inert=false;end(message,failed);
      if(mounted()&&(!document.activeElement||document.activeElement===document.body)){
        const target=editor.contains(previous)?previous:$('[data-conflict] summary')||$(focus)||$('.sp-stack')?.parentElement.querySelector('summary');
        reveal(target);
      }
    }
  }
  function add(){
    const details=$('[data-sequence]');details.open=true;
    const input=$('[data-search]');if(input){input.focus();input.dispatchEvent(new Event('input'));input.scrollIntoView({block:'center'})}
  }
  editor.onclick=async e=>{
    const action=e.target.closest('[data-sp]')?.dataset.sp;
    if(!action||busy||!mounted())return;
    if(!active())return note(expired);
    const item=pages()[index],pos=c.items.indexOf(item);
    if(action==='prev'||action==='next'){
      index+=action==='prev'?-1:1;render();
      const b=$('[data-sp='+action+']');
      reveal(b.disabled?$('.sp-nav button:not(:disabled)'):b);
      return;
    }
    if(action==='add')return add();
    if(action==='cover'){delete item.photo;delete item.snapshot;Object.assign(item,{x:0,y:0,zoom:1});return render('','[data-photo]')}
    if(action==='intro'){
      c.intro={...initial,intro:true,board:'Acervo',call:'Chegaram por aqui',title:''};index=0;return render('','[data-photo]');
    }
    if(action==='remove'&&confirm('Remover esta página da sequência?')){
      if(item.intro)delete c.intro;else c.items.splice(pos,1);
      index=Math.min(index,pages().length-1);return render('','[data-sequence] summary');
    }
    if(action==='left'||action==='right'){
      const delta=action==='left'?-1:1;
      c.items.splice(pos,1);c.items.splice(pos+delta,0,item);index+=delta;render();
      $('[data-sequence]').open=true;
      reveal($('[data-sp='+action+']')||$('[data-sequence] summary'));
      return;
    }
    if(action==='cancel'){review=false;proof=[];return render('','[data-sp=review]')}
    if(action==='texts'){
      const text=pages().map(i=>[i.title,i.author,i.meta,i.call,i.note,i.caption].filter(Boolean).join('\n')).join('\n\n');
      try{await navigator.clipboard.writeText(text);note('Textos copiados. Para preservar as fotos, salve como outro rascunho.')}
      catch{note('Não consegui copiar. Salve como outro rascunho para preservar tudo.')}
      return;
    }
    if(action==='preview')return $('canvas').scrollIntoView({block:'center'});
    if(action==='link'){
      const n=index;
      return perform(async()=>{
        const response=await instagram({action:'storyLinks',...pack()});
        links=response.links;
        if(!active())return;
        await showLink();
        if(!links[n])return 'Esta ficha está sem link público.';
        try{await navigator.clipboard.writeText(links[n]);return 'Link copiado.'}
        catch{return 'Toque e segure o endereço para copiar.'}
      });
    }
    if(action==='copy'){
      try{await navigator.clipboard.writeText(item.caption);note('Copiado.')}
      catch{note('Selecione o texto para copiar.')}
      return;
    }
    if(action==='reload'&&confirm('Descartar as alterações desta aba e abrir a versão salva?'))return refresh();
    if(action==='duplicate')return perform(()=>save('draft',true),true);
    if(action==='feed'){
      if(edited)return note('Salve o Story antes de preparar o carrossel.');
      if(confirm('Preparar um rascunho separado para o Feed com as fotos e os textos? O Story será mantido.')){
        return perform(async()=>{
          const feed=await prepareCarousel(c,request).catch(()=>{throw Error('Não consegui conferir a visibilidade da ficha. Tente novamente.')});
          if(active())open(feed);
        });
      }
      return;
    }
    if(conflict)return;
    if(action==='save')return perform(()=>save('draft'),true);
    if(action==='archive'&&!edited&&confirm('Arquivar este Story?'))return perform(()=>save('archived'),true);
    if(action==='archive'&&edited)return note('Salve suas alterações antes de arquivar.');
    if(action==='edit'&&confirm('Voltar a rascunho? Será preciso revisar novamente.'))return perform(()=>save('draft'),true);
    if(action==='review')return perform(async()=>{validate(c);proof=await arts();showReview()},false,'.sp-proof h3');
    if(action==='approve'&&review&&confirm('Aprovar somente estes Stories? Nada será enviado.'))return perform(()=>save('approved'),true);
    if(action==='mail'&&confirm('Enviar '+(pages().length===1?'a arte e a legenda':pages().length+' artes e as legendas')+' em um único e-mail para o seu iPhone? Nada será publicado no Instagram.')){
      return perform(async()=>{
        note('Preparando o e-mail…');
        const files=await arts();
        if(!active())return;
        const response=await instagram({action:'storyPack',...pack(),pages:files}).catch(err=>{
          throw Error((err.message||'Envio não confirmado.')+' Confira sua caixa antes de repetir.');
        });
        if(!response.accepted)throw Error('Envio não confirmado. Confira sua caixa antes de repetir.');
        accepted=response.accepted;links=response.links;api.received(row,accepted);
        const message=response.recorded===false?'E-mail aceito. Não consegui registrar o envio. Confira sua caixa antes de repetir.':'E-mail aceito. Confira sua caixa. Nada foi publicado no Instagram.';
        render(message);return message;
      });
    }
    if(action==='register'&&confirm('Confirmar que você já publicou estes Stories no Instagram? Isso só registra a publicação.')){
      return perform(async()=>{
        const result=await instagram({action:'manual',...pack(),link:'',collaboration:'solo'}).catch(()=>null);
        const recorded=await api.registered(row.revision).catch(()=>false);
        if(!recorded&&result?.revision!==row.revision)throw Error('Registro não confirmado. Recarregue a Central e confira Publicados antes de registrar de novo.');
        if(!active())return;
        sent=true;render('Publicação registrada.');
        if(!recorded)return 'Publicação registrada. Recarregue a Central para atualizar a lista.';
        return 'Publicação registrada.';
      });
    }
  };
  render();
}
