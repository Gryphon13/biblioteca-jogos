import assert from 'node:assert/strict';
import {editorialURL,editorialKey,linkIndex,mergeLinks,videoOrder,photoURL,panFrame,frameStyle} from '../indicacoes.js';
assert.deepEqual(panFrame([50,50,100],320,180,480,360,80,30),[50,0,100]);
assert.deepEqual(panFrame([50,50,100],320,180,480,180,-80,20),[100,50,100]);
assert.deepEqual(panFrame([50,50,200],320,180,320,180,80,-45),[25,75,200]);
assert.deepEqual(panFrame([50,50,200],320,180,320,180,999,-999),[0,100,200]);
assert.equal(frameStyle(['bad',-3,600]),'object-position:50% 0%;transform-origin:50% 0%;transform:scale(2.5)');
assert.equal(photoURL(' https://site.com/capa nova.png?x=1&b=2 '),'https://site.com/capa%20nova.png?x=1&b=2');
for(const bad of ['javascript:alert(1)','data:image/png;base64,aaa','https://u:p@site.org/a','http://site.org','https://127.0.0.1/','https://abc.local/','https://site.com:999/'])assert.throws(()=>photoURL(bad));
const base='https://www.youtube.com/watch?v=abcdefghijk';
for(const url of [base+'&si=abc','https://youtu.be/abcdefghijk?si=xyz','https://youtube.com/shorts/abcdefghijk','https://m.youtube.com/watch?v=abcdefghijk']){
  assert.equal(editorialURL(url).url,base);
  assert.ok(editorialURL(url).image.includes('abcdefghijk'));
}
for(const invalid of ['javascript:alert(1)','https://x:y@example.com','https://youtube.com/channel/123','http://site.com'])assert.throws(()=>editorialURL(invalid));
assert.equal(editorialURL('https://site.com/a?id=5&utm_source=blog').url,'https://site.com/a?id=5');
assert.equal(mergeLinks([{url:base}],[{url:base}]).length,1);
const rick='https://www.youtube.com/watch?v=xcKd9OkMPcc';
assert.equal(editorialKey('https://youtu.be/xcKd9OkMPcc?t=30'),rick);
assert.notEqual(editorialKey(rick),editorialKey(rick.toLowerCase()));
const report={url:'https://site.com/reportagem/?id=5&edicao=2&utm_source=feed'};
const shared='https://site.com/reportagem?edicao=2&id=5#inicio';
assert.equal(linkIndex([report]).get(editorialKey(shared)),report);
assert.notEqual(editorialKey(shared),editorialKey(shared.replace('id=5','id=6')));
assert.notEqual(editorialKey('https://site.com/#/a'),editorialKey('https://site.com/#/b'));
assert.deepEqual(mergeLinks([report],[{url:shared}]),[{url:shared}]);
const list=[{video:true,slot:1},{video:true,slot:2,featured_at:'2026-01-01'},{video:true,slot:null}];
assert.deepEqual(videoOrder(list),[list[1],list[0]]);

import {suggestArea} from '../indicacoes.js';
assert.equal(suggestArea({source:'Rick Beato'},[],true),'Música');
assert.equal(suggestArea({title:'Novo jogo de tabuleiro'},[],false),'Mesa');
assert.equal(suggestArea({title:'Filme',section:'Livros'},[],false),'Leituras');
assert.equal(suggestArea({source:'Revista'},[{source:'Revista',area:'Hardware'}],false),'Hardware');
assert.equal(suggestArea({source:'Revista'},[{source:'Revista',area:'Hardware'},{source:'Revista',area:'Games'}],false),'');
