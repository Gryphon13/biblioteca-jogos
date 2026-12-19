// A hit area around the thumb keeps the rest of the page available for ordinary swipes.
const doc=document.documentElement;
const rail=document.createElement('div');
rail.className='fast-rail';
rail.hidden=true;
rail.innerHTML='<div role="scrollbar" tabindex="0" aria-label="Rolagem rápida da página" aria-controls="site-main" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span></span><output aria-hidden="true"></output></div>';
document.body.append(rail);
const grip=rail.firstChild;
let drag=null,scheduled=false,range=0,travel=0;
function layout(){
  scheduled=false;
  const h=doc.clientHeight;
  range=Math.max(0,doc.scrollHeight-h);
  rail.hidden=range<h*.35||!!document.querySelector('dialog[open]')||(window.visualViewport && window.visualViewport.scale>1.05);
  if(rail.hidden){release();return}
  const height=rail.clientHeight;
  const size=Math.max(48,Math.min(height*.32,height*h/(range+h)));
  travel=Math.max(1,height-size);
  const ratio=Math.max(0,Math.min(1,scrollY/range));
  grip.style.height=size+'px';
  grip.style.transform='translateY('+travel*ratio+'px)';
  const value=Math.round(ratio*100);
  grip.setAttribute('aria-valuenow',value);
  grip.lastChild.textContent=value+'%';
}
function refresh(){if(!scheduled){scheduled=true;requestAnimationFrame(layout)}}
function release(){drag=null;rail.classList.remove('held');doc.classList.remove('scrubbing')}
function jump(y){window.scrollTo({top:Math.min(range,Math.max(0,y)),behavior:'instant'});refresh()}
grip.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  e.preventDefault();
  grip.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,top:scrollY,y:e.clientY,scale:range/travel};
  doc.classList.add('scrubbing');rail.classList.add('held');
};
grip.onpointermove=e=>{if(drag?.id===e.pointerId)jump(drag.top+(e.clientY-drag.y)*drag.scale)};
grip.onlostpointercapture=grip.onpointercancel=grip.onpointerup=e=>{if(drag?.id===e.pointerId)release()};
grip.oncontextmenu=e=>e.preventDefault();
grip.onkeydown=e=>{
  const keys={ArrowUp:-60,ArrowDown:60,PageDown:innerHeight*.9,PageUp:-innerHeight*.9,Home:-range,End:range};
  if(Object.hasOwn(keys,e.key)){e.preventDefault();jump(scrollY+keys[e.key])}
};
addEventListener('blur',release);
for(const k of ['scroll','resize','hashchange','pageshow'])addEventListener(k,refresh,{passive:true});
window.visualViewport?.addEventListener('resize',refresh);
new ResizeObserver(refresh).observe(document.body);
new MutationObserver(refresh).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
refresh();
