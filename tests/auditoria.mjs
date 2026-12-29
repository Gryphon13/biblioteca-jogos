import assert from 'node:assert/strict';
export async function audit({send,inspect,until,go,click,wait}){
  await surfaces({send,inspect,until,go,click,wait},true);
  await editorialLayout({inspect,until,go,click,wait});
  await inspect("window.prompts=[];window.allow=false;window.confirm=m=>{prompts.push(m);return allow}");
  const edit=async selector=>{
    await until("!!document.querySelector('"+selector+"')");
    await inspect("(()=>{const f=document.querySelector('"+selector+"');f.value='Texto de teste';f.dispatchEvent(new Event('input',{bubbles:true}))})()");
  };
  const block=async (action,selector)=>{
    await inspect('allow=false;prompts.length=0');
    assert.ok(await inspect("!window.dispatchEvent(new Event('beforeunload',{cancelable:true}))"),selector);
    await action();
    assert.deepEqual(await inspect('prompts'),['Descartar as alterações não salvas?'],selector);
    assert.equal(await inspect("document.querySelector('"+selector+"')?.value"),'Texto de teste',selector);
    await inspect("allow=true");
  };
  for(const [route,selector] of [['painel/carta','#cr-carta textarea[name=intro]'],['contraponto/editar/privado','#cp-form [name=original]']]){
    await go(route);await edit(selector);
    if(route==='painel/carta')assert.match(await inspect("document.querySelector('#cr-carta [data-count]').textContent"),/9 de 10 inscrições/);
    await block(()=>go('inicio'),selector);
    assert.equal(await inspect('location.hash'),'#'+route);
    await go('painel');await go(route);
    await until("document.querySelector('"+selector+"')?.value==='Texto de teste'");
    assert.match(await inspect("prompts.at(-1)"),/Recuperar a cópia/);
    await go('inicio');
    console.log(route,'proteção e recuperação OK');
  }
  await go('painel/mira');
  await click('#cr-mira [data-add]');
  await edit('#cr-mira textarea');
  await block(()=>go('inicio'),'#cr-mira textarea');
  await go('inicio');
  await go('divulgacao');await until("!!document.querySelector('#ce-index [data-entry]')");await click('#ce-index [data-entry]');await until("!!document.querySelector('#studio-text')");
  if(await inspect("innerWidth>760")){
    await inspect("document.querySelector('#ce-caption').open=true;document.querySelector('#ce-music').open=true;scrollTo({top:scrollY+document.querySelector('#studio-editor').getBoundingClientRect().top+650,behavior:'instant'})");
    await wait(160);
    assert.ok(await inspect("(()=>{const r=document.querySelector('.studio-art canvas').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})()"));
  }
  if(await inspect("innerWidth<=760"))await click('#ce-edit');
  await inspect("document.querySelector('#ce-caption').open=true");
  await edit('#studio-text');await block(()=>go('inicio'),'#studio-text');
  await inspect("document.querySelector('#ig-date').value='2026-12-27T18:05';document.querySelector('#ig-date').dispatchEvent(new Event('change'))");
  // Duas abas gravam a mesma sugestão. O POST da segunda é recusado.
  await inspect(`window.beforeConflict=fetch;
    window.fetch=async(url,opts)=>{
      if(String(url).endsWith('/ug_divulgacao')&&opts?.method==='POST'){
        const data=JSON.parse(opts.body);
        if(data.id.startsWith('copia-')){
          window.privateCopy={...data,status:'draft',revision:1};
          throw Error('Resposta perdida depois de gravar a cópia');
        }
        window.otherTab={...data,status:'draft',revision:1};
        window.localPhoto=data.content.items[0].scene;
        otherTab.content.caption='Legenda da outra aba';
        otherTab.content.items[0].scene='tipo:frase';
        return Response.json({},{status:409});
      }
      if(window.privateCopy&&String(url).includes('/ug_divulgacao?select=*&id=eq.'+privateCopy.id))return Response.json([privateCopy]);
      if(window.otherTab&&String(url).includes('/ug_divulgacao?select=*&id=eq.'+otherTab.id))return Response.json([otherTab]);
      return beforeConflict(url,opts);
    }`);
  await click('#studio-save');
  await until("document.querySelector('#ce-conflict')?.hidden===false");
  await click('#ce-action');
  assert.match(await inspect("document.querySelector('#ce-conflict .ce-differences').textContent"),/Legenda do Feed/);
  assert.equal(await inspect("document.querySelector('#ce-conflict textarea').value.includes('Texto de teste')"),true);
  await click('#ce-save-copy');
  await until("window.privateCopy&&document.querySelector('#ce-copy-result')?.textContent.includes('Cópia salva')");
  assert.equal(await inspect("privateCopy.content.caption"),'Texto de teste');
  assert.ok(await inspect("privateCopy.content.items[0].scene===localPhoto"));
  assert.ok(await inspect('otherTab.content.reminderAt && !privateCopy.content.reminderAt && otherTab.content.caption==="Legenda da outra aba"'));
  await click('#ce-reopen');
  await until("document.querySelector('#studio-text')?.value==='Legenda da outra aba'");
  await inspect('window.fetch=beforeConflict');
  await go('inicio');await go('divulgacao');
  await until("[...document.querySelectorAll('#ce-index [data-entry]')].some(b=>b.textContent.includes('Sugestão'))");
  // O banco cria primeiro o rascunho. O arquivamento é a segunda gravação.
  await inspect(`window.archiveWrites=[];
    window.fetch=async(url,opts)=>{
      if(String(url).endsWith('/ug_divulgacao')&&opts?.method==='POST'){
        window.archiving={...JSON.parse(opts.body),revision:1,status:'draft'};
        archiveWrites.push('draft');throw Error('Resposta perdida');
      }
      if(window.archiving&&String(url).includes('/ug_divulgacao?')&&String(url).includes('id=eq.'+archiving.id)){
        if(opts?.method==='PATCH'){
          Object.assign(archiving,JSON.parse(opts.body),{revision:2});
          archiveWrites.push(archiving.status);
        }
        return Response.json([archiving]);
      }
      return beforeConflict(url,opts);
    };
    window.allow=true;
    [...document.querySelectorAll('#ce-index [data-entry]')].find(b=>b.textContent.includes('Sugestão')).click()`);
  await until("!!document.querySelector('#studio-archive')");
  await click('#studio-archive');
  await until("window.archiving?.status==='archived'");
  assert.deepEqual(await inspect('archiveWrites'),['draft','archived']);
  assert.ok(await inspect("document.querySelector('#ce-conflict').hidden"));
  await inspect('window.fetch=beforeConflict');
  await go('inicio');
  async function dialog(id,field){
    await edit(field);
    await block(()=>click(id+' [data-back]'),field);
    await block(async()=>{
      for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
      await wait(130);
    },field);
    const x=id+(id==='#editor-dialog'?' #close-editor':' [aria-label="Fechar"]');
    await block(()=>click(x),field);
    await click(x);assert.equal(await inspect("!!document.querySelector('"+id+"[open]')"),false);
    console.log(field,'seta, cancelar e fechar OK');
  }
  await until("!!document.querySelector('.mira [data-mira-edit]')");
  await click('.mira [data-mira-edit]');
  await dialog('.mira-edit','.mira-edit textarea');
  await go('painel');
  await click('[data-edit-work=""]');await dialog('#ug-modal','#ug-body [name=title]');
  await click('[data-pick=""]');await dialog('#ug-modal','#ug-body [name=quote]');
  await go('colecoes');await click('.mk-entry [data-work=disco]');
  const back=async()=>{await inspect('history.back()');await wait(280)};
  await edit('#ug-body .ug-viewing textarea');
  await block(back,'#ug-body .ug-viewing textarea');
  await back();
  assert.ok(await inspect("!document.querySelector('#ug-modal').open&&location.hash==='#colecoes'"));
  await click('.mk-entry [data-work=disco]');
  await dialog('#ug-modal','#ug-body .ug-viewing textarea');
  await go('obra/disco');await until("document.querySelector('#ug-modal').open");
  assert.equal(await inspect('location.hash'),'#obra/disco');
  await back();
  assert.ok(await inspect("!document.querySelector('#ug-modal').open&&location.hash==='#colecoes'"));
  await go('livros');
  await inspect("scrollTo({top:350,behavior:'instant'})");
  const y=await inspect("scrollY");
  await click('.mk-entry [data-work=test]');await back();
  assert.ok(await inspect("!document.querySelector('#ug-modal').open&&location.hash==='#livros'"));
  assert.equal(await inspect('scrollY'),y);
  await go('games-biblioteca');await click('#add-button');
  await dialog('#editor-dialog','#editor-form [name=notes]');
  await click('.game-card [data-details]');
  await click('#info [data-edit]');
  await edit('#editor-form [name=notes]');
  await block(back,'#editor-form [name=notes]');
  await back();
  assert.ok(await inspect("document.querySelector('#info').open"));await back();
  assert.ok(await inspect("!document.querySelector('#info').open&&location.hash==='#games-biblioteca'"));
  console.log('Voltar, ficha protegida, #obra e posição da lista OK');
  await inspect(`window.writes=[];allow=true;window.gamesFetch=fetch;
    window.fetch=(url,opts)=>String(url).includes('/rest/v1/games?')&&['PATCH','POST'].includes(opts?.method)
      ?new Promise((_,reject)=>window.failGame=()=>reject(new TypeError('offline'))):gamesFetch(url,opts);`);
  await click('.game-card [data-details]');await click('#info [data-edit]');await click('#delete-button');
  const status="document.querySelector('#sync-status')";
  assert.equal(await inspect(status+".textContent"),'');
  const gridY=await inspect("document.querySelector('#game-grid').getBoundingClientRect().top+scrollY");
  await until(status+".textContent==='Sincronização pendente' && "+status+".offsetHeight>0");
  await until("!!window.failGame");await inspect('window.failGame()');
  await until(status+".textContent==='Sem conexão · salvo aqui' && "+status+".offsetHeight>0");
  assert.equal(await inspect("document.querySelector('#game-grid').getBoundingClientRect().top+scrollY"),gridY);
  assert.ok(await inspect(`(()=>{
    const s=document.querySelector('#sync-status').getBoundingClientRect(),t=document.querySelector('#toast').getBoundingClientRect();
    return s.top>0&&s.bottom<=t.top&&t.bottom<=innerHeight&&(innerWidth>760||t.bottom<=document.querySelector('.topbar nav').getBoundingClientRect().top);
  })()`),'Aviso de sincronização e Desfazer visíveis e separados');
  await inspect("window.fetch=gamesFetch;window.dispatchEvent(new Event('online'))");
  await until('window.writes.some(row=>row.data.deletedAt)');
  await until(status+".offsetHeight===0");
  assert.ok(await inspect("(()=>{const b=document.querySelector('#toast button'),r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})()"));
  await click('#toast button');
  await until("window.writes.at(-1)?.data.deletedAt===''");
  assert.ok(await inspect("writes[0].data.id===writes.at(-1).data.id&&writes.at(-1).data.notes==='anotação'"));
  console.log('Desfazer após sincronização simulada OK');

  await inspect(`(()=>{
    const original=window.fetch;
    const scene=document.createElement('canvas').toDataURL('image/jpeg');
    const content={headline:'Conexão de teste',subtitle:'Edição privada',albumCover:{scene},items:[{title:'Escuta',line:'Primeiro trecho',scene,tag:''}]};
    const row={id:'cccccccc-cccc-cccc-cccc-cccccccccccc',revision:1,...content,content,updated_at:new Date().toISOString()};
    window.fetch=async (url,opts)=>{
      const path=String(url);
      if(path.includes('/ug_grifo_desk?'))return Response.json(window.noOriginal?[]:[row]);
      if(path.includes('/ug_story_captions?')&&window.newStory)return Response.json([{post:gnSaved.id,caption:newStory}]);
      if(path.includes('ug_grifos?id=eq.'+row.id))return window.linkDown?Response.json({},{status:503}):Response.json(window.siteLive?[row]:[]);
      if(path==='/extra/grifo-'+row.id+'/')return new Response('<meta property="og:image" content="https://www.universogryphon.com.br'+path+Date.parse(row.updated_at)+'-0.jpg">');
      if(path.includes('/ug_divulgacao?')&&opts?.method==='PATCH'){
        if(window.delaySave)await new Promise(resolve=>window.resumeSave=resolve);
        if(window.failSave)return Response.json({},{status:409});
        const patch=JSON.parse(opts.body),dateOnly=!patch.status&&patch.content.reminderAt!==gnSaved.content.reminderAt;
        if(dateOnly)window.dateOnly=patch;
        window.gnSaved={...gnSaved,...patch,revision:gnSaved.revision+(dateOnly?0:1)};
        if(window.loseLinkResponse&&patch.content.editionLink){
          window.loseLinkResponse=false;throw Error('Resposta perdida depois de gravar o link');
        }
        return Response.json([gnSaved]);
      }
      if(path.endsWith('/ug-instagram')&&window.gnSaved&&JSON.parse(opts.body).id===gnSaved.id){
        if(window.mockStory&&JSON.parse(opts.body).action==='story'){
          await new Promise(resolve=>window.resumeStory=resolve);
          return mockStory==='success'?Response.json({accepted:new Date().toISOString()}):Response.json({},{status:400});
        }
        window.unexpectedDelivery=true;return Response.json({},{status:403});
      }
      if(path.includes('/ug_divulgacao?select=id,revision,status')&&window.gnSaved)
        return Response.json([{...gnSaved,...gnSaved.content,content:undefined}]);
      if(path.includes('/ug_divulgacao?'))return Response.json(window.gnSaved?[window.gnSaved]:[]);
      if(path.endsWith('/ug_divulgacao')&&opts.method==='POST'){
        window.gnSaved={...JSON.parse(opts.body),revision:1,status:'draft'};
        return Response.json([gnSaved]);
      }
      return original(url,opts);
    };
  })()`);
  await go('painel/grifos');
  await until("!!document.querySelector('#cr-grifos [data-gn-action=preview]')");
  await click('[data-gn-action=preview]');
  await until("document.querySelector('#ug-modal .gn-page img')?.naturalWidth>0");
  await checkPreviewSteps({send,inspect,until},'#ug-modal');
  assert.ok(await inspect("document.querySelector('#ug-modal').scrollWidth<=document.querySelector('#ug-modal').clientWidth+1"));
  await click('#ug-modal [aria-label="Fechar"]');
  await click('[data-gn-action=studio]');
  await until("window.gnSaved&&document.querySelector('#studio-list')?.value===gnSaved.id");
  await until("document.querySelector('#studio-alert')?.textContent===''");
  assert.equal(await inspect("gnSaved.content.items[0].line"),'Primeiro trecho');
  assert.equal(await inspect("gnSaved.content.kind"),'Grifo nosso');
  assert.ok(await inspect("document.querySelector('#studio-link').hidden"));
  await click('[data-format=site]');
  await until("document.querySelector('#ce-source img')?.naturalWidth>0");
  assert.equal(await inspect("document.querySelector('#ce-action').textContent"),'Opções de publicação');
  await checkPreviewSteps({send,inspect,until},'#ce-source');
  assert.equal(await inspect("getComputedStyle(document.querySelector('#ce-source .gn-page p')).marginTop"),'12px');
  assert.equal(await inspect("getComputedStyle(document.querySelector('#ce-source .gn-page :is(h1,h2)')).marginBottom"),'10px');
  assert.ok(await inspect("document.querySelector('#ce-source').offsetWidth>0 && document.documentElement.scrollWidth<=innerWidth"));
  await until("!!document.querySelector('.ce-placement [data-gn-action=publish]')");
  assert.equal(await inspect("getComputedStyle(document.querySelector('.ce-placement .gn-row h3')).marginBottom"),'16px');
  await inspect("window.loseLinkResponse=true;window.siteLive=true;document.querySelector('#ug-studio').dispatchEvent(new Event('source-saved'))");
  await until("!window.loseLinkResponse&&!document.querySelector('#ce-link-warning').textContent&&document.querySelector('#studio-text').value===gnSaved.content.caption");
  await until("gnSaved.content.caption.includes('/extra/grifo-'+gnSaved.content.grifoId+'/?via=ig')");
  assert.equal(await inspect("document.querySelector('#studio-text').value"),await inspect('gnSaved.content.caption'));
  assert.equal(await inspect('gnSaved.status'),'draft');
  await inspect(`(()=>{
    const field=document.querySelector('#studio-text');
    window.originalCaption=field.value;
    window.automaticURL=gnSaved.content.editionLink;
    field.select();
    field.dispatchEvent(new InputEvent('beforeinput',{inputType:'insertFromPaste',bubbles:true}));
    field.value='Outro texto meu.\\n\\n'+automaticURL+'\\n\\n#teste';
    field.dispatchEvent(new InputEvent('input',{inputType:'insertFromPaste',bubbles:true}));
  })()`);
  await click('#studio-save');
  await until("gnSaved.content.manualEditionLink===automaticURL&&!gnSaved.content.editionLink&&gnSaved.content.caption.includes(automaticURL)");
  await until("document.querySelector('#studio-alert').textContent===''&&!document.querySelector('#ce-action').disabled");
  await inspect(`(()=>{
    const field=document.querySelector('#studio-text');
    field.value=field.value.replace(automaticURL,'');
    field.dispatchEvent(new Event('input',{bubbles:true}));
  })()`);
  await click('#studio-save');
  await until("gnSaved.content.manualEditionLink===automaticURL&&!gnSaved.content.editionLink&&!gnSaved.content.caption.includes(automaticURL)");
  await until("document.querySelector('#studio-alert').textContent===''&&!document.querySelector('#ce-action').disabled");
  assert.ok(await inspect("!document.querySelector('#studio-text').value.includes(automaticURL)"));
  await inspect("document.querySelector('#studio-text').value=originalCaption;document.querySelector('#studio-text').dispatchEvent(new Event('input',{bubbles:true}))");
  await click('#studio-save');
  await until("gnSaved.content.caption===originalCaption&&gnSaved.content.manualEditionLink===automaticURL&&!gnSaved.content.editionLink");
  await inspect("window.siteLive=false;document.querySelector('#ug-studio').dispatchEvent(new Event('source-saved'))");
  await until("document.querySelector('#ng-story')?.textContent.includes('Sem link do site')");
  assert.equal(await inspect("document.querySelector('#studio-text').value"),await inspect('originalCaption'));
  await inspect("window.siteLive=true;document.querySelector('#ug-studio').dispatchEvent(new Event('source-saved'))");
  await until("document.querySelector('#ng-story')?.textContent.includes('Link da edição')");
  await click('[data-format=content]');
  await click('#ce-action');
  await until("!!document.querySelector('#ug-modal[open] .gn-form')");
  await click('#ug-modal [aria-label="Fechar"]');
  await click('[data-format=feed]');
  await click('#studio-pager [data-page="1"]');
  assert.ok(await inspect("document.querySelector('#studio-line').value==='Primeiro trecho'"));
  await click('[data-format=story]');
  await click('[data-format=wa]');
  assert.ok(await inspect("document.querySelector('#studio-wa').offsetWidth>0 && !document.querySelector('#studio-tools').offsetWidth"));
  await inspect("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.waCopied=text}}})");
  await click('#studio-copy-wa');
  assert.ok(await inspect("waCopied.endsWith('/extra/grifo-'+gnSaved.content.grifoId+'/?via=wa')"));
  await inspect("window.linkDown=true;document.querySelector('#ug-studio').dispatchEvent(new Event('source-saved'))");
  await until("document.querySelector('#ce-wa-note').textContent.includes('Não foi possível consultar')&&document.querySelector('#ce-action').disabled");
  await inspect("window.linkDown=false");
  await click('#ce-retry-link');
  await until("document.querySelector('#ce-wa-note').textContent.includes('Link disponível')&&!document.querySelector('#ce-action').disabled");
  await inspect('delete navigator.clipboard');
  await click('[data-format=feed]');
  assert.equal(await inspect("document.querySelector('#studio-pager [aria-pressed=true]').dataset.page"),'1');
  await click('#ce-action');
  await until("!!document.querySelector('#ug-modal[open] .ce-review')");
  await click('#ug-modal [data-next]');
  await click('#ug-modal [aria-label="Fechar"]');
  assert.equal(await inspect("gnSaved.status"),'draft');
  await click('#ce-action');await click('#ug-modal [data-approve]');
  await until("gnSaved.status==='approved' && document.querySelector('#ce-action')?.textContent==='Receber no iPhone' && !document.querySelector('#ce-action').disabled");
  await click('#ce-more');
  assert.ok(await inspect(`(()=>{
    const date=document.querySelector('#ig-date'),r=date.getBoundingClientRect(),box=document.querySelector('#ce-options').getBoundingClientRect();
    return r.width>0&&r.left>=box.left+10&&r.right<=box.right-10&&box.right<=innerWidth;
  })()`),'Campo de lembrete dentro do painel');
  await inspect("window.oldRevision=gnSaved.revision;document.querySelector('#ig-date').value='2025-02-01T17:35';document.querySelector('#ig-date').dispatchEvent(new Event('change'))");
  assert.equal(await inspect("document.querySelector('#ce-action').textContent"),'Salvar lembrete');
  await click('#ce-action');
  await until("window.dateOnly&&gnSaved.status==='approved'&&gnSaved.revision===oldRevision&&document.querySelector('#ce-action').textContent==='Receber no iPhone'&&!document.querySelector('#ce-action').disabled");
  await click('#ce-action');
  await until("document.querySelectorAll('#ug-modal[open] .ce-review input').length===2");
  await click('#ug-modal input[name=story]');
  await inspect("window.newStory='Legenda da outra aba'");
  await click('#ug-modal .ce-review button');
  await until("document.querySelector('#ig-message').textContent.includes('Nada foi enviado')");
  await click('#story-reopen');
  await until("document.querySelector('#story-status').textContent==='Legenda atualizada.'");
  assert.equal(await inspect("document.querySelector('#ig-message').textContent"),'');
  await inspect("delete window.newStory");
  assert.ok(await inspect("!window.unexpectedDelivery"));
  await click('#ce-back');
  await until("location.hash==='#divulgacao'&&!document.querySelector('#ce-library').hidden");
  assert.ok(await inspect(`(()=>{
    const tab=document.querySelector('.ce-filters button'),q=s=>document.querySelector('.ce-query '+s).getBoundingClientRect();
    return tab.dataset.filter===''&&tab.getAttribute('aria-pressed')==='true'&&tab.getBoundingClientRect().right<=innerWidth&&
      Math.abs(q('summary').top-q('[data-kind]').top)<1&&Math.abs(q('summary').bottom-q('[data-kind]').bottom)<1;
  })()`),'Todas e alinhamento dos filtros');
  await click('[data-filter=idea]');
  assert.match(await inspect("document.querySelector('.ce-list [data-entry]').innerText"),/Lembrete atrasado · Aprovado/);
  await click('[data-filter=archived]');
  assert.ok(await inspect("document.querySelector('#studio-reminders').hidden"));
  assert.match(await inspect("document.querySelector('.ce-list').innerText"),/Nenhuma pauta arquivada/);
  assert.ok(await inspect("!!document.querySelector('#ce-agenda:not([open]) #ce-suggestions')"));
  await click('[data-filter=draft]');
  assert.ok(await inspect("!document.querySelector('#studio-reminders').hidden"));
  await inspect("document.querySelector('.ce-query [data-start]').value='2099-12-31';document.querySelector('.ce-query [data-start]').dispatchEvent(new Event('input',{bubbles:true}))");
  assert.equal(await inspect("document.querySelector('.ce-query summary').textContent"),'Filtros · 1');
  await click('.ce-list [data-clear-filters]');
  assert.equal(await inspect("document.querySelector('.ce-query summary').textContent"),'Filtros');
  assert.ok(await inspect("document.querySelector('.ce-list').innerText.includes('Conexão de teste') && document.documentElement.scrollWidth<=innerWidth"));
  await inspect(`(()=>{
    for(const [key,value] of [['[data-kind]','Grifo nosso'],['[data-platform]','Instagram'],['input','conexao']]){
      const el=document.querySelector('.ce-query '+key);
      el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));
    }
    scrollTo({top:140,behavior:'instant'});window.beforePauta=scrollY;
  })()`);
  const pauta="location.hash==='#divulgacao/'+encodeURIComponent(gnSaved.id)&&!!document.querySelector('#studio-text')";
  const filtered="location.hash==='#divulgacao'&&!document.querySelector('#ce-library').hidden&&document.querySelector('[data-filter=draft]').getAttribute('aria-pressed')==='true'&&document.querySelector('.ce-query input').value==='conexao'&&document.querySelector('[data-kind]').value==='Grifo nosso'&&document.querySelector('[data-platform]').value==='Instagram'&&document.querySelector('.ce-list').innerText.includes('Conexão de teste')";
  await click('#ce-index [data-entry]');await until(pauta);
  await back();await until(filtered);
  assert.ok(await inspect("Math.abs(scrollY-beforePauta)<2"),'Posição ao voltar à lista');
  await inspect('history.forward()');await until(pauta);
  await edit('#studio-text');
  await inspect("scrollTo({top:550,behavior:'instant'});window.editTop=scrollY");
  await block(back,'#studio-text');
  assert.ok(await inspect("editTop>0&&Math.abs(scrollY-editTop)<2"),'Posição ao recusar o descarte');
  assert.ok(await inspect(pauta));
  await back();await until(filtered);
  assert.equal(await inspect('prompts.length'),2);
  await inspect('window.noOriginal=true;history.forward()');await until(pauta);
  await until("document.querySelector('#studio-alert')?.textContent.includes('não encontrado')");
  assert.ok(await inspect("document.querySelector('#ce-action').disabled&&document.querySelector('#story-email').disabled"));
  await click('[data-format=site]');
  assert.match(await inspect("document.querySelector('.ce-preview').textContent"),/Divulgação bloqueada/);
  await click('[data-format=wa]');
  assert.ok(await inspect("document.querySelector('#ce-action').disabled&&document.querySelector('#studio-copy-wa').disabled"));
  await inspect('window.noOriginal=false');
  await go('divulgacao/id-errado');
  await until("document.querySelector('#ce-notice')?.textContent.includes('Pauta não encontrada')");
  await go('divulgacao');await until(filtered);
  for(const result of ['success','failed']){
    await click('#ce-index [data-entry]');await until(pauta);
    await click('[data-format=story]');
    await until("!document.querySelector('#ce-action').disabled");
    await inspect("window.mockStory='"+result+"';window.resumeStory=null");
    await click('#ce-action');await click('#ug-modal .ce-review button');
    await until("!!window.resumeStory&&!history.state?.ugDialog");
    await back();await inspect('resumeStory()');await until(filtered);
    const message=await inspect("document.querySelector('#ce-notice').textContent");
    assert.match(message,/Story · .+/);
    assert.equal(message.includes('envio aceito'),result==='success');
  }
  await inspect("window.mockStory=false");
  await click('#ce-index [data-entry]');await until(pauta);
  await until("document.querySelector('#studio-alert').textContent===''");
  await edit('#studio-text');
  await inspect("window.delaySave=true;window.failSave=true;prompts.length=0;document.querySelector('#studio-save').click()");
  await until("!!window.resumeSave");
  await back();
  await inspect("resumeSave();window.resumeSave=null");
  await until(pauta);
  assert.equal(await inspect("document.querySelector('#studio-text').value"),'Texto de teste');
  await inspect("window.failSave=false;document.querySelector('#studio-save').click()");
  await until("!!window.resumeSave");
  await back();
  await inspect("window.delaySave=false;resumeSave()");
  await until(filtered);
  assert.deepEqual(await inspect('prompts'),[]);
  assert.equal(await inspect('gnSaved.content.caption'),'Texto de teste');
  await inspect('history.forward()');await until(pauta);
  assert.equal(await inspect("document.querySelector('#studio-text').value"),'Texto de teste');
  await click('#ce-back');await until(filtered);
  console.log('Central OK · filtros, histórico, descarte, original excluído e endereço inválido');
  await go('painel/grifos');
  await click('[data-gn-action=studio]');
  await until("!!document.querySelector('[data-open-post]')");
  await click('#ug-modal [aria-label="Fechar"]');
  await inspect(`window.sent={post:gnSaved.id,state:'sent',revision:gnSaved.revision,updated:'2026-01-05'};
    gnSaved.content={...gnSaved.content,kind:'Garimpo do Gryphon',section:'#ofertas',date:'2026-01-01',grifoId:null,items:[{title:'Teste',price:10,line:'Jogo'}]}`);
  await go('divulgacao/'+await inspect('gnSaved.id'));
  await until("document.querySelector('#studio-state')?.textContent==='Publicado no Instagram'");
  assert.doesNotMatch(await inspect("document.querySelector('#studio-alert').textContent"),/Seleção antiga/);
  await inspect("delete window.gnSaved;delete window.sent");
  console.log('Grifo nosso OK · prévia, Central, link privado e divulgação existente');

  await extraAndSearch({send,inspect,until,go,click,wait});
}

async function visibleOriginal({inspect,until},id){
  await until("document.querySelector('.extra-call img')?.naturalWidth>0");
  assert.ok(await inspect(`performance.getEntriesByType('resource').some(r=>r.name.includes('/extra/${id}/capa-')&&r.responseStatus===404)`));
  assert.ok(await inspect(`(()=>{
    const img=document.querySelector('.extra-call img');
    return img.currentSrc.startsWith('data:image/jpeg;')&&!img.hidden&&img.checkVisibility({visibilityProperty:true,opacityProperty:true})
      &&img.offsetHeight>0&&img.offsetWidth>0;
  })()`),'A foto original precisa estar visível após o 404');
}
// Localize o alvo uma só vez. Um clique repetido por seletor esconderia o deslocamento.
async function steps({send,inspect,until},root,label){
  const selector=root+' .gn-steps button[aria-label="'+label+'"]';
  const point=await inspect(`(()=>{
    const b=document.querySelector('${selector}');
    b.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};
  })()`);
  return async expected=>{
    assert.ok(await inspect(`document.querySelector('${selector}').contains(document.elementFromPoint(${point.x},${point.y}))`),selector+' · '+expected);
    await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
    await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await until(`document.querySelector('${root} .gn-steps output')?.textContent==='${expected}'`);
  };
}
async function checkPreviewSteps(ctx,root){
  const next=await steps(ctx,root,'Próximo');
  await next('2 de 2');
  const prev=await steps(ctx,root,'Anterior');
  await prev('1 de 2');
}
async function grifoBar(inspect,root){
  assert.ok(await inspect(`(()=>{
    const nav=document.querySelector('${root} .gn-reader');
    const center=selector=>{
      const r=nav.querySelector(selector).getBoundingClientRect();
      return r.y+r.height/2;
    };
    const count=center('output'),below=center('.gn-links a');
    return nav.querySelector('output').textContent==='10 de 10'&&
      Math.abs(center('[aria-label="Anterior"]')-count)<1&&Math.abs(center('[aria-label="Próximo"]')-count)<1&&
      Math.abs(center('.ug-public-share')-below)<1&&(innerWidth>360||below>count)&&
      ['.gn-nav','.gn-steps'].every(q=>nav.querySelector(q).scrollWidth<=nav.querySelector(q).clientWidth);
  })()`),'Grifo nosso · controle do último cartão em '+root);
}
export async function checkAgeColors(inspect,selector){
  const colors=await inspect(`(()=>{
    const root=document.documentElement,original=root.getAttribute('data-theme');
    const tag=document.querySelector(${JSON.stringify(selector)}),sample=tag.cloneNode(true);
    tag.after(sample);
    try{
      return ['dark','original','console','light'].map(theme=>{
        root.dataset.theme=theme;
        return [false,true].map(old=>{
          sample.classList.toggle('ug-age-old',old);
          return getComputedStyle(sample).color;
        });
      });
    }finally{
      sample.remove();
      if(original===null)root.removeAttribute('data-theme');else root.dataset.theme=original;
    }
  })()`);
  assert.deepEqual(colors,[
    ['rgb(255, 214, 125)','rgb(255, 153, 159)'],
    ['rgb(255, 212, 102)','rgb(255, 153, 159)'],
    ['rgb(255, 215, 126)','rgb(255, 153, 159)'],
    ['rgb(112, 70, 0)','rgb(158, 20, 40)']
  ],selector);
}

async function editorialLayout({inspect,until,go,click,wait}){
  const menu="['.cr-side','.cr-title','.cr-scale'].map(q=>{const b=document.querySelector(q).getBoundingClientRect();return [b.x,b.y,b.width,b.height]}).concat(document.querySelector('.cr-sub').getBoundingClientRect().top)";
  await go('painel/noticias');
  const metrics=await inspect(menu);
  for(const page of ['noticias','videos']){
    if(page==='videos')await go('painel/videos');
    assert.deepEqual(await inspect(menu),metrics);
    assert.equal(await inspect("document.querySelectorAll('.cr-media time.ug-age').length"),3);
    assert.equal(await inspect("document.querySelectorAll('.cr-media time.ug-age-old').length"),page==='videos'?3:0);
    await checkAgeColors(inspect,'.cr-media time.ug-age');
    const aligned=await inspect(`(()=>{
      const rows=[...document.querySelectorAll('.cr-media .cr-pin')];
      const bounds=r=>[...r.querySelectorAll('button')].map(b=>b.getBoundingClientRect());
      const first=bounds(rows[0]);
      return rows.length===3&&first.length===2&&document.documentElement.scrollWidth<=innerWidth&&rows.every(r=>bounds(r).every((b,i,all)=>
        b.height>=44&&b.right<=innerWidth&&(!first[i]||first[i].x===b.x)&&all.every(a=>a===b||a.right+8<=b.left||b.right+8<=a.left||a.bottom+8<=b.top||b.bottom+8<=a.top)));
    })()`);
    assert.ok(aligned,page);
  }
  await go('divulgacao');await until("!!document.querySelector('#ce-create')");
  assert.deepEqual(await inspect(menu),metrics);
  await click('#ce-create');
  await inspect(`window.realBack=history.back.bind(history);history.back=()=>{window.deferredBack=realBack};
    window.ranks=0;window.fetchBeforeRank=window.fetch;
    window.fetch=(url,opts)=>{if(String(url).endsWith('/ug_divulgacao')&&opts?.method==='POST')ranks++;return fetchBeforeRank(url,opts)}`);
  await click('[data-ranking-new]');
  await until("!!window.deferredBack");
  assert.equal(await inspect("ranks"),0);
  await inspect("history.back=realBack;deferredBack()");
  await until("location.hash.startsWith('#divulgacao/ranking-')&&!!document.querySelector('#ranking-panel')");
  await wait(300);
  assert.ok(await inspect("ranks===1&&location.hash.startsWith('#divulgacao/ranking-')&&document.documentElement.scrollWidth<=innerWidth"));
  if(await inspect("document.querySelector('#ce-edit').offsetWidth>0"))await click('#ce-edit');
  await inspect("document.querySelector('#ranking-panel').parentElement.open=true");
  await click('#ranking-panel [data-add]');
  await until("document.querySelectorAll('#ranking-panel [data-row]').length===3");
  const places="Array.from(document.querySelectorAll('#ranking-panel [data-position]'),s=>s.selectedOptions[0].textContent)";
  assert.deepEqual(await inspect(places),['3','2','1']);
  await click('#ranking-panel [data-key="ascending"]');
  assert.deepEqual(await inspect(places),['1','2','3']);
  await click('#ranking-panel [data-key="ascending"]');
  await click('#ranking-panel [data-key="ties"]');
  assert.deepEqual(await inspect(places),['Ordem 1','Ordem 2','Ordem 3']);
  await click('#ranking-panel [data-key="ties"]');
  await click('#ranking-panel [data-row="1"] [data-go]');
  assert.ok(await inspect("document.activeElement.id==='studio-slide'&&document.activeElement.getBoundingClientRect().top>=0&&document.activeElement.getBoundingClientRect().bottom<=innerHeight"),'Foco no título do cartão');
  await inspect("document.querySelector('#ranking-panel [data-row=\"1\"]').scrollIntoView({block:'center',behavior:'instant'})");
  await click('#ranking-panel [data-row="1"] [data-up]');
  assert.ok(await inspect("document.querySelector('#ranking-panel').parentElement.open&&document.activeElement.closest('[data-row]')?.dataset.row==='0'"));
  await inspect('window.confirmBeforeRank=window.confirm;window.confirm=()=>true');
  await click('#ranking-panel [data-row="1"] [data-remove]');
  assert.ok(await inspect("document.querySelector('#ranking-panel').parentElement.open&&document.querySelectorAll('#ranking-panel [data-row]').length===2"));
  await inspect("window.fetch=fetchBeforeRank;history.back()");
  await until("location.hash==='#divulgacao'&&!document.querySelector('#ce-library').hidden");
  await inspect('window.confirm=window.confirmBeforeRank');
  console.log('Curadoria OK · botões, menu e ranking com Voltar da janela adiado');
}
export async function surfaces({send,inspect,until,go,click,wait},owner){
  if(!owner){
    await go('inicio');
    await visibleOriginal({inspect,until},'visita');
    await click('.extra-call');
    await until("!!document.querySelector('.extra-reader')");
    assert.equal(await inspect("!!document.querySelector('[data-prepare-extra]')"),false);
  }
  const width=await inspect('innerWidth');
  await go('inicio');
  await until("!!document.querySelector('#choice .gn-page article')");
  if(width<=414){
    assert.ok(await inspect(`(()=>{
      const area=document.querySelector('#choice .gn-page'),p=area.lastElementChild.querySelector('p');
      const text=p.textContent,h=area.offsetHeight;
      p.textContent='Um parágrafo muito longo. '.repeat(25);
      const delta=area.offsetHeight-h;p.textContent=text;
      return delta<80;
    })()`),'Cartão oculto não deixa um vão grande');
  }
  if(width>=1024)assert.ok(await inspect("Math.abs(document.querySelector('#choice .gn-more').offsetTop-document.querySelector('#choice .gn-links a:last-of-type').offsetTop)<2"));
  await inspect("document.querySelector('#choice .gn-page article:nth-child(2) p').textContent='Texto de teste. '.repeat(34)");
  const next=await steps({send,inspect,until},'#choice','Próximo');
  for(let i=0;i<10;i++){
    if(i)await next((i+1)+' de 10');
    await until(`(()=>{
      const img=document.querySelector('#choice .gn-page article[aria-hidden=false] img');
      return document.querySelector('#choice output')?.textContent==='${i+1} de 10'&&
        img?.currentSrc.startsWith('data:image/jpeg;')&&img.naturalWidth>0&&!img.hidden&&img.offsetHeight>0&&img.offsetWidth>0&&
        img.checkVisibility({visibilityProperty:true,opacityProperty:true});
    })()`);
    assert.ok(await inspect(`performance.getEntriesByType('resource').some(r=>r.name.includes('/extra/grifo-')&&r.name.endsWith('-${i}.jpg')&&r.responseStatus===404)`));
  }
  await grifoBar(inspect,'#choice');
  assert.ok(await inspect(`(()=>{
    const steps=document.querySelector('#choice .gn-steps'),next=steps.lastElementChild;
    if(innerWidth<=414&&!(steps.compareDocumentPosition(document.querySelector('#choice .gn-links'))&Node.DOCUMENT_POSITION_FOLLOWING))return false;
    next.focus({preventScroll:true});next.click();
    return next.getAttribute('aria-disabled')==='true'&&document.activeElement===next;
  })()`),'Ordem e foco das setas');
  await click('#ug-search-open');
  await inspect("(()=>{const f=document.querySelector('#ug-search input');f.value='orquestra';f.dispatchEvent(new Event('input'))})()");
  await until("document.querySelector('#ug-search .ug-results mark')?.textContent==='orquestra'");
  await click('#ug-search .icon-button');
  await click('#choice .gn-more');
  await until("document.querySelector('#universe .gn-steps output')?.textContent==='10 de 10'");
  await inspect("document.querySelector('#universe .gn-page article:nth-child(9) p').textContent='Texto de teste. '.repeat(34)");
  const prev=await steps({send,inspect,until},'#universe','Anterior');
  for(let i=9;i>=1;i--)await prev(i+' de 10');
  const forward=await steps({send,inspect,until},'#universe','Próximo');
  for(let i=2;i<=9;i++)await forward(i+' de 10');
  await inspect('history.back()');
  await until("document.querySelector('#choice output')?.textContent==='9 de 10'");
  await click('#choice .gn-steps [aria-label=Próximo]');
  console.log('Grifo nosso · dez fotos visíveis após 404',owner?'dono':'visitante');
  if(owner){
    const edition=await inspect("document.querySelector('#choice .gn-more').hash.slice(1)");
    for(const place of ['archive','draft','error','featured']){
      await inspect(`window.placement='${place}';import(performance.getEntriesByType('resource').find(r=>r.name.includes('/universo.js?')).name).then(m=>m.updateUniverse()).then(()=>window.placeReady='${place}');true`);
      await until(`window.placeReady==='${place}'`);
      if(place==='error')await until("!!document.querySelector('#choice [role=status] button')");
      assert.equal(await inspect("document.querySelector('#choice h1').textContent"),place==='featured'?'Um jogo e uma cidade':'Lateralus');
      if(place==='error'){
        await inspect("window.placement='featured'");
        await click('#choice [role=status] button');
        await until("!!document.querySelector('#choice .gn-page article')");
        await inspect("window.placement='error';import(performance.getEntriesByType('resource').find(r=>r.name.includes('/universo.js?')).name).then(m=>m.updateUniverse());true");
        await until("!!document.querySelector('#choice [role=status] button')");
        await go(edition);
        await until("!!document.querySelector('#universe [role=status] button')");
        await inspect("window.placement='featured'");
        await click('#universe [role=status] button');
        await until("!!document.querySelector('#universe .gn-page article')");
        await go('inicio');
      }
    }
  }
  assert.ok(await inspect(`!document.querySelector('.site-footer a[href="#extras"]') && document.querySelector('#cp-more').offsetHeight>=44`));
  if(width>1100)assert.ok(await inspect("document.querySelector('.header-actions').getBoundingClientRect().right<=document.querySelector('.topbar').getBoundingClientRect().right+1"));
  await click('#cp-more');
  assert.ok(await inspect(`(()=>{
    const first=document.querySelector('#cp-menu[open] .cp-menu-grid a:first-child');
    const r=first.getBoundingClientRect();
    return document.querySelectorAll('#cp-menu a[href="#escolhas"]').length===1&&first.hash==='#escolhas' && r.height>=44 && first.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  })()`));
  await click('#cp-menu a[href="#escolhas"]');
  await until("location.hash==='#escolhas'&&!!document.querySelector('#universe h1')");
  const moreActive=`(()=>{
    const swatch=document.createElement('span');swatch.style.color='var(--selected)';document.body.append(swatch);
    const style=getComputedStyle(document.querySelector('#cp-more'));
    const active=innerWidth>760?style.backgroundColor===getComputedStyle(swatch).color:
      style.backgroundImage.includes('gradient')||style.backgroundColor==='rgba(113, 180, 255, 0.26)';
    swatch.remove();return active;
  })()`;
  await until(moreActive);
  assert.ok(await inspect("!document.querySelector('.site-footer a[href=\"#escolhas\"]')"));
  if(!owner){
    await go('escolhas/primeiro');
    await until("document.title==='Mangá da visita · Universo Gryphon'");
    await go('escolhas');
    await until("document.title==='Grifo nosso · Universo Gryphon'");
    await click('.gn-entry a');
    await until("document.querySelector('.gn-steps output')?.textContent==='10 de 10'&&document.title==='Um jogo e uma cidade · Universo Gryphon'");
    await click('.gn-steps button[aria-label="Anterior"]');
    await until("document.querySelector('.gn-steps output')?.textContent==='9 de 10'");
    await click('.gn-steps button[aria-label="Próximo"]');
    await grifoBar(inspect,'#universe');
    assert.ok(await inspect("document.documentElement.scrollWidth<=innerWidth && !document.querySelector('[data-gn-action]')"));
  }
  await click('#cp-more');
  await click('#cp-menu a[href="#extras"]');
  await until(`location.hash==='#extras' && !document.querySelector('#cp-menu').open && document.querySelector('#universe h1')?.textContent==='Grifo Extra'`);
  await until(moreActive);
  for(const [page,title] of [['favoritos','Favoritos'],['ofertas','Ofertas'],['analises?arquivo=acervo','Acervo de vídeos']]){
    await go(page);
    assert.deepEqual(await inspect("[...document.querySelectorAll('h1')].filter(el=>el.offsetWidth).map(el=>el.textContent.trim())"),[title]);
  }
  if(width<=760){
    for(const [page,selector] of [['noticias','#news-filter'],['analises','#news-filter'],['ofertas','#news-filter'],['games-biblioteca','#filters-toggle'],['livros','#ug-combine'],['indica','#mira-filter']]){
      await go(page);await click(selector);
      const open="!!document.querySelector('dialog[open],#mira-filter[aria-expanded=true]')";
      assert.ok(await inspect(open),page);
      await inspect('history.back()');await wait(260);
      assert.equal(await inspect('location.hash'),'#'+page);
      assert.ok(!await inspect(open),page);
    }
  }
  const heights=[];
  for(const route of ['inicio','noticias','analises','games-biblioteca','ofertas']){
    await go(route);
    if(['noticias','analises'].includes(route)){
      assert.equal(await inspect(moreActive),await inspect("!document.querySelector('.topbar .cp-wide').offsetWidth"),'Mais em '+route);
      if(width<=414)assert.ok(await inspect(`(()=>{
        const doc=document.documentElement,initial=doc.dataset.theme,button=document.querySelector('.topic-strip>button');
        const transition=button.style.transition;button.style.transition='none';
        const luminance=rgb=>rgb.match(/[0-9]+/g).slice(0,3).reduce((sum,val,i)=>{
          const x=Number(val)/255;
          return sum+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
        },0);
        try{return ['dark','light','original','console'].every(theme=>{
          doc.dataset.theme=theme;
          const style=getComputedStyle(button);
          const a=luminance(style.color),b=luminance(style.backgroundColor);
          return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5;
        })}finally{
          if(initial)doc.dataset.theme=initial;else delete doc.dataset.theme;
          button.style.transition=transition;
        }
      })()`),'Contraste da seta em '+route);
    }
    if(owner&&route==='ofertas')await until("!!document.querySelector('.offer-versions a.tool')");
    const issues=await inspect(`(()=>{
      const errors=[];
      const intro=document.querySelector('.ug-intro');
      if((location.hash==='#inicio')!==!!intro||intro&&intro.offsetHeight>2*parseFloat(getComputedStyle(intro).lineHeight)+1)errors.push('apresentação');
      if(document.documentElement.scrollWidth>innerWidth)errors.push('largura');
      if(document.querySelector('.ug-video-tabs') && getComputedStyle(document.querySelector('.ug-video-tabs')).position==='fixed')errors.push('abas fixas');
      for(const el of document.querySelectorAll('.topbar nav a,.topbar button,.ug-feed-actions button,.ug-video-tabs button,.offer-versions a.tool,.ug-library-tools button,.views button')){
        if(!el.offsetWidth||el.disabled)continue;
        el.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
        const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
        const hit=document.elementFromPoint(x,y);
        if(!el.contains(hit))errors.push([el.outerHTML.slice(0,75),hit?.outerHTML.slice(0,60)]);
        if(innerWidth>760&&el.matches('.topbar nav a')){
          const t=el.lastElementChild.getBoundingClientRect();
          if(Math.abs(t.y+t.height/2-y)>1)errors.push('alinhamento '+el.textContent);
        }
        if(el.matches('.offer-versions a.tool')){
          const range=document.createRange();
          range.selectNodeContents(el);
          const t=range.getBoundingClientRect();
          if(Math.abs(t.y+t.height/2-y)>2||Math.abs(t.x+t.width/2-x)>2)errors.push('versões '+[t.y+t.height/2-y,t.x+t.width/2-x]);
        }
      }
      scrollTo({top:0,behavior:'instant'});
      return errors;
    })()`);
    assert.deepEqual(issues,[],route+' '+width);
    heights.push(await inspect("document.querySelector('.topbar').offsetHeight"));
    if(route==='noticias'||route==='analises'){
      assert.equal(await inspect("document.querySelectorAll('#news-tools .ug-feed-actions button').length"),owner?2:0);
    }
    if(route==='ofertas')assert.ok(await inspect("[...document.querySelectorAll('[data-shop]:not([data-shop=\"\"]) span')].every(b=>Number(b.textContent)>0)"));
  }
  assert.equal(new Set(heights).size,1);
  if(owner){
    const search=async term=>{
      await inspect(`{const f=document.querySelector('#find-news');f.value='${term}';f.dispatchEvent(new Event('input'))}`);
      await wait(200);
    };
    await search('xyzsemresultado');
    assert.equal(await inspect("document.querySelectorAll('[data-shop]').length"),1);
    await search('jogo de auditoria');
    assert.equal(await inspect("document.querySelectorAll('.offer-versions a.tool').length"),2);
  }
  await go('games-biblioteca');
  assert.ok(await inspect("document.querySelector('#stat-total').textContent===document.querySelector('#shown-count').textContent"));
  if(!owner){
    await click('#details');await inspect('history.back()');await wait(300);
    assert.ok(await inspect("!document.querySelector('#info').open&&location.hash==='#games-biblioteca'"));
    await go('livros');await click('.mk-open[data-work=visita]');await inspect('history.back()');await wait(300);
    assert.ok(await inspect("!document.querySelector('#ug-modal').open&&location.hash==='#livros'"));
    await go('games-biblioteca');await click('#rows');
  }else{
    assert.ok(await inspect("document.querySelector('#game-grid').classList.contains('compact')"));
    await click('#tiles');
    const count=await inspect("document.querySelector('#shown-count').textContent");
    await click('#ug-game-genres');
    assert.ok(await inspect("document.querySelector('dialog[open] [data-apply]').textContent.startsWith('Ver "+count+" ')"));
    await inspect("document.querySelector('dialog[open]').close()");
    await click('#share-games');
    assert.ok(await inspect("document.querySelector('dialog[open] p').textContent.includes('· "+count+" ')"));
    await inspect("document.querySelector('dialog[open]').close()");
    await go('contraponto/ler/teste');await click('.cp-settings summary');await click('.cp-page');
    assert.ok(await inspect("!document.querySelector('.cp-settings').open"));
    await click('.cp-settings summary');
    await inspect("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))");
    assert.ok(await inspect("!document.querySelector('.cp-settings').open"));
    await go('contraponto/curadoria');
    assert.equal(await inspect("document.querySelector('.cp-desk strong').textContent"),'Ensaios do Contraponto');
    await click('.cp-desk [data-cp=retry]');
    await until("document.querySelector('#toast').textContent==='Atualizado agora'");
  }
  console.log(width,owner?'administrador':'visitante','menu, acesso aos botões e navegação OK');
}

async function extraAndSearch({send,inspect,until,go,click,wait}){
  await inspect(`window.asked=[];window.answer=false;window.confirm=m=>{window.asked.push(m);return answer};
  window.entries=[];window.postCount=0;const baseFetch=window.fetch;window.fetch=async (path,opts)=>{
    if(path==='/extra/local/')return new Response('',{status:404});
    if(path.includes('ug_extra_edit')){
      const {action,item,fields}=JSON.parse(opts.body);let r=entries[0];
      if(action==='draft')entries.push({...fields,id:'local',published_at:null,revision:1});
      if(action==='unpublish'){r.published_at=null;r.featured=false}
      if(action==='delete')entries.length=0;
      if(action==='publish')r.updated_at=r.published_at=new Date().toISOString();
      if(action==='feature'||action==='remove')r.featured=action==='feature';
      return Response.json('local');
    }
    if(path.includes('ug_divulgacao')){
      if(opts?.method==='POST'){
        window.postCount++;
        window.post={...JSON.parse(opts.body),revision:1,status:'draft'};
      }
      const params=new URL(path).searchParams;
      if(params.get('select')==='id'){
        if(params.get('content->>extraId')!=='eq.local'||params.get('status')!=='neq.archived'||params.get('limit')!=='1')throw Error('Consulta incorreta');
        return Response.json(window.post&&post.status!=='archived'?[{id:post.id}]:[]);
      }
      if(window.post)return Response.json([window.post]);
    }
    if(path.includes('ug_extra?'))return Response.json(entries);
    return baseFetch(path,opts)
  };`);
  await go('painel/extra');await click('#cr-extra [data-action=new]');
  await inspect(`for(const [name,value] of [['title','Éxtraordinário'],['body','Texto pessoal.']]){
   const field=document.querySelector('.extra-form [name='+name+']');field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}))
  }`);
  await click('#ug-modal [data-back]');
  assert.equal(await inspect('asked.length'),1);
  assert.ok(await inspect('document.querySelector("#ug-modal").open'));
  await inspect("answer=true");await click('#ug-modal [data-back]');await wait(200);
  await click('#cr-extra [data-action=new]');
  assert.equal(await inspect("document.querySelector('.extra-form textarea').value"),'Texto pessoal.');
  const {root}=await send("DOM.getDocument");
  const {nodeId}=await send("DOM.querySelector",{nodeId:root.nodeId,selector:".extra-form input[type=file]"});
  await send("DOM.setFileInputFiles",{nodeId,files:[process.cwd()+'/icon-512.png']});
  await until("document.querySelector('.extra-form img')?.naturalWidth>0");
  await click('.extra-form [type=submit]');await wait(400);
  assert.equal(await inspect('entries.length'),1);
  await click('#ug-search-open');
  const find=async()=>await inspect("(()=>{const f=document.querySelector('#ug-search input');f.value='extraordinario';f.dispatchEvent(new Event('input'));return document.querySelector('#ug-search').innerText})()");
  assert.doesNotMatch(await find(),/Éxtraordinário/);
  await click('#ug-search .icon-button');await wait(200);
  await click('#cr-extra [data-action=publish]');await click('#cr-extra [data-action=feature]');await go('inicio');
  assert.ok(await inspect('!!document.querySelector(".extra-call")'));
  await visibleOriginal({inspect,until},'local');
  assert.ok(await inspect("document.documentElement.scrollWidth<=innerWidth"));
  await click(".extra-call");await until("!!document.querySelector('.extra-reader')");
  assert.ok(await inspect("document.documentElement.scrollWidth<=innerWidth"));
  await go('painel/extra');await click('#cr-extra [data-action=remove]');await go('inicio');
  assert.ok(await inspect('!document.querySelector(".extra-call")'));
  await click('#ug-search-open');assert.match(await find(),/Éxtraordinário/);
  await click('.ug-results button');await until("!!document.querySelector('.extra-reader')");
  await click('.extra-reader [data-extra-share] button');
  await until("!!document.querySelector('.ug-send-public [data-copy-wa]')");
  assert.match(await inspect("document.querySelector('.ug-send-public p').innerText"),/prévia em preparação/);
  await inspect("(()=>{const s=document.querySelector('.ug-send-public select[aria-label]');s.selectedIndex=1;s.dispatchEvent(new Event('change'))})()");
  assert.match(await inspect("document.querySelector('.ug-send-public textarea').value"),/Éxtraordinário[\s\S]*Texto pessoal\.[\s\S]*#extras\/local/);
  await click('.ug-send-public header button');
  const heading=q=>"(()=>{const s=getComputedStyle(document.querySelector('"+q+"'));return [s.fontSize,s.lineHeight,s.letterSpacing,s.marginTop,s.marginBottom]})()";
  const publicTitle=await inspect(heading('.extra-reader h1'));
  await click('[data-prepare-extra]');
  await inspect("document.querySelector('.extra-parts textarea').select()");
  await click('.extra-parts .tool');await click('.extra-parts [type=submit]');
  await until("document.querySelector('#studio-head')?.value==='Éxtraordinário'");
  assert.equal(await inspect("post.content.items[0].line"),'Texto pessoal.');
  await until("document.querySelector('#studio-approve')?.disabled===false");
  await click('[data-format=site]');
  await until("!!document.querySelector('.ce-preview .extra-prose p')");
  assert.deepEqual(await inspect(heading('.ce-preview .extra-reader h2')),publicTitle);
  assert.ok(await inspect("parseFloat(getComputedStyle(document.querySelector('.ce-preview .extra-prose p')).marginBottom)>0"));
  assert.ok(await inspect("document.documentElement.scrollWidth<=innerWidth"));
  await click('[data-format=story]');
  assert.equal(await inspect("document.querySelector('#studio-editor canvas').height"),1920);
  assert.ok(await inspect("document.querySelector('#story-email').disabled"));
  await go('painel/extra');await click('#cr-extra [data-prepare-extra]');
  await until("!!document.querySelector('[data-extra-open]')?.offsetWidth");
  assert.ok(await inspect("document.querySelector('.extra-parts').hidden"));
  await click('[data-extra-open]');
  await until("document.querySelector('#studio-list')?.value===post.id");
  assert.equal(await inspect("postCount"),1);
  await go('extras/local');await click('.extra-reader [data-prepare-extra]');
  await until("!!document.querySelector('[data-extra-new]')?.offsetWidth");
  await click('[data-extra-new]');
  assert.ok(await inspect("document.querySelector('.extra-parts textarea').offsetWidth>0"));
  assert.equal(await inspect("postCount"),1);
  await inspect("document.querySelector('.extra-parts textarea').select()");
  await click('.extra-parts .tool');await click('.extra-parts [type=submit]');
  await until("postCount===2&&document.querySelector('#studio-list')?.value===post.id");
  await go('painel/extra');await click('#cr-extra [data-action=unpublish]');
  await until("!!document.querySelector('#cr-extra [data-action=delete]')");
  await go('divulgacao');await until("!!document.querySelector('#ce-index [data-entry]')");await click('#ce-index [data-entry]');await until("!!document.querySelector('#studio-alert')?.textContent.includes('bloqueada')");
  assert.ok(await inspect("document.querySelector('#studio-approve').disabled"));
  await go('painel/extra');await click('#cr-extra [data-action=delete]');
  assert.equal(await inspect("entries.length"),0);
  await go('divulgacao');await until("!!document.querySelector('#ce-index [data-entry]')");await click('#ce-index [data-entry]');
  await until("document.querySelector('#studio-alert')?.textContent.includes('Extra não encontrado')");
  await click('[data-format=site]');
  assert.match(await inspect("document.querySelector('.ce-preview').textContent"),/Divulgação bloqueada/);
  console.log('Grifo Extra OK');
  await click('#ug-search-open');
  await inspect("window.dispatchEvent(new StorageEvent('storage',{key:'biblioteca-jogos-session-v1'}))");
  await wait(240);
  assert.equal(await inspect('document.querySelector("#ug-search").open'),false);
  assert.equal(await inspect('document.querySelector(".ug-results").textContent'),'');
}
