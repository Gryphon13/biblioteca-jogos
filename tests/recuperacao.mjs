// Testes negativos sem dados pessoais. Passe o caminho do módulo PGlite local.
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
import {columns,contents} from '../supabase/functions/ug-backup/export.js';
if(!process.argv[2]?.endsWith('index.js'))throw Error('Informe o caminho do módulo PGlite (dist/index.js).');
if(process.argv[2]){
  const dir=mkdtempSync(join(tmpdir(),'ug-negativo-'));
  const file=join(dir,'nome-reservado.zip');
  const check=error=>{
    const result=spawnSync(process.execPath,['mac/recuperar.mjs',file,resolve(process.argv[2]),'--integral'],
      {env:{...process.env,TMPDIR:dir},encoding:'utf8',cwd:join(import.meta.dirname,'..')});
    assert.equal(result.status,1);
    assert.match(result.stderr,error);
    assert.doesNotMatch(result.stderr,/nome-reservado|confidencial|Traceback/);
    assert.equal(result.stdout,'');
    assert.deepEqual(readdirSync(dir).filter(x=>x.startsWith('ug-local-')),[]);
  };
  try{
    check(/Falha na recuperação/);
    const data=Object.fromEntries(Object.keys(columns).map(k=>[k,[]]));
    // Deliberadamente incompleto. A planilha tem as contagens certas.
    data.games.push({data:{title:'confidencial'}});
    data.works.push({title:'confidencial',kind:'LP',collected:true,recommended:false});
    const files=contents(data,new Date().toISOString());
    files['LEIA-ME.txt']='';
    const fixture=spawnSync('python3',['-B','-c',`
import json,sys,zipfile
with zipfile.ZipFile(sys.argv[1],'x') as z:
    for name,content in json.load(sys.stdin).items():
        z.writestr(name,content)
`,file],{input:JSON.stringify(files)});
    assert.equal(fixture.status,0);
    check(/interrompido em works/);
    console.log('ZIP ausente e coluna ausente recusados, sem expor dados nem deixar temporários');
  }finally{rmSync(dir,{recursive:true,force:true})}
}
