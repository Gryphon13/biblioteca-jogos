import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gameName} from '../mercado.js';
import {pageSize,pack} from '../catalogos.js';

const dir=process.argv[2]||'data';
const read=k=>JSON.parse(readFileSync(dir+'/'+k+'.json','utf8'));
const save=(k,v)=>writeFileSync(dir+'/'+k+'.json',JSON.stringify(v)+'\n');
const names=new Set(read('games').filter(g=>!g.deletedAt).map(g=>gameName(g.title)));
for(const title of Object.keys(read('store').library||{}))names.add(gameName(title));
if(process.env.GITHUB_ACTIONS){
  try{
    const config=readFileSync('boot.js','utf8');
    const base=config.match(/supabaseUrl:"(https:\/\/[a-z0-9]+\.supabase\.co)"/)[1];
    const apikey=config.match(/publishableKey:"(sb_publishable_[\w-]+)"/)[1];
    for(let offset=0;;offset+=500){
      const r=await fetch(base+'/rest/v1/game_cards?select=title:data-%3E%3Etitle&order=id&limit=500&offset='+offset,
        {headers:{apikey},signal:AbortSignal.timeout(12000)});
      if(!r.ok)throw Error();
      const rows=await r.json();
      for(const row of rows)if(row.title)names.add(gameName(row.title));
      if(rows.length<500)break;
    }
  }catch{console.warn('::warning::Usando os títulos da edição local e do histórico de preços')}
}
mkdirSync(dir+'/partes',{recursive:true});
const shelf={};
for(const key of ['psn','xbox']){
  const {checked,games,history={}}=read(key);
  games.sort((a,b)=>b.discount-a.discount||a.price-b.price||a.title.localeCompare(b.title,'pt-BR'));
  const matches=games.filter(g=>names.has(gameName(g.title.split(/\s+[-–—:]\s+(?=DLC\b|expans[aã]o\b|expansion\b|season pass\b|passe de temporada\b)/i)[0])));
  shelf[key]={checked,games:matches.map(g=>({...g,history:history[g.id]||[]}))};
  save('partes/'+key,{checked,rows:games.map(pack)});
  for(let i=0;i<games.length;i+=pageSize){
    save('partes/'+key+'-'+i/pageSize,games.slice(i,i+pageSize).map(g=>[g.id,g.price,g.image,history[g.id]||[]]));
  }
}
save('precos-acervo',shelf);
