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

// Limite inclusivo, noite anterior, reabertura e arquivo perdido sem confirmação.
const original=receive(null,1,{picks:1});
assert.ok(!receive(original,2,{picks:1,works:51}).alerts.works);
const half=receive(original,2,{picks:1,works:50});
assert.equal(half.alerts.works.before,100);
assert.equal(half.alerts.works.current,50);
assert.equal(saved({saved_at:half.stamp,review:half},{exportedAt:original.stamp,baseline,counts:original.counts,warning:false}).error,409);
const repeat=receive(receive(half,3,{picks:1,works:100}),4,{picks:1,works:50});
assert.notEqual(half.alerts.works.id,repeat.alerts.works.id);
assert.notDeepEqual(keys(half),keys(repeat));
const restore=saved({},{exportedAt:iso(5),warning:true,counts:{...baseline,picks:60,pinned_news:0},
  reduced:['picks','pinned_news'],baseline:{...baseline,picks:100,pinned_news:100}}).review;
assert.equal(restore.baseline.picks,100);
assert.equal(restore.alerts.picks.current,60);
assert.ok(restore.alerts.pinned_news);
assert.ok(confirmChange(restore,accept(restore,'pinned_news')).review.alerts.picks);
const loss={exportedAt:iso(4),baseline,counts:baseline,warning:true,reduced:['picks'],interrupted:['picks'],interruptedAt:iso(2)};
assert.ok(saved({saved_at:original.stamp,review:original},loss).review.alerts.picks);
assert.equal(saved({saved_at:original.stamp,review:original},{...loss,interruptedLows:{picks:0}}).review.alerts.picks.low,0);
assert.ok(!saved({saved_at:iso(2),review:original},loss).review.alerts.picks);
assert.equal(saved({},{...loss,reduced:['unknown']}).error,400);
const data={now:iso(6),desk:{},cp:{},feed:{},mail:{},games:{},backup:{at:restore.stamp,warning:true,review:restore}};
const msg=summarize(data,{report:{checks:{}}}).items.find(i=>i.id==='backup').events.map(e=>e.detail).join(' ');
assert.match(msg,/Escolhas da capa/);
assert.doesNotMatch(msg,/picks|pinned_news/);

// Um recibo local mais recente que o servidor indica restauração. No mesmo
// instante prevalece o reconhecimento feito no painel, inclusive após extravio.
const state20={saved_at:iso(2),review:{stamp:iso(2),baseline:{...baseline,works:20},alerts:{}}};
const missed={...loss,interrupted:['works'],interruptedAt:iso(3),confirmedAt:iso(2),
  interruptedLows:{works:19},reduced:['works'],counts:{...baseline,works:20},baseline:{...baseline,works:40}};
assert.ok(!saved(state20,missed).review.alerts.works);
assert.equal(saved(state20,{...missed,interruptedLows:{works:10}}).review.alerts.works.low,10);
const older=saved(state20,{...missed,confirmedAt:iso(3),interrupted:[],interruptedLows:{},counts:{...baseline,works:33}}).review;
assert.equal(older.alerts.works.before,40);
assert.equal(older.alerts.works.current,33);
assert.equal(confirmation(older,iso(4)).hold,true);
