import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
// A ficha aberta por endereço compartilha sua visita com a lista ao fundo.
// Central e editores conservam a gestão própria de histórico.
const remember=vm.runInNewContext('hash=>'+read('portal.js').match(/const remember=(.+);/)[1]);
for(const route of ['obra/livro','obra/game%3Ateste','obra/disco','livros'])assert.ok(remember(route),route);
for(const route of ['divulgacao','painel/catalogar','contraponto/editar/id'])assert.ok(!remember(route),route);

// Sem cache HTTP, testar a requisição entregue ao service worker inclusive
// quando o navegador preserva o fragmento. Nunca servir dados autenticados.
const scope='https://teste.invalid/';
const events={};
vm.runInNewContext(read('sw.js'),{
  URL,Response,
  self:{registration:{scope},addEventListener:(k,f)=>events[k]=f},
  fetch:async()=>{throw Error('sem rede')},
  caches:{open:async()=>({match:async url=>url===scope?new Response('capa'):undefined})}
});
async function offline(path,options){
  let result;
  events.fetch({request:new Request(scope+path,options),respondWith:value=>result=value});
  return (await result)?.text();
}
for(const route of ['','#livros','#obra/teste'])assert.equal(await offline(route),'capa');
for(const route of ['?code=teste#livros','api#livros','app.js?v=inexistente'])assert.equal(await offline(route),undefined);
assert.equal(await offline('#livros',{headers:{Authorization:'teste'}}),undefined);
assert.equal(await offline('#livros',{method:'POST'}),undefined);
console.log('Histórico da ficha e acesso offline por seção OK');
