"""Read only exact dates, titles and platforms from annual release tables."""
import re,json,datetime as dt
from pathlib import Path
from portal import get,clean

today=dt.date.today()
games=[]
for year in range(today.year,(today+dt.timedelta(days=180)).year+1):
    link=f'https://en.wikipedia.org/wiki/List_of_video_games_released_in_{year}'
    page=get(link)
    for table in page.split('<table')[1:]:
        if 'Release date' not in table[:2500]:continue
        left=0
        for row in table.split('</table>')[0].split('<tr'):
            cells=re.findall(r'<td\b([^>]*)>(.*?)</td>',row,re.S)
            if not cells:continue
            if not left:
                props,cell=cells.pop(0)
                span=re.search(r'rowspan="(\d+)"',props)
                left=int(span[1]) if span else 1
                try:date=dt.datetime.strptime(clean(cell)+' '+str(year),'%B %d %Y').date()
                except ValueError:date=None
            left-=1
            if not date or not -15<=(date-today).days<=180 or len(cells)<2:continue
            title=clean(cells[0][1])
            platform=clean(cells[1][1]).replace('WIN','PC').replace('NS2','Switch 2').replace('NSW','Switch').replace('XBX/S','Xbox Series').replace('DROID','Android')
            platform=re.sub(r'\bNS\b','Switch',platform)
            if not re.search(r'PC|Switch|PS[45]|Xbox|iOS|Android|XBO',platform):continue
            target=re.search('href="(https://en.wikipedia.org/wiki/[^"]+)"',cells[0][1])
            games.append(dict(title=title,date=date.isoformat(),platform=platform,url=target[1] if target else link))
if games:
    print(len(games),games[:2])
    Path('data/releases.json').write_text(json.dumps(games,ensure_ascii=False,indent=1)+'\n')
