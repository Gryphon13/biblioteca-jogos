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
        if(data.action==='manual')throw Error('Resposta perdida depois da gravação');
        return Response.json({revision:data.revision,accepted:'2026-12-20',links:['','https://nogrifo.com.br/mock?via=ig','']});
      }
      return originalStoryFetch(url,opts);
    };
    // Fotografia sintética com diretório GPS. O canvas do Safari também adiciona
    // APP1 e APP13 ao exportar o arquivo. Exercite as duas etapas de limpeza.
    window.nativeJPEG=HTMLCanvasElement.prototype.toDataURL;
    const block=(marker,payload)=>String.fromCharCode(255,marker,0,payload.length+2)+payload;
    const gps=String.fromCharCode(69,120,105,102,0,0,73,73,42,0,8,0,0,0,1,0,
      37,136,4,0,1,0,0,0,26,0,0,0,0,0,0,0,1,0,1,0,2,0,2,0,0,0,78,0,0,0,0,0,0,0);
    HTMLCanvasElement.prototype.toDataURL=function(...args){
      const src=nativeJPEG.apply(this,args);
      if(args[0]!=='image/jpeg')return src;
      const raw=atob(src.split(',')[1]);
      return 'data:image/jpeg;base64,'+btoa(raw.slice(0,2)+block(225,gps)+block(237,'Photoshop 3.0')+raw.slice(2));
    };
    window.addPhoto=()=>{
      const field=document.querySelector('[data-photo]'),c=document.createElement('canvas');
      c.width=960;c.height=720;c.getContext('2d').fillRect(0,0,600,400);
      const transfer=new DataTransfer();
      transfer.items.add(new File([Uint8Array.from(atob(c.toDataURL('image/jpeg').split(',')[1]),x=>x.charCodeAt(0))],'pessoal.jpg',{type:'image/jpeg'}));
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
  const launch=async id=>{
    const title=id==='reserva'?'Outro disco':'Disco';
    await click('#ug-search-open');
    await until("!!document.querySelector('#ug-search[open]')");
    await inspect("{const field=document.querySelector('#ug-search input');field.value='disco';field.dispatchEvent(new Event('input'))}");
    const button="[...document.querySelectorAll('#ug-search .ug-results button')].find(b=>b.querySelector('strong')?.textContent==="+JSON.stringify(title)+")";
    await until("!!"+button);
    await inspect(button+".click()");
    await until("!!document.querySelector('#ug-modal[open] [data-prepare-story]')");
    await click('#ug-modal [data-prepare-story]');
  };
  await launch('reserva');
  await until("document.querySelector('[data-field=title]')?.value==='Outro disco'");
  await inspect("window.confirm=()=>false;document.querySelector('[data-field=note]').value='Continuo aqui';document.querySelector('[data-field=note]').dispatchEvent(new Event('input'))");
  await launch('disco');
  assert.equal(await inspect("document.querySelector('[data-field=note]').value"),'Continuo aqui');
  await inspect('window.confirm=()=>true');
  await launch('disco');
  await until("document.querySelector('[data-field=title]')?.value==='Disco'");
  await photo();
  assert.ok(await inspect("document.activeElement.matches('[data-field=zoom]')"));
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
  assert.ok(await inspect("spRows.length===1&&spRows[0].content.items[0].note==='Minha nota'&&!JSON.stringify(spRows).includes('pessoal.jpg')"));
  assert.ok(await inspect("document.activeElement.matches('[data-sp=review]')"));
  await click(sp('review'));
  await until("document.querySelectorAll('.sp-proof img').length===3");
  assert.ok(await inspect('document.documentElement.scrollWidth<=innerWidth'));
  assert.ok(await inspect("document.activeElement.matches('.sp-proof h3')"));
  await inspect("window.proofFiles=Array.from(document.querySelectorAll('.sp-proof img'),i=>i.src.split(',')[1]);window.confirm=()=>false");
  assert.ok(await inspect("[...proofFiles,...[spRows[0].content.intro,...spRows[0].content.items].map(i=>i.photo.split(',')[1])].every(x=>!/Exif|Photoshop 3.0/.test(atob(x)))"));
  await click(sp('approve'));
  assert.ok(await inspect("spRows[0].status==='draft'&&!!document.querySelector('[data-sp=approve]')"));
  await inspect('window.confirm=()=>true');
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
  assert.ok(await inspect("storyRuns.find(d=>d.action==='storyPack').pages.every((file,i)=>file===proofFiles[i])"));
  await inspect('window.confirm=()=>false');
  await click(sp('register'));
  assert.ok(await inspect("spJobs.length===0&&!storyRuns.some(d=>d.action==='manual')"));
  await inspect('window.confirm=()=>true');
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
  await inspect("HTMLCanvasElement.prototype.toDataURL=nativeJPEG;window.fetch=originalStoryFetch;window.confirm=originalConfirm;true");
  console.log('Story do acervo · ficha, sequência, aprovação, e-mail simulado, registro, cópia e Feed OK');
}
