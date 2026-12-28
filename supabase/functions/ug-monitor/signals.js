import {volumeNames} from './volume-names.js';
// O aviso de queda de volume não deve silenciar um atraso posterior.
export const incidentKey=i=>i.key||(i.id==='backup'?'backup-'+i.state:i.id);
// Não confundir o encerramento de um alerta com o início de outro.
export function incidentsOf(item){
  if(item.id!=='backup'||!item.events?.length)return [item];
  return item.events.map(({key,detail})=>({...item,key,detail}));
}
const hour=3600000;
const feeds=[
 ['news','Notícias',4],['video','Vídeos do YouTube',4],['agenda','Agenda de lançamentos',8],['garimpo','Garimpo',8],
 ['Steam','Steam',8],['PS Store','PS Store',8],['Xbox','Xbox',8],['Humble','Humble',8],['Nintendo','Nintendo',8],
 ['psn','Catálogo completo da PS Store',26],['xbox','Catálogo completo do Xbox',26]
];
const fmt=value=>value?new Date(value).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}):'Sem registro';
export function summarize(d,external,previous={}){
  const now=Date.parse(d.now),late=(t,h)=>!t||now-Date.parse(t)>h*hour;
  const items=[];
  function add(id,title,state,detail,at,more=[],alert=false){
    items.push({id,title,state,detail,at:at||null,more:more.filter(Boolean),alert});
  }
  const {desk,cp,mail,feed}=d;
  for(const [key,name] of [['universo.gryphon','Instagram · Garimpo'],['fabiosouza.psi','Instagram · Contraponto']]){
    const row=d.profiles?.[key],read=key==='fabiosouza.psi';
    const state=!row?'unknown':row.state==='invalid'?'error':late(row.at,26)?'error':row.state!=='valid'||(row.expiry&&Date.parse(row.expiry)<now+7*24*hour)?'warn':'ok';
    add(read?'cp':'ig',name,state,'@'+key+' · '+(read?'Somente leitura':'Leitura e publicação'),row?.at,
      [row?.state==='invalid'?'Autorização recusada. Reconecte o perfil.':row?.state==='unavailable'?'Não foi possível verificar o acesso.':null,
       'Última renovação · '+fmt(row?.renewed),row?.expiry?'Validade'+(row.estimated?' estimada':'')+' · '+fmt(row.expiry):null,
       row?.expiry?'Próxima janela de renovação · '+fmt(Date.parse(row.expiry)-10*24*hour):null],
      row?.state!=='invalid'&&late(row?.at,26));
  }
  add('import','Importação semanal',cp.running?'busy':cp.failed?'error':!cp.ig?'waiting':late(cp.ig,8*24)?'error':'ok',
    cp.running?'Aguardando resposta do Instagram':cp.failed?'Importação com erro. Tente novamente.':cp.ig?'Última consulta · '+fmt(cp.ig):'Aguardando a primeira consulta registrada',cp.ig,
    ['Segunda-feira às 09h. Novos textos entram como rascunhos.'],!!cp.ig&&!cp.failed&&late(cp.ig,192));
  const backup=d.backup;
  const overdue=!backup||!Number.isFinite(Date.parse(backup.at||backup.start))||now-Date.parse(backup.at||backup.start)>=48*hour;
  const review=backup?.review||{},changes=Object.entries(review.alerts||{}),events=[];
  if(overdue)events.push({key:'backup-error',detail:'Nenhuma cópia confirmada com dados das últimas 48 horas. Confira o Mac e o iCloud.'});
  if(review.empty)events.push({key:'backup-empty-'+review.empty,detail:'Exportação recusada. A tabela de jogos ou a de fichas está vazia. Preserve a última cópia e investigue.'});
  for(const [group,a] of changes){
    events.push({key:'backup-volume-'+group+'-'+a.id,detail:group==='setup'?'Confira a referência inicial do backup.':
      'Confira a alteração em '+(volumeNames[group]||'um grupo do acervo')+' · de '+a.before+' para '+a.current+' (mínimo de '+a.low+').'});
  }
  if(backup?.warning&&!changes.length)events.push({key:'backup-warn',detail:'O volume diminuiu muito. Compare com o ZIP anterior.'});
  const detail=overdue||review.empty?events[0].detail:changes.length?
    (changes.length===1?'1 alteração para conferir':changes.length+' alterações para conferir'):
    events[0]?.detail||(backup?.at?'Última cópia validada no Mac · '+fmt(backup.at):'Aguardando a primeira cópia do Mac.');
  add('backup','Backup do acervo',overdue||review.empty?'error':events.length?'warn':backup?.at?'ok':'waiting',
    detail,backup?.at,['O Mac valida o ZIP na pasta local do iCloud Drive. Confira a sincronização na nuvem separadamente.',
    overdue&&review.empty?events[1].detail:null],!!events.length);
  items.at(-1).events=events;
  add('mac','Obsidian',desk.conflicts||late(cp.mac,26)?'error':desk.waiting?'waiting':'ok',
    (desk.total-desk.waiting)+' de '+desk.total+' textos em dia'+(desk.conflicts?' · '+desk.conflicts+' em conflito':''),cp.mac,
    ['Último contato do Mac · '+fmt(cp.mac),'Última sincronização de texto · '+fmt(desk.synced),desk.conflicts?'Compare as versões na curadoria do Contraponto.':desk.waiting||late(cp.mac,26)?'Confira o aplicativo no Mac e o acesso ao iCloud.':null]);
  add('substack','Substack','manual',desk.linked+' de '+desk.published+' publicados com link no site',null,
    ['Os links são locais. Revise o texto e a publicação diretamente no Substack.']);
  const stalled=feed.active&&[feed.next,feed.processing].some(t=>t&&late(t,0.5));
  add('feed','Envios ao Instagram',stalled?'error':feed.failed?'warn':feed.active?'busy':feed.published?'ok':'waiting',
    stalled?'Envio parado há mais de 30 minutos. Confira a Central antes de tentar de novo.':feed.failed?feed.failed+' envios para conferir':feed.active?feed.active+' em andamento ou agendados':'Última publicação · '+fmt(feed.published),feed.published,
    [feed.next?'Agendado para '+fmt(feed.next):null,'Confira o histórico na Central antes de reenviar.'],!!stalled);
  add('db','Supabase','ok',d.games.total+' jogos na nuvem',d.now,['Última alteração de jogo · '+fmt(d.games.changed),'A consulta privada ao banco respondeu.']);
  const mailIssue=mail.failed&&(!mail.sent||Date.parse(mail.failed)>Date.parse(mail.sent));
  const email=external.mail, ok=email?.code===200, limited=email?.code===403;
  add('mail','Brevo',mailIssue?'error':ok?email.hardBounces?'warn':'ok':limited?'unknown':'error',email?.code===401?'Chave da Brevo recusada. Confira a configuração. Os avisos por e-mail podem não chegar.':ok?'Envios recentes · '+email.requests+' pedidos, '+email.delivered+' entregas':limited?'Sem acesso às estatísticas da Brevo':'Estatísticas indisponíveis',d.now,
    [email?.hardBounces?email.hardBounces+' devoluções definitivas':null,'Último e-mail do Contraponto aceito · '+fmt(mail.sent),mailIssue?'Falha de envio · '+fmt(mail.failed):null,'A aceitação pela Brevo não comprova entrega na caixa de entrada.'],!!mailIssue||(!ok&&!limited));
  if('cards' in external){
    const run=external.cards;
    const stale=run&&late(run.updated_at,3);
    const cancelled=run?.conclusion==='cancelled';
    const broken=run&&!cancelled&&run.conclusion!=='success';
    add('cards','Cartões do No Grifo',!run?'warn':broken||stale?'error':cancelled?'waiting':'ok',
      !run?'Não foi possível consultar o GitHub.':broken?'A geração de cartões falhou. Confira o GitHub Actions.':
      stale?'Sem geração confirmada há mais de três horas.':cancelled?'Geração cancelada. Aguardando a próxima execução.':'Última geração concluída.',run?.updated_at,
      ['Confira a execução de Cartões do No Grifo antes de compartilhar uma prévia recente.'],!run||!!broken||!!stale);
    if(!run)items.at(-1).key='cards-consulta';
  }
  const s=d.connections;
  if(s){
    const stopped=s.finished?late(s.started,180):late(s.updated,1);
    const mailBad=s.notice==='check'||s.notice==='retry'||s.notice==='sending'&&late(s.notice_at,1);
    const step=s.processed+' de '+s.searches+' consultas · '+s.added+' novas sugestões';
    add('connections','Varredura de conexões',stopped?'error':mailBad||s.errors?'warn':s.finished?'ok':'busy',
      (stopped?'Em atraso':s.finished?'Concluída':'Em andamento')+' · '+step,s.updated,
      ['Início · '+fmt(s.started)+(s.finished?' · Fim · '+fmt(s.finished):''),s.scanned+' registros · '+s.grouped+' obras após agrupar versões.',
       'Segunda-feira às 3h de Brasília. Somente obras públicas. A aprovação é sempre manual.',
       s.unlisted?s.unlisted+' resultados sem ficha detalhada no Cinemeta. Foram ignorados nesta edição.':null,
       s.errors?s.errors+' consultas sem resposta. Nova tentativa na próxima varredura.':null,
       ({sent:'Aviso aceito pela Brevo em '+fmt(s.notice_at),empty:'Sem novas pendências. Nenhum e-mail enviado.',sending:'Aguardando confirmação do e-mail.',retry:'Falha ao enviar o aviso.',check:'Envio sem confirmação. Confira a caixa de entrada antes de reenviar.'})[s.notice]||'Um único e-mail após a conclusão, se houver sugestões novas para revisar.'],stopped);
  }else add('connections','Varredura de conexões','unknown','Registro indisponível',null);
  const report=external.report||previous.report;
  for(const [key,name,max] of feeds){
    const x=report?.checks?.[key];
    const catalog=key==='psn'||key==='xbox';
    const schedule=catalog?'O catálogo completo é consultado a cada seis horas, em rotina separada das ofertas rápidas. Se falhar, a primeira execução agendada depois de uma hora tenta de novo.':null;
    if(!x){
      const baseline=key==='news'||key==='video'?report?.updated:null;
      add(key,name,'unknown',baseline?'Última edição · '+fmt(baseline):'Aguardando o primeiro registro',null,[schedule]);
      continue;
    }
    const stale=late(x.at,max),bad=!x.ok||stale,partial=(x.failed||[]).length;
    const quiet=key==='news'?(x.empty||[]).filter(source=>
      Date.parse(x.at)-Date.parse(x.emptySince?.[source])>=72*hour):[];
    const ratio=c=>c?.advertised>0?Math.min(1,c.found/c.advertised):null;
    const coverage=ratio(x.coverage),prior=ratio(x.previousCoverage);
    const drop=prior!=null&&coverage!=null&&Math.round((prior-coverage)*10000)>=500;
    const gap=key==='xbox'&&coverage!=null&&(coverage<0.90||drop);
    const state=bad?'error':partial||gap||quiet.length||!external.report?'warn':'ok';
    add(key,name,state,stale?'Coleta atrasada':!x.ok?'Falha na última coleta':gap?'Cobertura parcial · '+x.count+' ofertas válidas':partial?partial+(partial===1?' fonte com falha':' fontes com falha'):quiet.length?quiet.length+(quiet.length===1?' fonte sem itens há 3 dias ou mais':' fontes sem itens há 3 dias ou mais'):x.count+' itens na coleta',x.at,
      ['Última coleta bem-sucedida · '+fmt(x.success),partial?'Falharam nesta consulta · '+x.failed.join(', '):null,
       key==='xbox'&&x.coverage?'Produtos únicos encontrados · '+x.coverage.found+' de '+x.coverage.advertised+' anunciados pela loja. Só entram ofertas com preços em reais confirmados.':null,
       key==='xbox'&&coverage!=null?'Cobertura de '+(coverage*100).toLocaleString('pt-BR',{maximumFractionDigits:2})+'%'+
         (prior==null?'':'. Anterior · '+(prior*100).toLocaleString('pt-BR',{maximumFractionDigits:2})+'%')+
         '. Aviso abaixo de 90% ou com queda de pelo menos 5 pontos percentuais.':null,
       schedule,catalog&&!x.ok?'A coleta falhou. O site mantém o catálogo anterior.':null,
       key==='news'&&x.failed?.includes('XM Studios')?'XM Studios · Não foi possível obter o catálogo da fabricante. Mantivemos os destaques anteriores e vamos tentar de novo na próxima coleta.':null,
       key==='news'&&x.fallback?.includes('JBC')?'JBC · Feed direto indisponível. Matérias da editora consultadas pelo Google Notícias.':null,
       key==='video'&&x.recovered?.length?'Responderam após nova tentativa · '+x.recovered.join(', '):null,
       key==='video'&&x.inactive?.length?'Sem vídeos nos últimos 120 dias · '+x.inactive.join(', '):null,
       key==='video'&&partial?'Os vídeos anteriores continuam disponíveis dentro do período de 120 dias.':null,
       quiet.length?'Sem itens válidos há pelo menos três dias · '+quiet.join(', '):null,
       key==='news'&&x.inactive?.length?'Coleta pausada · '+x.inactive.join(', '):null,
       x.empty?.length?'Sem itens válidos na consulta · '+x.empty.join(', '):null,
       !external.report?'Mostrando o último registro disponível.':null],bad);
  }
  add('editions','Atualização do portal',external.report?'ok':'error',external.report?'Edição disponível no GitHub':'Não foi possível consultar a edição',d.now,['Última alteração da edição · '+fmt(report?.updated)],!external.report);
  return {items,report};
}
export function pending(d){
  return {community:d.community,comments:d.comments,works:d.drafts,essays:d.desk.work,studio:d.studio,conflicts:d.desk.conflicts};
}

export function isGrifoPage(page){
  return page.includes('No Grifo')&&/<script\b[^>]*\ssrc\s*=\s*(["'])\/go\.js(?:\?v=[\w.-]+)?\1/i.test(page);
}
