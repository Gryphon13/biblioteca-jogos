import assert from 'node:assert/strict';

// O perfil do Chrome é descartável e a rede de produção já está bloqueada pela navegação.
export async function exerciseStory({go,click,inspect,until,wait}){
  const sp=op=>'[data-sp='+op+']';
  await inspect(`{
    window.originalStoryFetch=window.fetch;
    window.originalConfirm=window.confirm;
    window.confirm=()=>true;
    window.storyRuns=[];window.spRows=[];window.spJobs=[];
    window.fetch=async(url,opts)=>{
      const path=String(url),method=opts?.method||'GET';
      if(path.includes('/rest/v1/ug_divulgacao')){
        const params=new URL(url).searchParams,id=params.get('id')?.slice(3);
        if(method==='POST'){
          const row={...JSON.parse(opts.body),revision:1,status:'draft'};
          spRows.unshift(row);return Response.json([row]);
        }
        const row=spRows.find(r=>r.id===id);
        if(method==='PATCH'){
          if(row?.revision!==Number(params.get('revision')?.slice(3)))return Response.json([]);
          Object.assign(row,JSON.parse(opts.body));row.revision++;
          return Response.json([row]);
        }
        return Response.json(id?row?[row]:[]:spRows);
      }
      if(path.includes('/rest/v1/ug_envios?'))return Response.json(spJobs);
      if(path.endsWith('/functions/v1/ug-instagram')){
        const data=JSON.parse(opts.body);
        storyRuns.push(data);
        if(data.action==='manual')spJobs.push({post:data.id,revision:data.revision,state:'sent',manual:true,updated:'2026-12-20',due:'2026-12-20'});
        return Response.json({revision:data.revision,accepted:'2026-12-20',links:['','https://nogrifo.com.br/mock?via=ig','']});
      }
      return originalStoryFetch(url,opts);
    };
    window.addPhoto=()=>{
      const field=document.querySelector('[data-photo]'),c=document.createElement('canvas');
      c.width=960;c.height=720;c.getContext('2d').fillRect(0,0,600,400);
      const transfer=new DataTransfer();
      transfer.items.add(new File([Uint8Array.from(atob(c.toDataURL().split(',')[1]),x=>x.charCodeAt(0))],'pessoal.png',{type:'image/png'}));
      field.files=transfer.files;field.dispatchEvent(new Event('change'));
    };
  }`);
  const photo=async()=>{
    await inspect('addPhoto()');
    await until("!!document.querySelector('[data-field=zoom]')&&!document.querySelector('#studio-editor').inert");
  };
  await go('obra/disco');
  await until("!!document.querySelector('#ug-modal[open] [data-prepare-story]')");
  await click('#ug-modal [data-prepare-story]');
  await until("!!document.querySelector('[data-photo]')");
  assert.ok(await inspect("!document.querySelector('#studio-approve,#feed-caption')&&document.body.innerText.includes('Na vitrola')"));
  await photo();
  await inspect(`{const f=document.querySelector('[data-field=note]');f.value='Minha nota';f.dispatchEvent(new Event('input'))}`);
  await click(sp('add'));
  await until("!!document.querySelector('.sp-results button')");
  await inspect("Array.from(document.querySelectorAll('.sp-results button')).find(b=>b.textContent.includes('Outro disco')).click()");
  await photo();
  await click('[data-sequence] summary');
  await click(sp('intro'));
  await photo();
  assert.ok(await inspect('document.documentElement.scrollWidth<=innerWidth'));
  await click(sp('save'));
  await until("!!document.querySelector('[data-sp=review]')");
  assert.ok(await inspect("spRows.length===1&&spRows[0].content.items[0].note==='Minha nota'&&!JSON.stringify(spRows).includes('pessoal.png')"));
  await click(sp('review'));
  await until("document.querySelectorAll('.sp-proof img').length===3");
  assert.ok(await inspect('document.documentElement.scrollWidth<=innerWidth'));
  await click(sp('approve'));
  await until("!!document.querySelector('[data-sp=mail]')");
  assert.equal(await inspect("storyRuns.filter(d=>d.action==='storyPack').length"),0);
  await inspect('window.confirm=()=>false');
  await click(sp('mail'));
  assert.equal(await inspect("storyRuns.filter(d=>d.action==='storyPack').length"),0);
  await inspect('window.confirm=()=>true');
  await click(sp('mail'));
  await until("document.querySelector('[data-note]')?.textContent.includes('E-mail aceito')");
  assert.ok(await inspect("storyRuns.find(d=>d.action==='storyPack')?.pages?.length===3&&spJobs.length===0"));
  await click(sp('register'));
  await until("spJobs.length===1&&!document.querySelector('[data-sp=register]')");
  await click(sp('duplicate'));
  await until("spRows.length===2&&spRows[0].status==='draft'&&!!document.querySelector('[data-sp=review]')");
  await inspect(`{const f=document.querySelector('[data-field=caption]');f.value='Legenda nesta aba';f.dispatchEvent(new Event('input'));spRows[0].revision++;spRows[0].content.intro.caption='Texto salvo em outra aba'}`);
  await click(sp('save'));
  await until("document.querySelector('[data-conflict]')?.textContent.includes('Texto salvo em outra aba')");
  assert.ok(await inspect("document.querySelector('[data-conflict]').textContent.includes('Legenda nesta aba')"));
  await click('[data-conflict] [data-sp=duplicate]');
  await until("spRows.length===3&&!!document.querySelector('[data-sp=review]')");
  assert.ok(await inspect("spRows[0].content.intro.caption==='Legenda nesta aba'&&spRows[1].content.intro.caption==='Texto salvo em outra aba'"));
  await click(sp('feed'));
  await until("!!document.querySelector('#studio-head')");
  assert.ok(await inspect("spRows[2].status==='approved'&&spRows[0].content.items[0].note==='Minha nota'&&!storyRuns.some(d=>d.action==='queue')"));
  await wait(180);
  await go('painel/catalogar');
  await until("!!document.querySelector('[data-queue=every]')");
  await inspect("window.fetch=originalStoryFetch;window.confirm=originalConfirm;true");
  console.log('Story do acervo · ficha, sequência, aprovação, e-mail simulado, registro, cópia e Feed OK');
}
