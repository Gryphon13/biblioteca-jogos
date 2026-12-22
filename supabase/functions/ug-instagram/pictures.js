import {publicURL,article} from './public-http.js';

const limit=6000000;
function trusted(url){
  const editorial=['assetsio.gnwcdn.com','upload.wikimedia.org','acdn-us.mitiendanube.com','cdn.awsli.com.br','photos.enjoei.com.br','media.vinilrecords.com.br','cdn.immub.org','covers.openlibrary.org','images-na.ssl-images-amazon.com','imgsrv.crunchyroll.com','images.metahub.space','cdn.myanimelist.net','www.comix.com.br','martinsfontespaulista.vteximg.com.br','www.adrenaline.com.br','cdn.ome.lt','macmagazine.com.br','tl.ctcdn.com.br','sm.ign.com','rollingstone.com.br','tecnoblog.net','files.tecnoblog.net','www.outerspace.com.br','xboxwire.thesourcemediaassets.com','blog.br.playstation.com','live.staticflickr.com','covers.openlibrary.org','devir.com.br','cdn.svc.asmodee.net','nodawntcg.com'].includes(url.hostname)||
    url.hostname==='storage.googleapis.com'&&url.pathname.startsWith('/ludopedia-capas/');
  return editorial||url.hostname==='image.api.playstation.com'&&url.pathname.startsWith('/vulcan/')||
    /^[\w.-]+\.steamstatic\.com$/.test(url.hostname)&&url.pathname.includes('/apps/');
}
export async function picture(input,feed){
  if(typeof input!=='string'||/[\s#]/.test(input))throw Error();
  const url=publicURL(input),signal=AbortSignal.timeout(14000);
  if(!trusted(url)){
    // O endereço vem da edição publicada, nunca da pauta enviada pelo cliente.
    const response=await fetch(feed,{redirect:'error',signal,cache:'no-store'});
    if(!response.ok)throw Error();
    const {items}=await response.json();
    if(!items.some(item=>!item.video&&item.image===input))throw Error();
    return article(url,signal,limit);
  }
  const image=await fetch(url,{redirect:'error',signal});
  const mime=image.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if(image.status!==200||!['image/png','image/jpeg','image/webp'].includes(mime)||
     Number(image.headers.get('content-length'))>=limit){
    await image.body?.cancel();
    throw Error();
  }
  const chunks=[];
  let size=0;
  for await(const part of image.body){
    size+=part.length;
    if(size>=limit)throw Error();
    chunks.push(part);
  }
  if(!size)throw Error();
  return {mime,bytes:new Uint8Array(await new Blob(chunks).arrayBuffer())};
}
