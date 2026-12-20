const day=86400000;
const zone='America/Sao_Paulo';
const localDay=t=>Date.parse(new Date(t).toLocaleDateString('sv-SE',{timeZone:zone})+'T00:00:00Z');
export function reminder(info,now){
  const expiry=Date.parse(info.expires_at);
  const days=(localDay(expiry)-localDay(now))/day;
  const level=info.status==='invalid'?'invalid':now>=expiry?'expired':days<=2?'urgent':days<=7?'week':null;
  if(!level||info.last_notice===level)return;
  const when=new Date(expiry).toLocaleDateString('pt-BR',{timeZone:zone});
  const date=(info.estimated?'Previsão de vencimento em ':'Vencimento em ')+when+' (horário de Brasília).';
  const warning=level==='invalid'?'A Meta recusou o acesso ao @universo.gryphon.':
    level==='expired'?'O prazo de acesso ao @universo.gryphon chegou ao fim.':
    'O acesso ao @universo.gryphon vence '+(days===0?'hoje':days===1?'amanhã':'em '+days+' dias')+'.';
  const subject=level==='invalid'||level==='expired'?'Reconecte o Instagram':'Renove o acesso ao Instagram até '+when;
  const message=[warning,date,'','Para continuar publicando pela Central, renove a autorização do perfil. Você pode pedir ao Codex para reconectar o @universo.gryphon usando a configuração “Universo Gryphon Feed”. Não envie senhas ou chaves por e-mail ou no chat.','','Os posts publicados continuam no Instagram. Antes de agendar novos envios, confira a conexão e o histórico na Central.'].join('\n');
  return {level,subject,message};
}
