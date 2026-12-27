// Chamado somente com o PGlite em memória criado por recuperar.mjs. Nunca aceita URL.
import {readFileSync} from 'node:fs';
import {columns} from '../supabase/functions/ug-backup/export.js';
const sql=name=>readFileSync(new URL('../'+name+'.sql',import.meta.url),'utf8');
const owner='00000000-0000-4000-8000-000000000001';
const targets={
  own_contributions:'public.contributions',
  // Não inventar textos ou autores de comentários alheios para satisfazer a chave estrangeira.
  cp_replies:'local.respostas',
  ug_letter_issues:'private.ug_letter_issues',ug_letter_history:'private.ug_letter_history',
  ug_wa_groups:'private.ug_wa_groups'
};
export async function integral(db,data,counts){
  let stage='instalação';
  const recovered={};
  try{
    for(const file of ['tests/servicos-locais','banco/01-estrutura','banco/02-funcoes',
      'banco/03-regras','banco/04-agenda','grifo-nosso','previas-encadeadas']){
      stage=file;
      await db.exec(sql(file));
    }
    await db.transaction(async tx=>{
      const check=async (expr,label)=>{
        stage=label;
        if(!(await tx.query('select ('+expr+') as ok')).rows[0].ok)throw Error();
      };
      stage='conta fictícia e serviços inativos';
      await tx.exec(`
        insert into auth.users(id,email_confirmed_at) values('${owner}',now());
        insert into library_owner(owner_id) values('${owner}');
        set local test.uid='${owner}';
        create schema local;
        create table local.respostas(id uuid primary key,article text not null references cp_articles(id),reply text not null);
        insert into private.cp_health(heartbeat) values(null);
        insert into private.ug_letter_health default values;
        insert into private.ug_letter_sender values(true,'bloqueado@example.invalid',false);
        insert into public.ug_link_service default values;
      `);
      // Preservar datas e revisões. Só gatilhos de usuário nas tabelas de destino.
      // As chaves estrangeiras, restrições e o gerador de fichas públicas permanecem ativos.
      const order=new Set(['works','cp_articles','ug_grifo_desk','ug_divulgacao','ug_letter_issues',...Object.keys(columns)]);
      for(const name of order){
        stage=name;
        const target=targets[name]||'public.'+name;
        const fields=columns[name].split(',').map(x=>'"'+x+'"').join(',');
        const identity=({games:'owner_id',own_contributions:'author'})[name];
        if(name!=='games')await tx.exec('alter table '+target+' disable trigger user');
        const rows=data[name];
        const expected=columns[name].split(',').sort().join(',');
        if(rows.some(row=>Object.keys(row).sort().join(',')!==expected))throw Error();
        for(let i=0;i<rows.length;i+=25){
          await tx.query(`insert into ${target} (${fields}${identity?','+identity:''})
            select ${fields}${identity?',auth.uid()':''} from jsonb_populate_recordset(null::${target},$1::jsonb)`,
            [JSON.stringify(rows.slice(i,i+25))]);
        }
        if(name!=='games')await tx.exec('alter table '+target+' enable trigger user');
        recovered[name]=(await tx.query('select count(*)::int n from '+target)).rows[0].n;
        if(recovered[name]!==counts[name])throw Error();
        // É importante comparar inclusive o conteúdo JSON, os IDs e os instantes com microssegundos.
        const diff=await tx.query(`select exists(
          (select ${fields} from ${target}) except all
          (select ${fields} from jsonb_populate_recordset(null::${target},$1::jsonb))) as changed`,[JSON.stringify(rows)]);
        if(diff.rows[0].changed)throw Error();
      }
      await check("not exists(select from pg_trigger where not tgisinternal and tgenabled='D')",'gatilhos');
      await check("not exists(select from games where owner_id<>auth.uid()) and (select count(*) from game_cards)=(select count(*) from games) and not exists(select from games g left join game_cards c using(id) where c.data is distinct from private.game_card(g.data) or c.updated_at is distinct from g.updated_at)",'cartões');
      await check("not exists(select from ug_links where public.ng_go(slug,'direto',false) is distinct from case when active and (expires is null or expires>now()) then target end)",'destinos dos atalhos');
      await check("not exists(select from ug_link_hits) and public.ug_letter_sender() is null and not exists(select from ug_link_service where ready)",'serviços inativos');
      await check("not exists(select from ug_envios where state in ('queued','running','sending'))",'envios pendentes, separar para reconciliação');
      await check("(select count(*) from cron.job where not active)=15 and not exists(select from cron.job where active) and not exists(select from ug_dispatch.cards_queue) and not exists(select from ug_dispatch.preview_queue) and not exists(select from private.ug_letter_members) and not exists(select from private.ug_letter_receipts)",'isolamento');
      await tx.exec('set local role authenticated');
      for(const name of ['games','cp_desk','ug_divulgacao','ug_grifo_desk','ug_extra']){
        await check('(select count(*) from '+name+')='+counts[name],'dono '+name);
      }
      await tx.exec("set local test.uid='00000000-0000-4000-8000-000000000002'");
      for(const name of ['games','cp_desk','ug_divulgacao','ug_grifo_desk']){
        await check('not exists(select from '+name+')','outra conta '+name);
      }
      await tx.exec("set local test.uid=''; set local role anon");
      for(const name of ['games','cp_desk','ug_divulgacao','ug_grifo_desk','library_owner']){
        await check("not has_table_privilege('anon','public."+name+"','select')",'visitante '+name);
      }
      await check("not exists(select from game_cards where data ? 'notes') and not exists(select from ug_extra where published_at is null) and not exists(select from cp_articles where status<>'published') and (select count(*) from ug_grifos)="+counts.ug_grifos,'leitura pública');
      await tx.exec('reset role');
    });
    return recovered;
  }catch(e){
    // Erros do banco podem conter linhas privadas. Expor só etapa controlada e SQLSTATE.
    throw Error('Ensaio interrompido em '+stage+' '+(/^[0-9A-Z]{5}$/.test(e.code)?e.code:''));
  }
}
