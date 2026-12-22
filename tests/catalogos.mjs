import assert from 'node:assert/strict';
import {pack,unpack,details} from '../catalogos.js';
for(const [name,shop,id,url] of [
  ['psn','PS Store','PS Store:abc','https://store.playstation.com/pt-br/product/abc'],
  ['xbox','Xbox','Xbox:xyz','https://www.xbox.com/pt-BR/games/teste/xyz']
]){
  const original={id,title:'Teste',price:9900,original:11000,discount:10,shop,url,member:false,until:null};
  const item=unpack(pack(original),name,103);
  for(const [key,value] of Object.entries(original))assert.equal(item[key],value);
  assert.equal(item.part,name+'-1');
  const read=async path=>{
    assert.equal(path,'partes/'+name+'-1');
    return [[id,9900,'capa',[]]];
  };
  assert.equal(await details({...item,price:999},read),false);
  assert.ok(await details(item,read));
  assert.equal(item.image,'capa');
}

const {groupOffers,versionName}=await import('../catalogos.js');
const deal={title:"Robby's Adventure",price:54,shop:'PS Store',platform:'PlayStation'};
const versions=['PPSA18523','CUSA35450'].map(id=>({...deal,id:'PS Store:UP6695-'+id,url:'https://store.playstation.com/'+id}));
const grouped=groupOffers([...versions,versions[1],{...deal,price:55},{...deal,member:true},{...deal,shop:'Xbox'}]);
assert.equal(grouped.length,4);
assert.deepEqual(grouped[0].variants.map(versionName),['PS5','PS4']);
assert.deepEqual(grouped[0].variants.map(v=>v.url),versions.map(v=>v.url));
