// A edição local também precisa de prioridades se o painel estiver indisponível.
const portuguese=new Set(['Mundo Conectado Notícias','Clube do Áudio e Vídeo','Adrenaline Periféricos','Samsung Newsroom','Diolinux Notícias',"Iron Studios","Sala de Justiça","Blog de Brinquedo","Outer Space","IGN Brasil","PlayStation Blog","Xbox Wire","Eurogamer","Omelete","Adrenaline Games","Canaltech Notícias","Tecnoblog","Adrenaline Hardware","MacMagazine","Rolling Stone Brasil","CONCERTO","Quatro Cinco Um","PublishNews","Blog da Companhia","Grupo Record","Universo HQ","Panini","Biblioteca Brasileira de Mangás","JBC","NewPOP","Crunchyroll","AdoroCinema","Ludopedia","Devir","Galápagos","Meeple BR","Jambô","Wizards of the Coast","Pokémon","Nintendo","Apple Newsroom","NVIDIA","JBox"]);
const niche=new Set(["Tale of Painters","Marvel Toy News","Action Figure Insider","Nintendo Life","Pocket Gamer","Gematsu","TechPowerUp","Consequence","Loudwire","Blabbermouth","JazzTimes","Classic FM","The Vinyl Factory","What Hi-Fi?","Stereophile","MyAnimeList","Collider","Tabletop Gaming News","EN World","Analog Planet"]);
export function sourceRule(name){
  if(portuguese.has(name))return {language:'pt',priority:1};
  return {language:'en',priority:niche.has(name)?-1:0};
}
export const newsOrder=(a,b)=>Date.parse(b.date)-Date.parse(a.date)+((b.priority||0)-(a.priority||0))*9*3600000;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let counts={};
let failures=[];
export const newsFailures=()=>failures.length;
export function reportNews(items,failed=[]){
  failures=failed;
  counts={};
  for(const x of items)if(!x.video)counts[x.source]=(counts[x.source]||0)+1;
  document.getElementById('cr-press')?.refresh?.();
}
export async function managePress(root,app){
  const path='/rest/v1/ug_news_sources';
  root.innerHTML='<h2>Fontes de notícias</h2><p role="status">Carregando…</p>';
  const status=root.querySelector('p');
  try{
    const all=await app.api(path+'?select=*&order=name',{access:false});
    if(!root.isConnected||!app.owner())return;
    all.sort((a,b)=>a.name.localeCompare(b.name,'pt'));
    root.insertAdjacentHTML('beforeend',`<small>As fontes em português começam com prioridade alta. Ajuste cada fonte como preferir. Para realçar uma matéria específica, use “Fixar na seleção” na página de notícias.</small>
      <div class="cx-tools"><input type="search" aria-label="Buscar fonte" placeholder="Buscar fonte"><select aria-label="Idioma da fonte"><option value="">Todos os idiomas</option><option value="pt">Português</option><option value="en">Inglês</option></select></div><div class="cx-press"></div>`);
    const input=root.querySelector('input'),language=root.querySelector('select'),box=root.querySelector('.cx-press');
    const summary=()=>{
      const group=all.filter(s=>!language.value||s.language===language.value).filter(s=>s.name.toLowerCase().includes(input.value.trim().toLowerCase()));
      status.textContent=group.length+' fontes · '+group.filter(s=>counts[s.name]).length+' com conteúdo · '+group.reduce((n,s)=>n+(counts[s.name]||0),0)+' matérias na edição';
      box.innerHTML=group.map(c=>`<label><span>${esc(c.name)}<small>${c.language==='pt'?'Português':'Inglês'} · ${counts[c.name]||0} na edição${failures.includes(c.name)?' · Falha na coleta':''}</small></span>
      ${`<select aria-label="Prioridade de ${esc(c.name)}" data-source="${esc(c.name)}">${['Baixa','Normal','Alta'].map((name,i)=>`<option value="${i-1}" ${i-1===c.priority?'selected':''}>${name}</option>`).join('')}</select>`}</label>`).join('');
    };
    root.refresh=input.oninput=language.onchange=summary;summary();
    box.onchange=async e=>{
      const el=e.target,c=all.find(s=>s.name===el.dataset.source);
      if(!c)return;
      el.disabled=true;
      try{
        if(!await app.ensureSession()||!app.owner())throw Error();
        const [updated]=await app.api(path+'?name=eq.'+encodeURIComponent(c.name),{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({priority:Number(el.value)})});
        c.priority=updated.priority;
        window.dispatchEvent(new Event('ug-news-rules'));app.toast('Prioridade salva.');
      }catch{el.value=String(c.priority);app.toast('Não foi possível salvar a prioridade.')}
      finally{el.disabled=false}
    };
  }catch{status.textContent='Não foi possível carregar as fontes.'}
}
