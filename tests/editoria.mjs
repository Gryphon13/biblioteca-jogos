import assert from 'node:assert/strict';
import {diversify,allowedVideo,videoKind} from '../editorial.js';
import {relatedVideos} from '../videoteca.js';
import {channelPath} from '../canais.js';
assert.equal(channelPath('https://www.youtube.com/@clasouzagames/videos/'),'@clasouzagames');
assert.throws(()=>channelPath('https://example.org/@canal'));
assert.throws(()=>channelPath('https://youtube.com/watch?v=123'));
const picks=[{source:1},{source:2},{source:3}];
const candidates=Array.from({length:60},(_,i)=>({source:1+Math.floor(i/5)}));
const sorted=diversify(candidates,picks);
assert.equal(new Set(sorted).size,60);
const top=[...picks,...sorted].slice(0,20);
assert.ok(top.every(x=>top.filter(y=>x.source===y.source).length<=2));
assert.equal(videoKind({short:true},'gameplay'),'Shorts');
assert.equal(videoKind({area:'Mesa'},'campanha de rpg'),'Partidas e campanhas');
assert.equal(videoKind({live:true},'noticias'),'Podcasts e lives');
assert.equal(videoKind({source:'Quadrinhos na Sarjeta'},'batman'),'Ensaios');
const cfg={Mesa:{area:'Mesa',topic:'Board games',shorts:false,lives:false},Jogos:{area:'Games'}};
const v={source:'Mesa',video:true};
assert.equal(allowedVideo(v,cfg),true);
assert.equal(allowedVideo({...v,short:true},cfg),false);
assert.equal(allowedVideo({...v,live:true},cfg),false);
assert.equal(allowedVideo(v,{}),false);
const entries={
  Nd5ZJ1IYHHM:['Mesa','Slay the Spire | Regras e gameplay','2019-10-10',false],
  abcdef12345:['Jogos','Slay the Spire','',false],
  Pdz6NBOiSvE:['Mesa','Duna Imperium Uprising | O jogo que mistura tudo e funciona','',false],
  abcdef12346:['Mesa','Slay the Spire ao vivo','',true]
};
const ids=(title,kind='Board game')=>relatedVideos({kind,title},entries,cfg).map(x=>x.video);
assert.deepEqual(ids('Slay the Spire: O Jogo de Tabuleiro'),['Nd5ZJ1IYHHM']);
assert.deepEqual(ids('Slay the Spire','Game'),['abcdef12345']);
assert.deepEqual(ids('Duna: Imperium - Uprising'),['Pdz6NBOiSvE']);
assert.deepEqual(ids('Duna','Filme'),[]);
assert.deepEqual(ids('Spir'),[]);
console.log('Canais, formatos, diversidade e associações conferidos.');
