// Índice pesquisável. Imagem e histórico ficam nas partes da edição.
export const pageSize=100;
export function pack(g){
  const prefix='https://store.playstation.com/pt-br/product/';
  const url=g.shop==='PS Store'&&g.url===prefix+g.id.slice(9)?null:g.url;
  return [g.id,g.title,g.price,g.discount,g.original,g.until,url,g.member];
}
export function unpack(row,name,i){
  const [id,title,price,discount,original,until,url,member]=row;
  const ps=name==='psn';
  return {id,title,price,discount,original,until,member,
    url:url||'https://store.playstation.com/pt-br/product/'+id.slice(9),
    platform:ps?'PlayStation':'Xbox',shop:ps?'PS Store':'Xbox',currency:'BRL',
    department:'Games',part:name+'-'+Math.floor(i/pageSize)};
}

const pending=new Map();
export function details(item,read){
  if(!pending.has(item.part)){
    pending.set(item.part,read('partes/'+item.part,true).catch(error=>{
      pending.delete(item.part);
      throw error;
    }));
  }
  return pending.get(item.part).then(rows=>{
    const row=rows.find(r=>r[0]===item.id&&r[1]===item.price);
    if(row){item.image=row[2];item.history=row[3];delete item.part}
    return !!row;
  });
}

// Uma linha por oferta equivalente. Cada versão conserva o endereço do produto.
export function groupOffers(items){
  const rows=[],seen=new Map();
  for(const item of items){
    if(item.work||(item.department&&item.department!=='Games')){rows.push(item);continue}
    const k=JSON.stringify([item.shop||'Steam',item.title.normalize('NFC').trim().toLowerCase(),
      item.price,item.currency||'BRL',!!item.member,item.condition||'Novo',item.edition||'']);
    if(!seen.has(k)){seen.set(k,rows.length);rows.push(item);continue}
    const i=seen.get(k),prev=rows[i],versions=prev.variants||[prev];
    if(!versions.some(v=>v.url===item.url))rows[i]={...prev,variants:[...versions,item]};
  }
  return rows;
}
export function versionName(item){
  const id=item.id||'';
  if(item.shop==='PS Store'){
    if(/-PPSA\d+/i.test(id))return 'PS5';
    if(/-CUSA\d+/i.test(id))return 'PS4';
  }
  return item.platform||item.shop||'Loja';
}
