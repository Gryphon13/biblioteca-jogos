// Avisos privados do site. Códigos, contato e materiais pedidos na Central são imediatos.
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Sao_Paulo',hourCycle:'h23',hour:'2-digit',minute:'2-digit'});
export const atTwo=(now=Date.now())=>clock.format(now)==='14:00';
export function nextNotice(now=Date.now()){
  const [hour,minute]=clock.format(now).split(':').map(Number);
  const wait=(14*60-hour*60-minute+1440)%1440;
  if(!wait)return {};
  const target=(Math.floor(now/60000)+wait)*60000;
  return {scheduledAt:new Date(target).toISOString()};
}
