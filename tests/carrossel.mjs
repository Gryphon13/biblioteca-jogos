import assert from 'node:assert/strict';
import {kit,validPages} from '../supabase/functions/ug-instagram/kit.js';
for(const n of [1,6,10,11,20,21]){
  const pages=Array(n).fill('/9j/AAAA');
  const c={headline:'Jogos',caption:'Ano',kind:'Games',items: Array(n-1).fill({scene:'tipo:top'})};
  assert.equal(validPages(pages,n),n<=20);
  assert.equal(kit(c,pages)?.attachment.length??null,n<=20?n:null);
  assert.equal(validPages(pages,n+1),false);
}
assert.equal(validPages([],0),false);
assert.equal(validPages(['erro'],1),false);
console.log('Carrossel com capa, limite e quantidade de anexos OK');
