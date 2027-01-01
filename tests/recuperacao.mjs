// Ensaio sintético sem dados pessoais. Passe o caminho do módulo PGlite local.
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
    if(!error){
      assert.equal(result.status,0,result.stderr);
      const {recovered}=JSON.parse(result.stdout);
      for(const name of ['works','games','ug_divulgacao'])assert.equal(recovered[name],1);
      assert.deepEqual(readdirSync(dir).filter(x=>x.startsWith('ug-local-')),[]);
      return;
    }
    assert.equal(result.status,1);
    assert.match(result.stderr,error);
    assert.doesNotMatch(result.stderr,/nome-reservado|confidencial|Traceback/);
    assert.equal(result.stdout,'');
    assert.deepEqual(readdirSync(dir).filter(x=>x.startsWith('ug-local-')),[]);
  };
  try{
    check(/Falha na recuperação/);
    const data=Object.fromEntries(Object.keys(columns).map(k=>[k,[]]));
    const date='2026-12-25T00:00:00Z',id='00000000-0000-4000-8000-000000000003';
    data.games.push({id,data:{id,title:'Jogo sintético',notes:'confidencial'},updated_at:date});
    data.works.push({id:'livro',kind:'Livro',title:'confidencial',creator:'',cover:'',link:'',editions:[],rating:null,description:'',
      published:false,collected:true,genres:[],reference_cover:'',recommended:false,watched:false,watch_status:null,
      personal_note:'',personal_mark:null,external_score:null,score_url:null,score_date:null,services:[],watch_url:null,services_date:null});
    data.ug_divulgacao.push({id:'teste',status:'draft',revision:1,updated_at:date,approved_at:null,
      content:{storyOnly:true,headline:'Sequência de teste',items:Array.from({length:5},(_,i)=>({title:'Imagem '+i,photo:'x'.repeat(320000)}))}});
    data.ug_envios.push({post:'teste',revision:1,state:'sent',due:date,updated:date,link:null,collaboration:'solo',manual:true,
      archive:{version:1,works:['livro'],thumb:'/9j/abcd'}});
    const pack=()=>{
      const fixture=spawnSync('python3',['-B','-c',`
import json,sys,zipfile
with zipfile.ZipFile(sys.argv[1],'w') as z:
    for name,content in json.load(sys.stdin).items():
        z.writestr(name,content)
`,file],{input:JSON.stringify(contents(data,date))});
      assert.equal(fixture.status,0);
    };
    pack();
    check();
    delete data.ug_envios[0].archive;
    pack();
    check();
    delete data.works[0].title;
    pack();
    check(/Falha na recuperação/);
    data.works[0].title='confidencial';
    data.works[0].id=null;
    pack();
    check(/interrompido em works/);
    console.log('ZIP com Story recuperado, arquivo ausente, coluna ausente e ID inválido recusados, sem expor dados nem deixar temporários');
  }finally{rmSync(dir,{recursive:true,force:true})}
}
