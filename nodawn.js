import {channel} from './grifo-em-jogo.js?v=ug173';
import {cardImage} from './nodawn-cartas.js?v=ug158';
const masters=[
  ['Nobres','Aurelio Torretti','As Serpentes Douradas','Aurelio compra uma carta e força um adversário a perder dois pontos de Vitae. Uma só ação mexe nas duas reservas.','aurelio-torretti'],
  ['Eruditos','Obscurus','O Pacto Manchado de Tinta','Dez pontos de Corrupção costumam eliminar um Mestre. Obscurus sobrevive e vence a partida se chegar a vinte.','obscurus'],
  ['Guerreiros','Sir Aldric Mourne','A Irmandade de Ferro','Aldric fortalece suas tropas no combate. Vale preparar o campo antes de partir para o ataque.','aldric-mourne'],
  ['Sangue de Fera','Wulfric Drathe','A Caçada Feral','Wulfric pode sacrificar uma criatura para fortalecer outra. Qual delas você manteria em campo?','wulfric-drathe'],
  ['Portadores da Praga','Magister Vauquelin','A Pestilência Carmesim','Quando uma das suas criaturas causa dano de combate a um jogador, o Mestre dele ganha Corrupção.','magister-vauquelin'],
  ['Sombras','Lucretia Voss','A Moeda Silenciosa','Com a habilidade Elusive, Lucretia consegue atravessar a defesa adversária sem ser bloqueada.','lucretia-voss']
];
// A página do jogo e o kit de imprensa versionam as cartas separadamente.
const kit={
  'aurelio-torretti':'aurelio-torretti-the-gilded-serpent.d9accae21ec3',
  'obscurus':'obscurus-the-ink-stained-hierophant.6b7dafbf02e1',
  'aldric-mourne':'sir-aldric-mourne-the-iron-crown.51f1d856beb8',
  'wulfric-drathe':'wulfric-drathe-the-pale-alpha.2a43fa0e33c0',
  'magister-vauquelin':'magister-vauquelin-the-crimson-pall.8a9df615495f',
  'lucretia-voss':'lucretia-voss-the-silent-coin.a740bc7ef1f5'
};
const alternate=new Map();
const image=file=>alternate.get(file)||cardImage(file);
document.addEventListener('error',e=>{
  const img=e.target;
  if(!img.matches?.('.nd-picker img,.nd-card img'))return;
  const file=masters.find(row=>image(row[4])===img.src)?.[4];
  if(!file)return;
  const url=alternate.has(file)?null:'https://nodawntcg.com/assets/creators-pack/preview-nodawn-card-'+kit[file]+'.webp';
  if(url)alternate.set(file,url);
  const previous=img.src;
  for(const node of document.querySelectorAll('.nd-picker img,.nd-card img')){
    if(node.src!==previous)continue;
    const anchor=node.closest('a[data-enlarge]');
    if(url){
      if(anchor)anchor.href=url;
      node.src=url;
    }else if(anchor){
      anchor.href='https://nodawntcg.com/creators';
      anchor.removeAttribute('data-enlarge');
      anchor.removeAttribute('aria-label');
      anchor.textContent='Ver cartas no site oficial ↗';
    }else node.hidden=true;
  }
},true);
const link=(url,text)=>`<a class="ug-link" target="_blank" rel="noopener noreferrer" href="${url}">${text} ↗</a>`;
function card(i){
  const [line,name,house,text,file]=masters[i];
  return `<a href="${image(file)}" target="_blank" rel="noopener" data-enlarge="${name}" aria-label="Ampliar carta de ${name}"><img src="${image(file)}" alt="Carta de ${name}"></a>
    <div><span class="ug-overline">${line} · 0${i+1} / 06</span><h3>${name}</h3><strong>${house}</strong><p>${text}</p></div>`;
}
export function noDawn(){
  return `<section class="nd-story">
    <h3>No Dawn em beta aberta na Steam</h3>
    <blockquote>Joguei a beta hoje e já passei meu feedback pro criador do jogo, que é meu amigo e um apaixonado por Magic. Ele já tem uma nova versão a caminho.
      <p>Encontrei alguns problemas, mas é incrível o que ele conseguiu fazer sozinho com a ajuda da IA. Vou continuar jogando pra avaliar com calma e depois conto pra vocês o que achei.</p>
      <footer>— Gryphon · <time datetime="2026-12-27">27 de dezembro de 2026</time></footer>
    </blockquote>
    <div class="nd-intro"><div><h3>Uma noite no Conclave Carmesim</h3>
    <p>Em três rodadas de noite, dá tempo de preparar o ataque. Quando amanhece, quem vai proteger os vampiros? Escolher o momento de se abrigar faz parte da partida.</p></div>
    <div><h3>Quem joga ao seu lado?</h3>
    <p>Enfrente a inteligência artificial ou jogue online. Com três ou quatro jogadores, é cada um por si. Em duplas, vocês dividem o turno e podem defender um ao outro.</p></div></div>
    <h3>Escolha uma linhagem</h3>
    <div class="nd-picker">${masters.map(([line,,,,file],i)=>`<button type="button" data-line="${i}" aria-pressed="${i===0}"><img alt="" loading="lazy" src="${image(file)}">${line}</button>`).join('')}</div>
    <div class="nd-card" aria-live="polite" aria-atomic="true">${card(0)}</div>
    <p class="nd-note">Cartas em inglês, ainda em desenvolvimento. A equipe autoriza lives e vídeos monetizados sobre o jogo.</p>
    <div class="ug-actions">${link('https://nodawntcg.com/rules','Regras do jogo')}${link('https://nodawntcg.com/creators','Artes e kit para criadores')}</div>
    <blockquote>Se você é fã de jogos de cartas como eu e já jogou Vampiro: A Máscara ou algum dos seus sucessores, coloque No Dawn no seu radar. Vou fazer umas lives no ${link(channel.url,channel.name)} pra mostrar como se joga!<footer>— Gryphon</footer></blockquote>
  </section>`;
}
document.addEventListener('click',e=>{
  const button=e.target.closest('.nd-picker [data-line]');
  if(!button)return;
  const story=button.closest('.nd-story');
  for(const b of story.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===button));
  story.querySelector('.nd-card').innerHTML=card(Number(button.dataset.line));
});
