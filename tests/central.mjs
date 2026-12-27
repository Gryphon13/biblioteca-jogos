import assert from 'node:assert/strict';
import {records,match,summaries,siteRecords} from '../central.js';
import {readStory,writeStory,checkPost,feedDifferences} from '../central.js';
{
  const id='sugestao-ficticia';
  const content={kind:'Independentes',headline:'Um teste',caption:'Mesmo texto',
    items:[{scene:'foto-a',title:'A'},{scene:'foto-b',title:'B'}]};
  const row={id,revision:2,status:'draft',content};
  const request=async path=>{
    assert.equal(path,'ug_divulgacao?select=*&id=eq.'+id);
    return [row];
  };
  const reordered={...content,items:[{title:'A',scene:'foto-a'},content.items[1]]};
  assert.equal((await checkPost(request,id,'draft',reordered)).matched,true);
  assert.equal((await checkPost(request,id,'approved',content)).matched,false);
  assert.equal((await checkPost(request,id,'draft',{...content,items:[...content.items].reverse()})).matched,false);
  const local=structuredClone(row);
  local.content.caption='Minha legenda';
  local.content.items[1].scene='outra';
  const found=await checkPost(request,id,'draft',local.content);
  assert.equal(found.matched,false);
  assert.deepEqual(feedDifferences(local,found.row),['Legenda do Feed','Cartão 3 · foto']);
  for(const rows of [[],{},[null],[row,row],[{...row,id:'outra'}],[{...row,content:{}}]]){
    await assert.rejects(checkPost(async()=>rows,id,'draft',content));
  }
  await assert.rejects(checkPost(async()=>{throw Error('Sem rede')},id,'draft',content));
}
{
  const post='pauta-teste';
  let stored=null;
  const writes=[];
  const request=async path=>{
    assert.equal(path,'ug_story_captions?select=post,caption&post=eq.'+post);
    return stored===null?[]:[{post,caption:stored}];
  };
  const app={api:async(path,{method,headers,body})=>{
    const {searchParams}=new URL(path,'https://teste.invalid');
    const values=JSON.parse(body);writes.push(method);
    assert.equal(headers.Prefer,'return=representation');
    if(method==='POST'){
      assert.equal(path,'/rest/v1/ug_story_captions');
      assert.equal(values.post,post);
      if(stored!==null)throw Error('duplicada');
    }else{
      assert.equal(method,'PATCH');
      assert.equal(searchParams.get('post'),'eq.'+post);
      assert.deepEqual(Object.keys(values),['caption']);
      if(searchParams.get('caption')!=='eq.'+stored)return [];
    }
    stored=values.caption;
    return [{post,caption:stored}];
  }};
  for(const rows of [undefined,{},[null],[{caption:'Texto'}],[{post,caption:'  '}],[{post,caption:'x'.repeat(91)}],[{post,caption:'a\nb'}],[{post,caption:'a'},{post,caption:'b'}]]){
    await assert.rejects(readStory(async()=>rows,post));
  }
  await assert.rejects(readStory(async()=>{throw Error('Sem rede')},post));
  await assert.rejects(writeStory(app,post,undefined,'Não gravar'));
  assert.deepEqual(writes,[]);
  const first=await readStory(request,post);
  assert.equal(first,null);
  const sentence='Um & dois + 10%? #disco, “olá”.';
  await writeStory(app,post,first,sentence);
  await assert.rejects(writeStory(app,post,first,'Aba atrasada'),/duplicada/);
  const old=await readStory(request,post);
  assert.equal(old,sentence);
  await writeStory(app,post,old,'Edição mais nova');
  await assert.rejects(writeStory(app,post,old,'Aba atrasada'));
  assert.equal(await readStory(request,post),'Edição mais nova');
  assert.deepEqual(writes,['POST','POST','PATCH','PATCH']);
}
import {extraPost,extraWarning} from '../extra-post.js';
const posts=await summaries(async path=>{
  assert.ok(path.includes('t18:content->items->18->>title'));
  assert.doesNotMatch(path,/scene|select=\*/);
  return Array.from({length:45},(_,i)=>({
    id:'post-'+i,kind:'Na vitrola',status:i===43?'draft':i===44?'archived':'approved',
    date:'2026-12-22',headline:'Música '+i,t0:'Disco',t1:'Banda',reminderAt:i===43?'2026-12-22':null
  }));
});
assert.deepEqual(posts[3].content.items,[{title:'Disco'},{title:'Banda'}]);
const jobs=posts.slice(0,41).map(p=>({post:p.id,state:'sent',updated:'2026-12-23T00:01:00Z'}));
jobs.push({post:'post-41',state:'queued'},{post:'antigo',state:'sent'});
const {sources,errors}=await siteRecords({
  getAll:async path=>({
    ug_grifo_desk:[{headline:'Edição',id:'a',revision:2}],
    ug_grifos:[{headline:'Edição anterior',id:'a',revision:1,published_at:'2026-12-01'}],
    ug_extra:[{title:'Extra',id:'b'}],cp_articles:[{title:'Ensaio',id:'c',date:'2026-12-02'}],cp_desk:[]
  })[path.split('?')[0]],
  legacy:()=>[{id:'d',title:'Inaugural'}],isAdmin:()=>true,
  app:{ensureSession:async()=>true,api:async (url,opts)=>{
    assert.equal(JSON.parse(opts.body).action,'review');
    return {issues:[{subject:'Carta',week:'2026-12-21',approved:'2026-12-22',accepted:1}]};
  }}
});
assert.deepEqual(errors,[]);
const rows=records(posts,jobs,sources);
const filter=q=>rows.filter(r=>match(r,{today:'2026-12-23',search:'',...q}));
assert.equal(filter({state:'sent',platform:'Instagram'}).length,42);
assert.equal(filter({state:'sent',platform:'Site'}).length,3);
assert.equal(filter({state:'sent',platform:'E-mail'}).length,1);
assert.equal(filter({state:'draft'}).length,5);
assert.equal(filter({state:'archived'}).length,1);
assert.equal(filter({state:'idea'})[0].post,'post-43');
assert.equal(filter({kind:'Na vitrola',state:'sent',start:'2026-12-22',end:'2026-12-22',search:'MUSICA'}).length,41);
assert.equal(filter({state:'sent',search:'edicao'})[0].title,'Edição anterior');
const draft={id:'xyz',title:'Privado',updated_at:'2026-12-01'};
const post=extraPost(draft,'Texto',['Texto'],'https://exemplo.com');
assert.doesNotMatch(post.caption,/https:/);
assert.match(extraWarning(post,draft),/bloqueada/);
assert.match(extraWarning(post,{...draft,published_at:'2026-12-02'}),/desatualizado/);
const [reminder]=records([{...posts[43],updated_at:'2026-12-18'}],[],[]);
const period={state:'idea',today:'2026-12-23',start:'2026-12-22',end:'2026-12-22',search:''};
assert.equal(match(reminder,period),true);
assert.equal(match(reminder,{...period,state:'draft'}),false);
assert.equal(match(reminder,{...period,today:'2026-12-21'}),false);

import {reminderOnly,todayOrder} from '../central.js';
const prior={id:'x',status:'approved',content:{caption:'Texto',items:[{title:'A'}]}};
const scheduled={...prior,content:{...prior.content,reminderAt:'2026-12-25T17:00:00Z'}};
assert.equal(reminderOnly(scheduled,prior),true);
assert.equal(reminderOnly(prior,scheduled),true);
assert.equal(reminderOnly(prior,prior),false);
assert.equal(reminderOnly({...scheduled,status:'archived'},prior),false);
assert.equal(reminderOnly({...scheduled,content:{...scheduled.content,caption:'Novo'}},prior),false);
const suggestions=[{date:'2026-12-25'},{date:'2026-12-23'},{date:'2026-12-24',reminder:'2026-12-23'},reminder];
assert.deepEqual(suggestions.sort(todayOrder).map(r=>r.reminder||r.date),['2026-12-22','2026-12-23','2026-12-25','2026-12-23']);
