const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const names={mira:'Na mira do Grifo',news:'Notícias fixadas',video:'Vídeos indicados'};
const cards=zone=>[...zone.querySelectorAll('[data-place]')];
const motion=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches;
export function move(list,from,to){
  const result=list.slice();
  if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||from>=list.length||to< -1||to>=list.length)throw Error('Posição inválida');
  const [item]=result.splice(from,1);
  if(to>=0)result.splice(to,0,item);
  return result;
}
export function handle(title,automatic=false){
  return `<button type="button" class="order-handle" data-grip ${automatic?'data-auto':''} aria-label="Mover ${esc(title)}" title="Arraste para mover ou toque para organizar"><span aria-hidden="true">⠿</span>${automatic?'Auto':''}</button>`;
}
export function orderButton(key){
  return `<button type="button" class="ug-pin" data-arrange="${key}">Ordenar na capa</button>`;
}
export async function shrink(el){
  if(!el||!motion())return;
  await el.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(.7)'}],
    {duration:340,easing:'ease-in',fill:'forwards'}).finished.catch(()=>{});
}
export function appear(el){
  if(el&&motion())return el.animate([{opacity:0,transform:'scale(.7)'},{opacity:1,transform:'scale(1)'}],
    {duration:460,easing:'ease-out'}).finished.catch(()=>{});
}
export function orderPanel(key,items){
  const dialog=document.createElement('dialog');
  dialog.className='account-dialog order-panel';
  dialog.setAttribute('aria-label',names[key]);
  dialog.innerHTML=`<div class="dialog-head"><h2>${names[key]}</h2><button class="icon-button" aria-label="Fechar">×</button></div>
    <p>Arraste pela alça ou use as setas. A ordem é salva ao mover.${key==='video'?' O primeiro vídeo fica em destaque.':''}</p>
    <div data-zone="${key}"></div><p role="status"></p>`;
  const zone=dialog.querySelector('[data-zone]');
  if(items().some(x=>x.automatic))dialog.querySelector('p').append(' Mover uma indicação automática fixa a seleção exibida.');
  zone.draw=()=>{
    const rows=items();
    zone.innerHTML=rows.map(({id,title,cover,automatic},i)=>`<div data-place="${esc(id)}">
      ${handle(title,automatic)}${cover||'<span></span>'}<strong>${esc(title)}</strong>
      <button data-shift="-1" aria-label="Subir ${esc(title)}" ${!i?'disabled':''}>↑</button>
      <button data-shift="1" aria-label="Descer ${esc(title)}" ${i===rows.length-1?'disabled':''}>↓</button></div>`).join('');
  };
  zone.draw();
  dialog.querySelector('.icon-button').onclick=()=>dialog.close();
  dialog.onclose=()=>dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}

// Só a arte e o texto acompanham o ponteiro. Os controles ficam no cartão original.
function liftCard(row,zone,parent){
  const ghost=document.createElement('div'),tile=document.createElement('div');
  ghost.className='order-ghost';
  ghost.setAttribute('aria-hidden','true');
  ghost.inert=true;
  tile.className='order-tile';
  const kind=zone.dataset.zone;
  const original=row.querySelector('.ug-art');
  let art=original?.cloneNode(true);
  if(!art){
    art=document.createElement('span');
    art.className='ug-art';
    const img=row.querySelector('img');
    const src=img?.currentSrc||img?.src||row.dataset.thumbnail;
    if(src){
      const image=new Image();
      image.alt='';
      image.referrerPolicy='no-referrer';
      image.src=src;
      art.append(image);
    }
    const fallback=document.createElement('span');
    fallback.textContent=kind==='video'?'▶':'☰';
    art.append(fallback);
  }
  for(const img of art.querySelectorAll('img'))img.loading='eager';
  const label=document.createElement('small'),title=document.createElement('strong');
  label.textContent=row.querySelector('[data-work] small:not(.reference)')?.textContent||names[kind];
  title.textContent=row.querySelector('[data-work] strong,.ug-video-title strong,.news-copy h3,strong')?.textContent||'';
  tile.append(art,label,title);
  const quote=row.querySelector('q');
  if(quote)tile.append(quote.cloneNode(true));
  if(kind!=='mira')ghost.classList.add('order-wide');
  ghost.append(tile);
  parent.append(ghost);
  if(motion())tile.animate([{scale:'.84',opacity:.45},{scale:'1',opacity:1}],{duration:170,easing:'ease-out'});
  return ghost;
}
function follow(ghost,x,y,bin){
  // Acima do dedo sempre que houver espaço, com margem para a inclinação.
  const w=ghost.offsetWidth,h=ghost.offsetHeight;
  const left=Math.max(10,Math.min(x-w*.68,innerWidth-w-10));
  const limit=bin&&!bin.hidden?bin.getBoundingClientRect().top-12:innerHeight-10;
  const top=Math.min(y-h-18,limit-h);
  ghost.style.transform=`translate3d(${left}px,${Math.max(10,top)}px,0)`;
}

// O navegador decide no início do toque se a rolagem pode ser interrompida.
// Só as fileiras com controles do proprietário precisam desse tratamento.
function keepCard(ev){
  if(ev.cancelable&&ev.currentTarget.classList.contains('order-dragging'))ev.preventDefault();
}
export function prepareDrag(root){
  for(const zone of root.querySelectorAll('[data-zone]')){
    if(zone.querySelector('[data-grip]'))zone.addEventListener('touchmove',keepCard,{passive:false});
  }
}
export function setupOrder(open,change){
  let busy=false,drag=null;
  async function commit(zone,from,to){
    if(busy||from===to)return;
    const key=zone.dataset.zone,old=cards(zone),panel=zone.closest('.order-panel');
    const left=zone.scrollLeft,positions=old.map(el=>el.getBoundingClientRect());
    const report=panel?.querySelector('[role=status]');
    busy=true;
    try{
      if(report)report.textContent='Salvando…';
      const done=await change(key,old.map(el=>el.dataset.place),from,to);
      if(!done)return;
      await shrink(old[from]);
      await done();
      zone.draw?.();
      const fresh=zone.draw?zone:document.querySelector(`[data-zone="${key}"]`);
      if(!fresh||!fresh.isConnected)return;
      fresh.scrollLeft=left;
      const rows=cards(fresh);
      if(motion())rows.forEach((el,i)=>{
        const was=old.findIndex(v=>v.dataset.place===el.dataset.place);
        if(was<0||i===to)return appear(el);
        const a=positions[was],b=el.getBoundingClientRect();
        el.animate([{transform:`translate(${a.left-b.left}px,${a.top-b.top}px) scale(.93)`},{transform:'none'}],
          {duration:490,easing:'ease-out'});
      });
      if(report)report.textContent='Ordem salva.';
      if(to>=0)rows[to]?.querySelector('[data-grip]')?.focus({preventScroll:true});
    }catch{
      if(report)report.textContent='Não foi possível salvar. Reabra a lista e tente de novo.';
    }finally{busy=false}
  }
  document.addEventListener('click',e=>{
    const button=e.target.closest('button[data-arrange],button[data-grip],button[data-shift]');
    if(!button||busy)return;
    const zone=button.closest('[data-zone]');
    if(button.dataset.shift){
      const index=cards(zone).indexOf(button.closest('[data-place]'));
      commit(zone,index,index+Number(button.dataset.shift));
    }else if(!zone?.draw)open(button.dataset.arrange||zone.dataset.zone);
  });
  document.addEventListener('pointerdown',e=>{
    if(drag||busy||!e.isPrimary||e.button!==0)return;
    const row=e.target.closest('[data-place]'),zone=row?.closest('[data-zone]');
    const grip=row?.querySelector('[data-grip]');
    if(!grip||!zone)return;
    const handle=grip.contains(e.target);
    const source=handle?grip:e.target.closest('[data-work],.news-link,.ug-video-title,.editor-quote');
    if(!source||(!handle&&zone.draw))return;
    const hold=!handle&&e.pointerType==='touch';
    const all=cards(zone),from=all.indexOf(row),startX=e.clientX,startY=e.clientY;
    const controller=new AbortController(),opts={signal:controller.signal};
    let ghost,bin,target,trash=false,frame,timer,x=startX,y=startY;
    function track(){
      if(!zone.isConnected)return end();
      const panel=zone.closest('dialog');
      if(panel){
        const box=panel.getBoundingClientRect();
        panel.scrollTop+=y<box.top+32?-6:y>box.bottom-32?6:0;
      }else if(zone.scrollWidth<=zone.clientWidth+2&&Math.abs(y-startY)>18){
        if(y<50)window.scrollBy(0,-8);
        else if(y>innerHeight-85&&Math.abs(x-innerWidth/2)>95)window.scrollBy(0,8);
      }
      const rect=zone.getBoundingClientRect();
      if(zone.scrollWidth>zone.clientWidth+2){
        zone.scrollLeft+=x<rect.left+40?-8:x>rect.right-40?8:0;
      }
      if(bin){
        bin.hidden=y<innerHeight-178||y-startY<34;
        const b=bin.getBoundingClientRect();
        trash=!bin.hidden&&x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom;
        bin.classList.toggle('over',trash);
        ghost.classList.toggle('over-bin',trash);
      }
      follow(ghost,x,y,bin);
      const hit=trash?null:document.elementFromPoint(x,y)?.closest('[data-place]');
      const next=hit&&hit!==row&&all.includes(hit)?hit:null;
      if(next!==target){target?.classList.remove('order-over');target=next;target?.classList.add('order-over')}
      frame=requestAnimationFrame(track);
    }
    function end(event){
      if(event?.pointerId!=null&&event.pointerId!==e.pointerId)return;
      clearTimeout(timer);
      controller.abort();cancelAnimationFrame(frame);drag=null;
      if(!ghost)return;
      if(event?.type==='pointerup'){
        const hit=document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-place]');
        const b=bin?.getBoundingClientRect();
        trash=!!b&&!bin.hidden&&event.clientX>=b.left&&event.clientX<=b.right&&event.clientY>=b.top&&event.clientY<=b.bottom;
        target?.classList.remove('order-over');
        target=all.includes(hit)?hit:null;
      }
      zone.classList.remove('order-dragging');
      ghost.remove();bin?.remove();target?.classList.remove('order-over');row.classList.remove('order-moving');
      const block=ev=>{ev.preventDefault();ev.stopImmediatePropagation()};
      source.addEventListener('click',block,{once:true,capture:true});
      setTimeout(()=>source.removeEventListener('click',block,true),350);
      if(event?.type==='pointerup'&&zone.isConnected&&(trash||target))commit(zone,from,trash?-1:all.indexOf(target));
    }
    drag=controller;
    function lift(){
      if(!row.isConnected||!source.hasPointerCapture(e.pointerId))return end();
      const parent=zone.closest('dialog')||document.body;
      ghost=liftCard(row,zone,parent);
      zone.classList.add('order-dragging');
      row.classList.add('order-moving');
      if(!zone.draw&&!grip.hasAttribute('data-auto')){
        bin=document.createElement('div');bin.className='order-bin';bin.hidden=true;
        bin.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7"/></svg> Desafixar';
        parent.append(bin);
      }
      track();
    }
    source.setPointerCapture(e.pointerId);
    source.addEventListener('dragstart',ev=>ev.preventDefault(),opts);
    // No cartão, um deslize imediato continua rolando a página ou a fileira.
    // A alça permanece disponível para arrastar sem esperar.
    if(hold){
      timer=setTimeout(lift,260);
      document.addEventListener('touchstart',ev=>{
        if(ev.touches.length>1)end();
      },{...opts,passive:true});
    }
    source.addEventListener('pointermove',ev=>{
      if(ev.pointerId!==e.pointerId)return;
      x=ev.clientX;y=ev.clientY;
      if(ghost)return;
      if(Math.hypot(x-startX,y-startY)<6)return;
      if(hold)return end();
      lift();
    },opts);
    for(const event of ['pointerup','pointercancel','lostpointercapture'])source.addEventListener(event,end,opts);
    window.addEventListener('blur',end,opts);
    document.addEventListener('keydown',ev=>{if(ev.key==='Escape')end()},opts);
  });
}
