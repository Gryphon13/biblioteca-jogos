import {comments,continuationWarning,tagHint} from './supabase/functions/ug-instagram/continuacao.js?v=ug165';
import {essayMaterials,essayURL,oneLine,storyCaption,hashtagCount} from './pauta.js?v=ug168';
import {draw} from './arte.js?v=ug163';

// No public lookup of an unpublished article. Build the two formats locally.
export function manualMaterials(row,related,date){
  const url=essayURL(row.id);
  const c=essayMaterials(row,related,date,url);
  // The existing mail service accepts the cover and up to five slides.
  if(c.items.length>5)c.items.splice(4,c.items.length-5);
  if(!c.firstComment&&!c.caption.includes(url)&&c.caption.length+url.length+2<=2200)c.caption+='\n\n'+url;
  c.storyHeadline=c.headline;
  return c;
}

async function cover(row,app,scene){
  if(!scene||scene.startsWith('tipo:'))return null;
  const img=new Image();
  if(scene.startsWith('data:image/jpeg;base64,'))img.src=scene;
  else if(scene==='cp:'+row.id){
    const [image]=await app.request('cp_images?select=jpeg&position=eq.0&article=eq.'+encodeURIComponent(row.id));
    img.src='data:image/jpeg;base64,'+image.jpeg;
  }else{
    img.crossOrigin='anonymous';
    img.referrerPolicy='no-referrer';
    const url=new URL(scene);
    if(url.protocol!=='https:'||url.username||url.password)throw Error();
    img.src=url.href;
  }
  await img.decode();
  return img;
}

function renderPages(c,image,selected){
  const canvas=document.createElement('canvas');
  function jpeg(story,page){
    draw(canvas,c,story,page,page<=1?image:null);
    const data=canvas.toDataURL('image/jpeg',.93).split(',')[1];
    if(!data||data.length>2800000)throw Error();
    return data;
  }
  const pages={};
  if(selected.has('email'))pages.email=Array.from({length:c.items.length+1},(_,i)=>jpeg(false,i));
  if(selected.has('story'))pages.story=[jpeg(true,0)];
  return pages;
}

const stamp=value=>new Date(value).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
const formats={email:'Carrossel',story:'Story'};
const postId=()=>'cp-manual-'+crypto.randomUUID();

export async function preparePublished(app,row,privateChanges,button){
  if(!app.isAdmin()||row.status!=='published'||!await app.ensureSession())return;
  const section=encodeURIComponent('#contraponto/ler/'+row.id);
  const [last]=await app.request('ug_divulgacao?select=id,content,revision,updated_at&id=like.cp-manual-*&content->>section=eq.'+
    section+'&content->>kind=eq.Contraponto&status=in.(draft,approved)&order=updated_at.desc,id.desc&limit=1');
  const context={last,privateChanges,receipts:{}};
  if(last){
    const filter='&post=eq.'+encodeURIComponent(last.id);
    const [[text],...results]=await Promise.all([
      app.request('ug_story_captions?select=caption'+filter),
      ...['ug_kit_email','ug_story_email'].map(t=>app.request(t+'?select=revision,accepted,requested'+filter))
    ]);
    context.caption=text?.caption;
    context.receipts={email:results[0][0],story:results[1][0]};
    context.stale=last.content.sourceRevision!=null?last.content.sourceRevision!==row.revision:
      Date.parse(row.updated_at)>Date.parse(last.updated_at);
  }
  if(button.isConnected&&app.isAdmin())prepareManual(app,row,()=>{},context);
}

export function prepareManual(app,row,finish,context=null){
  const published=!!context;
  let last=context?.last,receipts=context?.receipts||{},savedCaption=context?.caption;
  const fresh=()=>manualMaterials(row,app.related('cp:'+row.id),new Date(Date.now()-10800000).toISOString().slice(0,10));
  let c,post=postId(),stale=false;
  const dialog=document.createElement('dialog');
  dialog.className='account-dialog cp-kit';
  dialog.setAttribute('aria-labelledby','kit-title');
  dialog.innerHTML=`<div class="dialog-head"><h2 id="kit-title">Preparar para o Instagram</h2>
    <button class="icon-button" aria-label="Fechar">×</button></div>
    <p>${published?'O ensaio já está publicado. '+(context.privateChanges?'Alterações em edição ficam de fora. ':''):''}Estes ajustes valem só para a divulgação. Você publica no Instagram pelo celular.</p>
    ${published?'<div class="kit-resume"><small data-saved></small><button type="button" class="tool" data-refresh></button></div>':''}
    <form class="ug-form"><fieldset>
      <div class="kit-art"><label>Prévia<select name="page"></select></label>
        <canvas aria-label="Prévia da arte"></canvas><small data-image-note></small></div>
      <div class="kit-copy">
        <label>Título da arte<input name="headline" required></label>
        <label><span data-desc></span><textarea name="line" required rows="3"></textarea></label>
        <label>Legenda do carrossel<textarea rows="5" name="caption" required maxlength="2200"></textarea></label>
        <label>Primeiro comentário para fixar<textarea name="firstComment" rows="5" aria-describedby="cp-comment-note"></textarea></label>
        <small id="cp-comment-note"></small>
        <label>Legenda do Story<input name="story" required maxlength="90"></label>
        <label>Música para o Instagram (opcional)<input name="track" maxlength="200"></label>
        <label>Intérprete<input name="artist" maxlength="160"></label>
        <label><input type="checkbox" name="invite"> Lembrar de convidar @fabiosouza.psi no iPhone</label>
      </div>
      ${published?`<div class="kit-delivery"><label>Enviar para meu e-mail<select name="format">
        <option value="both">Carrossel e Story · dois e-mails</option><option value="email">Só carrossel</option><option value="story">Só Story</option>
        </select></label><small data-receipts></small></div>`:''}</fieldset>
      <p role="status" aria-live="polite"></p>
      <div class="ug-actions"><button type="button" data-exit>${published?'Voltar':'Voltar ao texto'}</button>
        ${published?'<button type="button" class="tool" data-save>Salvar para depois</button>':''}
        <button class="cp-primary" type="submit">${published?'Enviar por e-mail':'Publicar no site e enviar dois e-mails'}</button></div>
    </form>`;
  const $=q=>dialog.querySelector(q),form=$('form'),f=form.elements,submit=$('[type=submit]'),status=$('[role=status]');
  const refresh=$('[data-refresh]'),save=$('[data-save]');
  let image,loading=true,busy=false,changed=false,revision,pages,caption,pending,resuming,uncertain=false;
  const lostSave='Não consegui confirmar o salvamento. Copie seus textos antes de reabrir o ensaio e conferir a última versão. Nenhum e-mail foi solicitado.';
  const leave=()=>!busy&&(!changed||confirm('Descartar as alterações nas artes e legendas?'));
  $('.icon-button').onclick=$('[data-exit]').onclick=()=>{if(leave())dialog.close()};
  dialog.oncancel=e=>{if(!leave())e.preventDefault()};
  dialog.onclose=()=>{dialog.remove();if(revision&&!published)finish()};
  const current=()=>dialog.open&&app.isAdmin();
  function controls(){
    submit.disabled=busy||loading;
    $('fieldset').disabled=busy||!!revision;
    if(published){
      save.disabled=refresh.disabled=busy||loading||!!revision;
      refresh.hidden=!last||!!revision;
      save.hidden=!!revision;
    }
  }
  function commentInfo(){
    const n=comments(f.firstComment.value).length;
    $('#cp-comment-note').textContent=tagHint(f.firstComment.value)||(n>1?'A continuação vai em '+n+' comentários numerados no e-mail.':
      n?'O e-mail separa a legenda do comentário. Publique e fixe o comentário manualmente.':
      resuming&&last.content.firstComment==null?'Versão antiga. Para trazer o texto completo, use “Gerar nova do ensaio publicado”.':'Se o ensaio couber na legenda, deixe o comentário vazio.');
  }
  function historyNote(){
    if(!published)return;
    refresh.textContent=resuming?'Gerar nova do ensaio publicado':'Retomar última versão';
    $('[data-saved]').textContent=stale?'O ensaio mudou desde a preparação destas artes. Confira antes de enviar.':
      resuming?'Última versão salva em '+stamp(last.updated_at):'Nova versão a partir do texto publicado.';
    $('[data-receipts]').textContent=resuming?Object.keys(formats).map(key=>{
      const receipt=receipts[key];
      if(receipt?.revision<last.revision&&receipt.accepted)
        return formats[key]+' · envio aceito na revisão '+receipt.revision+' em '+stamp(receipt.accepted)+'. A revisão atual é a '+last.revision+'.';
      return formats[key]+' · '+(receipt?.accepted?'envio aceito em '+stamp(receipt.accepted):
        receipt?.requested?'sem confirmação desde '+stamp(receipt.requested):'sem envio registrado nesta revisão');
    }).join('\n'):'';
  }
  let sameLongSubtitle=false;
  async function load(resume){
    loading=true;changed=false;resuming=resume;stale=resume&&context.stale;
    controls();status.textContent='';image=null;
    $('[data-image-note]').textContent='';
    c=resume?structuredClone(last.content):fresh();
    if(published&&!resume)c.sourceRevision=row.revision;
    c.storyHeadline??=c.headline;c.storySubtitle??=c.subtitle;
    sameLongSubtitle=c.subtitle?.length>72&&c.storySubtitle===c.subtitle;
    c.music??={};
    f.page.replaceChildren(new Option('Carrossel · Capa','0'));
    c.items.forEach((_,i)=>f.page.add(new Option('Carrossel · Página '+(i+2),String(i+1))));
    f.page.add(new Option('Story · Vertical','-1'));
    f.firstComment.value=c.firstComment||'';commentInfo();
    f.caption.value=c.caption;f.story.value=resume&&savedCaption||storyCaption(c);
    f.track.value=c.music.title||'';f.artist.value=c.music.artist||'';
    f.invite.checked=!!c.inviteProfessional;
    for(const input of [f.caption,f.story,f.track,f.artist])input.dispatchEvent(new Event('input'));
    if(published){
      const missing=Object.keys(formats).filter(key=>!receipts[key]?.accepted||receipts[key].revision<last?.revision);
      f.format.value=resume&&missing.length===1?missing[0]:'both';
      historyNote();
    }
    selectPage();
    try{image=await cover(row,app,c.items[0].scene)}
    catch{
      $('[data-image-note]').textContent='Não consegui carregar a capa. Confira a arte tipográfica antes de confirmar.';
      c.items[0].scene='tipo:frase';
    }finally{if(current()){loading=false;controls();drawPage()}}
  }
  if(refresh)refresh.onclick=()=>{if(leave())load(!resuming)};
  function drawPage(){
    const i=Number(f.page.value);
    draw($('canvas'),c,i<0,Math.max(0,i),i<=1?image:null);
  }
  function selectPage(){
    const i=Number(f.page.value),item=c.items[i-1];
    f.headline.value=i<0?c.storyHeadline:i?item.title:c.headline;
    f.line.value=i<0?c.storySubtitle:i?item.line:c.subtitle;
    $('[data-desc]').textContent=i>0?'Texto da página':'Subtítulo da arte';
    for(const [input,max] of [[f.headline,i>0?104:64],[f.line,i>0?180:72]]){
      input.dataset.limit=String(max);
      input.dispatchEvent(new Event('input'));
    }
    drawPage();
  }
  f.page.onchange=selectPage;
  form.oninput=e=>{
    if(e.target===f.page||e.target===f.format||!e.bubbles)return;
    changed=true;
    const i=Number(f.page.value);
    if(i<0){
      if(e.target===f.line)sameLongSubtitle=false;
      c.storyHeadline=f.headline.value;c.storySubtitle=f.line.value;
    }
    else if(i){c.items[i-1].title=f.headline.value;c.items[i-1].line=f.line.value}
    else {
      if(e.target===f.line&&sameLongSubtitle)c.storySubtitle=f.line.value;
      c.headline=f.headline.value;c.subtitle=f.line.value;
    }
    c.caption=f.caption.value;
    if(e.target===f.firstComment){c.firstComment=f.firstComment.value;commentInfo()}
    if(e.target===f.invite)c.inviteProfessional=f.invite.checked;
    if(e.target===f.track||e.target===f.artist){
      c.music={title:f.track.value.trim(),artist:f.artist.value.trim()};
      const slide=c.items.find(x=>x.scene==='tipo:musica');
      if(slide){
        slide.line=c.music.title||'Escolha a trilha para a leitura.';
        slide.tag=c.music.artist||'Trilha de leitura';
        if(slide===c.items[i-1])f.line.value=slide.line;
      }
    }
    drawPage();
  };
  document.body.append(dialog);dialog.showModal();
  load(!!last);

  async function persist(){
    if(!published){
      status.textContent='Publicando o ensaio no site…';
      return app.request('rpc/cp_publish_kit','POST',{article_id:row.id,expected_revision:row.revision,essay:row.content,post_id:post,materials:c,story_text:caption});
    }
    status.textContent='Conferindo e salvando as artes…';
    // Reutilizar a mesma pauta sem alterações. Uma nova versão não deve
    // herdar um segundo lembrete da pauta retomada.
    if(c.reminderAt&&(caption!==savedCaption||JSON.stringify(c)!==JSON.stringify(last?.content)))delete c.reminderAt;
    uncertain=true;
    const saved=await app.request('rpc/cp_save_kit','POST',{article_id:row.id,expected_revision:row.revision,
      post_id:post,materials:c,story_text:caption,previous_id:last?.id??null,previous_revision:last?.revision??null});
    if(!saved?.id||!Number.isInteger(saved.revision)||saved.revision<1)throw Error();
    uncertain=false;
    if(saved.id!==last?.id)receipts={};
    post=saved.id;
    last={...saved,content:structuredClone(c),updated_at:saved.updated_at||new Date().toISOString()};
    savedCaption=caption;resuming=true;context.stale=stale;
    historyNote();
    return saved.revision;
  }
  if(save)save.onclick=()=>{if(form.reportValidity())processKit(true)};
  form.onsubmit=e=>{e.preventDefault();processKit(false)};
  async function processKit(saveOnly){
    if(!current()||busy||loading)return;
    if(!revision){
      const bad=c.items.findIndex(x=>!x.line.trim()||!x.title.trim()||x.title.length>104||x.line.length>180);
      const invalid=[c.headline,c.subtitle,c.storyHeadline,c.storySubtitle].findIndex((t,i)=>!t.trim()||t.length>(i%2?72:64));
      if(bad>=0||invalid>=0){
        f.page.value=String(bad>=0?bad+1:invalid<2?0:-1);
        selectPage();
        status.textContent=bad>=0?'Confira o título e o texto da página '+(bad+1)+'.':
          'Confira '+['o título da capa','o subtítulo da capa','o título do Story','o subtítulo do Story'][invalid]+
          ' (até '+(invalid%2?72:64)+' caracteres).';
        (bad<0&&invalid%2?f.line:f.headline).focus();
        return;
      }
      caption=oneLine(f.story.value);
      if(!caption||caption.length>90||!c.caption.trim()||c.caption.length>2200||hashtagCount(c.caption)>5||
         f.track.value.length>200||f.artist.value.length>160){
        status.textContent='Confira os limites dos campos e use até cinco hashtags no carrossel.';return;
      }
      c.delivery=c.music.title?'music':published||c.firstComment?.trim()?'manual':'automatic';
      const warning=continuationWarning(c);
      if(warning){status.textContent=warning;return}
      const selected=published?f.format.value:'both';
      pending=new Set(selected==='both'?Object.keys(formats):[selected]);
      const what=selected==='both'?'carrossel e Story em dois e-mails':formats[selected]+' em um e-mail';
      const question=published?(stale?'O ensaio mudou desde a preparação das artes. ':'')+
        'Enviar '+what+' de “'+row.content.title+'” para você? O ensaio continuará como está.':
        'Publicar “'+row.content.title+'” no site agora e enviar o carrossel e o Story em dois e-mails para você?';
      if(!saveOnly&&!confirm(question+' Nada será publicado no Instagram.'))return;
    }else if(!confirm('Tentar novamente apenas os e-mails sem confirmação? Confira sua caixa de entrada antes de repetir.'))return;
    busy=true;controls();
    status.textContent='Preparando as artes…';
    try{
      if(!await app.ensureSession()||!current())throw Error();
      if(!revision){
        if(!saveOnly)pages=renderPages(c,image,pending);
        const rev=await persist();
        if(!Number.isInteger(rev)||rev<1)throw Error();
        changed=false;
        if(saveOnly){
          post=postId();
          status.textContent='Artes salvas na Central de divulgação. Nenhum e-mail solicitado.';
          return;
        }
        revision=rev;
      }
      const requested=[...pending];
      for(const action of requested){
        if(!current())break;
        const story=action==='story';
        status.textContent='Solicitando o e-mail do '+(story?'Story':'carrossel')+'…';
        try{
          const receipt=await app.api('/functions/v1/ug-instagram',{method:'POST',body:JSON.stringify({
            action,id:post,revision,pages:pages[action],...(story?{storyCaption:caption,sticker:c.music.title?'Ler com música':'Ler o ensaio'}:{})
          })});
          if(receipt?.accepted){pending.delete(action);receipts[action]=receipt}
        }catch{/* Each delivery has its own receipt and retry. */}
      }
      historyNote();
      status.textContent=(published?'':'Ensaio publicado. ')+requested.map(key=>formats[key]+' · '+
        (pending.has(key)?'sem confirmação':'envio aceito')).join('. ')+'. '+(pending.size?
        'Confira sua caixa de entrada e aguarde um minuto antes de repetir.':'Depois de postar pelo celular, registre na Central de divulgação.');
      submit.hidden=!pending.size;
      submit.textContent='Repetir envio pendente';
      if(!published)$('[data-exit]').textContent='Ler ensaio';
    }catch{
      status.textContent=revision?'Confira a sessão e tente de novo.':uncertain?lostSave:published?
        'Não consegui confirmar a versão. Confira a conexão e reabra o ensaio. Nenhum e-mail foi solicitado.':
        'Não consegui confirmar a publicação. Confira a Curadoria antes de tentar novamente. Nenhum e-mail foi solicitado.';
    }finally{busy=false;controls()}
  }
}
