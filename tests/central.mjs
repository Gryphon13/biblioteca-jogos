import assert from 'node:assert/strict';
import {records,match,summaries,siteRecords} from '../central.js';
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
