import assert from 'node:assert/strict';
import {saved,confirmChange,confirmation,groups} from '../supabase/functions/ug-backup/review.js';
import {incidentKey,incidentsOf,summarize} from '../supabase/functions/ug-monitor/signals.js';
import {backupReview} from '../curadoria.js';

const baseline={...Object.fromEntries(groups.map(k=>[k,10])),games:698,active_games:654,picks:1,works:100};
const iso=d=>new Date(Date.UTC(2026,0,1+d)).toISOString();
function receive(previous,day,patch={},ref=baseline){
  const payload={counts:{...baseline,picks:0,...patch},baseline:ref,exportedAt:iso(day),warning:false};
  const response=saved({saved_at:previous?.stamp,review:previous},payload);
  assert.ifError(response.error);
  return response.review;
}
function keys(review,hours=1){
  const now=new Date(Date.parse(review.stamp)+hours*3600000).toISOString();
  const data={now,desk:{},cp:{},feed:{},mail:{},games:{},backup:{at:review.stamp,warning:true,review}};
  const item=summarize(data,{report:{checks:{}}}).items.find(i=>i.id==='backup');
  return incidentsOf(item).map(incidentKey);
}
let r=receive(null,1);
const [picks]=keys(r);
assert.equal(confirmation(r,r.stamp).hold,true);
for(let day=2;day<=40;day++){
  r=receive(r,day,{works:698});
  assert.deepEqual(keys(r),[picks]);
  assert.equal(r.baseline.works,698);
}
r=receive(r,41,{works:250,active_games:0});
assert.equal(keys(r).length,3);
assert.equal(keys(r,48).length,4);
assert.equal(r.alerts.works.before,698);
assert.equal(r.alerts.active_games.current,0);
const old=r;
r=receive(r,42,{works:150,active_games:0},{});
assert.notEqual(old.alerts.works.id,r.alerts.works.id);
assert.equal(old.alerts.active_games.id,r.alerts.active_games.id);
const accept=(state,group)=>({group,stamp:state.stamp,id:state.alerts[group].id});
assert.equal(confirmChange(r,accept(old,'works')).error,409);
assert.equal(confirmChange(r,{...accept(r,'works'),id:'wrong'}).error,409);
const request=accept(r,'picks');
r=confirmChange(r,request).review;
assert.equal(confirmChange(r,request).error,409);
assert.equal(r.baseline.picks,0);
assert.equal(keys(r).length,2);assert.ok(keys(r).includes(keys(old).find(k=>k.includes("active_games"))));
assert.ok(!keys(r).includes(picks));
assert.match(backupReview(r),/Jogos ativos/);
assert.equal(backupReview(r).split('data-accept-volume=').length-1,2);
for(const group of ['works','active_games'])r=confirmChange(r,accept(r,group)).review;
assert.deepEqual(r.baseline,r.counts);
assert.equal(confirmation(r,r.stamp).hold,false);
assert.deepEqual(receive(r,42,{works:150,active_games:0}),r);
assert.equal(saved({review:r,saved_at:r.stamp},{warning:false,exportedAt:iso(41),counts:baseline,baseline}).error,409);
assert.equal(saved({},{warning:false,exportedAt:iso(43),counts:{...baseline,games:0},baseline}).error,400);
const uncertain=receive(null,1,{},{});assert.ok(uncertain.alerts.setup);
assert.ok(confirmation(uncertain,iso(1)).hold);
const recurred=receive(receive(r,43,{picks:1}),44);
assert.notEqual(recurred.alerts.picks.id,request.id);
assert.ok(keys({...r,empty:'er'}).some(k=>k.startsWith('backup-empty')));
console.log('Backup · 40 noites, alertas independentes, agravamento, aceite, troca de Mac, recusa, recorrência e jogos ativos OK');

const late=receive({...r,empty:iso(46),emptyLast:iso(48)},47);
assert.equal(late.empty,iso(46));
assert.ok(confirmation(late,iso(47)).hold);
assert.ok(!receive(late,49).empty);
const prior={saved_at:new Date(Date.parse(iso(6))+875),review:r};
for(const ms of [500,875]){
  assert.equal(saved(prior,{warning:false,counts:baseline,baseline,exportedAt:new Date(Date.parse(iso(6))+ms).toISOString()}).error,409);
}

assert.ok(saved({},{exportedAt:iso(2),warning:true,counts:baseline,baseline}).review.alerts.setup);
const migrated=saved({},{exportedAt:iso(3),warning:true,counts:{...baseline,picks:60,pinned_news:0},
  baseline:{...baseline,picks:100,pinned_news:100}}).review;
const partial=confirmChange(migrated,accept(migrated,'pinned_news')).review;
assert.ok(partial.alerts.setup);
assert.ok(confirmation(partial,iso(3)).hold);
