import assert from 'node:assert/strict';
import {draw} from '../arte.js';
globalThis.Path2D=class {};
function render(kind,page,total,story=false,photo=false){
  const labels=[];
  const c=new Proxy({
    createLinearGradient:()=>({addColorStop(){}}),
    measureText:t=>({width:t.length*parseFloat(c.font.split(' ')[1])*.6}),
    fillText:(text,x,y,width)=>labels.push({text,x,y,width})
  },{get:(obj,key)=>obj[key]??(()=>{})});
  const data={kind,editorial:true,headline:'Exemplo',subtitle:'Capa',
    items:Array(total).fill({title:'Título da página',line:'Uma frase para ler. '.repeat(9),scene:'tipo:musica'})};
  draw({getContext:()=>c},data,story,page,photo?{naturalWidth:1200,naturalHeight:800}:null);
  return labels;
}
for(const total of [1,4,5]){
  for(const photo of [true,false]){
    const end=render('Contraponto',total,total,false,photo);
    const text=end.map(t=>t.text);
    for(const s of ['Fábio Souza · Psicólogo','@fabiosouza.psi','@universo.gryphon','Encontra lá no Grifo'])assert.equal(text.filter(t=>t===s).length,1);
    assert(end.slice(0,-4).every(t=>t.y<1100));
    for(const p of [0,total-1])assert(!render('Contraponto',p,total).some(t=>t.text==='@fabiosouza.psi'));
    assert(!render('Na vitrola',total,total).some(t=>t.text==='@fabiosouza.psi'));
  }
}
console.log('Assinatura profissional apenas no encerramento do Contraponto OK');
