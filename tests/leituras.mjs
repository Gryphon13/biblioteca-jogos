import assert from 'node:assert/strict';
import {shelves,ranges,toggleVolumes,rearrange} from '../leituras.js';
const manga=(...titles)=>titles.map(title=>({kind:'Mangá',title}));
const groups=shelves(manga('Akira - Vol. 6','Akira 2 + Marcador de Páginas','Akira - Volume 1','Akira 3','Akira 5','Berserk Deluxe Volume 10','Box Berserk 42 - Tarot','Berserk Deluxe Volume 2','2001. Uma Odisseia no Espaço'));
assert.equal(groups.length,4);
assert.equal(ranges(groups[0].volumes),'1–3, 5–6');
assert.equal(groups[0].volumes[0].work.title,'Akira - Volume 1');
assert.equal(ranges(groups[1].volumes),'2, 10');
assert.equal(groups[2].work.title,'Box Berserk 42 - Tarot');
assert.equal(shelves(manga('Batman: Ano Um','Batman: Asilo Arkham')).length,2);
assert.equal(shelves(manga('Dragon Ball Volume 1','Dragon Ball Edição Definitiva Volume 2')).length,2);
assert.equal(shelves(manga('Batman Vol. 1','Batman Volume 1')).length,2);
const boxes=shelves(['Obras reunidas de Melanie Klein — Box 2: A psicanálise de crianças',
  'Introdução à obra de Melanie Klein','Obras reunidas de Melanie Klein — Box 1: Amor, culpa e reparação',
  'Obras reunidas de Melanie Klein — Vol. 3'].map(title=>({title,kind:'Livro'})));
assert.equal(boxes.length,3);
assert.equal(boxes[0].name,'Obras reunidas de Melanie Klein');
assert.equal(boxes[0].unit,'boxes');
assert.deepEqual(boxes[0].volumes.map(v=>v.number),[1,2]);
assert.equal(shelves([{title:'Exemplo Vol. 1',kind:'HQ'},{title:'Exemplo Vol. 2',kind:'Livro'}]).length,2);
assert.equal(shelves(manga('Black Hammer 2: O Evento + Pôsters','Black Hammer 3. Era Da Destruição - Parte 1')).length,1);
assert.equal(shelves(manga('Pantera Negra. Uma Nação Sob Nossos Pés - Livro Dois','Pantera Negra. Uma Nação Sob Nossos Pés - Livro Um'))[0].volumes[0].number,1);
console.log('Séries, edições, ordem e lacunas OK');

const pair=manga('Exemplo v. 1','Exemplo v. 2');
assert.equal(shelves(pair).length,1);
pair[0].kind='Livro';
assert.equal(shelves(pair).length,2);
pair[1].kind='Livro';
assert.equal(shelves(pair)[0].volumes.length,2);

globalThis.innerHeight=844;
let reduce=false,animation;
globalThis.matchMedia=()=>({matches:reduce});
const panel={
  dataset:{series:'exemplo'},hidden:true,scrollHeight:5600,getBoundingClientRect:()=>({top:100,bottom:110,left:0}),
  animate(frames,options){
    return animation={frames,options,reverse(){this.reversed=true},cancel(){}};
  }
};
toggleVolumes(panel,true);
const opening=animation;
assert.equal(panel.hidden,false);
assert.equal(opening.frames[1].maxHeight,'844px');
toggleVolumes(panel,false);
assert.equal(opening.reversed,true);
assert.equal(panel.inert,true);
opening.onfinish();
assert.equal(panel.hidden,true);
const root={animate:panel.animate,querySelectorAll:()=>panel.hidden?[]:[panel]};
rearrange(root,()=>{panel.hidden=false});
assert.equal(animation.options.duration,opening.options.duration);
assert.equal(animation.options.easing,opening.options.easing);
reduce=true;
const last=animation;
toggleVolumes(panel,false);
assert.equal(panel.hidden,true);
assert.equal(animation,last);
console.log('Pilhas, reclassificação e movimento reduzido OK');
