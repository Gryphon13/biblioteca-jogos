// Só agrupa uma série quando há pelo menos dois números distintos da mesma edição.
function volume(title){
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
    const key=(work.kind+' '+info.name).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
    if(!series.has(key)){
      const group={key,name:info.name,volumes:[]};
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

// Deslocamento curto mesmo quando dois itens estavam a muitas telas de distância.
export function rearrange(root,update){
  if(!root.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return update();
  const visible=()=>Array.from(root.children).filter(el=>!el.hidden).map(el=>[el,el.getBoundingClientRect()])
    .filter(([,r])=>r.bottom>0&&r.top<innerHeight);
  const key=el=>el.dataset.series||el.querySelector('[data-work]')?.dataset.work;
  const old=new Map(visible().map(([el,r])=>[key(el),r]));
  update();
  for(const [el,r] of visible()){
    const prev=old.get(key(el));
    const limit=n=>Math.max(-24,Math.min(24,n));
    const x=prev?limit(prev.left-r.left):0,y=prev?limit(prev.top-r.top):10;
    el.animate([{transform:'translate('+x+'px,'+y+'px)',opacity:prev?.top===r.top?1:.4},
      {transform:'none',opacity:1}],{duration:225,easing:'cubic-bezier(.22,.68,.25,1)'});
  }
}
