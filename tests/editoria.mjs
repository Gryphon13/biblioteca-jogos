import assert from 'node:assert/strict';
import {diversify,allowedVideo,videoKind} from '../editorial.js';
import {relatedVideos} from '../videoteca.js';
import {channelPath} from '../canais.js';
import {channel,channelCall} from '../grifo-em-jogo.js';
assert.equal(channelPath(channel.url+'/videos/'),'@GrifoEmJogo');
assert.equal(channelPath(channel.id),'channel/UCkSz5VTIJ0uRkW4ILs3hYeg');
assert.ok(channelCall().includes(channel.intro));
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
import {videoPriority} from '../editorial.js';
import {videoIds} from '../canais.js';
const rare=videoIds('https://youtu.be/6N5V2lszRos?t=5\nhttps://www.youtube.com/watch?v=6N5V2lszRos&list=123');
assert.deepEqual(rare,['6N5V2lszRos']);
assert.throws(()=>videoIds('https://example.org/watch?v=6N5V2lszRos'));
assert.deepEqual(videoIds(''),[]);
assert.equal(videoPriority({language:'pt',priority:-1}),-1);
assert.equal(videoPriority({language:'pt',priority:0}),0);
assert.equal(videoPriority({language:'pt'}),1);
assert.equal(videoPriority({language:'other',priority:0}),0);
const niche={priority:-1,priority_videos:rare};
assert.equal(videoPriority(niche,'6N5V2lszRos'),1);
assert.equal(videoPriority(niche,'VR_U4G23bUk'),-1);
assert.equal(relatedVideos({kind:'Board game',title:'Slay the Spire'},entries,{Mesa:{...cfg.Mesa,...niche,priority_videos:['Nd5ZJ1IYHHM']}})[0].rank,4);
console.log('Canais, prioridades, formatos, diversidade e associações conferidos.');
