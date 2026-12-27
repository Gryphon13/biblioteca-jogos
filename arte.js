// O mesmo desenho serve para a prévia e para o PNG. Sem fontes ou imagens externas.
export const money=item=>(item.currency==='USD'?'US$ ':'R$ ')+(item.price/100).toFixed(2).replace('.',',');
export const shortDate=date=>date.slice(5,10).split('-').reverse().join('/');
export const deadline=iso=>new Date(iso).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).replace(',',' às').replace(':','h');
function landscape(c,h){
  const g=c.createLinearGradient(0,0,0,h);
  ['#070e27','#142258','#2256b5','#54c5df','#15327e','#08152f'].forEach((v,i)=>g.addColorStop([0,.23,.43,.58,.75,1][i],v));
  c.fillStyle=g;c.fillRect(0,0,1080,h);
  let seed=179;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<160;i++){
    const x=Math.floor(rand()*216)*5,y=Math.floor(rand()*h*.1)*5;
    c.fillStyle='rgba(216,255,255,'+(.25+rand()*.7)+')';
    c.fillRect(x,y,4,4);
    if(i%17===0){c.fillRect(x-6,y,16,4);c.fillRect(x,y-6,4,16)}
  }
  const moon=h*.40;
  const glow=c.createRadialGradient(835,moon,56,835,moon,275);
  glow.addColorStop(0,'#adfffba0');glow.addColorStop(1,'#49ecd700');
  c.fillStyle=glow;c.fillRect(480,0,600,h);
  c.fillStyle='#cbffff';
  for(let y=-96;y<=96;y+=6){
    const half=6*Math.round(Math.sqrt(96*96-y*y)/6);
    c.fillRect(834-half,moon+y,half*2,6);
  }
  for(let i=0;i<4;i++){
    const baseline=h*(.48+i*.112);
    const color=['#3681ba','#235293','#122e67','#091935'][i];
    for(let x=0;x<1080;x+=6){
      const m=Math.abs(x-700)/700;
      const height=baseline+Math.sin(x/83+i*5)*36+Math.sin(x/29+i*2)*10-100*m+rand()*10;
      c.fillStyle=color;
      const y=6*Math.floor(height/6);
      c.fillRect(x,y,6,h-y+1);
      if(i>1&&rand()<.31){
        const size=2+Math.floor(rand()*m*7);
        for(let j=0;j<5;j++)c.fillRect(x-j*size,y-(6-j)*size*2-3,size*(j*2+1),size*3);
      }
    }
  }
  const fade=c.createLinearGradient(0,0,740,0);
  fade.addColorStop(0,'#071631f0');fade.addColorStop(.64,'#071631a0');fade.addColorStop(1,'#07163100');
  c.fillStyle=fade;c.fillRect(0,0,1080,h);
  const mist=c.createLinearGradient(0,h*.74,0,h);
  mist.addColorStop(0,'#08152f00');mist.addColorStop(1,'#08152f');
  c.fillStyle=mist;c.fillRect(0,h*.74,1080,h*.26+2);
}
export function draw(canvas,data,story=false,page=0,image=null,backdrop=null){
  const h=story?1920:1350,top=story?205:0;
  canvas.width=1080;canvas.height=h;
  const c=canvas.getContext('2d');
  if(data.editorial)return editorial(c,data,h,page,image,backdrop);
  c.fillStyle='#08152f';c.fillRect(0,0,1080,h);
  if(!page){
    c.save();
    if(data.montage&&image){
      c.drawImage(image,465,top+34,688,448);
      const shadow=c.createLinearGradient(460,0,1040,0);
      shadow.addColorStop(0,'#08152f');shadow.addColorStop(.61,'rgba(8,21,47,.35)');
      c.fillStyle=shadow;c.fillRect(460,top,620,500);
      const edge=c.createLinearGradient(0,top+34,0,top+482);
      edge.addColorStop(0,'#08152f');edge.addColorStop(.32,'transparent');
      edge.addColorStop(.68,'transparent');edge.addColorStop(1,'#08152f');
      c.fillStyle=edge;c.fillRect(460,top+34,620,448);
    }else if(data.theme&&'filter' in c){
      const sky=document.createElement('canvas');
      sky.width=1080;sky.height=top+592;
      landscape(sky.getContext('2d'),top+590);
      c.filter='hue-rotate('+[0,-32,38,68][data.theme]+'deg)';
      c.drawImage(sky,0,0);
    }else landscape(c,top+590);
    c.restore();
  }
  c.translate(0,top);
  const mint='#80f4e1',ice='#b2c5e7';
  function text(str,x,y,size,width,color='#ffffff',weight=700,right=false){
    c.font=weight+' '+size+'px -apple-system, BlinkMacSystemFont, Arial, sans-serif';
    c.fillStyle=color;c.textAlign=right?'right':'left';
    c.fillText(str,x,y,width);
  }
  function wrap(str,x,y,width,size,max=2,color='#ffffff'){
    let lines;
    do{
      c.font='700 '+size+'px -apple-system, BlinkMacSystemFont, Arial, sans-serif';
      lines=[''];
      for(const word of str.split(/\s+/)){
        const line=lines.length-1,next=(lines[line]+' '+word).trim();
        if(lines[line]&&c.measureText(next).width>width)lines.push(word);
        else lines[line]=next;
      }
      if(lines.length<=max||size<=24)break;
      size-=2;
    }while(true);
    const step=size*1.1;
    lines.slice(0,max).forEach((line,i)=>text(line,x,y+size*.34+(i-(Math.min(lines.length,max)-1)/2)*step,size,width,color));
  }
  c.save();c.translate(66,62);c.scale(1.52,1.52);c.fillStyle=mint;
  c.fill(new Path2D('M1 5l22 8 8-5 13 5 3 8-9-3-8 6 8 1-5 12-11 7-9-10 10 3 5-7-12 2-9-8 16 2-18-9 16 2L1 5Z M5 4h25l-8 5z'));
  c.fillStyle='#162344';c.fill(new Path2D('m28 14 8-1-4 4z'));c.restore();
  text('Universo Gryphon',157,111,38,520);
  if(page&&image){
    const item=data.items[page-1];
    const title=item.title.replace(/^The Plucky Squire \((.*)\)$/,'$1');
    text(data.kind,1010,109,34,475,ice,600,true);
    c.drawImage(image,0,151,1080,608);
    const shade=c.createLinearGradient(0,650,0,760);
    shade.addColorStop(0,'#08152f00');shade.addColorStop(1,'#08152f');
    c.fillStyle=shade;c.fillRect(0,650,1080,110);
    text(String(page).padStart(2,'0')+' / '+String(data.items.length).padStart(2,'0')+'     '+item.platform+'   ·   '+item.shop,68,801,32,565,mint);
    if(item.audience){
      text('Metacritic   '+item.score+'/100',1012,792,32,416,ice,600,true);
      text('Público geral   '+item.audience.toFixed(1).replace('.',',')+'/10',1012,839,32,415,mint,600,true);
    }else text('Metacritic   '+item.score+'/100',1012,801,32,394,ice,600,true);
    wrap(title,66,item.audience?930:906,940,item.audience?58:67,2);
    wrap(item.line,69,1072,934,42,4,'#deebff');
    c.fillStyle='rgba(174,205,255,.28)';c.fillRect(68,1191,944,2);
    if(page===data.items.length)text('Encontra lá no Grifo',68,1175,28,495,ice,600);
    text(money(item),66,1283,68,400,mint);
    text('−'+item.discount+'%',1010,1250,40,310,'#fff',700,true);
    text(data.until?'Até '+deadline(data.until)+' · Brasília':'Consulta em '+shortDate(data.date),1010,1300,30,565,ice,500,true);
    return;
  }
  text(data.kind.toLocaleUpperCase('pt-BR'),70,207,30,625,mint);
  wrap(data.headline,66,321,647,82,3);
  text(data.subtitle,70,473,34,915,'#d5e7ff',600);
  const gap=675/data.items.length;
  data.items.forEach((item,i)=>{
    const y=523+gap*(i+.5);
    c.fillStyle='rgba(174,205,255,.22)';c.fillRect(68,y-gap/2,944,2);
    text(String(i+1).padStart(2,'0'),69,y+12,31,54,mint,600);
    const tag=item.price!=null?money(item):item.tag||'';
    const title=item.title.replace(/^The Plucky Squire \((.*)\)$/,'$1');
    wrap(title,149,y,tag?595:845,data.items.length===1?72:43,data.items.length===1?5:2);
    if(tag)text(tag,1011,y+16,46,242,mint,700,true);
  });
  c.fillStyle='rgba(174,205,255,.25)';c.fillRect(68,1198,944,2);
  text(story?'Encontra lá no Grifo':'@universo.gryphon',68,1270,32,365);
  text(data.until?'Até '+deadline(data.until)+' · Brasília':data.footer||'Seleção de '+shortDate(data.date),1012,1270,30,565,ice,500,true);
}

export const essayByline='Fábio Souza   ·   Psicanálise e cultura';
// As páginas editoriais usam a mesma composição na prévia, na exportação e no envio.
function editorial(c,data,h,page,image,backdrop){
  const colors={vinho:['#23121d','#652338','#ffc7af'],bosque:['#0a2221','#155048','#baf1c8'],azul:['#0a172c','#154877','#94daff'],ocre:['#301c15','#784225','#ffda94']};
  const [bg,tone,accent]=colors[data.palette]||colors.azul;
  const ink='#fffbf5',serif=data.kind==='Contraponto'||!!data.extraId;
  const item=data.items[page?page-1:0],story=h>1400,offset=story?218:0;
  const g=c.createLinearGradient(0,0,850,h);
  g.addColorStop(0,tone);g.addColorStop(.78,bg);
  c.fillStyle=g;c.fillRect(0,0,1080,h);
  c.save();c.translate(0,offset);
  function font(size,bold,classic=false){
    c.font=(bold?'700 ':'400 ')+size+'px '+(classic?'Georgia, serif':'-apple-system, BlinkMacSystemFont, Arial, sans-serif');
  }
  function label(t,x,y,max,size,color=ink,align='left'){
    font(size,true);c.fillStyle=color;c.textAlign=align;c.fillText(t,x,y,max);
  }
  function paragraph(t,y,maxHeight,size,bold,classic,color=ink,balance=false){
    let lines;
    do{
      font(size,bold,classic);lines=[''];
      for(const word of t.trim().split(data.extraId?/([^\S\n]+|\n)/:/\s+/)){
        if(data.extraId&&word==='\n'){lines.push('');continue}
        if(!word.trim())continue;
        const i=lines.length-1,next=(lines[i]+' '+word).trim();
        if(lines[i]&&c.measureText(next).width>932)lines.push(word);
        else lines[i]=next;
      }
      if(lines.length*size*1.17<=maxHeight||size<=22){
        if(balance){
          for(let i=lines.length-1;i>0;i--){
            const words=lines[i-1].split(' ');
            while(words.length>1){
              const next=words.at(-1)+' '+lines[i];
              if(c.measureText(next).width>=c.measureText(lines[i-1]).width)break;
              words.pop();lines[i-1]=words.join(' ');lines[i]=next;
            }
          }
        }
        if(data.extraId&&lines.length>1&&lines.at(-1).length<10){
          const previous=lines.at(-2).split(' ');
          const joined=previous.slice(-2).join(' ')+' '+lines.at(-1);
          if(previous.length>=4&&c.measureText(joined).width<=932){
            lines[lines.length-2]=previous.slice(0,-2).join(' ');lines[lines.length-1]=joined;
          }
        }
        break;
      }
      size-=2;
    }while(true);
    c.fillStyle=color;c.textAlign='left';
    lines.forEach((line,i)=>c.fillText(line,72,y+size*(.88+i*1.17),932));
    return y+size*1.17*lines.length;
  }
  c.save();c.translate(69,53);c.scale(1.42,1.42);c.fillStyle=accent;
  c.fill(new Path2D('M1 5l22 8 8-5 13 5 3 8-9-3-8 6 8 1-5 12-11 7-9-10 10 3 5-7-12 2-9-8 16 2-18-9 16 2L1 5Z M5 4h25l-8 5z'));c.restore();
  label('Universo Gryphon',155,100,450,36);
  label(data.kind.toLocaleUpperCase('pt-BR'),1008,99,435,30,accent,'right');
  if(data.extraId){
    // Mantém as margens da Central e reserva mais altura para a leitura dos trechos.
    const last=page===data.items.length,wide=page&&!last;
    if(image){
      const height=wide?265:last?345:615,width=936;
      const ratio=Math.max(width/image.naturalWidth,height/image.naturalHeight);
      const w=ratio*image.naturalWidth,b=ratio*image.naturalHeight;
      c.save();c.beginPath();c.roundRect(72,154,width,height,16);c.clip();
      c.drawImage(image,540-w/2,154+(height-b)*(wide?(item.focusY??.55):.5),w,b);c.restore();
    }
    const start=!image?250:wide?488:last?566:845;
    label(page?item.tag:data.subtitle,72,start,765,34,accent);
    if(page)label(String(page+1).padStart(2,'0')+' / '+String(data.items.length+1).padStart(2,'0'),1008,start,156,32,accent,'right');
    const y=paragraph(page?item.title:data.headline,start+24,page?152:298,page?65:94,true,true);
    if(page){
      c.fillStyle=accent;c.fillRect(72,y+26,90,5);
      paragraph(item.line,y+55,1188-y-55,54,false,true);
    }
    c.fillStyle=accent;c.globalAlpha=.5;c.fillRect(72,1210,936,2);c.globalAlpha=1;
    label('@universo.gryphon',72,1280,420,32);
    label(story||last?'universogryphon.com.br':page?'Continue lendo   →':'Deslize para ler   →',1008,1280,492,32,accent,'right');
    c.restore();return;
  }
  // Retrospectiva. Cada barra é proporcional à nota daquele jogo, na ordem do carrossel.
  if(data.ranking&&!image){
    const scores=data.items.map(i=>i.score);
    const best=data.ranking==='best',gold=best?'#ffda83':'#ffac98';
    const icon=best?['0011111111100','1111111111111','1011111111101','1011111111101','0111111111110','0001111111000','0000111110000','0000001000000','0000001000000','0000111110000','0001111111000']:
      ['0011100011100','0111110111110','1111111011111','1111110111111','1111101111111','0111110111110','0011111011100','0001110111000','0000110110000','0000010100000','0000001000000'];
    const drawIcon=(x,y,s)=>icon.forEach((row,i)=>[...row].forEach((v,j)=>{
      if(v==='1'){c.fillStyle=i<4?gold:accent;c.fillRect(x+j*s,y+i*s,s+.5,s+.5)}
    }));
    c.fillStyle=accent;c.globalAlpha=.48;c.fillRect(72,146,936,2);c.globalAlpha=1;
    if(!page){
      drawIcon(708,219,22);
      label('10',58,502,590,380,ink);
      paragraph(story&&data.storyHeadline||data.headline,555,298,100,true,false);
      label(story&&data.storySubtitle||data.subtitle,72,924,934,38,accent);
      scores.forEach((score,i)=>{
        const height=score*1.55;
        c.fillStyle=i===scores.length-1?gold:accent;c.globalAlpha=.4+.06*i;
        c.fillRect(72+i*95,1155-height,80,height);
      });
      c.globalAlpha=1;
    }else{
      label(String(page<=scores.length?scores.length+1-page:page).padStart(2,'0'),60,479,520,310);
      drawIcon(860,222,11);
      label(item.score+' / 100',1008,475,405,78,gold,'right');
      c.fillStyle=bg;c.fillRect(72,546,936,15);
      c.fillStyle=gold;c.fillRect(72,546,9.36*item.score,15);
      label(item.tag,72,651,936,38,accent);
      const end=paragraph(item.title,709,209,82,true,false);
      paragraph(item.line,end+38,1160-end-38,47,false,false);
    }
    c.fillStyle=accent;c.globalAlpha=.48;c.fillRect(72,1210,936,2);c.globalAlpha=1;
    label('@universo.gryphon',72,1280,425,33);
    label(story||page===scores.length?'E na sua lista?':page?'Próximo jogo   →':'Deslize para ver   →',1008,1280,484,33,accent,'right');
    c.restore();return;
  }
  if(image){
    const w=936,box=page?530:610,iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height;
    const scale=iw/ih<1.26||(!page&&data.fitCover)?Math.min(w/iw,box/ih):Math.max(w/iw,box/ih);
    c.save();c.beginPath();c.roundRect(72,154,w,box,26);c.clip();c.fillStyle=bg;c.fillRect(72,154,w,box);
    c.drawImage(image,540-scale*iw/2,154+(box-scale*ih)/2,scale*iw,scale*ih);c.restore();
  }else if(data.photoEssay){
    if(backdrop){
      const w=backdrop.naturalWidth||backdrop.width,b=backdrop.naturalHeight||backdrop.height;
      const scale=Math.max(1080/w,345/b);
      c.save();c.beginPath();c.rect(0,152,1080,345);c.clip();
      c.globalAlpha=.68;c.drawImage(backdrop,540-w*scale/2,325-b*scale/2,w*scale,b*scale);c.restore();
    }
    c.fillStyle=accent;c.fillRect(72,497,110,6);
  }else{
    c.save();c.translate(75,180);c.strokeStyle=accent;c.lineWidth=4;
    if(item.scene==='tipo:musica'){
      for(let i=0;i<78;i++){
        const y=18+92*Math.pow(Math.sin(i*.28),2)*Math.abs(Math.cos(i*.71));
        c.beginPath();c.moveTo(i*12,130-y);c.lineTo(i*12,130+y);c.stroke();
      }
    }else{
      for(let i=0;i<12;i++){
        c.globalAlpha=1-i*.068;c.strokeRect(i*20,i*12,174+i*25,215-i*10);
      }
    }
    c.restore();
  }
  const start=image?(page?744:832):data.photoEssay?580:505;
  const essayCover=data.kind==='Contraponto'&&!page;
  // As capas antigas já usavam a assinatura no campo do subtítulo.
  const subtitle=essayCover&&((story&&data.storySubtitle)||data.subtitle)?.trim();
  const hasSubtitle=subtitle&&subtitle.replace(/\s+/g,' ')!==essayByline.replace(/\s+/g,' ');
  label(page?item.tag||data.kind:essayCover?essayByline:(story&&data.storySubtitle)||data.subtitle,72,start,930,32,accent);
  const y=paragraph(page?item.title:(story&&data.storyHeadline)||data.headline,start+28,page?(image?162:270):hasSubtitle?180:296,page?65:92,true,serif);
  if(hasSubtitle)paragraph(subtitle,y+18,1186-y-18,46,false,true,accent,true);
  const signature=data.kind==='Contraponto'&&!story&&page>0&&page===data.items.length;
  if(page)paragraph(item.line,y+20,(signature?1098:1186)-y-20,image?44:55,false,serif);
  if(signature){
    label('Fábio Souza · Psicólogo',72,1166,524,36);
    label('@fabiosouza.psi',1008,1166,390,36,accent,'right');
  }
  c.fillStyle=accent;c.globalAlpha=.48;c.fillRect(72,1210,936,2);c.globalAlpha=1;
  label('@universo.gryphon',72,1281,400,32);
  label(story||page===data.items.length?data.signoff||'Encontra lá no Grifo':page?(page+1)+' / '+(data.items.length+1)+'    →':'Deslize para ler   →',1008,1281,490,31,accent,'right');
  c.restore();
}
