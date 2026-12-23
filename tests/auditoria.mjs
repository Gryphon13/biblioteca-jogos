import assert from 'node:assert/strict';
export async function audit({send,inspect,until,go,click,wait}){
  await inspect("window.prompts=[];window.allow=false;window.confirm=m=>{prompts.push(m);return allow}");
  const edit=async selector=>{
    await until("!!document.querySelector('"+selector+"')");
    await inspect("(()=>{const f=document.querySelector('"+selector+"');f.value='Texto de teste';f.dispatchEvent(new Event('input',{bubbles:true}))})()");
  };
  const block=async (action,selector)=>{
    await inspect('allow=false;prompts.length=0');
    await action();
    assert.deepEqual(await inspect('prompts'),['Descartar as alterações não salvas?'],selector);
    assert.equal(await inspect("document.querySelector('"+selector+"')?.value"),'Texto de teste',selector);
    await inspect("allow=true");
  };
  for(const [route,selector] of [['painel/carta','#cr-carta textarea[name=intro]'],['contraponto/editar/privado','#cp-form [name=original]']]){
    await go(route);await edit(selector);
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
  await go('divulgacao');await until("!!document.querySelector('#studio-text')");
  await edit('#studio-text');await block(()=>go('inicio'),'#studio-text');
  await go('inicio');
  async function dialog(id,field){
    await edit(field);
    await block(()=>click(id+' [data-back]'),field);
    await block(async()=>{await inspect("document.querySelector('"+id+"').requestClose()");await wait(100)},field);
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
  await click('.game-card [data-details]');assert.ok(await inspect("document.querySelector('#info').open"));await back();
  assert.ok(await inspect("!document.querySelector('#info').open&&location.hash==='#games-biblioteca'"));
  console.log('Voltar, ficha protegida, #obra e posição da lista OK');
}
