// Datas civis de Brasília, independentemente do fuso do aparelho.
const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
const words={mira:'Escolhido',video:'Fixado',news:'Fixada'};
export function ageTag(section,start,now=Date.now()){
  if(!/^\d{4}-\d\d-\d\d$/.test(start)||!Number.isFinite(Date.parse(start))||!Object.hasOwn(words,section))return '';
  const days=Math.max(0,(Date.parse(day.format(now))-Date.parse(start))/86400000);
  const since=days?'há '+days+(days===1?' dia':' dias'):'hoje';
  const label=words[section];
  return '<time class="ug-age'+(days>=11?' ug-age-old':'')+'" datetime="'+start+'" data-area="'+section+
    '" title="'+label+' em '+start.split('-').reverse().join('/')+'">'+label+' '+since+'</time>';
}
export function refreshAges(root){
  for(const el of root.querySelectorAll('time.ug-age')){
    const html=ageTag(el.dataset.area,el.dateTime);
    if(html!==el.outerHTML)el.outerHTML=html;
  }
}
