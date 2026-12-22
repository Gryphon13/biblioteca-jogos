import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {dictionary} from '../ortografia.js';
const check=dictionary(...['dic','aff'].map(e=>gunzipSync(fs.readFileSync('vendor/vero/pt.'+e+'.gz')).toString()));
const result=check('Para mim, remete à reflexão e contentamento. conseito conceito');
console.log(result);
assert.equal(result.at(-1).options[0],'conceito');
assert.equal(check('Conceito, músicas e pianistas.').length,0);
assert.ok(check('ortogrfia')[0].options.includes('ortografia'));

for(const [error,fix] of [['à todos','a todos'],['Odisséia','Odisseia'],['deçadas','décadas'],['supreende','surpreende'],['inflluências','influências'],['The Legenda of','The Legend of']]){
  assert.equal(check(error)[0].options[0],fix);
}
