import {entries,rank} from './ranking-art.js?v=ug163';
// Só o rodapé antigo de uma pauta com atalho confirmado pode ser substituído.
const footer=/(?:\r?\n|^)[ \t]*https:\/\/nogrifo\.com\.br\/(post-[a-f0-9]{8}(?:-\d+)?)\/?(?:\?via=wa)?[ \t]*(?:\r?\n)?$/i;
function legacyFooter(text){
 const match=footer.exec(text);
 if(match&&/(^| · |\r?\n)Encontra lá no Grifo\.?[ \t]*$/i.test(text.slice(0,match.index)))return match;
}
export async function registeredRankShortcut(request,row){
 const c=row.content;
 if(!c.rankingVersion||c.manualRankLink)return;
 const matched=legacyFooter(c.whatsapp);
 if(!matched)return;
 const origin='post:'+row.id;
 const [link]=await request('ug_links?select=slug,origin&origin=eq.'+encodeURIComponent(origin));
 return link?.origin===origin&&link.slug===matched[1]?link.slug:undefined;
}
export function withoutRankShortcut(message,slug){
 const text=String(message??''),match=legacyFooter(text);
 return match&&slug===match[1]?text.slice(0,match.index):text;
}
export function rankingMessage(message,post,slug){
 const text=withoutRankShortcut(message,slug);
 const call='Veja a lista completa no Instagram.';
 const base=text.replace(/(^| · |\r?\n)Encontra lá no Grifo\.?[ \t]*$/i,(_,sep)=>post?sep+call:'');
 if(!post||base.includes(post))return base;
 return base?base+'\n'+post:call+'\n'+post;
}
export const blank=()=>({title:'',line:'',tag:'',scene:'tipo:foto'});
export function freshRanking(date,model={}){
 const {kind='Jogos',palette='azul',ranking='best',layout='mosaic',scale=100,scoreKind='',ascending=false,podium=true,ties=false,section='#biblioteca'}=model;
 return {rankingVersion:1,categoryCover:true,kind,date,editorial:true,delivery:'manual',ranking,palette,layout:layout==='custom'?'mosaic':layout,scale,scoreKind,ascending,podium,ties,section,
   headline:'Novo ranking',subtitle:'',caption:'',sources:[],whatsapp:'Encontra lá no Grifo.',items:[blank(),blank()]};
}
// A capa individual acompanha a foto escolhida, inclusive quando outro item é excluído.
export function moveRankItem(c,from,to){
 const cover=c.items[c.single??0];
 const [item]=c.items.splice(from,1);
 if(to!=null)c.items.splice(to,0,item);
 if(c.single!=null||c.layout==='single')c.single=Math.max(0,c.items.indexOf(cover));
}
export function rankEditor(root,c,api){
 const {change,preview,photo,reset,saveCopy,request,esc,toast,id}=api;
 const $=s=>root.querySelector(s),rows=entries(c);
 root.innerHTML=`<details open><summary>Ranking · ${rows.length} itens · ${c.items.length+1}/20 imagens</summary>
 <div class="rank-fields">
 <label>Abertura<select data-key="layout"><option value="mosaic">Mosaico</option><option value="stack">Cartas sobrepostas</option><option value="single">Uma das capas</option><option value="custom">Foto independente</option></select></label>
 <div class="rank-actions"><button type="button" data-mix>Embaralhar capas</button><button type="button" data-original>Composição original</button></div>
 <label data-custom>Imagem de abertura<input type="file" accept="image/*"></label>
 <label data-single>Capa individual<select>${rows.map((x,i)=>`<option value="${i}">${esc(x.title||'Página '+(i+1))}</option>`).join('')}</select></label>
 <details><summary>Ajustar enquadramento</summary><label>Foto na montagem<select data-photo>${rows.map((x,i)=>`<option value="${i}">${esc(x.title||'Página '+(i+1))}</option>`).join('')}</select></label>
 <canvas width="360" height="460" data-crop tabindex="0" aria-label="Arraste a imagem ou use as setas"></canvas>
 <label>Zoom<input data-zoom type="range" min="1" max="3" step="0.01"></label>
 <button type="button" data-clear>Redefinir enquadramento</button></details>
 <label>Categoria<input data-key="kind" maxlength="32"></label>
 <label>Seção vinculada<select data-key="section"><option value="#biblioteca">Jogos</option><option value="#indica">Filmes, séries e animes</option><option value="#livros">Leituras</option><option value="#colecoes">LPs</option><option value="#mesa">Jogos de mesa</option></select></label>
 <label>Estilo<select data-key="ranking"><option value="best">Melhores</option><option value="worst">Piores</option></select></label>
 <label>Tipo de nota<select data-key="scoreKind"><option value="">Só a fonte</option><option>Crítica</option><option>Público</option><option>Gryphon</option></select></label>
 <label>Escala<select data-key="scale"><option>100</option><option>10</option><option>5</option></select></label>
 <label><input type="checkbox" data-key="ascending"> Começar pelo primeiro</label>
 <small>Esta opção muda a numeração e mantém os itens na mesma ordem.</small>
 <label><input type="checkbox" data-key="ties"> Mesma posição para notas iguais</label>
 <label><input type="checkbox" data-key="podium"> Realçar pódio</label>
 <label>Título no Story<input data-key="storyHeadline" maxlength="64" placeholder="Mesmo do feed"></label>
 <label>Subtítulo no Story<input data-key="storySubtitle" maxlength="72" placeholder="Mesmo do feed"></label>
 <label>Fontes, uma por linha<textarea data-sources rows="3"></textarea></label>
 <div class="rank-sequence"></div>
 <button type="button" data-add>Adicionar item</button>
 <button type="button" data-end>${c.items.at(-1).question?'Remover pergunta':'Incluir pergunta final'}</button>
 <small>Toque no título para editar. Escolha o lugar no ranking ou mova a linha pelas setas. Por padrão, o primeiro lugar aparece no fim.</small>
 <div class="rank-actions"><button type="button" data-copy>Duplicar</button><button type="button" data-model>Salvar modelo</button><button type="button" data-history-rank>Retomar versão</button></div>
 <div data-revisions></div><small role="status" data-auto></small></div></details>`;
 const photoList=$('[data-photo]'),crop=$('[data-crop]'),zoom=$('[data-zoom]');
 const target=()=>c.layout==='custom'?c:rows[+photoList.value];
 function framing(){
   $('[data-custom]').hidden=c.layout!=='custom';
   $('[data-single]').hidden=c.layout!=='single';
   photoList.disabled=c.layout==='custom';
   const frame=target(),im=c.layout==='custom'?api.custom():api.pics()[+photoList.value];
   zoom.value=frame.zoom||1;
   crop.height=['single','custom'].includes(c.layout)?184:460;
   if(!im)return;
   const g=crop.getContext('2d'),s=Math.max(crop.width/im.width,crop.height/im.height)*(frame.zoom||1);
   g.drawImage(im,(crop.width-im.width*s)*(frame.x??.5),(crop.height-im.height*s)*(frame.y??.5),im.width*s,im.height*s);
 }
 const update=()=>{framing();change();preview()};
 function move(dx,dy){
   const frame=target(),clamp=v=>Math.max(0,Math.min(1,v));
   frame.x=clamp((frame.x??.5)-dx);frame.y=clamp((frame.y??.5)-dy);frame.bleed=false;update();
 }
 crop.onpointerdown=e=>crop.setPointerCapture(e.pointerId);
 crop.onpointermove=e=>{if(crop.hasPointerCapture(e.pointerId))move(e.movementX/crop.clientWidth,e.movementY/crop.clientHeight)};
 crop.onkeydown=e=>{const v={ArrowLeft:[-.04,0],ArrowRight:[.04,0],ArrowUp:[0,-.04],ArrowDown:[0,.04]}[e.key];if(v){e.preventDefault();move(...v)}};
 zoom.oninput=()=>{target().zoom=Number(zoom.value);update()};
 $('[data-clear]').onclick=()=>{const f=target();delete f.x;delete f.y;delete f.zoom;update()};
 photoList.onchange=framing;
 $('[data-custom] input').onchange=async e=>{
    if(!e.target.files.length)return;
    try{c.coverPhoto=await photo(e.target.files[0]);reset()}catch{toast('Foto inválida.')}
 };
 $('[data-single] select').value=c.single||0;
 if(c.layout==='single')photoList.value=String(c.single||0);
 $('[data-single] select').onchange=e=>{c.single=+e.target.value;photoList.value=e.target.value;update()};
 $('[data-mix]').onclick=()=>{c.seed=Date.now()>>>0;update()};
 $('[data-original]').onclick=()=>{c.seed=0;c.layout='mosaic';reset()};
 for(const input of root.querySelectorAll('[data-key]')){
   const key=input.dataset.key,check=input.type==='checkbox';
   if(check)input.checked=!!c[key];else input.value=c[key]??(key==='scale'?100:'');
   input.oninput=()=>{c[key]=check?input.checked:input.value;if(['ties','ascending'].includes(key))sequence();update()};
 }
 const sources=$('[data-sources]');
 sources.value=(c.sources||[]).join('\n');
 sources.oninput=()=>{c.sources=sources.value.split('\n').map(s=>s.trim()).filter(Boolean);change()};
 function sequence(){
   for(const field of [photoList,$('[data-single] select')])
     rows.forEach((r,i)=>{field.options[i].textContent=r.title||'Página '+(i+1)});
   const list=$('.rank-sequence');
   list.innerHTML=rows.map((x,i)=>`<div draggable="true" data-row="${i}"><button type="button" data-go>${rank(c,i)} · ${esc(x.title||'Editar item')}</button>
   <select data-position ${c.ties?'data-ties':''} aria-label="${c.ties?'Ordem do cartão':'Lugar no ranking'} de ${esc(x.title||'item '+(i+1))}">${rows.map((_,j)=>`<option value="${j}" ${i===j?'selected':''}>${c.ties?'Ordem '+(j+1):c.ascending?j+1:rows.length-j}</option>`).join('')}</select>
   <button type="button" aria-label="Subir" data-up ${i?'':'disabled'}>↑</button><button type="button" aria-label="Descer" data-down ${i===rows.length-1?'disabled':''}>↓</button>
   <button type="button" aria-label="Remover" data-remove ${rows.length<=2?'disabled':''}>×</button></div>`).join('');
   let start;
   function reorder(i,j,action){
     if(i===j||!Number.isInteger(i)||!Number.isInteger(j)||j<0||j>=rows.length)return;
     moveRankItem(c,i,j);reset(j+1,{row:j,action:action||(j<i?'up':'down')});
   }
   for(const row of list.children){
     const i=+row.dataset.row;
     row.ondragstart=e=>{start=i;e.dataTransfer.setData('text/plain',String(i))};
     row.ondragover=e=>e.preventDefault();
     row.ondrop=e=>{e.preventDefault();reorder(start,i)};
     row.querySelector('[data-go]').onclick=()=>api.goto(i+1);
     row.querySelector('[data-position]').onchange=e=>reorder(i,+e.target.value,'position');
     row.querySelector('[data-up]').onclick=()=>reorder(i,i-1);
     row.querySelector('[data-down]').onclick=()=>reorder(i,i+1);
     row.querySelector('[data-remove]').onclick=()=>{
       if(!confirm('Retirar este item do ranking?'))return;
       moveRankItem(c,i);
       const row=Math.min(i,rows.length-2);
       reset(row+1,{row,action:'go'});
     };
   }
 }
 $('[data-add]').disabled=c.items.length>=19;
 $('[data-add]').onclick=()=>{c.items.splice(rows.length,0,blank());reset(rows.length+1)};
 $('[data-end]').disabled=rows.length>=19;
 $('[data-end]').onclick=()=>{
   if(c.items.at(-1).question){if(!confirm('Remover a pergunta final?'))return;c.items.pop()}
   else c.items.push({question:true,title:'E na sua lista?',line:'Qual seria a sua escolha?',tag:'Universo Gryphon',scene:'tipo:pergunta'});
   reset(c.items.length);
 };
 $('[data-copy]').onclick=()=>saveCopy(c);
 $('[data-model]').onclick=()=>saveCopy(freshRanking(c.date,c),true);
 $('[data-history-rank]').onclick=async()=>{
   const dest=$('[data-revisions]');dest.textContent='Buscando…';
   try{
    const versions=await request('ug_rank_versions?select=revision,saved_at&post=eq.'+id+'&order=saved_at.desc,revision.desc&limit=12');
    dest.textContent=versions.length?'':'Nenhuma versão anterior.';
    for(const v of versions){
      const b=document.createElement('button');b.type='button';b.textContent=(v.revision?'Versão '+v.revision:'Automático')+' · '+new Date(v.saved_at).toLocaleString('pt-BR');
      b.onclick=async()=>{
        if(!confirm('Abrir esta versão para revisão?'))return;
        try{const [row]=await request('ug_rank_versions?select=content&post=eq.'+id+'&revision=eq.'+v.revision);api.restore(row.content)}
        catch{toast('Versão indisponível.')}
      };
      dest.append(b);
    }
   }catch{dest.textContent='Histórico indisponível.'}
 };
 sequence();framing();
 return {framing,sequence};
}
