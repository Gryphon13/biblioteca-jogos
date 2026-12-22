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
