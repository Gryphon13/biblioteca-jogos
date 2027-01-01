// Catálogo da instalação real em PostgreSQL descartável. Nunca abre o ZIP ou a rede.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {columns} from '../supabase/functions/ug-backup/export.js';
import {integral} from '../mac/integral.mjs';

// A lista é independente do exportador. Toda coluna nova em tabela de conteúdo
// exige uma decisão, mesmo quando a tabela não tem uma única linha.
const aliases={
  cp_replies:'public.cp_comments',own_contributions:'public.contributions',
  ug_letter_issues:'private.ug_letter_issues',ug_letter_history:'private.ug_letter_history',
  ug_wa_groups:'private.ug_wa_groups'
};
const skipFields={
  'public.games':{owner_id:'A conta é vinculada no destino.'},
  'public.contributions':{author:'Somente contribuições do dono. A conta é vinculada no destino.'},
  'public.cp_comments':{author:'Conta do leitor.',alias:'Nome do leitor.',message:'Mensagem de terceiro.',
    approved:'Moderação da mensagem de terceiro.',created_at:'Metadado do leitor. Só a resposta autoral é copiada.'},
  'private.ug_letter_issues':{audience:'A distribuição e seus destinatários não são restaurados.'},
  'public.ug_envios':{result:'Retorno do serviço externo.',media_id:'Identificador externo.',
    container:'Contêiner temporário da Meta.',files:'Arquivos temporários de envio.'}
};
const skipped=new Map();
function exclude(schema,names,reason){
  for(const name of names.split(' '))skipped.set(schema+'.'+name,reason);
}
exclude('private','ug_cover_age','Contadores e recibos operacionais. Não reenviar lembretes antigos ao restaurar.');
exclude('private','contact_quota cp_sync_ticket ug_last_command ug_letter_usage','Limites ou autorizações transitórias.');
exclude('private','cp_delivery ug_letter_members ug_letter_receipts','Destinatários, confirmações e dados de entrega.');
exclude('private','cp_health ug_letter_health ug_backup_health ug_letter_sender','Estado das integrações e configuração local.');
exclude('private','ug_scan_batch ug_scan_calibration','Coleta temporária e calibração.');
exclude('private','ug_detail ug_extra_counts ug_paths ug_share_counts ug_substack_daily ug_traffic ug_wa_counts','Medições de acesso.');
exclude('public','ug_link_hits','Medições de acesso.');
exclude('public','ug_checks ug_link_service ug_price_runs ug_scans','Verificações e execução das rotinas.');
exclude('public','ug_ig_access library_owner','Credenciais e vínculo da conta.');
exclude('public','ug_kit_email ug_story_email','Filas e registros de envio de material ao proprietário.');
exclude('public','ug_preview_cards ug_prices game_cards ug_grifo_reader ug_linkable','Projeções, prévias e dados externos regeneráveis.');
exclude('ug_dispatch','cards_queue preview_queue','Filas de publicação não podem ser repetidas automaticamente.');
function compare(rows,model){
  const expected=new Map();
  const omitted=new Set(skipped.keys());
  for(const {name,fields} of rows){
    if(omitted.delete(name))continue;
    const hidden=Object.keys(skipFields[name]||{});
    for(const key of hidden)assert.ok(fields.includes(key),'Exclusão desatualizada em '+name+'.'+key);
    expected.set(name,fields.filter(key=>!hidden.includes(key)).sort());
  }
  assert.deepEqual([...omitted],[],'Revisar tabelas excluídas que deixaram de existir.');
  for(const [key,value] of Object.entries(model)){
    const name=aliases[key]||'public.'+key;
    assert.deepEqual(value.split(',').sort(),expected.get(name),'Revisar colunas de '+name);
    expected.delete(name);
  }
  assert.deepEqual([...expected.keys()],[],'Tabela nova precisa de decisão sobre o backup.');
}
if(!process.argv[2]?.endsWith('index.js'))throw Error('Informe o caminho do módulo PGlite (dist/index.js).');
if(process.argv[2]){
  const {PGlite}=await import(pathToFileURL(process.argv[2]));
  const db=new PGlite();
  try{
    const date='2026-12-25T00:00:00Z',id='00000000-0000-4000-8000-000000000003';
    const data=Object.fromEntries(Object.keys(columns).map(key=>[key,[]]));
    // O atalho inativo não pode reabrir. Os rascunhos e o histórico ficam privados.
    data.ug_links.push({slug:'teste-inativo',title:'Teste',target:'#inicio',kind:'permanent',active:false,
      expires:null,created:date,updated:date,origin:null,custom:false});
    for(const target of ['#obra/privado','#contraponto/ler/privado']){
      data.ug_links.push({...data.ug_links[0],slug:'oculto-'+data.ug_links.length,active:true,target});
    }
    data.games.push({id,data:{id,title:'Teste',notes:'Reservado'},updated_at:date});
    data.ug_divulgacao.push({id:'teste',status:'draft',revision:2,content:{headline:'Teste'},updated_at:date,approved_at:null});
    data.ug_envios.push({post:'teste',revision:1,state:'failed',due:date,updated:date,link:null,collaboration:'solo',manual:false,archive:{version:3,works:['exemplo'],thumb:'/9j/AAAA',reviewWorks:true}});
    data.ug_rank_versions.push({post:'teste',revision:1,content:{headline:'Anterior'},saved_at:date});
    data.ug_extra.push({id,title:'Teste',body:'Reservado',alt:'',jpeg:null,revision:1,updated_at:date,published_at:null,featured:false});
    data.ug_grifo_desk.push({id,revision:2,content:{headline:'Teste'},updated_at:date});
    data.ug_grifo_history.push({id,revision:1,content:{headline:'Anterior'},updated_at:date});
    data.ug_grifos.push({id,revision:1,content:{headline:'Anterior',items:[]},updated_at:date,published_at:date,featured:false});
    data.ug_story_captions.push({post:'teste',caption:'Legenda em revisão'});
    data.ug_watch.push({key:'teste',title:'Teste',platform:'',target:1000,condition:'Novo',notified_at:null,created_at:date});
    for(const published of [false,true]){
      const ref=published?'publico':'privado',status=published?'published':'draft';
      data.works.push({id:ref,kind:'Livro',title:'Obra '+ref,creator:'',cover:'',link:'',editions:[],rating:null,description:'',
        published,collected:true,genres:[],reference_cover:'',recommended:false,watched:false,watch_status:null,
        personal_note:'',personal_mark:null,external_score:null,score_url:null,score_date:null,services:[],watch_url:null,services_date:null});
      data.cp_articles.push({id:ref,status,content:{title:'Ensaio'},published_at:published?date:null,updated_at:date,revision:1});
      data.cp_desk.push({id:ref,revision:2,base:1,content:{title:'Em revisão'},status:'draft',changed_at:date,
        synced_at:null,synced_revision:null,substack_id:null,conflict:null,resolved:null});
      data.cp_history.push({id:ref,revision:1,content:{title:'Anterior'},status,changed_at:date});
    }
    const counts=Object.fromEntries(Object.entries(data).map(([key,rows])=>[key,rows.length]));
    await integral(db,data,counts);
    assert.deepEqual((await db.query("select archive from ug_envios where post='teste'")).rows[0].archive,
      {version:3,works:['exemplo'],thumb:'/9j/AAAA',reviewWorks:true});
    const {rows}=await db.query(`select table_schema||'.'||table_name as name,array_agg(column_name::text) as fields
      from information_schema.columns where table_schema in ('private','public','ug_dispatch')
      group by table_schema,table_name order by 1`);
    compare(rows,columns);
    assert.throws(()=>compare(rows,{...columns,ug_links:columns.ug_links.replace(',active,',',')}),/public.ug_links/);
    assert.throws(()=>compare(rows,{...columns,ug_envios:columns.ug_envios+',files'}),/public.ug_envios/);
    assert.equal((await db.query("select active from ug_links where slug='teste-inativo'")).rows[0].active,false);
    await db.exec('set role anon');
    assert.deepEqual((await db.query('select revision,headline from ug_grifo_reader')).rows,[{revision:1,headline:'Anterior'}]);
    console.log('Backup · colunas e exclusões verificadas em '+rows.length+' tabelas e views. Ensaio isolado das três permissões OK.');
  }finally{await db.close()}
}
