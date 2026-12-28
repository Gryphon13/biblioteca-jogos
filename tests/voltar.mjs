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
