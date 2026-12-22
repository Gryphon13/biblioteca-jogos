import assert from 'node:assert/strict';
import {rank,entries,orderFor,checkRank} from '../ranking-art.js';
import {freshRanking} from '../ranking.js';
for(const best of [true,false])for(let n=2;n<=19;n++){
  const order=orderFor(n,best);
  assert.equal(new Set(order).size,n);
  assert.ok(order.every(i=>i>=0&&i<n));
  if(n>2)assert.ok(order.some((x,i)=>x!==i)&&order.some((x,i)=>x!==n-1-i));
}
const c=freshRanking('2026-12-22');
assert.equal(c.delivery,'manual');
c.caption='Uma seleção';
c.items=Array.from({length:19},(_,i)=>({title:'Jogo '+i,scene:'foto'+i,line:'Comentário',score:88}));
assert.equal(rank(c,0),19);
assert.equal(rank(c,18),1);
assert.equal(checkRank(c),'');
c.items.push({question:true,title:'Final',line:'E você?'});
assert.ok(checkRank(c));c.items.shift();
assert.equal(entries(c).length,18);assert.equal(checkRank(c),'');
c.ascending=true;assert.equal(rank(c,1),2);
c.ties=true;assert.equal(rank(c,1),1);
c.items[0].score=101;assert.ok(checkRank(c));
c.items[0].score=100;c.items[1].scene=c.items[0].scene;assert.match(checkRank(c),/repetidas/);
console.log('Ordem, limites, modo manual, empates e duplicação OK');
