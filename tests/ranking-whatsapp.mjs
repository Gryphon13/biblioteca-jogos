import assert from 'node:assert/strict';
import {rankingMessage,withoutRankShortcut,registeredRankShortcut} from '../ranking.js';
import {needsPostLink,publishedLink} from '../supabase/functions/ug-instagram/story-link.js';
for(const [title,slug] of [['Os 10 melhores jogos de 2026','post-8318e72f'],['Os 10 piores jogos de 2026','post-c080f9c4']]){
  const url='https://www.instagram.com/p/ABcd_123/';
  const message=title+' · Encontra lá no Grifo.\nhttps://nogrifo.com.br/'+slug+'/?via=wa';
  const job={state:'sent',post:slug,revision:4,link:url+'?igsh=teste'};
  assert.ok(needsPostLink({rankingVersion:1,section:'#biblioteca'}));
  const post=publishedLink(job,slug,4);
  assert.equal(rankingMessage(message,post,slug),title+' · Veja a lista completa no Instagram.\n'+url);
  for(const other of [null,{...job,state:'queued'},{...job,link:null},{...job,post:'outro'},{...job,revision:5}]){
    assert.equal(rankingMessage(message,publishedLink(other,slug,4),slug),title);
  }
  const row={id:'ranking-teste',content:{rankingVersion:1,whatsapp:message}};
  const lookup=async()=>[{origin:'post:'+row.id,slug}];
  assert.equal(await registeredRankShortcut(lookup,row),slug);
  assert.equal(await registeredRankShortcut(async()=>[{origin:'post:outro',slug}],row),undefined);
  assert.equal(await registeredRankShortcut(lookup,{...row,content:{...row.content,manualRankLink:true}}),undefined);
  for(const own of ['Outro texto meu.\n','Encontra lá no Grifo.\n']){
    row.content.whatsapp=own+'https://nogrifo.com.br/post-1234abcd';
    const confirmed=await registeredRankShortcut(lookup,row);
    assert.equal(confirmed,undefined);
    assert.equal(rankingMessage(row.content.whatsapp,null,confirmed),row.content.whatsapp);
    assert.equal(withoutRankShortcut(row.content.whatsapp),row.content.whatsapp);
  }
  const custom='O meu favorito!\n\n'+title;
  assert.equal(rankingMessage(custom,post),custom+'\n'+url);
  assert.equal(rankingMessage(custom,null),custom);
  assert.equal(rankingMessage(custom+'\n'+url,post),custom+'\n'+url);
  const restored=custom+'\nhttps://nogrifo.com.br/'+slug;
  assert.equal(withoutRankShortcut(restored,slug),restored);
  assert.equal(rankingMessage(restored,null,slug),restored);
  assert.equal(rankingMessage(restored,post,slug),restored+'\n'+url);
  assert.equal(withoutRankShortcut(message,slug),title+' · Encontra lá no Grifo.');
  assert.equal(withoutRankShortcut('Mais em https://nogrifo.com.br/livros'),'Mais em https://nogrifo.com.br/livros');
}
console.log('Mensagens dos rankings, revisão publicada e texto personalizado OK');
