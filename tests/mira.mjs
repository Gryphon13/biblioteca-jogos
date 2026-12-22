import {selection,marked} from '../mira.js';
import assert from 'node:assert/strict';
const pool=Array.from({length:10},(_,id)=>({id,rating:5}));
pool[8].personal_note='Uma frase';
assert.deepEqual(selection(pool,[{id:7},{id:7},{id:12}]).map(x=>x.work.id),[7,8,0,1,2]);
assert.equal(marked('Uma <frase>',[0,3]),'<mark>Uma</mark> &lt;frase&gt;');
assert.equal(marked('A',[0,2]),'A');
