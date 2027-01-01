// Ensaio de recuperação sem conexão com servidor. O banco só existe durante o teste.
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { columns } from '../supabase/functions/ug-backup/export.js';

const [zip,lib,mode]=process.argv.slice(2);
if(mode && mode!=='--integral')throw Error('Modo desconhecido');
if(!zip)throw Error('Informe o ZIP privado.');
const {PGlite}=await import(lib?pathToFileURL(resolve(lib)):'@electric-sql/pglite');
const folder=mkdtempSync(join(tmpdir(),'ug-local-'));
let db,failed=false;
try{
  execFileSync('python3',['-B','-c',`
from acervo import *
validate(sys.argv[1],previous=sys.argv[3]!='--integral')
root=Path(sys.argv[2])
with zipfile.ZipFile(sys.argv[1]) as z:
    doc=json.loads(z.read('universo.json'))
    (root/'universo.json').write_bytes(z.read('universo.json'))
    for obj in doc['covers']:
        p=root/'covers'/obj['name']
        p.parent.mkdir(parents=True,exist_ok=True)
        with p.open('xb') as out:
            out.write(z.read(obj['file']))
`,resolve(zip),folder,mode||""],{cwd:import.meta.dirname,stdio:"pipe"});
  const {data,covers,counts,exportedAt}=JSON.parse(readFileSync(join(folder,'universo.json')));
  const recovered={};
  for(const name of ['ug_grifos','ug_grifo_desk','ug_grifo_history']){
    if(!Object.hasOwn(counts,name)){counts[name]=0;data[name]=[];console.warn('Cópia anterior a '+name)}
  }
  if(!Object.hasOwn(counts,'ug_extra')){counts.ug_extra=0;data.ug_extra=[];console.warn('Cópia anterior ao Grifo Extra.')}
  if(Object.keys(counts).length!==Object.keys(columns).length)throw Error('Confira a versão do exportador.');
  db=new PGlite();
  // Recarregar primeiro as linhas das quais as demais dependem.
  if(mode==='--integral'){
    const {integral}=await import('./integral.mjs');
    Object.assign(recovered,await integral(db,data,counts));
    if(counts.cp_replies)console.warn('Respostas preservadas separadamente, sem comentários de terceiros.');
  }else await db.transaction(async tx=>{
    await tx.exec(readFileSync(new URL('recuperacao.sql',import.meta.url),'utf8'));
    for(const name of new Set(['works','cp_articles','ug_divulgacao','ug_letter_issues',...Object.keys(columns)])){
      const t=(['ug_letter_issues','ug_letter_history','ug_wa_groups'].includes(name)?'private.':'public.')+name;
      const rows=name==='ug_envios'?data[name].map(row=>({archive:null,...row})):data[name];
      for(let i=0;i<rows.length;i+=50)
        await tx.query('insert into '+t+' select * from jsonb_populate_recordset(null::'+t+', $1::jsonb)',[JSON.stringify(rows.slice(i,i+50))]);
      recovered[name]=(await tx.query('select count(*)::int n from '+t)).rows[0].n;
      if(recovered[name]!==counts[name])throw Error('Contagem diferente em '+name);
      // Compara também os valores após a leitura com os do arquivo, incluindo IDs e vínculos.
      const result=await tx.query('select exists ((select to_jsonb(r) from '+t+' r) except all (select value from jsonb_array_elements($1::jsonb))) as changed',[JSON.stringify(rows)]);
      if(result.rows[0].changed)throw Error('Conteúdo divergente em '+name);
    }
  });
  for(const c of covers){
    const raw=readFileSync(join(folder,'covers',c.name));
    if(createHash('sha256').update(raw).digest('hex')!==c.sha256)throw Error('Imagem divergente');
  }
  recovered.covers=covers.length;
  console.log(JSON.stringify({exportedAt,recovered,bytes:covers.reduce((n,c)=>n+c.size,0)}));
}catch(e){
  console.error(e.message?.startsWith('Ensaio interrompido em ')?e.message:'Falha na recuperação. Confira o arquivo e a versão do exportador.');
  failed=true;
}finally{
  try{await db?.close()}finally{rmSync(folder,{recursive:true,force:true})}
}
// O encerramento do PostgreSQL embutido pode redefinir o código de saída.
if(failed)process.exitCode=1;
