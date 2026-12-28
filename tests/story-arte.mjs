import assert from 'node:assert/strict';
import {drawStory} from '../story-arte.js';

globalThis.Path2D=class {};
function render(item,iw,ih){
  const photo={naturalWidth:iw,naturalHeight:ih};
  const state=[],labels=[],draws=[];
  let top=0,k=1;
  const context=new Proxy({
    createLinearGradient:()=>({addColorStop(){}}),
    save(){state.push([top,k])},
    restore(){[top,k]=state.pop()},
    translate(x,y){top+=y*k},
    scale(x,y){k*=y},
    measureText(value){return {width:value.length*parseFloat(this.font.split(' ')[1])*.6}},
    fillText(value,x,y){labels.push({value,y:top+y*k})},
    drawImage(source,...args){assert.equal(source,photo);draws.push(args)}
  },{get:(obj,key)=>obj[key]??(()=>{})});
  const canvas={getContext:()=>context};
  drawStory(canvas,item,photo);
  assert.deepEqual([canvas.width,canvas.height],[1080,1920]);
  assert.equal(draws.length,1);
  assert.equal(state.length,0);
  const text=labels.map(l=>l.value).join(' ');
  for(const field of ['title','author','call','meta','note']){
    if(item[field])assert(text.includes(item[field].replaceAll('\n',' ')));
  }
  assert(text.includes('@universo.gryphon'));
  assert(!text.includes('https://')&&!text.includes('Legenda reservada'));
  const [x,y,w,h]=draws[0].slice(-4);
  assert(x>=71.99&&x+w<=1008.01&&y>=340&&y+h<=1500);
  assert(labels.every(l=>l.y>=250&&l.y<=1620&&(l.y<y||l.y>y+h)));
  if(item.note==='Um\nDois')assert(['Um','Dois'].every(value=>labels.some(l=>l.value===value)));
  return draws[0];
}

const base={author:'Autoria de teste',title:'Álbum de exemplo',call:'Chegou por aqui',
  meta:'2026 · 2 LPs',note:'A minha nota. '.repeat(10).trim(),caption:'Legenda reservada',
  link:'https://example.org/',x:100,y:100,zoom:3};
for(const board of ['Na vitrola','Da minha estante','Jogos à mesa','Fim de semana','Vale o play?']){
  for(const [iw,ih] of [[900,900],[700,1050],[1600,900]]){
    const dimensions=render({...base,board},iw,ih);
    assert.equal(dimensions.length,4,'A capa não pode receber recorte');
    assert(Math.abs(dimensions[2]/dimensions[3]-iw/ih)<1e-6);
    for(const zoom of [1,3])for(const at of [-100,0,100]){
      const [x,y,w,h,,,fw,fh]=render({...base,board,photo:'foto',zoom,x:at,y:at},iw,ih);
      assert(Math.abs(x-(iw-w)*(at+100)/200)<1e-6);
      assert(Math.abs(y-(ih-h)*(at+100)/200)<1e-6);
      assert(Math.abs(w/h-fw/fh)<1e-6);
      assert(Math.abs(Math.max(w/iw,h/ih)-1/zoom)<1e-6);
    }
  }
}
render({intro:true,call:'Chegaram por aqui',photo:'foto'},1200,900);
render({...base,note:'Um\nDois'},1200,900);
render({...base,title:'Título longo '.repeat(10).trim(),meta:'Sobre esta edição '.repeat(6).trim()},1050,700);
console.log('Arte de Story do acervo · capas inteiras, fotos, abertura e área de leitura OK');
