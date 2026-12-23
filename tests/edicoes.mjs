import test from 'node:test';
import assert from 'node:assert/strict';
import {publicEdition} from '../edicoes.js';

test('A edição atual evita a cópia local e compartilha a consulta entre telas',async t=>{
  const requests=[];
  const fetch=globalThis.fetch;
  t.after(()=>globalThis.fetch=fetch);
  globalThis.fetch=async url=>{
    requests.push(url);
    if(url.endsWith('portal.json'))return Response.json({items:[{title:'Uma notícia'}]});
    if(url.startsWith('https:'))return Response.json({}, {status:url.endsWith('store.json')?503:200});
    return Response.json(url.endsWith('store.json')?{games:[]}:[]);
  };
  const [a,b]=await Promise.all([publicEdition('portal'),publicEdition('portal')]);
  assert.equal(a,b);
  assert.equal(await publicEdition('portal'),a);
  assert.equal(requests.length,1);
  assert.match(requests[0],/^https:.*portal\.json$/);
  assert.deepEqual(await publicEdition('store'),{games:[]});
  assert.deepEqual(await publicEdition('releases'),[]);
  assert.deepEqual(requests.filter(url=>!url.startsWith('https:')),['data/store.json','data/releases.json']);
  assert.throws(()=>publicEdition('conta'));
});
