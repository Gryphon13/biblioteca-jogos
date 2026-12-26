// O texto não passa por resumos automáticos. Só os trechos marcados entram na pauta.
let next;
export function openPost(id){next=id;location.hash='divulgacao'}
export function takePost(){const id=next;next=null;return id}
export function extraPost(row,body,parts,address){
  if(!parts.length||parts.length>3||
    parts.some(t=>!t.trim()||t.length>550||!body.includes(t)))throw Error('Seleção inválida');
  const scene='extra:'+row.id,section='#extras/'+row.id;
  const editionLink=row.published_at?(address||'https://www.universogryphon.com.br/'+section):'';
  return {kind:'Grifo Extra',extraId:row.id,extraStamp:row.updated_at,section,...(!row.published_at?{extraStale:true}:{}),
    editorial:true,palette:'ocre',headline:row.title,subtitle:'Fábio Souza',delivery:'manual',
    date:new Date().toISOString().slice(0,10),
    items:[...parts.map((line,i)=>({title:'Trecho '+(i+1),tag:'Fábio Souza',line,scene})),
      {title:'Grifo Extra',line:row.title,tag:'Leia no Universo Gryphon',scene}],
    ...(editionLink?{editionLink}:{}),
    caption:[row.title,...parts,...(editionLink?[editionLink]:[])].join('\n\n')};
}
export function restoredContent(row,next,source){
  const c=row.content;
  if(row.status==='archived'&&next==='draft'&&c.extraId&&
    (source?.id!==c.extraId||extraWarning(c,source)))return {...c,extraStale:true};
  return c;
}
export function extraWarning(c,row){
  if(!row?.published_at)return 'Divulgação bloqueada até publicar o Grifo Extra e revisar o material.';
  if(c.extraStale||Date.parse(c.extraStamp)!==Date.parse(row.updated_at))return 'Material desatualizado. Confira o texto e revise as artes antes de aprovar novamente.';
  return '';
}
