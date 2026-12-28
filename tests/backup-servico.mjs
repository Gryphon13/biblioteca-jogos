// Executa a entrada usada no servidor com banco, identidade e compactação simulados.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {registerHooks} from 'node:module';
import {groups} from '../supabase/functions/ug-backup/review.js';
const token='a'.repeat(64);
const env={UG_BACKUP_DIGEST:createHash('sha256').update(token).digest('hex'),
  SUPABASE_URL:'https://fake.invalid',SUPABASE_DB_URL:'local',SUPABASE_SERVICE_ROLE_KEY:'mock'};
let handler,connections=0,health={review:{},warning:false},empty=false;
globalThis.Deno={env:{get:k=>env[k]},serve:fn=>handler=fn};
globalThis.fetch=async(url,opts)=>{
  if(url===env.SUPABASE_URL+'/auth/v1/user'){
    const bearer=opts.headers.Authorization;
    return ['Bearer dono','Bearer outro'].includes(bearer)?Response.json({id:bearer.slice(7)}):new Response(null,{status:401});
  }
  assert.equal(url,env.SUPABASE_URL+'/rest/v1/library_owner?select=owner_id&limit=1');
  return Response.json([{owner_id:'dono'}]);
};
function sql(strings,...args){
  if(!strings.raw)return strings;
  const q=strings.join('?');
  if(q.startsWith('select saved_at')){
    assert.match(q,/for update/);
    return [health];
  }
  if(q.startsWith('update private.ug_backup_health set saved_at')){
    const [saved_at,warning,review]=args;
    assert.equal(typeof review,'object');
    health={saved_at,warning,review};
    return [{stamp:review.stamp}];
  }
  if(q.startsWith('update private.ug_backup_health set review=')){health.review.empty=args[0];return []}
  if(q.includes('storage.objects'))return [];
  if(q.startsWith('select row_to_json')){
    if(args[1]==='public.contributions'){
      assert.deepEqual(args[2],['where author=?','dono']);
      assert.ok(!args[0].includes('author'));
      return [];
    }
    if(args[1]==='public.games'){
      assert.deepEqual(args[2],['where owner_id=?','dono']);
      return empty?[]:[{doc:'{"data":{"title":"Jogo"}}'}];
    }
    return args[1]==='public.works'?[{doc:'{"title":"Ficha","kind":"LP"}'}]:[];
  }
  return [q,...args];
}
globalThis.simulatedDB=()=>{
  connections++;
  return Object.assign(sql,{begin:(...args)=>args.at(-1)(sql),end:()=>{},json:value=>structuredClone(value)});
};
const mocks={
  'npm:postgres@3.4.7':'export default globalThis.simulatedDB',
  'npm:fflate@0.8.2':"export const strToU8=v=>v,zipSync=files=>files['universo.json']"
};
const hooks=registerHooks({resolve(name,ctx,next){
  if(Object.hasOwn(mocks,name))return {url:'data:text/javascript,'+encodeURIComponent(mocks[name]),shortCircuit:true};
  return next(name,ctx);
}});
try{await import('../supabase/functions/ug-backup/index.js')}finally{hooks.deregister()}
const call=(identity,body={},origin)=>handler(new Request('https://fake.invalid/backup',{method:'POST',
  headers:{...(identity==='mac'?{'x-ug-backup':token}:identity?{authorization:'Bearer '+identity}:{}),...(origin?{origin}:{})},
  body:JSON.stringify(body)}));
const counts=Object.fromEntries(groups.map(k=>[k,10]));
const payload={action:'saved',exportedAt:'2025-01-02T00:00:00.000Z',warning:true,counts:{...counts,picks:0},baseline:counts,reduced:['picks']};
for(const identity of ['', 'invalida','outro']){
  for(const body of [{},payload,{action:'accept'}])assert.equal((await call(identity,body)).status,403);
}
assert.equal((await call('dono',{},'https://outro.invalid')).status,403);
assert.equal((await call('dono',payload)).status,403);
assert.equal((await call('mac',{action:'accept'})).status,403);
assert.equal(connections,0);
for(const identity of ['mac','dono']){
  const response=await call(identity);
  assert.equal(response.status,200);
  assert.equal(response.headers.get('content-type'),'application/zip');
  assert.equal((await response.json()).data.games.length,1);
}
assert.equal((await call('mac',payload)).status,200);
assert.equal(health.warning,true);
assert.equal((await call('mac',{...payload,exportedAt:'2025-01-01T00:00:00.000Z'})).status,409);
assert.equal((await call('mac',{...payload,counts})).status,409);
assert.equal((await call('mac',{...payload,counts:{}})).status,400);
const accept={action:'accept',group:'picks',stamp:health.saved_at,id:health.review.alerts.picks.id};
assert.equal((await call('outro',accept)).status,403);
assert.equal((await call('dono',{...accept,stamp:'ontem'})).status,409);
assert.equal((await call('dono',accept)).status,200);
assert.equal((await call('dono',accept)).status,409);
assert.equal(health.review.baseline.picks,0);
empty=true;
assert.equal((await call('mac')).status,503);
assert.ok(health.review.empty);
console.log('Serviço de backup · isolamento, exportação, entrega, recusa e reconhecimento OK');

for(const bad of [
  {interrupted:['picks'],interruptedAt:payload.exportedAt},
  {interruptedLows:{picks:0}},
  {interrupted:['picks'],interruptedAt:'2025-01-01T00:00:00Z',interruptedLows:{picks:-1}},
  {reduced:['picks','picks']},{confirmedAt:'ontem'},{confirmedAt:payload.exportedAt}
])assert.equal((await call('mac',{...payload,...bad})).status,400);
