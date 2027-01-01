export function postLink(input){
  const raw=String(input||'').trim();
  if(!raw)return null;
  const path=raw.match(/^https:\/\/(?:www\.)?instagram\.com\/(?:universo\.gryphon\/)?((?:p|reels?)\/[a-zA-Z0-9_-]{4,80})\/?(?:[?#].*)?$/i);
  return path?'https://www.instagram.com/'+path[1].replace(/^reels?\//i,'reel/').replace(/^P\//,'p/')+'/':false;
}

// O endereço do carrossel só é conhecido depois de publicado no Instagram.
export function publishedLink(job,post,revision){
  if(job?.state!=='sent'||job.post!==post||job.revision!==revision)return null;
  return postLink(job.link)||null;
}
export function needsPostLink(content){
  return !!content.rankingVersion||(!content.workId&&(content.fromStory===true||
    /^#(?:biblioteca|games-biblioteca|livros|colecoes|mesa|indica|inicio)$/.test(content.section)));
}
