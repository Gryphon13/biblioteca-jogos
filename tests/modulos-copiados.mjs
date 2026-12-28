import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// As funções são implantadas separadamente. Conferir inclusive as mudanças
// que não alteram o resultado dos exemplos de layout e endereços.
const read=file=>readFileSync(new URL('../'+file,import.meta.url));
for(const [first,second] of [
  ['carta-layout.js','supabase/functions/ug-carta/layout.js'],
  ['supabase/functions/ug-instagram/public-http.js','supabase/functions/ug-link-preview/public-http.js']
]){
  assert.ok(read(first).equals(read(second)),first+' divergiu de '+second);
}
console.log('Cópias do layout da Carta e da validação de endereços idênticas');
