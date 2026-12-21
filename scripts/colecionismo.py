"""Fontes sem RSS e critérios para seções generalistas de colecionáveis."""
import datetime as dt
import re
from urllib.parse import urljoin, urlsplit

DOMAINS={'Sideshow':'sideshow.com','Hot Toys':'hottoys.com.hk','Kotobukiya':'kotobukiya.co.jp',
         'Tale of Painters':'taleofpainters.com'}

def from_maker(source, item):
    origin=item.find('source')
    host=urlsplit(origin.get('url','')).hostname if origin is not None else None
    domain=DOMAINS[source]
    return host in (domain,'www.'+domain)

def relevant(source, title):
    if source=='Iron Studios':
        return re.search(r'iron studios|estátua|diorama|action figure|colecionáve|minico|escala 1/',title,re.I)
    if source=='Blog de Brinquedo':
        return re.search(r'figures?|estátu|busto|diorama|colecionáve|bonec[oa]|miniatura|figura|custom|funko|model kit',title,re.I)
    if source=='Sideshow':
        return re.search(r'statue|collectible|diorama|figure|bust|maquette|hot toys|sixth scale|premium format|product partnership',title,re.I)
    return True

def stamp(value,pattern):
    return dt.datetime.strptime(value,pattern).replace(tzinfo=dt.timezone.utc).isoformat()

def makers(name,raw,base,clean,prior,now):
    rows={}
    if name=='XM Studios':
        # O catálogo não informa data de anúncio. Conservar a primeira aparição,
        # mesmo depois de a peça deixar a janela de 120 dias do feed.
        for part in raw.split('href="https://xm-studios.com/guest/shop/detail/')[1:]:
            path=part.split('"',1)[0]
            picture=re.search(r'<img [^>]*src="(https://xm-studios.com/upload/product/[^"]+)"[^>]*alt="([^"]+)"',part[:1200])
            if not picture or not re.fullmatch('[a-zA-Z0-9_-]+',path):continue
            link=urljoin(base,'guest/shop/detail/'+path)
            first=prior.setdefault(path,now.isoformat())
            rows[link]=dict(title='No catálogo da XM Studios · '+clean(picture[2]),url=link,image=picture[1],date=first,catalog=True,
                summary='Veja a peça e os detalhes na página da fabricante. A data indica quando a peça apareceu no radar do Universo Gryphon.')
    elif name=='Prime 1 Studio':
        for block in raw.split('class="jsCardFadeInNews"')[1:]:
            title=re.search(r'<h2[^>]*>\s*<a href="(/news/[^"]+)">(.*?)</a>',block,re.S)
            date=re.search(r'class="news-content-list-date">\s*([^<]+)<',block)
            image=re.search(r'<img src="(/on/[^"]+)"',block)
            if not title or not date:continue
            link=urljoin(base,title[1])
            rows[link]=dict(title=clean(title[2]),date=stamp(date[1].strip(),'%b %d, %Y'),url=link,
                            image=urljoin(base,image[1]) if image else '')
    elif name=='Tsume Art':
        for part in raw.replace(r'\"','"').split('"href":"/en/')[1:]:
            path=part.split('"',1)[0]
            image=re.search(r'"src":"(/api/cms/image/[^"]+|https://tsumeart-[^"]+)"',part[:800])
            date=re.search(r'_date","children":"(\d+ \w+ \d{4})"',part[:1500])
            title=re.search(r'_title","children":"([^"]+)"',part[:1600])
            if not (date and title and image):continue
            link=urljoin(base,'/en/'+path)
            value=date[1].replace(' Sept ',' Sep ')
            when=stamp(value,'%d %b %Y' if len(value.split()[1])==3 else '%d %B %Y')
            rows[link]=dict(title=clean(title[1]),date=when,url=link,image=urljoin(base,image[1]))
    if not rows:raise ValueError('Nenhuma publicação reconhecida na página da fabricante')
    return list(rows.values())
