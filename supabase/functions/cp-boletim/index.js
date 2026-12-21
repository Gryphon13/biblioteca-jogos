function requiredSetting(name) {
  const value = Deno.env.get(name)
  if (!value) throw new Error('Falta configurar ' + name)
  return value
}
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
async function rpc(fn,args){
 const r=await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/rpc/'+fn,{method:'POST',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'},body:JSON.stringify(args)})
 if(!r.ok)throw Error()
 return r.json()
}
Deno.serve(async req=>{
 const t=req.headers.get('x-cp-ticket')||''
 if(req.method!=='POST'||!/^[-a-f0-9]{36}$/.test(t))return new Response(null,{status:403})
 try{
  const d=await rpc('cp_mail_claim',{t})
  if(!d)return new Response(null,{status:403})
  if(d.skip)return new Response('ok')
  const to={email:requiredSetting("UG_SENDER")}
  const subject='Contraponto · '+({test:'Teste dos avisos editoriais',weekly:'Resumo editorial da semana',check:'A sincronização precisa de atenção'}[d.mode])
  const textContent=['Olá, Fábio!',d.mode==='test'?'Este teste confirma o canal de avisos privados. Nenhum ensaio foi publicado.':'',d.issue||'',d.drafts+' rascunhos · '+d.review+' em revisão · '+d.published+' publicados sem revisão pendente',d.week+' fichas alteradas nos últimos sete dias',d.missing+' trilhas incompletas · '+d.conflicts+' conflitos',d.synced+' de '+d.total+' versões conferidas pelo Mac. Última comunicação em '+d.last+' (Brasília).','Abrir a curadoria\nhttps://www.universogryphon.com.br/#contraponto/curadoria','Revisar no Substack\nhttps://fabiosouzagyp.substack.com/publish/posts/drafts','O envio aos assinantes e a publicação dependem da sua aprovação.'].filter(Boolean).join('\n\n')
  const r=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'Content-Type':'application/json','api-key':Deno.env.get('CP_BREVO_KEY')},body:JSON.stringify({sender:{...to,name:'Universo Gryphon'},to:[to],subject,textContent})})
  await rpc('cp_mail_complete',{t,answer:r.ok?'sent':'failure '+r.status})
  return new Response(r.ok?'ok':'erro',{status:r.ok?200:502})
 }catch{return new Response(null,{status:500})}
})
