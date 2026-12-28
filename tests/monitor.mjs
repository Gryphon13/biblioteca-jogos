import assert from 'node:assert/strict';
import {verificationText} from '../curadoria.js';
const item={id:'xbox',detail:'Falha na última coleta',at:'2026-12-21T08:57:06Z',state:'error'};
const payload={items:[item],message:'Confira os detalhes abaixo.'};
assert.match(verificationText(payload,'xbox'),/agendador/);
assert.doesNotMatch(verificationText(payload,'xbox'),/abaixo/);
item.state='ok';item.detail='3700 itens na coleta';
assert.match(verificationText(payload,'xbox'),/3700 itens/);
console.log('Retorno do catálogo e consulta de registros OK');
for (const id of ['news','video']){
 const stale={...item,id,state:'error',detail:'Coleta atrasada',more:[]};
 const result=verificationText({...payload,items:[stale]},id);
 assert.match(result,/quatro horas/);
 assert.doesNotMatch(result,/abaixo/);
}
item.detail='Cobertura parcial · 3574 ofertas válidas';
item.state='warn';item.more=['Produtos únicos encontrados · 3575 de 3737 anunciados pela loja.'];
assert.match(verificationText(payload,'xbox'),/3575 de 3737/);

const {queueCounts,layout,secondary}=await import('../curadoria.js');
const {coverItems,coverIssue}=await import('../capas.js');
const works=[{published:true,collected:true,kind:'Livro'},{published:true,recommended:true,kind:'Livro',cover:'ok'},{published:false,collected:true}];
const catalog=coverItems(works,{games:()=>[{}],consoleFor:()=>'',coverOf:()=>null},w=>[w.cover].filter(Boolean));
assert.equal(catalog.length,3);
const covers=catalog.filter(item=>coverIssue(item)).length;
assert.equal(covers,2);
const counts=queueCounts({tasks:{community:1,works:2,studio:1,comments:1,conflicts:0,essays:1},issues:2},
 {catalog:5,covers,connections:3,watch:7,links:1,channels:4,press:2});
assert.equal(counts.column,2);
assert.equal(counts.total,13);
assert.equal(counts.catalog,5);
assert.equal(queueCounts(null,{catalog:674,covers:0,connections:0}).total,0);
globalThis.location={hash:'#painel'};
globalThis.document={documentElement:{dataset:{letters:'1'}}};
const menu=layout({});
assert.equal(menu.split('class="cr-nav"')[1].split('</div>')[0].match(/<a href=/g).length,7);
const badges=[...menu.matchAll(/data-qty="([^"]+)"/g)].map(m=>m[1]);
assert.deepEqual(badges,['editorial','collection','discussion','issues']);
assert.deepEqual(badges.map(k=>counts[k]),[2,7,2,2]);
assert.equal(badges.reduce((n,k)=>n+counts[k],0),counts.total);
for(const [tab,keys] of Object.entries({acervo:['covers','connections','catalog','watch','works'],acessos:['links'],
 integracoes:['issues','channels','press'],'#divulgacao':['studio','texts'],aprovacoes:['community','comments']})){
 const area=secondary(tab);
 for(const key of keys)assert.ok(area.includes('data-qty="'+key+'"'),key);
}

const {summarize}=await import('../supabase/functions/ug-monitor/signals.js');
const now='2026-12-21T10:00:00Z';
const signal=(key,properties)=>{
 const check={at:now,success:now,count:50,ok:true,...properties};
 return summarize({now,desk:{},cp:{},mail:{},feed:{},games:{}},
  {report:{checks:{[key]:check}}}).items.find(x=>x.id===key);
};
assert.equal(signal('news',{empty:['A']}).state,'ok');
const empty=signal('news',{empty:['A'],emptySince:{A:'2026-12-18T10:00:00Z'}});
assert.equal(empty.state,'warn');
assert.ok(empty.more.some(s=>s.includes('três dias · A')));

const xbox=(found,advertised,previousCoverage)=>signal('xbox',{coverage:{found,advertised},previousCoverage});
assert.equal(xbox(3570,3727).state,'ok');
assert.ok(xbox(3570,3727).more.some(s=>s.includes('3570 de 3727')));
assert.equal(xbox(90,100).state,'ok');
assert.equal(xbox(89,100).state,'warn');
assert.equal(xbox(92,100,{found:97,advertised:100}).state,'warn');
assert.equal(xbox(94,100,{found:97,advertised:100}).state,'ok');
import {isGrifoPage} from '../supabase/functions/ug-monitor/signals.js';
for(const src of ['/go.js','/go.js?v=128','/go.js?v=ios129'])assert.ok(isGrifoPage(`No Grifo<script defer src="${src}"></script>`));
for(const src of ['/go.js.bak','https://elsewhere/go.js','/go.js?v='])assert.ok(!isGrifoPage(`No Grifo<script src="${src}"></script>`));
assert.ok(!isGrifoPage('<script src="/go.js"></script>'));

const backup=(h,warning=false)=>summarize({now,desk:{},cp:{},mail:{},feed:{},games:{},
  backup:{at:new Date(Date.parse(now)-h*3600000).toISOString(),warning}},{report:{checks:{}}}).items.find(i=>i.id==='backup');
assert.equal(backup(47).alert,false);
assert.equal(backup(48).alert,true);
assert.equal(backup(1,true).state,'warn');
const {incidentKey}=await import('../supabase/functions/ug-monitor/signals.js');
assert.notEqual(incidentKey(backup(1,true)),incidentKey(backup(48,true)));
assert.equal(backup(1).state,'ok');

const service=(id,feed={},code=200,cards=null)=>summarize({now,desk:{},cp:{},mail:{},feed,games:{}},
  {mail:{code},cards,report:{checks:{}}}).items.find(x=>x.id===id);
assert.equal(service('mail',{},401).state,'error');
assert.equal(service('mail',{},401).alert,true);
assert.equal(service('mail',{},403).state,'unknown');
for(const key of ['next','processing']){
  assert.equal(service('feed',{active:1,[key]:'2026-12-21T09:29:59Z'}).alert,true);
  assert.equal(service('feed',{active:1,[key]:'2026-12-21T09:30:00Z'}).state,'busy');
}
for(const [conclusion,updated_at,alert] of [['success',now,false],['failure',now,true],['success','2026-12-21T06:00:00Z',true]]){
  assert.equal(service('cards',{},200,{conclusion,updated_at}).alert,alert);
}
assert.equal(service('cards').alert,true);
const failedCards=service('cards',{},200,{conclusion:'failure',updated_at:now});
assert.notEqual(incidentKey(service('cards')),incidentKey(failedCards),'Falha de consulta não pode silenciar falha de geração');
const cancelled=service('cards',{},200,{conclusion:'cancelled',updated_at:now});
assert.equal(cancelled.alert,false);
assert.ok(!['error','warn'].includes(cancelled.state));
assert.match(cancelled.detail,/cancelada/i);
