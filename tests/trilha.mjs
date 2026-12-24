import assert from 'node:assert/strict';
import {musicMode,musicQuery,musicURL,pauta} from '../pauta.js';
import {postLink,kit,withMusic} from '../supabase/functions/ug-instagram/kit.js';
const articles=[{id:'k',content:{title:'Kafka',original:'Um trecho.\nOutro trecho.',track:'Nuages gris, S. 199',composer:'Franz Liszt',artist:'Krystian Zimerman',youtube:'https://www.youtube.com/watch?v=MBaTxAtXU0g'}}];
const works=[{kind:'LP',title:'Lateralus',creator:'Tool',cover:'covers/lateralus.jpg',collected:true}];
const albums=works=>pauta({works,articles:[],news:[],releases:[],games:[],rules:{},date:'2026-12-24',week:1,pick:(_,list)=>list[0],recent:new Set()}).filter(r=>r.content.kind==='Na vitrola');
const kids={...works[0],title:'Smurfs',genres:['Pop','Infantil']};
assert.deepEqual(albums([kids]),[]);
assert.deepEqual(albums([kids,...works]).map(r=>r.content.headline),['Lateralus']);
const [c,a]=pauta({works,articles,news:[],releases:[],games:[],rules:{},date:'2026-12-20',week:1,pick:(_,list)=>list[0],recent:new Set()}).map(r=>r.content);
for(const [row,want] of [[c,true],[a,true],[{kind:'Garimpo'},false],[{kind:'Notícias',delivery:'music'},true],[{...c,delivery:'automatic'},false]]){
  assert.equal(musicMode(row),want);
  assert.equal(withMusic(row),want);
}
assert.equal(a.music.artist,'Tool');
assert.equal(musicURL(c.music),articles[0].content.youtube);
assert.match(musicURL({url:'javascript:alert(1)',title:'Faixa'}),/^https:\/\/music.youtube.com\/search/);
const pages=Array(4).fill('/9j/AA==');
const m=kit(c,pages);
assert.deepEqual(m.attachment.map(x=>x.name),['01-Kafka.jpg','02-Kafka.jpg','03-Kafka.jpg','04-Kafka.jpg']);
for(const s of [musicQuery(c.music),musicURL(c.music),c.caption,'Adicionar música'])assert(m.body.includes(s));
assert(!kit({...c,delivery:'automatic'},pages).body.includes('Adicionar música'));
assert.equal(kit(a,pages),null);
assert.equal(kit(c,pages.slice(1)),null);
assert.equal(kit(c,pages.map(()=>'fake')),null);
assert.equal(postLink('https://www.instagram.com/p/abcd/?igsh=xyz'),'https://www.instagram.com/p/abcd/');
assert.equal(postLink('https://www.instagram.com.invalid/p/abcd/'),false);
assert.equal(postLink(''),null);
console.log('Trilha, anexos, legenda e registro pelo celular OK');
