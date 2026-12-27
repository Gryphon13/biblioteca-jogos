import {draw} from './arte.js?v=ios146';
export const entries=c=>c.items.filter(x=>!x.question);
export function orderFor(n,best,seed=0){
  if(n===10&&!seed)return best?[3,6,0,7,2,8,1,9,4,5]:[6,9,4,5,1,2,7,0,3,8];
  const a=Array.from({length:n},(_,i)=>i);
  let s=seed||128;
  for(let i=n-1;i;i--){
    s=(Math.imul(s,1664525)+1013904223)>>>0;
    const j=s%(i+1);
    [a[i],a[j]]=[a[j],a[i]];
  }
  if(n>2&&[1,-1].some(d=>a.slice(1).every((v,i)=>v-a[i]===d)))[a[0],a[1]]=[a[1],a[0]];
  return a;
}
export function rank(c,i){
  const list=entries(c),row=list[i];
  let pos=c.ascending?i+1:list.length-i;
  if(c.ties&&row.score!=null&&row.score!==''){
    list.forEach((x,j)=>{if(x.score===row.score)pos=Math.min(pos,c.ascending?j+1:list.length-j)});
  }
  return pos;
}
export function checkRank(c){
  if(!c.rankingVersion)return '';
  const rows=entries(c);
  if(rows.length<2||c.items.length>19)return 'Use de 2 a 19 itens. A pergunta final ocupa uma página.';
  if(!c.headline.trim()||!c.caption.trim()||c.items.some(x=>!x.title?.trim()||!x.line?.trim()))return 'Complete título, legenda e textos de todas as páginas.';
  if(c.layout==='custom'&&!c.coverPhoto)return 'Escolha a imagem da abertura.';
  const missing=rows.flatMap((x,i)=>!x.scene||x.scene.startsWith('tipo:')?[i+2]:[]);
  if(missing.length)return missing.length===1?'Falta a foto do cartão '+missing[0]+'.':'Faltam as fotos dos cartões '+missing.join(', ')+'.';
  if(new Set(rows.map(x=>x.title.trim().toLowerCase())).size!==rows.length)return 'Confira os títulos repetidos.';
  if(new Set(rows.map(x=>x.scene)).size!==rows.length)return 'Confira as fotos repetidas.';
  if(rows.some(x=>x.score!=null&&x.score!==''&&(!Number.isFinite(+x.score)||x.score<0||x.score>Number(c.scale||100))))return 'Confira as notas e a escala.';
  if(new Blob([JSON.stringify(c)]).size>2195000)return 'As fotos ultrapassam o espaço disponível. Use imagens menores.';
  return '';
}
export function rankingLabel(data){
 // Conservar a arte das edições anteriores à capa por categoria.
 return data.kicker?.trim()||(data.categoryCover?data.kind?.trim().toLocaleUpperCase('pt-BR')||'RANKING':'RETROSPECTIVA');
}
function opening(canvas,data,pics,story,custom){
 const best=data.ranking!=='worst',items=entries(data),n=items.length;
 const order=orderFor(n,best,data.seed);
 const colors={azul:['#1a4e7f','#0b1c38','#070e21','#9edaff'],vinho:['#812d45','#2e1221','#180d1b','#ffb4be'],bosque:['#155048','#0d372f','#091b19','#baf1c8'],ocre:['#784225','#301c15','#180e0b','#ffda94']};
 const [top,mid,end,light]=colors[data.palette]||colors.azul;
 const h=story?1920:1350;
 canvas.width=1080;canvas.height=h;
 const c=canvas.getContext('2d');
 const bright=best?'#ffdc88':'#ffaf93',ink='#fffaf5';
 const g=c.createLinearGradient(0,0,720,h);
 g.addColorStop(0,top);g.addColorStop(.64,mid);g.addColorStop(1,end);
 c.fillStyle=g;c.fillRect(0,0,1080,h);
 function letter(v,x,y,size,weight,color=ink,tracking=0,align='left'){
   c.textAlign=align;c.fillStyle=color;c.letterSpacing=tracking+'px';c.font=weight+' '+size+'px -apple-system,BlinkMacSystemFont,Arial,sans-serif';
   c.fillText(v,x,y,y===98?470:960);return c.measureText(v).width
 }
 c.save();if(story)c.translate(0,236);
 c.fillStyle=light;c.save();c.translate(62,53);c.scale(1.44,1.44);
 c.fill(new Path2D('M1 5l22 8 8-5 13 5 3 8-9-3-8 6 8 1-5 12-11 7-9-10 10 3 5-7-12 2-9-8 16 2-18-9 16 2L1 5Z M5 4h25l-8 5z'));c.restore();
 letter('Universo Gryphon',144,100,37,740,ink,-1.3);
 letter(rankingLabel(data),1016,98,24,750,light,3.8,'right');
 const sy=story?50:0;
 c.save();c.translate(540,456+sy);c.rotate(-.065);

 const single=data.layout==='custom'||data.layout==='single',stack=data.layout==='stack';
 const cols=single?1:Math.min(n,n<=4?n:n<=10?Math.ceil(n/2):Math.ceil(n/3));
 const rows=single?1:Math.ceil(n/cols);
 const dx=990/cols,dy=510/rows,w=dx-14,hc=dy-14;
 for(let j=0;j<(single?1:n);j++){
   const len=Math.min(cols,n-Math.floor(j/cols)*cols);
   const x=(j%cols-(len-1)/2)*dx-w/2,y=(Math.floor(j/cols)-(rows-1)/2)*dy-hc/2;
   const id=single?Math.min(n-1,data.single||0):order[j],im=data.layout==='custom'?custom:pics[id];
   if(!im)continue;
   const iw=im.naturalWidth||im.width,ih=im.naturalHeight||im.height;
   const frame=data.layout==='custom'?data:items[id];
   const scale=Math.max(w/iw,hc/ih)*(frame.zoom||1);
   const focus=frame.x??.5;
   c.save();
   if(stack){c.translate(x+w/2,y+hc/2);c.rotate((j%2?.11:-.1));c.scale(1.09,1.07);c.translate(-x-w/2,-y-hc/2)}
   c.save();c.beginPath();c.roundRect(x,y,w,hc,11);c.shadowColor='#0009';c.shadowBlur=22;c.shadowOffsetY=9;c.fillStyle='#111';c.fill();c.restore();
   c.save();c.clip();if(frame.bleed&&!single&&n===10&&!frame.zoom){
 const k=scale*(best?.79:.8),dx=x-(iw*k-w)*focus;
 c.drawImage(im,dx,y,iw*k,ih*k);
 c.save();c.translate(0,2*(y+ih*k));c.scale(1,-1);c.drawImage(im,dx,y,iw*k,ih*k);c.restore();
 const end=c.createLinearGradient(0,y+ih*k-8,0,y+ih*k+14);end.addColorStop(0,'#13203900');end.addColorStop(1,best?'#162236':'#49376e');c.fillStyle=end;c.fillRect(x,y+ih*k-8,w,hc);
 }else c.drawImage(im,x-(iw*scale-w)*focus,y-(ih*scale-hc)*(frame.y??.5),iw*scale,ih*scale);c.restore();
   c.lineWidth=1.3;c.strokeStyle='#ffffff55';c.stroke();c.restore();
 }
 c.restore();
 c.translate(0,sy*1.65);

 const title=(story&&data.storyHeadline||data.headline).trim();
 const parts=title.match(/^(Os \d+ )(melhores|piores) (.+)$/i);
 if(parts){
   const size=best?126:141;
   const x=59+letter(parts[1],59,899,size,850,ink,-6);
   c.fillStyle=light;c.fillText(parts[2],x,899,1016-x);
   letter(parts[3],59,1029,132,850,ink,-6);
 }else{
   const words=title.split(' ');let i=1;
   while(i<words.length&&words.slice(0,i).join(' ').length<title.length*.45)i++;
   letter(words.slice(0,i).join(' '),59,899,118,850,ink,-4);
   letter(words.slice(i).join(' '),59,1029,117,850,light,-4);
 }
 letter(story&&data.storySubtitle||data.subtitle||'',66,1127,37,510,light,-.75);
 c.fillStyle=light;c.globalAlpha=.42;c.fillRect(66,1202,948,2);c.globalAlpha=1;
 letter('@universo.gryphon',66,1279,31,650,ink,-.4);
 letter(story?'Veja a lista no feed': 'Deslize para ver   →',1014,1279,32,700,bright,-.4,'right');
 c.restore();
}


function tile(im,best,pos,podium){
 const dark=best?'#06142a':'#210c19',accent=podium&&pos<=3?['','#ffda83','#dae8f8','#dda27b'][pos]:best?'#ffda83':'#ffac98';
  const t=document.createElement('canvas');t.width=936;t.height=610;
  const g=t.getContext('2d'),iw=im.naturalWidth,ih=im.naturalHeight;
  g.fillStyle=dark;g.fillRect(0,0,936,610);
  const scale=Math.max(1100/iw,780/ih),wide=iw/ih>1.4,portrait=iw/ih<.9;
  g.save();g.filter='blur(26px)';g.globalAlpha=.64;g.drawImage(im,468-iw*scale/2,305-ih*scale/2,iw*scale,ih*scale);g.restore();
  const bg=g.createLinearGradient(0,0,936,0);
  bg.addColorStop(0,dark+'f2');bg.addColorStop(.31,dark+'b0');bg.addColorStop(.82,dark+'03');
  g.fillStyle=bg;g.fillRect(0,0,936,610);
  const center=wide?137:portrait?228:196;
  const fit=Math.min((wide?642:522)/iw,484/ih),w=iw*fit,h=ih*fit;
  const x=(wide?585:portrait?654:639)-w/2,y=305-h/2;
  g.save();g.shadowBlur=34;g.shadowOffsetY=13;g.shadowColor='#000b';
  g.fillStyle='#0b101b';g.beginPath();g.roundRect(x,y,w,h,12);g.fill();g.restore();
  g.save();g.clip();g.drawImage(im,x,y,w,h);g.restore();
  g.strokeStyle='#ffffff5e';g.lineWidth=1.5;g.stroke();
  const shape=best?['0011111111100','1111111111111','1011111111101','1011111111101','0111111111110','0001111111000','0000111110000','0000001000000','0000001000000','0000111110000','0001111111000']:
   ['0011100011100','0111110111110','1111111011111','1111110111111','1111101111111','0111110111110','0011111011100','0001110111000','0000110110000','0000010100000','0000001000000'];
  const step=wide?6:7;
  shape.forEach((r,j)=>[...r].forEach((v,b)=>{if(v==='1'){g.fillStyle=j<4?accent:best?'#82c5ff':'#ec8297';g.fillRect(Math.round(center-6.5*step)+step*b,139+j*step,step,step)}}));
  const size=wide?164:portrait?246:221;
  g.fillStyle='#fffaf3';g.textAlign='center';g.font='900 '+size+'px -apple-system,BlinkMacSystemFont,Arial,sans-serif';
  g.letterSpacing='-8px';g.fillText(String(pos).padStart(2,'0'),center-4,343+size*.35,center*1.66);
  g.fillStyle=accent;g.fillRect(center-48,484,96,5);
  return t;
}
// A primeira foto ganha a coluna da esquerda. As demais ocupam o espaço restante.
function mosaic(pics){
 const photos=[...new Set(pics.filter(Boolean))].slice(0,5);
 if(photos.length<2)return photos[0];
 const grid=document.createElement('canvas');
 grid.width=936;grid.height=610;
 const ctx=grid.getContext('2d');
 ctx.fillStyle='#091620';ctx.fillRect(0,0,936,610);
 const columns=photos.length>3?2:1,rows=Math.ceil((photos.length-1)/columns);
 const left=photos.length===2?468:414;
 photos.forEach((img,i)=>{
   const row=Math.floor((i-1)/columns);
   const count=Math.min(columns,photos.length-1-row*columns);
   const width=i?(936-left)/count:left,height=i?610/rows:610;
   const x=i?left+((i-1)%columns)*width:0,y=i?row*height:0;
   const w=img.naturalWidth||img.width,h=img.naturalHeight||img.height;
   const scale=(w<h?Math.min:Math.max)((width-6)/w,(height-6)/h);
   ctx.save();ctx.beginPath();ctx.rect(x+3,y+3,width-6,height-6);ctx.clip();
   ctx.drawImage(img,x+(width-w*scale)/2,y+(height-h*scale)/2,w*scale,h*scale);ctx.restore();
 });
 return grid;
}
export function paint(canvas,c,story,n,pics,custom){
 const img=pics[n-1];
 if(!n&&c.albumCover)return draw(canvas,c,story,0,custom);
 if(!n&&c.montage)return draw(canvas,c,story,0,mosaic(pics));
 if(c.photoEssay&&!c.rankingVersion&&!img&&n)return draw(canvas,c,story,n,null,pics.find(Boolean));
 if(!c.rankingVersion)return draw(canvas,c,story,n,c.extraId&&!n?pics.extraCover:pics[Math.max(0,n-1)]);
 if(!n)return opening(canvas,c,pics,story,custom);
 const item=c.items[n-1],data={...c,ranking:null};
 if(item.question||!img)return draw(canvas,data,false,n);
 const score=item.score==null||item.score===''?'':item.score+'/'+(c.scale||100);
 data.items=c.items.map(x=>x===item?{...x,tag:[score,c.scoreKind,x.tag,x.award].filter(Boolean).join('   ·   ')}:x);
 return draw(canvas,data,false,n,tile(img,c.ranking!=='worst',rank(c,n-1),c.podium));
}
