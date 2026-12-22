import {selection,marked} from '../mira.js';
import assert from 'node:assert/strict';
const pool=Array.from({length:10},(_,id)=>({id,rating:5}));
pool[8].personal_note='Uma frase';
assert.deepEqual(selection(pool,[{id:7},{id:7},{id:12}]).map(x=>x.work.id),[7,8,0,1,2]);
assert.equal(marked('Uma <frase>',[0,3]),'<mark>Uma</mark> &lt;frase&gt;');
assert.equal(marked('A',[0,2]),'A');

import {move} from '../ordem.js';
const stored=[{id:9,phrase:'A frase',mark:[2,7]},{id:3}];
const swapped=move(stored,0,1);
assert.equal(swapped[1],stored[0]);
assert.deepEqual(move(swapped,0,-1),[stored[0]]);
assert.equal(stored.length,2);
assert.throws(()=>move(stored,-1,1));
assert.deepEqual(selection(pool,[{id:7}],[8,1]).map(x=>x.work.id),[7,0,2,3,4]);
assert.equal(selection(pool,stored,[9])[0].phrase,'A frase');

const note={id:'f',personal_note:'Nota pública',personal_mark:[5,12]};
assert.deepEqual(selection([note],[{id:'f'}])[0].mark,[5,12]);
assert.equal(selection([note],[{id:'f',phrase:'Outro texto'}])[0].mark,undefined);
