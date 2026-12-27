// Somente contagens. O servidor conserva a referência entre trocas de aparelho.
import {columns} from './export.js';
export const groups=[...Object.keys(columns),'covers','active_games'];
const valid=n=>Number.isSafeInteger(n)&&n>=0;
function countsOf(obj,partial=false){
  if(!obj||Array.isArray(obj)||typeof obj!=='object'||Object.keys(obj).some(k=>!groups.includes(k)))return;
  const counts={};
  for(const k of groups){
    if(partial&&!Object.hasOwn(obj,k))continue;
    if(!valid(obj[k]))return;
    counts[k]=obj[k];
  }
  if(!partial&&(!counts.games||!counts.works||counts.active_games>counts.games))return;
  return counts;
}
export function saved(state,body,now=Date.now()){
  const at=Date.parse(body.exportedAt);
  const reduced=body.reduced??[],interrupted=body.interrupted??[];
  for(const list of [reduced,interrupted]){
    if(!Array.isArray(list)||list.length>groups.length||new Set(list).size!==list.length||list.some(k=>!groups.includes(k)))return {error:400};
  }
  const confirmed=Date.parse(body.confirmedAt);
  if(body.confirmedAt!==undefined&&(typeof body.confirmedAt!=='string'||!Number.isFinite(confirmed)||confirmed>=at))return {error:400};
  const lostAt=Date.parse(body.interruptedAt);
  const lows=countsOf(body.interruptedLows??{},true);
  if(!lows||Object.keys(lows).some(k=>!interrupted.includes(k)))return {error:400};
  if(interrupted.length&&(!Number.isFinite(lostAt)||lostAt>=at))return {error:400};
  const counts=countsOf(body.counts),local=countsOf(body.baseline,true);
  if(!counts||!local||typeof body.warning!=='boolean'||!Number.isFinite(at)||at>now+60000)return {error:400};
  const prev=state.review||{},last=state.saved_at instanceof Date?state.saved_at.getTime():Date.parse(state.saved_at);
  if(at<last)return {error:409};
  if(at===last&&prev.counts){
    if(groups.some(k=>counts[k]!==prev.counts[k]))return {error:409};
    return {review:prev};
  }
  const stamp=new Date(at).toISOString(),baseline={},alerts={...prev.alerts};
  // Uma instalação antiga pode não conhecer a contagem de jogos ativos.
  // Um computador novo não pode zerar o histórico do servidor.
  const reference=prev.baseline||local;
  const restored=!prev.baseline||confirmed>last;
  if(!prev.baseline&&(groups.some(k=>!Object.hasOwn(reference,k))||state.warning||body.warning)){
    alerts.setup={id:stamp};
  }
  for(const k of groups){
    const n=counts[k],open=alerts[k];
    const resume=restored&&reduced.includes(k);
    const before=resume&&!open?(local[k]??reference[k]??n):(reference[k]??n);
    const dropped=value=>before>0&&(value===0||(before>=10&&value*2<=before));
    const drop=dropped(n);
    // Manter os alertas do Mac ao reconstruir o servidor. Uma alteração
    // já reconhecida não deve reabrir quando a resposta se perde.
    const lost=interrupted.includes(k)&&(!Number.isFinite(last)||lostAt>last)&&
      (!Object.hasOwn(lows,k)||dropped(lows[k]));
    const recovered=resume||lost;
    if(open||drop||recovered){
      const low=lost?Math.min(n,lows[k]??n):n;
      const worse=!open||low<open.low||(open.current>=before&&drop);
      alerts[k]={id:worse?stamp:open.id,before,current:n,low:worse?low:open.low};
      baseline[k]=before;
    }else baseline[k]=n;
  }
  const review={stamp,counts,baseline,alerts};
  if(prev.empty&&at<=Date.parse(prev.emptyLast||prev.empty)){
    review.empty=prev.empty;
    review.emptyLast=prev.emptyLast||prev.empty;
  }
  return {review};
}
export function confirmChange(prev,{group,stamp,id}){
  const alert=prev?.alerts?.[group];
  if(!alert||!Object.hasOwn(prev.alerts,group)||!prev.stamp||stamp!==prev.stamp||id!==alert.id||
      (!groups.includes(group)&&group!=='setup'))return {error:409};
  const alerts={...prev.alerts},baseline={...prev.baseline};
  delete alerts[group];
  if(group!=='setup')baseline[group]=prev.counts[group];
  return {review:{...prev,alerts,baseline}};
}
export function confirmation(review,exportedAt){
  return {exportedAt,hold:!!review.empty||!!Object.keys(review.alerts).length,reduced:groups.filter(k=>review.alerts[k]),baseline:review.baseline};
}
