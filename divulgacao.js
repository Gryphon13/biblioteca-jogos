import {campaign} from './audiencia.js?v=ios25';
import {draw,money,shortDate,deadline} from './arte.js?v=ios25';
const today=()=>new Date(Date.now()-10800000).toISOString().slice(0,10);
const week=()=>Math.floor((Date.parse(today())-4*86400000)/604800000);
const fresh=date=>date&&date>=new Date(Date.now()-86400000).toISOString().slice(0,10);
const statusNames={draft:'Rascunho',approved:'Aprovado',archived:'Arquivado',idea:'Sugestão'};
const external=url=>/^https:\/\/[^\s]+$/i.test(url||'');
async function edition(name){
  for(const base of ['https://raw.githubusercontent.com/Gryphon13/biblioteca-jogos/edicoes/','']){
    try{
      const res=await fetch(base+'data/'+name+'.json',{cache:'no-cache',credentials:'omit',signal:AbortSignal.timeout(11000)});
      if(res.ok)return await res.json();
    }catch{/* Tentar a edição incluída no site */}
  }
  return null;
}
function catalog(base,psn,xbox){
  const result=new Map();
  for(const source of [base,psn,xbox]){
    if(!source)continue;
    for(const row of source.games){
      const checked=source===base?source.checked?.[row.shop]:source.checked;
      if(!fresh(checked)||row.member||!row.discount||!row.price||(row.until&&Date.parse(row.until)<=Date.now()))continue;
      const history=source.history?.[row.id]||[];
      const low=history.length>1&&history.some(([,p])=>p>row.price)&&history.every(([,p])=>p>=row.price);
      const {title,shop,id,url,price,discount,currency,until}=row;
      result.set(id,{title,shop,id,url,price,discount,currency,until,low});
    }
  }
  return result;
}
function suggestions(ctx,prices,releases,news,articles,stats){
  const ideas=[],date=today(),w=week();
  function add(key,kind,headline,subtitle,section,items,copy,until=''){
    if(!items.length)return;
    const caption=copy+'\n\n'+items.map(item=>item.title+(item.price!=null?' — '+money(item)+' · '+item.shop:item.tag?' · '+item.tag:'')).join('\n')+
      (until?'\n\nAté '+deadline(until)+' (Brasília).':'')+'\n\nLink na bio. #UniversoGryphon'+(key.startsWith('garimpo')?' #GarimpoDoGryphon':'');
    ideas.push({id:key+'-'+(key==='noticias'||key==='agenda'||key.startsWith('garimpo-')?date:w),status:'idea',content:{kind,headline,subtitle,section,date,items,caption,until}});
  }
  const offers=Array.from(prices.values()).filter(r=>r.title.length<=54&&!/\b(dlc|pack|currency|coins|add.on|expansion|upgrade|trailer|soundtrack|moedas|pontos|passe|bundle|season pass|créditos|pacote)\b/i.test(r.title));
  for(const [key,shop] of Object.entries({psn:'PS Store',steam:'Steam',xbox:'Xbox',nintendo:'Nintendo',humble:'Humble'})){
    const pool=offers.filter(r=>r.shop===shop).sort((a,b)=>Number(b.low)-Number(a.low)||b.discount-a.discount||a.price-b.price);
    const items=pool.filter((r,i)=>pool.findIndex(o=>o.title===r.title)===i).slice(0,5);
    const until=items.every(r=>r.until)?items.map(r=>r.until).sort()[0]:null;
    add('garimpo-'+key,'Garimpo do Gryphon',shop+' em oferta',shop==='Humble'?'Preços em dólar americano':'Preços em reais','#ofertas',items,
      'Fui dar uma olhada nas promoções da '+shop+'. Qual desses vale começar no fim de semana?',until);
  }
  const next=(releases||[]).filter(x=>x.date>=date&&x.title.length<65).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,5);
  add('agenda','Agenda','Vem aí nos games','Datas previstas · sujeitas a alteração','#lancamentos',next.map(x=>({title:x.title,date:x.date,url:x.url,tag:shortDate(x.date)})),'Qual desses vocês estão esperando?');
  const stories=(news?.items||[]).filter(r=>!r.video&&fresh(r.date)&&r.title.length<92);
  const sources=new Set();
  add('noticias','Notícias','Pra ler hoje','Do feed do Universo Gryphon','#inicio',stories.filter(r=>!sources.has(r.source)&&sources.add(r.source)).slice(0,4).map(r=>({title:r.title,url:r.url,tag:r.source})),'Separei algumas leituras de hoje. O que mais chamou a atenção de vocês?');
  const works=ctx.works();
  function pick(metric,rows){
    const top=(stats?.items||[]).filter(s=>s.metric===metric).sort((a,b)=>b.hits-a.hits).map(s=>rows.find(r=>s.label===r.title)).find(Boolean);
    return top||rows[w%rows.length];
  }
  const essay=pick('article',articles.map(r=>({id:r.id,title:r.content.title})));
  if(essay)add('coluna','Contraponto','Uma pausa pra ler','Psicanálise e cultura · Contraponto','#contraponto/ler/'+essay.id,[essay],'Pra quem ainda não conhece o Contraponto, começaria por este texto.');
  for(const [key,kind,name,section] of [['album','LP','Pra ouvir','colecoes'],['book','Livro','Pra ler','livros'],['board','Board game','Pra reunir a turma','mesa'],['game','Game','Pra jogar','games-biblioteca']]){
    const work=pick(key,kind==='Game'?ctx.games():works.filter(x=>x.collected&&(x.kind===kind||key==='book'&&['HQ','Mangá'].includes(x.kind))));
    if(work)add(key,'Do meu acervo',name,work.creator||kind,'#'+section,[{title:work.title,url:work.link}],`Resolvi tirar um da estante hoje. Alguém aqui conhece?`+(work.creator?'\n'+work.creator:''));
  }
  const indie=works.find(r=>r.id==='no-dawn');
  if(indie)add('indie','Independentes','Conhecem No Dawn?','PixelLocus · Games','#games',[{title:'No Dawn',url:indie.link}],'Um amigo meu está fazendo um jogo. Coloquei o trailer e as imagens lá no site. Se gostarem, já dá pra colocar na lista de desejos da Steam.');
  return ideas;
}
function warning(data,prices){
  if(data.until&&Date.parse(data.until)<=Date.now()||data.items.some(i=>i.until&&Date.parse(i.until)<=Date.now()))return 'O prazo desta seleção acabou.';
  if(data.section==='#inicio'&&data.date!==today())return 'As notícias são de outra data. Confira a pauta de hoje.';
  if(data.section==='#lancamentos'&&data.items.some(x=>x.date<today()))return 'A agenda mudou. Escolha novas datas.';
  if(data.items.some(i=>i.price!=null)){
    if(!fresh(data.date))return 'Seleção antiga. Prepare um novo Garimpo com os valores atuais.';
    if(!prices)return 'Conferindo os preços…';
    const changed=data.items.find(i=>prices.get(i.id)?.price!==i.price||prices.get(i.id)?.currency!==i.currency);
    if(changed)return 'Preço alterado ou indisponível para '+changed.title+'. Atualize a seleção.';
  }
  return '';
}
export async function mountStudio(root,ctx){
  const {app,request,esc,isAdmin}=ctx;
  root.innerHTML=`<section id="ug-studio"><a class="ug-link" href="#painel">‹ Curadoria</a>
    <div class="ug-head"><span>Área privada</span><h1>Central de divulgação</h1></div>
    <p>Revise a arte e a legenda. Aprovar libera os arquivos para você publicar no Instagram.</p>
    <div class="studio-layout"><aside><label for="studio-list">Sua pauta</label>
    <select id="studio-list" disabled><option>Buscando rascunhos…</option></select>
    <small id="studio-info" role="status">Conferindo as sugestões da semana…</small></aside>
    <div id="studio-editor"></div></div></section>`;
  const box=root.firstElementChild,$=q=>box.querySelector(q),select=$('#studio-list'),editor=$('#studio-editor');
  let saved=[],ideas=[],current,prices,story=false,dirty=false,busy=false,loaded=false,file=null;
  const active=()=>isAdmin()&&box.isConnected;
  const source=()=>saved.find(r=>r.id===current?.id)||ideas.find(r=>r.id===current?.id);
  const pending=()=>ideas.filter(r=>!saved.some(s=>s.id===r.id));
  function list(){
    const rows=[...saved,...pending()];
    select.innerHTML=['draft','idea','approved','archived'].map((state,i)=>{
      const group=rows.filter(r=>r.status===state);
      return !group.length?'':`<optgroup label="${['Para revisar','Sugestões da semana','Aprovados','Arquivo'][i]}">${group.map(({id,content:c})=>`<option value="${esc(id)}">${esc(c.kind)} · ${esc(c.headline)} · ${shortDate(c.date)}</option>`).join('')}</optgroup>`;
    }).join('');
    select.disabled=busy||!rows.length;
    if(current)select.value=current.id;
    else if(select.value)edit(select.value);
    else if(loaded)editor.textContent='Sem ideias disponíveis agora. Recarregue para tentar novamente.';
  }
  let page=0,pages=[],pictures=[],batch=null;
  function preview(){
    const canvas=$('canvas'),content=current.content;
    $('#studio-pager').hidden=story||!pictures.length;
    const n=story?0:page;
    for(const b of box.querySelectorAll('[data-page]'))b.setAttribute('aria-pressed',String(+b.dataset.page===n));
    for(const b of box.querySelectorAll('[data-format]'))b.setAttribute('aria-pressed',String(b.dataset.format===(story?'story':'feed')));
    $('#studio-size').textContent=story?'1080 × 1920 · Story':pictures.length?'1080 × 1350 · '+(n+1)+' de '+(pictures.length+1):'1080 × 1350 · Feed';
    $('#studio-phrase').hidden=!n;
    if(n){
      $('#studio-phrase b').textContent=content.items[n-1].title;
      $('#studio-line').value=content.items[n-1].line;
    }
    draw(canvas,content,story,n,pictures[n-1]);
    file=null;pages=[];
    const token=batch={},name=current.id;
    const blob=(node,suffix)=>new Promise(resolve=>node.toBlob(buffer=>resolve(buffer&&new File([buffer],name+'-'+suffix+'.png',{type:'image/png'}))));
    const suffix=i=>String(i+1).padStart(2,'0');
    blob(canvas,story?'story':suffix(n)).then(result=>{
      if(batch!==token||!active())return;
      file=result;
      controls();
    });
    if(pictures.length&&!story&&current.status==='approved'&&!dirty){
      const make=async()=>{
        const files=[],offscreen=document.createElement('canvas');
        for(let index=0;index<=pictures.length;index++){
          if(batch!==token||!active())return;
          draw(offscreen,content,false,index,pictures[index-1]);
          const part=await blob(offscreen,suffix(index));
          if(!part)return;
          files.push(part);
        }
        if(batch===token){pages=files;controls()}
      };
      make();
    }
  }
  function loadPictures(){
    const slides=current.content.items.filter(i=>i.scene);
    const target=current;
    if(!slides.length)return;
    Promise.all(slides.map(async item=>{
      if(!/^covers\/[a-z0-9-]+\.(jpg|png|webp)$/i.test(item.scene))throw Error();
      const img=new Image();img.src=item.scene;
      await img.decode();return img;
    })).then(images=>{
      if(target!==current||!active())return;
      pictures=images;preview();controls();
    }).catch(()=>{if(target===current&&active())$('#studio-alert').textContent='Não foi possível abrir as cenas. Recarregue antes de aprovar.'});
  }
  function controls(){
    if(!current||!active())return;
    const c=current.content;
    const note=c.items.some(i=>i.scene)&&pictures.length!==c.items.length?'Carregando cenas…':warning(c,prices);
    const approved=current.status==='approved'&&!dirty;
    const archived=current.status==='archived';
    $('#studio-state').textContent=dirty?'Alterações não salvas':statusNames[current.status];
    $('#studio-alert').textContent=note||(dirty&&current.status==='approved'?'Salvar esta alteração devolve o post à revisão.':'');
    $('#studio-count').textContent=c.caption.length+' / 2.200';
    const valid=c.items.every(i=>!i.scene||i.line?.trim())&&c.caption.trim()&&c.caption.length<=2200&&c.headline.trim();
    $('#studio-save').hidden=archived||(!dirty&&current.status!=='idea');
    $('#studio-save').disabled=!valid;
    $('#studio-approve').hidden=archived||current.status!=='draft'||dirty;
    $('#studio-approve').disabled=!valid||!!note;
    $('#studio-files').hidden=!approved||!!note||!file;
    $('#studio-zip').hidden=!pages.length;
    $('#studio-all').hidden=!pages.length||!navigator.canShare?.({files:pages});
    $('#studio-download').textContent=pictures.length&&!story?'Salvar página '+(page+1):'Salvar arte';
    $('#studio-share').hidden=!file||!navigator.canShare?.({files:[file]});
    $('#studio-reset').hidden=dirty||!(approved||archived);
    $('#studio-archive').hidden=archived||dirty;
    $('#studio-replace').hidden=!(note&&prices&&c.items.some(r=>r.price!=null)&&!dirty&&!archived&&ideas.some(x=>x.content.items[0]?.shop===c.items[0].shop));
  }
  function edit(id){
    current=structuredClone([...saved,...ideas].find(r=>r.id===id));
    const c=current.content;
    dirty=false;page=0;pictures=[];pages=[];story=false;
    select.value=id;
    const readonly=current.status==='archived'?'readonly':'';
    editor.innerHTML=`<div class="studio-art">
        <div class="studio-switch"><button data-format="feed">Feed · 4:5</button><button data-format="story">Story · 9:16</button></div>
        <canvas aria-label="Prévia de ${esc(c.headline)}"></canvas>
        <div id="studio-pager" class="studio-switch" role="group" aria-label="Páginas do carrossel" hidden>
        <button data-page="0">Capa</button>${c.items.map((item,i)=>`<button aria-label="${esc(item.title)}" data-page="${i+1}">${i+1}</button>`).join('')}</div>
        <small id="studio-size"></small>
        <label id="studio-phrase" hidden>Frase · <b></b><textarea id="studio-line" rows="3" maxlength="148" ${readonly}></textarea></label>
      </div>
      <fieldset><strong id="studio-state"></strong>
      <label>Título da arte<input maxlength="64" id="studio-head" value="${esc(c.headline)}" ${readonly}></label>
      <label>Legenda<textarea id="studio-text" maxlength="2200" rows="10" ${readonly}>${esc(c.caption)}</textarea></label>
      <small id="studio-count"></small>
      <details><summary>Conferir seleção e fontes</summary>
      <p>Seleção de ${shortDate(c.date)}${c.until?' · até '+deadline(c.until)+' (Brasília)':''}</p>
      ${c.items.map(i=>`<p>${external(i.url)?`<a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer">${esc(i.title)} ↗</a>`:esc(i.title)} ${i.price!=null?money(i):''} ${i.low?'· Menor preço observado no site':''}
      ${external(i.meta)?`<br><a href="${esc(i.meta)}" target="_blank" rel="noopener noreferrer">Metacritic · ${esc(i.platform)} · ${esc(i.score)}/100 ↗</a>`:''}</p>`).join('')}
      <a class="ug-link" href="${esc(c.section)}" target="_blank" rel="noopener">Abrir seção ↗</a></details>
      <p id="studio-alert" role="status"></p>
      <div class="ug-actions">
        <button id="studio-save" class="tool">Salvar rascunho</button>
        <button id="studio-approve" class="tool">Aprovar para exportar</button>
        <button id="studio-replace" class="tool">Preparar nova seleção</button>
        <button id="studio-reset" class="tool">Voltar a rascunho</button>
        <button id="studio-archive" class="tool">Arquivar</button></div>
      <div id="studio-files" hidden><p>Publique pelo Instagram. No Story, cole o endereço no adesivo de link.</p>
      <div class="ug-actions"><button class="tool" id="studio-download">Salvar arte</button>
      <button class="tool" id="studio-zip">Baixar carrossel (.zip)</button><button class="tool" id="studio-all">Compartilhar carrossel</button><button class="tool" id="studio-share">Compartilhar arte</button>
      <button class="tool" id="studio-copy">Copiar legenda</button>
      <button class="tool" id="studio-link">Copiar link do Story</button></div></div>
      </fieldset>`;
    box.querySelectorAll('[data-format]').forEach(b=>b.onclick=()=>{story=b.dataset.format==='story';preview();controls()});
    function change(){
      c.headline=$('#studio-head').value;
      c.caption=$('#studio-text').value;
      dirty=JSON.stringify(c)!==JSON.stringify(source().content);
      controls();
    }
    for(const btn of box.querySelectorAll('[data-page]'))btn.onclick=()=>{page=Number(btn.dataset.page);preview();controls()};
    $('#studio-line').oninput=e=>{
      if(!page)return;
      c.items[page-1].line=e.target.value;
      change();preview();
    };
    $('#studio-head').oninput=()=>{change();preview()};
    $('#studio-text').oninput=()=>{change();if(!dirty)preview()};
    $('#studio-save').onclick=()=>persist('draft');
    $('#studio-archive').onclick=()=>persist('archived');
    $('#studio-reset').onclick=()=>persist('draft');
    $('#studio-approve').onclick=()=>{
      if(confirm('Aprovar a arte e a legenda desta versão? Você fará a publicação no Instagram.'))persist('approved');
    };
    $('#studio-replace').onclick=()=>{
      const idea=ideas.find(x=>x.content.items[0]?.shop===c.items[0].shop);
      if(idea&&confirm('Preparar outro rascunho com os descontos atuais? Esta versão continua salva.')){
        const copy={...idea,id:idea.id+'-'+Date.now()};
        ideas.unshift(copy);list();edit(copy.id);
      }
    };
    function download(file){
      if(!ready())return;
      const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    };
    $('#studio-download').onclick=()=>download(file);
    $('#studio-zip').onclick=async()=>{
      const group=pages;
      if(!ready()||!group.length)return;
      const result=await bundle(group,current.id);
      if(group===pages)download(result);
    };
    async function share(files){
      if(!ready())return;
      try{await navigator.share({files})}
      catch(e){if(e.name!=='AbortError')app.toast('Salve a arte para publicar pelo Instagram.')}
    };
    $('#studio-share').onclick=()=>share([file]);
    $('#studio-all').onclick=()=>share(pages);
    async function copy(text){
      if(!ready())return;
      try{await navigator.clipboard.writeText(text);app.toast('Copiado.')}
      catch{prompt('Copie o texto',text)}
    }
    $('#studio-copy').onclick=()=>copy(c.caption);
    $('#studio-link').onclick=()=>copy(campaign('ig-gryphon',c.section));
    preview();controls();loadPictures();
  }
  function ready(){
    controls();
    return active()&&!busy&&!$('#studio-files').hidden;
  }
  async function persist(status){
    if(!active()||busy||status==='approved'&&(dirty||warning(current.content,prices)))return;
    busy=true;select.disabled=true;$('fieldset').disabled=true;
    try{
      if(!await app.ensureSession()||!active())throw Error();
      async function write(row,next){
        const insert=row.status==='idea';
        const path=insert?'':'?id=eq.'+encodeURIComponent(row.id)+'&revision=eq.'+row.revision;
        const body=insert?{id:row.id,content:row.content}:{content:row.content,status:next};
        const rows=await app.api('/rest/v1/ug_divulgacao'+path,{method:insert?'POST':'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(body)});
        if(!rows?.length)throw Error();
        return rows[0];
      }
      let row=await write(current,status);
      if(current.status==='idea'&&status==='archived')row=await write(row,status);
      if(!active())return;
      saved=[row,...saved.filter(s=>s.id!==row.id)];
      edit(row.id);list();
      app.toast(status==='approved'?'Aprovado. Você já pode salvar a arte.':status==='archived'?'Arquivado.':'Rascunho salvo.');
    }catch{if(active())app.toast('Não foi possível salvar. Confira a conexão e recarregue para ver a última versão.')}
    finally{busy=false;select.disabled=false;if($('fieldset'))$('fieldset').disabled=false}
  }
  select.onchange=()=>{
    if(dirty&&!confirm('Descartar as alterações ainda não salvas?'))select.value=current.id;
    else edit(select.value);
  };
  try{
    saved=await request('ug_divulgacao?select=*&order=updated_at.desc');
    if(!active())return;
    list();
    const [base,psn,xbox,releases,news,articles,stats]=await Promise.all([
      ...['store','psn','xbox','releases','portal'].map(edition),
      request('cp_articles?select=id,content&status=eq.published').catch(()=>[]),
      request('rpc/ug_dashboard','POST',{days:30}).catch(()=>null)
    ]);
    if(!active())return;
    prices=catalog(base,psn,xbox);
    ideas=suggestions(ctx,prices,releases,news,articles,stats);
    loaded=true;list();controls();
    $('#studio-info').textContent=pending().length+' sugestões · Atualizadas ao abrir. Preços e notícias mudam ao longo da semana.';
  }catch{
    if(!active())return;
    $('#studio-info').innerHTML='Não foi possível carregar toda a pauta. <button class="ug-link">Tentar de novo</button>';
    $('#studio-info button').onclick=()=>{if(!dirty||confirm('Recarregar sem salvar alterações?'))mountStudio(root,ctx)};
  }
}

// ZIP sem recomprimir os PNGs. Nomes ASCII e arquivos pequenos gerados pela Central.
async function bundle(files,name){
  const body=[],directory=[];
  let offset=0,size=0;
  for(const file of files){
    const bytes=new Uint8Array(await file.arrayBuffer());
    const filename=new TextEncoder().encode(file.name);
    let crc=-1;
    for(const byte of bytes){
      crc^=byte;
      for(let b=0;b<8;b++)crc=crc&1?(crc>>>1)^0xedb88320:crc>>>1;
    }
    const header=new Uint8Array(30+filename.length),v=new DataView(header.buffer);
    v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);
    v.setUint16(12,33,true);v.setUint32(14,~crc,true);
    v.setUint32(18,bytes.length,true);v.setUint32(22,bytes.length,true);
    v.setUint16(26,filename.length,true);header.set(filename,30);
    const entry=new Uint8Array(46+filename.length),d=new DataView(entry.buffer);
    d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);
    entry.set(header.subarray(4,30),6);d.setUint32(42,offset,true);entry.set(filename,46);
    body.push(header,bytes);directory.push(entry);
    size+=entry.length;offset+=header.length+bytes.length;
  }
  const end=new Uint8Array(22),v=new DataView(end.buffer);
  v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);
  v.setUint32(12,size,true);v.setUint32(16,offset,true);
  return new File([...body,...directory,end],name+'.zip',{type:'application/zip'});
}
