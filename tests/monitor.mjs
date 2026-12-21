import assert from 'node:assert/strict';
import {verificationText} from '../curadoria.js';
const item={id:'xbox',detail:'Falha na última coleta',at:'2026-12-21T08:57:06Z',state:'error'};
const payload={items:[item],message:'Confira os detalhes abaixo.'};
assert.match(verificationText(payload,'xbox'),/agendador/);
assert.doesNotMatch(verificationText(payload,'xbox'),/abaixo/);
item.state='ok';item.detail='3700 itens na coleta';
assert.match(verificationText(payload,'xbox'),/3700 itens/);
console.log('Retorno do catálogo e consulta de registros OK');
for (const id of ['news','video']){
 const stale={...item,id,state:'error',detail:'Coleta atrasada',more:[]};
 const result=verificationText({...payload,items:[stale]},id);
 assert.match(result,/quatro horas/);
 assert.doesNotMatch(result,/abaixo/);
}
item.detail='Cobertura parcial · 3574 ofertas válidas';
item.state='warn';item.more=['Produtos únicos encontrados · 3575 de 3737 anunciados pela loja.'];
assert.match(verificationText(payload,'xbox'),/3575 de 3737/);
