const target=new URL(document.querySelector('a').href);
for(const [k,v] of new URLSearchParams(location.search)){
  if(['via','g','utm_source','utm_content'].includes(k))target.searchParams.set(k,v);
}
location.replace(target.href);
