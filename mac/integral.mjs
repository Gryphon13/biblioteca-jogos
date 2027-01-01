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
      'banco/03-regras','banco/04-agenda','banco/05-inicial','grifo-nosso','previas-encadeadas']){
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
      `);
      await check(`exists(select from private.cp_health where heartbeat is null)
        and exists(select from private.ug_letter_health where not ready)
        and exists(select from private.ug_letter_sender where not authenticated)
        and exists(select from public.ug_link_service where not ready)
        and exists(select from public.ug_price_runs where started is null)
        and (select count(*) from public.ug_ig_access where status='pending' and sealed is null)=2
        and exists(select from storage.buckets where id='ug-posts' and not public)
        and exists(select from storage.buckets where id='covers' and public)`,'inicialização em pausa');
      // Preservar datas e revisões. Só gatilhos de usuário nas tabelas de destino.
      // As chaves estrangeiras, restrições e o gerador de fichas públicas permanecem ativos.
      // Ao reconstruir game_cards, suspenda apenas o pedido de geração externa.
      const order=new Set(['works','cp_articles','ug_grifo_desk','ug_divulgacao','ug_letter_issues',...Object.keys(columns)]);
      for(const name of order){
        stage=name;
        const target=targets[name]||'public.'+name;
        const fields=columns[name].split(',').map(x=>'"'+x+'"').join(',');
        const identity=({games:'owner_id',own_contributions:'author'})[name];
        if(name!=='games')await tx.exec('alter table '+target+' disable trigger user');
        else await tx.exec('alter table public.game_cards disable trigger ng_game_copy');
        // ZIPs anteriores à ug174 não têm miniaturas nem vínculos.
        const rows=name==='ug_envios'?data[name].map(row=>({archive:null,...row})):data[name];
        const expected=columns[name].split(',').sort().join(',');
        if(rows.some(row=>Object.keys(row).sort().join(',')!==expected))throw Error();
        for(let i=0;i<rows.length;i+=25){
          await tx.query(`insert into ${target} (${fields}${identity?','+identity:''})
            select ${fields}${identity?',auth.uid()':''} from jsonb_populate_recordset(null::${target},$1::jsonb)`,
            [JSON.stringify(rows.slice(i,i+25))]);
        }
        if(name!=='games')await tx.exec('alter table '+target+' enable trigger user');
        else await tx.exec('alter table public.game_cards enable trigger ng_game_copy');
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
      await check("not exists(select from ug_links where public.ng_go(slug,'direto',false) is distinct from case when active and (expires is null or expires>now()) and private.ng_valid(target) then target end)",'destinos dos atalhos');
      await check("not exists(select from ug_link_hits) and public.ug_letter_sender() is null and not exists(select from ug_link_service where ready)",'serviços inativos');
      await check("not exists(select from ug_envios where state in ('queued','running','sending'))",'envios pendentes, separar para reconciliação');
      await check("(select count(*) from cron.job where not active)=15 and not exists(select from cron.job where active) and not exists(select from ug_dispatch.cards_queue) and not exists(select from ug_dispatch.preview_queue) and not exists(select from private.ug_letter_members) and not exists(select from private.ug_letter_receipts)",'isolamento');
      const restricted=['games','cp_desk','cp_history','ug_divulgacao','ug_grifo_desk','ug_grifo_history',
        'ug_rank_versions','ug_envios','ug_story_captions','ug_links','ug_watch'];
      // As permissões de ug_envios são por coluna. Checar só a tabela não é suficiente.
      for(const role of ['anon','authenticated']){
        await check(`not exists(select from pg_class c join pg_namespace n on n.oid=c.relnamespace
          where (n.nspname in ('private','ug_dispatch','local')
            or (n.nspname='public' and c.relname in ('ug_checks','ug_ig_access')))
            and c.relkind in ('r','v') and has_any_column_privilege('${role}',c.oid,'select'))
          and not has_function_privilege('${role}','public.ug_letter_op(text,jsonb)','execute')
          and not has_function_privilege('${role}','public.ug_signals()','execute')`,'isolamento de serviços '+role);
      }
      const visible={
        works:data.works.filter(r=>r.published).length,
        ug_extra:data.ug_extra.filter(r=>r.published_at).length,
        cp_articles:data.cp_articles.filter(r=>r.status==='published').length,
        ug_channels:data.ug_channels.filter(r=>r.state==='active').length,
        ug_grifos:counts.ug_grifos,ug_grifo_reader:counts.ug_grifos,game_cards:counts.games
      };
      await tx.exec('set local role authenticated');
      for(const name of [...restricted,'ug_extra','cp_articles','works','ug_channels','ug_grifos']){
        await check('(select count('+ (name==='ug_envios'?'post':'*') +') from '+name+')='+counts[name],'dono '+name);
      }
      await tx.exec("set local test.uid='00000000-0000-4000-8000-000000000002'");
      for(const name of [...restricted,'library_owner','ug_preview_cards','ug_link_service']){
        await check('not exists(select '+(name==='ug_envios'?'post':'1')+' from '+name+')','outra conta '+name);
      }
      for(const role of ['outra conta','visitante']){
        if(role==='visitante'){
          await tx.exec("set local test.uid=''; set local role anon");
          for(const name of [...restricted,'library_owner','ug_preview_cards','ug_link_service']){
            await check("not has_any_column_privilege('anon','public."+name+"','select')",'visitante '+name);
          }
        }
        for(const [name,n] of Object.entries(visible)){
          await check('(select count(*) from '+name+')='+n,role+' · '+name);
        }
        await check(`not exists(select from game_cards where data ? 'notes')
          and not exists(select from ug_extra where published_at is null)
          and not exists(select from cp_articles where status<>'published')
          and not exists(select from works where not published)
          and not exists(select from contributions where approved_at is null)
          and not exists(select from ug_connections where state<>'approved')`,'leitura pública · '+role);
      }
      await tx.exec('reset role');
    });
    return recovered;
  }catch(e){
    // Erros do banco podem conter linhas privadas. Expor só etapa controlada e SQLSTATE.
    throw Error('Ensaio interrompido em '+stage+' '+(/^[0-9A-Z]{5}$/.test(e.code)?e.code:''));
  }
}
