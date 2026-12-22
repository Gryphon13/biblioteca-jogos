// Só agrupa uma série quando há pelo menos dois números distintos da mesma edição.
function volume(title){
  const box=title.trim().match(/^(.+?)\s+[-–—]\s+box\s+(\d{1,3})(?::\s+.+)?$/iu);
  if(box)return {name:box[1],number:Number(box[2]),box:true};
  const match=title.trim().match(/^(.+?)[\s,–—-]+(?:vol(?:ume)?\.?|v\.|livro)\s*(\d{1,3}|um|dois|três)(?:\s*\+.*|\s*\(omnibus\)|:\s*edição absoluta)?$/iu)
    ||title.match(/^(Akira|Black Hammer)\s+(\d{1,3})(?:\s*[:.+].*)?$/i);
  if(!match)return;
  return {name:match[1],number:Number(match[2])||({'um':1,'dois':2,'três':3})[match[2].toLowerCase()]};
}
export function shelves(works){
  const series=new Map(),out=[];
  for(const work of works){
    const info=volume(work.title);
    if(!info){out.push({work});continue}
    const key=(info.box?'box ':'')+(work.kind+' '+info.name).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
    if(!series.has(key)){
      const group={key,name:info.name,unit:info.box?'boxes':'volumes',volumes:[]};
      series.set(key,group);out.push(group);
    }
    series.get(key).volumes.push({work,number:info.number});
  }
  return out.flatMap(g=>{
    if(!g.volumes)return [g];
    if(new Set(g.volumes.map(v=>v.number)).size<2)return g.volumes;
    g.volumes.sort((a,b)=>a.number-b.number);
    g.name=volume(g.volumes[0].work.title).name;
    return [g];
  });
}
export function ranges(volumes){
  const runs=[];
  for(const {number:n} of volumes){
    const last=runs.at(-1);
    if(!last||n>last[1]+1)runs.push([n,n]);
    else last[1]=n;
  }
  return runs.map(([a,b])=>a===b?a:a+'–'+b).join(', ');
}

const timing={duration:400,easing:'cubic-bezier(.3,.05,.2,1)'};
const motion=el=>el.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches;

// Deslocamento curto mesmo quando dois itens estavam a muitas telas de distância.
export function rearrange(root,update,selector='.mk-entry,.ug-pick-row'){
  if(!motion(root))return update();
  const visible=()=>Array.from(root.querySelectorAll(selector)).map(el=>[el,el.getBoundingClientRect()])
    .filter(([,r])=>r.bottom>0&&r.top<innerHeight);
  const key=el=>el.dataset.motionId||el.dataset.series||el.querySelector('[data-work]')?.dataset.work||el.querySelector('a[href]')?.href;
  const old=new Map(visible().map(([el,r])=>[key(el),r]));
  update();
  for(const [el,r] of visible()){
    const prev=old.get(key(el));
    const limit=n=>Math.max(-36,Math.min(36,n));
    const x=prev?limit(prev.left-r.left):0,y=prev?limit(prev.top-r.top):20;
    if(!x&&!y)continue;
    el.animate([{transform:'translate('+x+'px,'+y+'px)',opacity:prev?.top===r.top?1:.4},
      {transform:'none',opacity:1}],timing);
  }
}

const active=new WeakMap();
export function toggleVolumes(panel,expand){
  const previous=active.get(panel);
  if(previous&&motion(panel)){
    previous.reverse();
    panel.inert=!expand;
    return;
  }
  previous?.cancel();
  active.delete(panel);
  panel.inert=!expand;
  if(!motion(panel)){panel.hidden=!expand;return}
  panel.hidden=false;
  // A lista acompanha a abertura. Volumes fora da tela não aceleram o movimento.
  const height=Math.min(panel.scrollHeight,Math.max(innerHeight,innerHeight-panel.getBoundingClientRect().top));
  const frames=[
    {maxHeight:'0px',opacity:.4,transform:'translateY(-20px)'},
    {maxHeight:height+'px',opacity:1,transform:'none'}
  ];
  const animation=panel.animate(expand?frames:frames.reverse(),{...timing,fill:'both'});
  active.set(panel,animation);
  animation.onfinish=()=>{
    if(active.get(panel)!==animation)return;
    panel.hidden=panel.inert;
    animation.cancel();
    active.delete(panel);
  };
}
