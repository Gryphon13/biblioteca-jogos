// Imagens na ordem publicada pela PixelLocus na Steam, aplicativo 5745740.
const screenshots=[
  "b029ee088b938debc4833778183c69170c61b03f",
  "49bdc7b531d7c6f93d34f18d1581654f766f121d",
  "fd71fb6d894e515730e6ad19528edf68b258403d",
  "de80ad281d38e836715eb5c637d8fe6b0f2c277e",
  "84286ba197dde6c5d60cd2891e7e0f971599eba9",
  "0633bddd62ccef39ce0e91d61d004bd6aac86350",
  "a78709058df72f603f11fa6436c80c142fcc269e",
  "0a6b7705f90d611942904cda92a11b0505f7f62c",
  "4f88207cd949dc91c5dc6c2bde80dbe3d54bfd6d",
  "a54ec67a74e4988b6c7db55fb00e2654a6dd7c52"
];
const trailers=['CNKxKPv-oLE','WSnIAdriYAo'].map((id,i)=>({
  title:i?'Multiplayer Gameplay Trailer':'The Price of Night · Gameplay Trailer',
  url:'https://www.youtube.com/watch?v='+id,
  thumb:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg',video:true
}));
const media=[...trailers,...screenshots.map((hash,i)=>{
  const path=`https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/5745740/${hash}/ss_${hash}.`;
  return {title:'No Dawn · Captura '+(i+1),url:path+'1920x1080.jpg',thumb:path+'600x338.jpg'};
})];
let position=0;
function preview(){
  const x=media[position];
  return `<a class="ug-preview" href="${x.url}" ${x.video?'data-watch':'data-enlarge'}="${x.title}" aria-label="${x.video?'Reproduzir':'Ampliar'} ${x.title}" target="_blank" rel="noopener">
    <img src="${x.video?x.thumb.replace('hqdefault','maxresdefault'):x.url}" alt="">
    <span>${x.video?'▶':'⤢'}</span></a>
    <div class="ug-caption"><span>${x.title}</span>${x.video?`<a href="${x.url}" target="_blank" rel="noopener">YouTube ↗</a>`:''}</div>`;
}
export function gallery(){
  return `<section class="ug-gallery" aria-label="Prévias do No Dawn">
    <div class="ug-stage" aria-live="polite">${preview()}</div>
    <div class="ug-strip">${media.map((x,i)=>`<button aria-pressed="${i===position}" aria-label="${x.title}" data-preview="${i}">
      <img src="${x.thumb}" alt="">${x.video?'<span>▶</span>':''}</button>`).join('')}</div>
  </section>`;
}
const player=document.createElement('dialog');
player.id='ug-player';
player.setAttribute('aria-label','Reprodutor de mídia');
document.body.append(player);
player.onclose=()=>player.replaceChildren();
window.addEventListener('hashchange',()=>player.close());
document.addEventListener('error',e=>{
  const img=e.target;
  if(!img.matches?.('.ug-gallery img')||img.src.endsWith('no-dawn.webp'))return;
  img.src=img.src.includes('maxresdefault')?img.src.replace('maxresdefault','hqdefault'):'covers/no-dawn.webp';
},true);
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-preview]');
  if(button){
    position=Number(button.dataset.preview);
    const root=button.closest('.ug-gallery');
    root.querySelector('.ug-stage').innerHTML=preview();
    root.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',button===b));
    button.scrollIntoView({block:'nearest',inline:'center'});
    return;
  }
  const link=e.target.closest('a[data-watch],a[data-enlarge]');
  if(!link||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  const video=link.hasAttribute('data-watch');
  const url=new URL(link.href),id=url.searchParams.get('v')||url.pathname.split('/')[2];
  if(video&&(!['youtube.com','www.youtube.com'].includes(url.hostname)||!/^[\w-]{11}$/.test(id)))return;
  e.preventDefault();
  player.innerHTML=`<div class="dialog-head"><strong></strong><form method="dialog"><button class="icon-button" aria-label="Fechar">×</button></form></div>
    <div class="ug-canvas"></div><a class="ug-link" target="_blank" rel="noopener"></a>`;
  const name=link.dataset.watch||link.dataset.enlarge;
  player.querySelector('strong').textContent=name;
  const direct=player.querySelector('a');
  direct.href=url.href;
  direct.textContent=video?'Abrir no YouTube ↗':'Abrir imagem original ↗';
  const element=document.createElement(video?'iframe':'img');
  element.title=name;
  if(video){
    element.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';
    element.allowFullscreen=true;
    element.referrerPolicy='strict-origin-when-cross-origin';
    element.src='https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&playsinline=1';
  }else{
    element.alt=name;
    element.onload=()=>element.classList.add('ug-loaded');
    element.src=url.href;
  }
  player.querySelector('.ug-canvas').append(element);
  player.showModal();
});
