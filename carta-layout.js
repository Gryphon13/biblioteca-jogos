// Mesmo conteúdo na prévia, na edição pública e no e-mail.
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function safe(s){
  try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}
}
export function valid(l){
  if(!l||!Array.isArray(l.blocks)||l.blocks.length>35||JSON.stringify(l).length>49000)return false;
  const ok=(v,n)=>typeof v==='string'&&v.length<=n;
  return ok(l.preheader,150)&&ok(l.intro,2000)&&ok(l.closing,2000)&&l.blocks.every(b=>b&&ok(b.title,300)&&
    ok(b.group,80)&&ok(b.source??'',120)&&ok(b.note??'',2500)&&ok(b.image??'',1800)&&ok(b.url??'',1800)&&
    (b.hidden||(b.title.trim()&&(!b.url||safe(b.url))&&(!b.image||safe(b.image))))&&
    (!b.mark||(Array.isArray(b.mark)&&b.mark.length===2&&b.mark.every(Number.isInteger)&&b.mark[0]>=0&&b.mark[0]<b.mark[1]&&b.mark[1]<=b.note?.length)));
}
export function visible(l){return l.blocks.filter(b=>!b.hidden)}
export function plain(l){
  let last='';
  return ['Carta do Grifo',l.intro,...visible(l).map(b=>{
    const label=last!==b.group?b.group:'';last=b.group;
    return [label,b.title,b.source,b.note,b.url].filter(Boolean).join('\n');
  }),l.closing].filter(Boolean).join('\n\n');
}
export function markup(l,exit=''){
  const br=s=>escape(s).replace(/\n/g,'<br>');
  const link=(url,html)=>safe(url)?'<a style="color:#90d7ff;text-decoration:none" rel="noopener noreferrer" target="_blank" href="'+escape(safe(url))+'">'+html+'</a>':html;
  let last='';
  return '<div style="max-width:620px;margin:auto;background:#101926;color:#f6f8ff;font:16px/1.6 Arial,sans-serif;overflow-wrap:anywhere;text-align:left">'+
    '<div style="display:none;max-height:0;overflow:hidden">'+br(l.preheader)+'</div>'+
    '<div style="padding:22px 6%;border-top:4px solid #86dcff"><div style="font-size:13px;letter-spacing:2px;color:#90d7ff">UNIVERSO GRYPHON</div>'+
    '<div style="font:700 32px/1.25 Georgia,serif;margin:4px 0 16px">Carta do Grifo</div>'+br(l.intro)+
    visible(l).map(b=>{
      const group=b.group!==last&&b.group?'<div style="color:#f5b4c8;font-weight:bold;padding-top:24px">'+br(b.group)+'</div>':'';
      last=b.group;
      const [a,z]=b.mark||[],s=b.note||'';
      const note=a>=0&&z>a&&z<=s.length?br(s.slice(0,a))+'<span style="color:#121620;background:#ffd67d">'+br(s.slice(a,z))+'</span>'+br(s.slice(z)):br(s);
      return group+'<div style="border-top:1px solid #344359;padding:16px 0;margin-top:6px">'+
        (safe(b.image)?link(b.url,'<img alt="" width="500" style="display:block;width:100%;max-width:100%;max-height:265px;object-fit:contain;background:#0c1320;margin-bottom:12px" src="'+escape(safe(b.image))+'">'):'')+
        '<div style="font:700 21px/1.3 Georgia,serif">'+link(b.url,br(b.title)+(safe(b.url)?' ↗':''))+'</div>'+
        (b.source?'<div style="font-size:14px;color:#b6c7df">'+br(b.source)+'</div>':'')+
        (note?'<div style="margin-top:10px">'+note+'</div>':'')+'</div>';
    }).join('')+'<div style="border-top:1px solid #344359;padding:20px 0">'+br(l.closing)+'</div>'+
    '<div style="font-size:13px;color:#b6c7df">Universo Gryphon · '+link('https://www.universogryphon.com.br/','Visitar o site')+
    (exit?'<br>'+link(exit,'Cancelar inscrição em um clique'):'')+'</div></div></div>';
}
