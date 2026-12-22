import assert from 'node:assert/strict';
import {areas,enrich} from '../editorial.js';
import {sourceRule} from '../noticias.js';
import {describeList} from '../selecao.js';
assert.equal(Object.keys(areas).length,9);
const audio='Áudio e Eletrônicos';
function check(text,expected,area='Tecnologia'){
 const {categories}=enrich({area,source:'Teste'},text,[],{PlayStation:/ps5/});
 for(const c of expected)assert.ok(categories.includes(c),text+' → '+c+' '+categories);
 assert.equal(new Set(categories).size,categories.length);
 return categories;
}
check('melhor tv para jogar no ps5',[audio,'TVs e projetores','Games','PlayStation']);
check('controle dualsense',['Games','Controles e acessórios','PlayStation']);
check('fone pulse elite',['PlayStation','Games',audio,'Fones de ouvido']);
check('toca discos technics',['Música','Vinil',audio,'Toca-discos','Áudio e Hi-Fi']);
check('headset gamer para pc',['Hardware','Áudio para PC',audio,'Fones de ouvido']);
check('subwoofer e soundbar',[audio,'Home theater']);
check('novo mouse e teclado',['Hardware','Mouse e teclado']);
check('placa de video rtx',['Hardware','Placas de vídeo']);
check('smartwatch apple watch',[audio,'Relógios e acessórios']);
check('caixa de som bluetooth',[audio,'Áudio portátil']);
check('linux e windows',['Tecnologia','Sistemas operacionais']);
assert(!check('apple tv apresenta serie',['Tela'],'Tela').includes(audio));
assert.equal(sourceRule('Clube do Áudio e Vídeo').priority,1);
assert.equal(describeList('colecoes',{sem:['Infantil']}).suggested,'lps-sem-infantil');
const missingPriority=describeList('games-biblioteca',{prioridade:'sem'});
assert.equal(missingPriority.dest,'#games-biblioteca?prioridade=sem');
assert.equal(missingPriority.suggested,'jogos-sem-prioridade');
assert.ok(missingPriority.caption.endsWith('Sem prioridade'));
for(const [prioridade,name] of [['1','alta'],['2','normal'],['3','baixa']]){
  const game=describeList('games-biblioteca',{prioridade});
  assert.ok(game.caption.includes('Prioridade '+name));
  assert.equal(game.dest,'#games-biblioteca?prioridade='+prioridade);
}
assert.equal(describeList('livros',{tipo:'Mangá'}).suggested,'mangas');
assert.equal(describeList('mesa',{id:['a','b']}).suggested,null);
assert.deepEqual(describeList('colecoes',{genero:['Rock','Jazz']}),describeList('colecoes',{genero:['Jazz','Rock','Rock']}));
console.log('Equipamentos, filtros cruzados e atalhos de listas OK');
