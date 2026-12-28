// Campos que fazem sentido apenas na mesma revisão.
const groups=[
  ['personal_note','personal_mark','rating'],
  ['watch_status','watched'],
  ['services','watch_url','services_date']
];
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

// A interface pode normalizar datas, espaços e listas. Comparamos a edição
// com o formulário inicial, mas o banco confere os valores originais exatos.
export function workChange(work,next,initial=work){
  const changed=Object.keys(next).filter(key=>!equal(initial[key],next[key]));
  const fields=new Set(changed);
  for(const group of groups)if(group.some(k=>fields.has(k)))for(const k of group)fields.add(k);
  // Ao tornar público, só vale a ficha que o dono efetivamente leu.
  const expected=next.published&&fields.has('published')?{...work}:{},changes={};
  for(const field of fields){
    expected[field]=work[field]??null;
    changes[field]=changed.includes(field)?next[field]:expected[field];
  }
  if(fields.has('services')||fields.has('watch_status'))expected.kind=work.kind;
  return {work_id:work.id,expected,changes};
}
