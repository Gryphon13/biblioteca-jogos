import {essayMaterials,oneLine,storyCaption,hashtagCount} from './pauta.js?v=ios123';
import {draw} from './arte.js?v=ios123';

// No public lookup of an unpublished article. Build the two formats locally.
export function manualMaterials(row,related,date){
  const url='https://www.universogryphon.com.br/#contraponto/ler/'+row.id;
  const c=essayMaterials(row,related,date,url);
  // The existing mail service accepts the cover and up to five slides.
  if(c.items.length>5)c.items.splice(4,c.items.length-5);
  c.caption=c.caption.replace('Link na bio.',url);
  c.storyHeadline=c.headline;
  c.storySubtitle=c.subtitle;
  return c;
}

async function cover(row,app){
  const d=row.content;
  if(!d.images&&!d.cover)return null;
  const img=new Image();
  if(d.images){
    const [image]=await app.request('cp_images?select=jpeg&position=eq.0&article=eq.'+encodeURIComponent(row.id));
    img.src='data:image/jpeg;base64,'+image.jpeg;
  }else{
    img.crossOrigin='anonymous';
    img.referrerPolicy='no-referrer';
    const url=new URL(d.cover);
    if(url.protocol!=='https:'||url.username||url.password)throw Error();
    img.src=url.href;
  }
  await img.decode();
  return img;
}

function renderPages(c,image){
  const canvas=document.createElement('canvas');
  function jpeg(story,page){
    draw(canvas,c,story,page,page<=1?image:null);
    const data=canvas.toDataURL('image/jpeg',.92).split(',')[1];
    if(!data||data.length>2800000)throw Error();
    return data;
  }
  return {email:Array.from({length:c.items.length+1},(_,i)=>jpeg(false,i)),story:[jpeg(true,0)]};
}

export function prepareManual(app,row,finish){
  const c=manualMaterials(row,app.related('cp:'+row.id),new Date(Date.now()-10800000).toISOString().slice(0,10));
  const post='cp-manual-'+crypto.randomUUID(),dialog=document.createElement('dialog');
  dialog.className='account-dialog cp-kit';
  dialog.setAttribute('aria-labelledby','kit-title');
  dialog.innerHTML=`<div class="dialog-head"><h2 id="kit-title">Preparar para o Instagram</h2>
    <button class="icon-button" aria-label="Fechar">×</button></div>
    <p>Confira o carrossel e o Story. Estes ajustes valem só para a divulgação. Você publica no Instagram pelo celular.</p>
    <form class="ug-form"><fieldset>
      <div class="kit-art"><label>Prévia<select name="page"></select></label>
        <canvas aria-label="Prévia da arte"></canvas><small data-image-note></small></div>
      <div class="kit-copy">
        <label>Título da arte<input name="headline" required></label>
        <label><span data-desc></span><textarea name="line" required rows="3"></textarea></label>
        <label>Legenda do carrossel<textarea rows="5" name="caption" required maxlength="2200"></textarea></label>
        <label>Legenda do Story<input name="story" required maxlength="90"></label>
        <label>Música para o Instagram (opcional)<input name="track" maxlength="200"></label>
        <label>Intérprete<input name="artist" maxlength="160"></label>
        <label><input type="checkbox" name="invite"> Lembrar de convidar @fabiosouza.psi no iPhone</label>
      </div></fieldset>
      <p role="status" aria-live="polite"></p>
      <div class="ug-actions"><button type="button" data-exit>Voltar ao texto</button>
        <button class="cp-primary" type="submit">Publicar no site e enviar dois e-mails</button></div>
    </form>`;
  const $=q=>dialog.querySelector(q),form=$('form'),f=form.elements,submit=$('[type=submit]'),status=$('[role=status]');
  const pending=new Set(['email','story']);
  let image,loading=true,busy=false,changed=false,revision,pages,caption;
  const leave=()=>!busy&&(revision||!changed||confirm('Descartar as alterações nas artes e legendas?'));
  $('.icon-button').onclick=$('[data-exit]').onclick=()=>{if(leave())dialog.close()};
  dialog.oncancel=e=>{if(!leave())e.preventDefault()};
  dialog.onclose=()=>{dialog.remove();if(revision)finish()};
  f.page.add(new Option('Carrossel · Capa','0'));
  c.items.forEach((_,i)=>f.page.add(new Option('Carrossel · Página '+(i+2),String(i+1))));
  f.page.add(new Option('Story · Vertical','-1'));
  f.caption.value=c.caption;f.story.value=storyCaption(c);
  f.track.value=c.music.title;f.artist.value=c.music.artist;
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
    if(e.target===f.page)return;
    changed=true;
    const i=Number(f.page.value);
    if(i<0){c.storyHeadline=f.headline.value;c.storySubtitle=f.line.value}
    else if(i){c.items[i-1].title=f.headline.value;c.items[i-1].line=f.line.value}
    else {c.headline=f.headline.value;c.subtitle=f.line.value}
    c.caption=f.caption.value;
    c.inviteProfessional=f.invite.checked;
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
  f.page.onfocus=()=>{status.textContent=''};
  selectPage();
  submit.disabled=true;
  document.body.append(dialog);dialog.showModal();
  const current=()=>dialog.open&&app.isAdmin();
  cover(row,app).then(img=>{image=img}).catch(()=>{
    $('[data-image-note]').textContent='Não consegui carregar a capa. Confira a arte tipográfica antes de confirmar.';
    c.items[0].scene='tipo:frase';
  }).finally(()=>{if(current()){loading=false;submit.disabled=false;drawPage()}});
  form.onsubmit=async e=>{
    e.preventDefault();
    if(!current()||busy||loading)return;
    if(!revision){
      const bad=c.items.findIndex(x=>!x.line.trim()||!x.title.trim()||x.title.length>104||x.line.length>180);
      const invalid=[c.headline,c.subtitle,c.storyHeadline,c.storySubtitle].findIndex((t,i)=>!t.trim()||t.length>(i%2?72:64));
      if(bad>=0||invalid>=0){
        f.page.value=String(bad>=0?bad+1:invalid<2?0:-1);
        selectPage();status.textContent='Confira os textos e limites desta arte.';return;
      }
      caption=oneLine(f.story.value);
      if(!caption||!c.caption.trim()||hashtagCount(c.caption)>5){
        status.textContent='Confira as duas legendas e use até cinco hashtags no carrossel.';return;
      }
      c.delivery=c.music.title?'music':'automatic';
      if(!confirm('Publicar “'+row.content.title+'” no site agora e enviar o carrossel e o Story em dois e-mails para você? Nada será publicado no Instagram.'))return;
    }else if(!confirm('Tentar novamente apenas os e-mails sem confirmação? Confira sua caixa de entrada antes de repetir.'))return;
    busy=true;submit.disabled=true;$('fieldset').disabled=true;
    status.textContent='Preparando as artes…';
    try{
      if(!await app.ensureSession()||!current())throw Error();
      if(!revision){
        pages=renderPages(c,image);
        status.textContent='Publicando o ensaio no site…';
        revision=await app.request('rpc/cp_publish_kit','POST',{article_id:row.id,expected_revision:row.revision,essay:row.content,post_id:post,materials:c,story_text:caption});
        if(!Number.isInteger(revision)||revision<1){revision=null;throw Error()}
      }
      for(const action of [...pending]){
        const story=action==='story';
        status.textContent='Ensaio publicado. Solicitando o e-mail do '+(story?'Story':'carrossel')+'…';
        try{
          const receipt=await app.api('/functions/v1/ug-instagram',{method:'POST',body:JSON.stringify({
            action,id:post,revision,pages:pages[action],...(story?{storyCaption:caption,sticker:c.music.title?'Ler com música':'Ler o ensaio'}:{})
          })});
          if(receipt?.accepted)pending.delete(action);
        }catch{/* Each delivery has its own receipt and retry. */}
      }
      const result=key=>pending.has(key)?'sem confirmação':'envio aceito';
      status.textContent='Ensaio publicado. Carrossel · '+result('email')+'. Story · '+result('story')+'. '+(pending.size?
        'Confira o e-mail antes de repetir.':'Depois de postar pelo celular, registre na Central de divulgação.');
      submit.hidden=!pending.size;
      submit.textContent='Repetir envio pendente';
      $('[data-exit]').textContent='Ler ensaio';
    }catch{
      status.textContent=revision?'Confira a sessão e tente de novo.':'Não consegui confirmar a publicação. Confira a Curadoria antes de tentar novamente. Nenhum e-mail foi solicitado.';
    }finally{busy=false;submit.disabled=false;$('fieldset').disabled=!!revision}
  };
}
