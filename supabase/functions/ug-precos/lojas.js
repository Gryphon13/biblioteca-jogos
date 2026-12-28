import {isbnOf,group,norm} from '../../../mercado.js';

const board={'carcassonne':'carcassonne','everdell':'everdell','wingspan':'wingspan','dixit 2 edicao':'dixit'};
const vinyl={
  'abbey road':['the-beatles-abbey-road-capa-digitalizada-o','beatles'],
  'elis and tom':['elis-tom-elis-regina-e-tom-jobim','elis'],
  'breakfast in america':['supertramp-breakfast-in-america-picture-disc-importado','supertramp'],
  'the dark side of the moon':['pink-floyd-the-dark-side-of-the-moon','pink floyd']
};
const hosts=new Map([['www.borbagames.com.br','Borba Games'],['vinilrecords.com.br','Vinil Records'],['sebodomessias.com.br','Sebo do Messias']]);
export function sources(w,links){
  const list=[],name=norm(w.title),isbn=isbnOf(w);
  if(group(w.kind)==='Leitura'&&isbn)list.push({isbn,shop:'Martins Fontes Paulista',url:'https://www.martinsfontespaulista.com.br/api/catalog_system/pub/products/search?fq=alternateIds_Ean:'+isbn});
  if(isbn&&group(w.kind)==='Leitura')list.push({shop:'Sebo Espaço Literário',sebo:true,url:'https://www.seboespacoliterario.com.br/buscar?q='+encodeURIComponent(w.title)});
  if(w.kind==='LP'&&w.creator)list.push({shop:'iMusic',lp:true,url:'https://imusic.com.br/vinyl/search?query='+encodeURIComponent(w.title)});
  if(w.kind==='Board game'&&board[name])list.push({url:'https://www.borbagames.com.br/'+board[name],match:board[name]});
  const disk=vinyl[name];
  if(w.kind==='LP'&&disk&&norm(w.creator).includes(disk[1]))list.push({url:'https://vinilrecords.com.br/produto/'+disk[0]+'/',match:disk[1]});
  for(const l of links.filter(l=>l.key===w.id&&l.label==='Monitorar loja')){
    try{
      const u=new URL(l.url);
      if(hosts.has(u.hostname)&&u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&!u.search&&!u.hash&&!list.some(p=>p.url===u.href))list.push({url:u.href,manual:true});
    }catch{}
  }
  return list.map(p=>({...p,shop:p.shop||hosts.get(new URL(p.url).hostname),w,id:w.id+'|'+p.url}));
}
// A loja pode exigir validação interativa no HTML. Consulte o catálogo público
// por slug e só aceite o endereço exato da prensagem vinculada.
export function vinylCatalog(p){
  if(p.shop!=='Vinil Records')return;
  const slug=p.url.match(/^https:\/\/vinilrecords\.com\.br\/produto\/([a-z0-9-]+)\/?$/)?.[1];
  if(slug)return 'https://vinilrecords.com.br/wp-json/wc/store/v1/products?slug='+slug;
}
function vinylProduct(p,body){
  const rows=JSON.parse(body);
  if(!Array.isArray(rows))throw Error('Catálogo inválido');
  if(!rows.length)return null;
  const x=rows.find(a=>a.permalink?.replace(/\/$/,'')===p.url.replace(/\/$/,''));
  if(!x||typeof x.is_in_stock!=='boolean')throw Error('Produto divergente');
  if(!x.is_in_stock||x.is_purchasable===false||x.is_on_backorder)return null;
  const prices=x.prices;
  if(prices?.currency_code!=='BRL'||prices.currency_minor_unit!==2||!/^\d+$/.test(prices.price)||prices.price_range)throw Error('Preço indisponível');
  const name=decode(x.name.replace(/&#82[12][01];/g,'-'));
  const tags=norm([name,...(x.categories||[]).map(a=>a.slug)].join(' '));
  const condition=/\blacrad[oa]s?\b/.test(tags)?'Novo':/\busad[oa]s?\b/.test(tags)?'Usado':'Estado a confirmar';
  return {name,image:x.images?.[0]?.src,condition,offers:[{availability:'InStock',priceCurrency:'BRL',price:Number(prices.price)/100,regular:Number(prices.regular_price)}]};
}
export function bookBatches(list,size=10){
  const groups=[];
  for(let i=0;i<list.length;i+=size){
    const batch=list.slice(i,i+size);
    const url=batch[0].url+batch.slice(1).map(p=>'&fq=alternateIds_Ean:'+p.isbn).join('');
    groups.push({url,batch});
  }
  return groups;
}
function jsonld(s){
  for(const block of s.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)){
    try{
      const doc=JSON.parse(block[1]);
      const product=(doc['@graph']||[doc]).flat().find(x=>x['@type']==='Product');
      if(product)return product;
    }catch{}
  }
  throw Error('Ficha indisponível');
}
export function parse(p,s){
  const {w,shop,id,isbn}=p;
  let url=p.url,price,original,image='',condition='Novo',edition='Outra edição ou edição a conferir',description='';
  if(p.lp||p.sebo){
    const data=p.lp?record(w,s):secondhand(p,s);
    return data?{work:w.id,title:w.title,platform:'',department:group(w.kind),id,shop,discount:0,image:w.cover||'',currency:'BRL',...data}:null;
  }
  if(isbn){
    const data=JSON.parse(s);
    const sku=data.flatMap(product=>product.items.map(item=>({item,product}))).find(a=>a.item.ean===isbn);
    if(!sku){
      if(data.some(product=>!product.items.some(item=>/^\d{8,14}$/.test(item?.ean))))throw Error('Catálogo sem EAN');
      return null;
    }
    const offers=sku.item.sellers.map(a=>a.commertialOffer);
    const o=offers.filter(a=>a?.AvailableQuantity>0&&a.Price>0&&a.IsAvailable!==false).sort((a,b)=>a.Price-b.Price)[0];
    if(!o){
      if(offers.length&&offers.every(a=>a?.AvailableQuantity===0||a?.IsAvailable===false))return null;
      throw Error('Oferta incompleta');
    }
    url=sku.product.link;
    if(new URL(url).origin!==new URL(p.url).origin)throw Error('Origem divergente');
    price=Math.round(o.Price*100);original=Math.round(o.ListPrice*100);edition='ISBN '+isbn;
    image=sku.item.images[0]?.imageUrl;
    description=sku.product.brand;
  }else{
    const catalog=vinylCatalog(p)&&s.trimStart().startsWith('[');
    const product=catalog?vinylProduct(p,s):jsonld(s);
    if(!product)return null;
    if(p.match&&!norm(product.name).includes(p.match))throw Error('Produto divergente');
    const offers=[product.offers].flat();
    const o=offers.find(x=>x?.priceCurrency==='BRL'&&/\bInStock$/.test(x.availability)&&Number(x.price)>0);
    if(!o){
      if(offers.length&&offers.every(x=>/\b(OutOfStock|SoldOut|Discontinued|BackOrder|PreOrder)$/.test(x?.availability)))return null;
      throw Error('Oferta incompleta');
    }
    if(catalog)original=o.regular;
    condition=catalog?product.condition:shop==='Sebo do Messias'?'Sebo':/UsedCondition$/.test(o.itemCondition)?'Usado':/NewCondition$/.test(o.itemCondition)?'Novo':'';
    if(!condition)throw Error('Estado do exemplar ausente');
    description=product.name;
    price=Math.round(Number(o.price)*100);
    image=[product.image].flat()[0];
  }
  if(!Number.isInteger(price)||price<1)throw Error('Preço inválido');
  if(!(original>price))original=null;
  return {work:w.id,title:w.title,platform:'',department:group(w.kind),url,id,shop,price,original,
    discount:original?Math.round(100*(1-price/original)):0,condition,edition,description,image:typeof image==='string'&&image.startsWith('https://')?image:w.cover||'',currency:'BRL'};
}

// Uma busca sem correspondência não prova falta de estoque. Exigir ao menos
// sinais da loja para não confundir uma página de bloqueio com busca vazia.
export function searchPage(p,html){
  const title=html.match(/<title[^>]*>([^<]*)/i)?.[1]||'';
  if(/cf-challenge|challenge-platform/i.test(html)||
    /\b(?:access denied|acesso negado|just a moment|captcha|aguarde|error|erro)\b/i.test(title)||
    /\b403\W*forbidden\b|^\s*forbidden\s*$/i.test(title))return false;
  return p.lp?/<article class="search-teaser|<title[^>]*>[^<]*imusic\b/i.test(html):
    /<div class="listagem-item |itemprop="(?:price|availability)"|<title[^>]*>[^<]*sebo espa[cç]o liter[aá]rio/i.test(html);
}

const decode=s=>s.replaceAll('&amp;','&').replaceAll('&#039;',"'").replaceAll('&quot;','"');
export function record(w,s){
  const list=[];
  const clean=t=>norm(t).replace(/^the /,'');
  for(const [a] of s.matchAll(/<article class="search-teaser[^"]*">[\s\S]*?<\/article>/gi)){
    const info=a.match(/href="(\/music\/(\d{12,14})\/[^"?\s]+)"\s+title="([^"]+)"/);
    const fmt=a.match(/item-teaser__format">\s*(LP(?:\s*×\s*\d+)?)\s*</i);
    const cost=a.match(/teaser-cta__price">\s*R\$\s*([\d.]+,\d\d)\s*</);
    if(!info||!fmt||!cost||!a.includes('aria-label="Comprar"')||!/item-teaser__stock">\s*Em estoque\s*</i.test(a))continue;
    const [artist,title]=decode(info[3]).split(' · ');
    if(!title||!artist||clean(artist)!==clean(w.creator))continue;
    const album=title.split(' (LP)')[0];
    if(clean(album)!==clean(w.title)&&clean(album.replace(/ - \d+(?:th|st|nd|rd) Anniversary.*$/i,''))!==clean(w.title))continue;
    const price=Number(cost[1].replaceAll('.','').replace(',',''));
    const exact=w.editions?.some(e=>e.split(/\D+/).includes(info[2]));
    list.push({url:'https://imusic.com.br'+info[1],price,condition:'Novo',image:decode(a.match(/src="(https:\/\/imusic\.b-cdn\.net\/[^"]+)"/)?.[1]||''),
      description:decode(info[3])+' · '+fmt[1]+' · Produto importado. Confira frete e tributos no checkout.',
      edition:exact?'EAN do acervo · '+info[2]:'Prensagem a conferir · EAN '+info[2],exact});
  }
  return list.sort((a,b)=>Number(b.exact)-Number(a.exact)||a.price-b.price)[0];
}
export function seboLink(w,s){
  for(const card of s.split('<div class="listagem-item ').slice(1)){
    const url=card.match(/href="(https:\/\/www\.seboespacoliterario\.com\.br\/(?:produto\/)?livro-[a-z0-9-]+(?:\.html)?)"/)?.[1];
    if(!url||card.slice(0,110).includes('indisponivel')||!card.includes('data-sell-price='))continue;
    if(norm(url).includes('livro '+norm(w.title)+' ')&&/usado|seminovo/.test(url))return url;
  }
}
export function secondhand(p,s){
  const price=Number(s.match(/itemprop="price" content="([\d.]+)"/)?.[1]);
  if(!price||!s.includes('itemprop="priceCurrency" content="BRL"')||!s.match(/itemprop="availability" content="https?:\/\/schema.org\/InStock"/))return null;
  const isbn=isbnOf({editions:[s.match(/isbn:\s*([\dX-]+)/i)?.[0]||'']});
  if(!isbn||isbn!==isbnOf(p.w))return null;
  return {url:p.url,condition:'Sebo',description:'Exemplar usado',edition:'ISBN '+isbn,price:Math.round(price*100)};
}
