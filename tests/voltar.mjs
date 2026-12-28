import assert from 'node:assert/strict';
import {pageHistory} from '../historico.js';

// A posição do navegador pode mudar antes do hashchange, quando a lista ainda
// está curta. Não copiar essa rolagem para a página que acabamos de deixar.
const win=new EventTarget();
let resize,frame,max=1000,filter='';
win.history={state:{keep:true},replaceState(next){this.state=next}};
win.document={body:{}};
win.setTimeout=setTimeout;win.clearTimeout=clearTimeout;
win.ResizeObserver=class {
  constructor(fn){resize=fn}
  observe(){}
  disconnect(){resize=null}
};
win.requestAnimationFrame=fn=>{frame=fn};
win.scrollTo=({top})=>{win.scrollY=Math.min(max,top);win.dispatchEvent(new Event('scroll'))};
const visits=pageHistory(()=>({filter}),win);
assert.equal(visits.enter(true),undefined);
const start=win.history.state;
assert.equal(start.keep,true);
filter='Minha busca';
win.scrollTo({top:868});
win.history.state={...start,ugDialog:true};
win.scrollTo({top:0});
win.history.state=null;
visits.enter(true);
assert.ok(!JSON.stringify(start).includes(filter));
const next=win.history.state;
filter='Outra busca';
win.scrollTo({top:200});
win.history.state=start;
win.scrollTo({top:0});
const back=visits.enter(true);
assert.equal(back.filters.filter,'Minha busca');
max=60;
visits.restore(back);frame();
assert.equal(win.scrollY,60);
max=1000;resize();
assert.equal(win.scrollY,868);
assert.equal(resize,null);
win.history.state=next;
const forward=visits.enter(true);
assert.equal(forward.filters.filter,'Outra busca');
visits.restore(forward);frame();
assert.equal(win.scrollY,200);
win.history.state=start;
visits.restore(visits.enter(true));
win.dispatchEvent(new Event('wheel'));frame();
assert.equal(win.scrollY,200,'Parar ao receber uma interação do leitor');
win.history.state={ugOriginal:true};
visits.enter(false);
assert.deepEqual(win.history.state,{ugOriginal:true});
console.log('Voltar e Avançar · rolagem, filtros, carregamento tardio, janela e Central OK');

// Ao recarregar no meio do histórico, a memória da aba pode estar vazia.
// Só o deslocamento e o identificador devem ser recuperáveis nesse caso.
const reload=()=>Object.assign(new EventTarget(),{history:win.history,clearTimeout,setTimeout});
const page=reload();
const beforeReload=pageHistory(()=>({query:'privado'}),page);
page.history.state={keep:true};
beforeReload.enter(true);
page.scrollY=901;
page.dispatchEvent(new Event('scroll'));
page.dispatchEvent(new Event('click'));
const oldPage=page.history.state;
assert.equal(oldPage.keep,true);
assert.equal(oldPage.ugTop,901);
page.history.state=null;
beforeReload.enter(true);
page.scrollY=740;
page.dispatchEvent(new Event('scroll'));
page.dispatchEvent(new Event('pagehide'));
const afterReload=pageHistory(()=>({}),reload());
assert.equal(afterReload.enter(true).top,740);
page.history.state=oldPage;
assert.equal(afterReload.enter(true).top,901);
assert.ok(!JSON.stringify(oldPage).includes('privado'));

// Uma entrada usada há pouco mantém os filtros mesmo que seja a mais antiga.
const recent=pageHistory(()=>({filter}),page);
page.history.state=null;
recent.enter(true);
const oldest=page.history.state;
for(let i=0;i<99;i++){page.history.state=null;recent.enter(true)}
page.history.state=oldest;
assert.ok(recent.enter(true));
filter='último filtro';
page.history.state=null;
recent.enter(true);
page.history.state=oldest;
assert.equal(recent.enter(true).filters.filter,filter);
console.log('Recarga, privacidade e 100 visitas recentes OK');
