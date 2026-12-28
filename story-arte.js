// A Central usa exatamente o mesmo desenho na prévia e no JPEG do e-mail.
const vinho=['#652338','#23121d','#ffc7af'];
const palettes=new Map([
  ['Na vitrola',vinho],['Vale o play?',vinho],
  ['Jogos à mesa',['#155048','#0a2221','#baf1c8']],
  ['Da minha estante',['#784225','#301c15','#ffda94']],
  ['Fim de semana',['#154877','#0a172c','#94daff']]
]);
const sans='-apple-system, BlinkMacSystemFont, Arial, sans-serif';
const ink='#fffbf5',margin=72,width=936;
const tidy=value=>String(value??'').trim().replace(/\s+/gu,' ');
const clamp=(n,min,max)=>Math.max(min,Math.min(max,Number(n)||0));

function header(c,board,bg,accent){
  c.save();
  c.translate(69,248);
  c.scale(1.42,1.42);
  c.fillStyle=accent;
  c.fill(new Path2D('M1 5l22 8 8-5 13 5 3 8-9-3-8 6 8 1-5 12-11 7-9-10 10 3 5-7-12 2-9-8 16 2-18-9 16 2L1 5Z M5 4h25l-8 5z'));
  c.fillStyle=bg;
  c.fill(new Path2D('m28 14 8-1-4 4z'));
  c.restore();
  c.fillStyle=ink;
  c.font='700 36px '+sans;
  c.fillText('Universo Gryphon',155,296,405);
  c.save();
  c.font='700 29px '+sans;
  c.fillStyle=accent;
  c.textAlign='right';
  c.letterSpacing='3px';
  c.fillText(board.toLocaleUpperCase('pt-BR'),1008,295,419);
  c.restore();
}

function picture(c,item,image,top,height,accent){
  const iw=image?.naturalWidth||image?.width,ih=image?.naturalHeight||image?.height;
  if(!iw||!ih)return;
  c.save();
  c.imageSmoothingQuality='high';
  if(item.photo){
    // O recorte nunca extrapola os limites da foto, inclusive nos extremos dos controles.
    const scale=Math.max(width/iw,height/ih)*clamp(item.zoom,1,3);
    const w=width/scale,h=height/scale;
    const offset=(space,value)=>Math.max(0,space)*(1+clamp(value,-100,100)/100)/2;
    c.beginPath();
    c.roundRect(margin,top,width,height,26);
    c.clip();
    c.drawImage(image,offset(iw-w,item.x),offset(ih-h,item.y),w,h,margin,top,width,height);
  }else{
    // As capas são reproduzidas por inteiro, inclusive lombadas e cantos.
    const scale=Math.min(width/iw,height/ih);
    const w=iw*scale,h=ih*scale,x=(1080-w)/2,y=top+(height-h)/2;
    if(item.board==='Na vitrola'){
      c.save();
      c.strokeStyle=accent+'30';
      c.lineWidth=1.6;
      for(let r=w/2+12;r<=560;r+=11){
        for(const start of [0,Math.PI]){
          c.beginPath();
          c.arc(540,top+height/2,r,start-.52,start+.52);
          c.stroke();
        }
      }
      c.restore();
    }
    c.shadowBlur=40;c.shadowOffsetY=18;c.shadowColor='#05030999';
    c.drawImage(image,x,y,w,h);
    c.shadowColor='transparent';
    c.strokeStyle='#fffbf533';c.lineWidth=2;
    c.strokeRect(x,y,w,h);
  }
  c.restore();
}

// Só quebrar dentro de uma palavra se ela não couber nem em uma linha só.
// Respeitar acentos combinados e sequências de emojis.
function wrap(c,text,max){
  const lines=[''];
  let split=false;
  for(const word of text.split(' ')){
    const i=lines.length-1,next=lines[i]?lines[i]+' '+word:word;
    if(c.measureText(next).width<=max){lines[i]=next;continue}
    if(lines[i])lines.push('');
    if(c.measureText(word).width<=max){lines[lines.length-1]=word;continue}
    split=true;
    const letters=Intl.Segmenter?
      Array.from(new Intl.Segmenter('pt-BR').segment(word),p=>p.segment):Array.from(word);
    for(const letter of letters){
      const j=lines.length-1;
      if(lines[j]&&c.measureText(lines[j]+letter).width>max)lines.push(letter);
      else lines[j]+=letter;
    }
  }
  if(split)return lines;
  // Equilibrar linhas sem unir os parágrafos escolhidos pelo autor.
  for(let i=lines.length-1;i>0;i--){
    const before=lines[i-1].split(' ');
    while(before.length>1){
      const next=before.at(-1)+' '+lines[i];
      if(c.measureText(next).width>=c.measureText(lines[i-1]).width)break;
      before.pop();lines[i-1]=before.join(' ');lines[i]=next;
    }
  }
  return lines;
}

// Medir o bloco inteiro antes de distribuir o espaço entre a foto e o texto.
function layout(c,item,accent,scale){
  const blocks=[];
  function add(value,size,min,weight,color,gap,personal=false){
    const text=tidy(value);
    if(!text)return;
    const px=Math.max(min,Math.round(size*scale)),lineHeight=Math.ceil(px*(personal?1.17:1.09));
    const font=weight+' '+px+'px '+(personal?'Georgia, serif':sans);
    c.font=font;
    const max=personal?width-31:width;
    const paragraphs=personal?value.trim().split(/\r?\n/).map(tidy).filter(Boolean):[text];
    const lines=paragraphs.flatMap(p=>wrap(c,p,max));
    const space=blocks.length?Math.ceil(gap*scale):0;
    blocks.push({font,lines,max,lineHeight,space,px,color,personal,height:space+lineHeight*lines.length});
  }
  add(item.author,42,33,700,accent,0);
  add(item.title,88,38,700,ink,11);
  add(item.meta,36,32,500,'#fffbf5db',17);
  add(item.note,44,36,400,ink,31,true);
  return {blocks,height:blocks.reduce((total,b)=>total+b.height,0)};
}

export function drawStory(canvas,item,image){
  canvas.width=1080;canvas.height=1920;
  const c=canvas.getContext('2d'),board=tidy(item.board)||'Acervo';
  const [tone,bg,accent]=palettes.get(board)||palettes.get('Fim de semana');
  const gradient=c.createLinearGradient(0,0,850,1920);
  gradient.addColorStop(0,tone);gradient.addColorStop(.83,bg);
  c.fillStyle=gradient;c.fillRect(0,0,1080,1920);
  header(c,board,bg,accent);
  const call=tidy(item.call);
  let top=354;
  if(call){
    c.fillStyle=accent;c.fillRect(margin,379,65,6);
    c.fillStyle=ink;
    let px=52,lines;
    do{
      c.font='700 '+px+'px '+sans;
      lines=wrap(c,call,845);
      if(lines.length===1||px<=40&&lines.length<=2||px<=30)break;
      px-=2;
    }while(true);
    lines.forEach((line,n)=>c.fillText(line,163,399+n*(px+4),845));
    top=448+(lines.length-1)*(px+4);
  }
  let body;
  for(let i=20;i>=7;i--){
    body=layout(c,item,accent,i/20);
    if(body.height<=540)break;
  }
  // Os controles do Instagram ficam fora desta faixa. Toda a obra e a nota
  // cabem nela, mesmo quando é preciso reduzir a foto ou a tipografia.
  const bodyHeight=Math.min(body.height,660),bottom=1498;
  const photoHeight=bottom-top-bodyHeight-(body.height?47:0);
  picture(c,item,image,top,photoHeight,accent);
  c.save();
  c.translate(margin,bottom-bodyHeight);
  if(body.height>bodyHeight)c.scale(1,bodyHeight/body.height);
  for(const b of body.blocks){
    c.translate(0,b.space);
    if(b.personal){
      c.fillStyle=accent;c.fillRect(0,3,5,b.lineHeight*b.lines.length-5);
    }
    c.font=b.font;c.fillStyle=b.color;
    for(const line of b.lines){
      c.fillText(line,b.personal?31:0,b.px*.85,b.max);
      c.translate(0,b.lineHeight);
    }
  }
  c.restore();
  c.fillStyle=accent+'77';c.fillRect(margin,1545,width,2);
  c.font='700 33px '+sans;c.fillStyle=ink;
  c.fillText('@universo.gryphon',margin,1610,width);
}
