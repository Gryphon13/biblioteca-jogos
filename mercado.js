// Mesma regra de correspondência na vitrine e nos alertas.
export const norm=value=>String(value||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f™®©]/g,'').replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim();
export const gameName=s=>norm(s).replace(/ (?:para |for )?(?:ps[45]|playstation [45]|xbox one|xbox series x s|nintendo switch)(?: (?:and |e )?ps[45])?$/,'').trim();
export const ref=w=>w.kind&&w.kind!=='Game'?w.id:'game:'+gameName(w.title);
export const group=k=>k==='LP'?'LPs':k==='Board game'?'Jogos de mesa':'Leitura';
export const priceText=(n,c='BRL')=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:c}).format(n/100);
export function isbnOf(w){
  for(const ed of w.editions||[]){
    const num=ed.match(/\bISBN(?:-1[03])?\s*:?\s*([\d -]{9,17}[\dXx])\b/i)?.[1].replace(/\D(?!$)/g,'');
    if(!num||![10,13].includes(num.length))continue;
    if(num.length===10&&[...num].reduce((n,d,i)=>n+(10-i)*(d.toUpperCase()==='X'?10:+d),0)%11!==0)continue;
    const core=num.length===10?'978'+num.slice(0,-1):num.slice(0,12);
    const check=(10-[...core].reduce((n,d,i)=>n+d*(1+2*(i%2)),0)%10)%10;
    if(num.length===10||num===core+check)return core+check;
  }
  return '';
}
export function current(x,checked={},now=Date.now()){
  const stamp=Date.parse(x.seen||checked[x.shop]);
  return Number.isInteger(x.price)&&x.price>=0&&/^https:\/\//i.test(x.url)&&Number.isFinite(stamp)&&now-stamp<=72*3600000&&(!x.until||Date.parse(x.until)>now);
}
export const deal=x=>x.discount>0&&x.price!=null;
export function compatible(x,device){
  if(!device||device==='Todos')return true;
  if(device==='PlayStation')return x.platform==='PlayStation';
  if(device==='Switch')return x.platform==='Switch';
  if(/^PS/.test(device)){
    if(x.platform!=='PlayStation')return false;
    const explicit=norm(x.title).match(/\bps[345]\b/g);
    if(explicit)return explicit.includes(device.toLowerCase());
    if(/-PPSA/i.test(x.id))return device==='PS5';
    if(/-CUSA/i.test(x.id))return device==='PS4';
    return false;
  }
  return x.platform===device;
}
export const code=x=>x.work||'game:'+gameName(x.title);
export const denied=(links,key,url)=>links.some(l=>l.key===key&&l.label==='Ocultar'&&l.url===url);
export function hit(w,x){
  return code(x)===w.key&&compatible(x,w.platform)&&!x.member&&x.currency!=='USD'&&
    (w.condition==='Todos'||w.condition===(x.condition||'Novo'))&&
    (w.target==null?deal(x):x.price<=w.target);
}
export function lowest(x){
  return x.history?.length>=2&&x.price<=Math.min(...x.history.map(r=>r[1]));
}
