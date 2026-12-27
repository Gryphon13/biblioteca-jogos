"""Sincronização de rascunhos. O dispositivo não tem uma operação de publicação."""
import os,subprocess,json,sys,hashlib,uuid,unicodedata,datetime,re,fcntl
from pathlib import Path
os.umask(0o077)
root=Path(__file__).resolve().parent
url='https://yasqxdskeawmpexwwmjj.supabase.co/functions/v1/cp-obsidian'
home=Path.home()/'Library/Mobile Documents/iCloud~md~obsidian/Documents'
vault=Path(sys.argv[1])
# Vínculo local explícito. Não incluir o arquivo pasta.txt no repositório.
expected=Path((root/'pasta.txt').read_text().strip()).expanduser().resolve(strict=True)
if (not expected.is_dir() or home.resolve(strict=True) not in expected.parents
        or vault.resolve(strict=True)!=expected):
    raise ValueError('Confira a pasta vinculada ao Obsidian')
fields='title subtitle extra transcript tags date track composer artist album orchestra year conductor note start youtube spotify apple tidal cover gallery quote references'.split()
folders=['02 - Em desenvolvimento','03 - Em revisão','04 - Publicados']
def api(op,**kw):
    import urllib.request
    req=urllib.request.Request(url,json.dumps(dict(op=op,**kw)).encode(),{'Content-Type':'application/json','x-contraponto':(root/'device').read_text()})
    with urllib.request.urlopen(req,timeout=35) as r:return json.load(r)
def atomic(p,s,expected=None):
    if p.is_symlink() or p.parent.is_symlink():raise ValueError('link')
    if p.exists() and p.read_text()==s:return
    if expected!=None and (p.read_text() if p.exists() else '')!=expected:raise RuntimeError('changed')
    if p.exists() and p.suffix=='.md':
        b=root/'backups'/datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f')
        b.mkdir(exist_ok=True,parents=True)
        (b/p.name).write_bytes(p.read_bytes())
    t=p.with_name('.'+p.name+'.tmp-'+uuid.uuid4().hex)
    t.write_text(s)
    if expected!=None and (p.read_text() if p.exists() else '')!=expected:raise RuntimeError('changed')
    os.replace(t,p)
def parse(raw):
    s=raw.lstrip('\ufeff').replace('\r\n','\n')
    meta={}
    if s.startswith('---\n'):
        head,s=s[4:].split('\n---\n',1)
        try:meta={k:json.loads(v) for k,v in [line.split(': ',1) for line in head.splitlines() if line]}
        except Exception:
            res=subprocess.run(['/usr/bin/ruby','-ryaml','-rjson','-rdate','-e',"puts JSON.generate(YAML.safe_load(STDIN.read, [Date, Time]))"],input=head,capture_output=True,text=True,check=True)
            meta=json.loads(res.stdout)
    title=''
    if s.startswith('# '):title,_,s=s[2:].partition('\n')
    return meta,title.strip(),s.strip()
def changes(meta,title,body,old):
    changes={}
    def update(k,v):
        if isinstance(v,list):v=', '.join(map(str,v))
        v='' if v is None else str(v).strip()
        if str(old.get(k) or '').strip()!=v:changes[k]=v
    for k in fields:
        if k in meta:update(k,meta[k])
    if 'temas' in meta:update('tags',meta['temas'])
    if title and title!=old.get('title') and 'title' not in changes:update('title',title)
    if not body:raise ValueError('empty')
    instagram=old.get('source','').startswith('https://www.instagram.com/')
    key='expanded' if instagram or old.get('expanded') else 'original'
    if body!=(old.get('expanded') or old.get('original','')).strip():update(key,body)
    return changes
def render(d,meta):
    c=d['content']
    for k in fields:
        if k in c and k!='tags':meta[k]=c[k]
    for k in ['tags','expanded']:meta.pop(k,None)
    meta.update(cp_id=d['id'],temas=[x.strip() for x in c.get('tags','').split(',') if x.strip()],estado={'review':'Em revisão','draft':'Rascunho','published':'Publicado','archived':'Arquivado'}[d['status']],curadoria='https://gryphon13.github.io/biblioteca-jogos/#contraponto/editar/'+d['id'])
    if d.get('substack_id'):meta['substack']='https://fabiosouzagyp.substack.com/publish/post/'+str(d['substack_id'])
    if c.get('source'):meta['source']=c['source']
    head='\n'.join(k+': '+json.dumps(v,ensure_ascii=False) for k,v in meta.items())
    return '---\n'+head+'\n---\n# '+c['title']+'\n\n'+(c.get('expanded') or c.get('original','')).strip()+'\n'
def process(d,path,baseline,meta,raw,title,body):
    key=d['id']
    if d.get('conflict') or d['status']=='archived':return None
    if raw:
        delta=changes(meta,title,body,baseline)
        stamp=hashlib.sha256(raw.encode()).hexdigest()
        if delta and d.get('resolved')!=stamp:
            now=d['content']
            delta={k:v for k,v in delta.items() if str(now.get(k) or '').strip()!=v}
            if delta:
                clash=any(str(now.get(k) or '').strip()!=str(baseline.get(k) or '').strip() for k in delta)
                if clash:
                    # Keep both complete versions when a field was edited on both sides.
                    local={**baseline,**delta}
                    delta={k:str(local.get(k) or '') for k in fields+['expanded','original'] if k in local or k in now}
                    if now.get('source','').startswith('https://www.instagram.com/'):delta.pop('original',None)
                d=api('conflict' if clash else 'edit',id=key,revision=d['revision'],changes=delta,stamp=stamp)
                if clash:return None
    atomic(path,render(d,meta),raw)
    return d
def main():
    state=root/'estado.json'
    old=json.loads(state.read_text())
    rows={r['id']:r for r in api('list')}
    sources={d['content']['source']:k for k,d in rows.items() if d['content'].get('source')}
    found={};dups=set();errors=[];confirmed={};links=[]
    for folder in folders:
        base=vault/folder
        if not base.is_dir() or base.is_symlink():raise ValueError('cofre')
        for path in base.glob('*.md'):
            if path.is_symlink() or path.name.startswith('.'):continue
            try:
                raw=path.read_text()
                m,t,b=parse(raw)
                key=m.get('cp_id') or sources.get(m.get('source'))
                if not key and folder==folders[0] and b and m.get('sincronizar') is True:
                    key='mac-'+uuid.uuid5(uuid.NAMESPACE_URL,path.name).hex
                    if key not in rows:
                        content=changes(m,t or path.stem,b,{})
                        content['original']=b
                        api('new',id=key,revision=0,changes=content)
                        rows[key]=dict(id=key,revision=1,content=content,status='draft')
                if key in rows:
                    if key in found:dups.add(key)
                    found[key]=(path,m,raw,t,b)
            except Exception as e:errors.append(type(e).__name__)
    for key,d in sorted(rows.items(),key=lambda a:a[1]['content'].get('date',''),reverse=True):
        if key in dups:errors.append('duplicate');continue
        if key not in found:
            if key in old:errors.append('ausente');continue
            clean=re.sub(r'[\\/:*?"<>|#{}\[\]]','',d['content']['title'])[:100]
            path=vault/folders[1]/(clean+' - '+key+'.md')
            if path.exists():errors.append('duplicate');continue
            found[key]=(path,{},'','','')
        path,m,raw,t,b=found[key]
        try:
            after=process(d,path,old.get(key,d['content']),m,raw,t,b)
            if after:
                old[key]=after['content'];confirmed[key]=after['revision']
                atomic(state,json.dumps(old,ensure_ascii=False))
                d=after
            c=d['content']
            caption=('Conflito' if d.get('conflict') else {'draft':'Rascunho','review':'Em revisão','published':'Publicado','archived':'Arquivado'}[d['status']])
            listen=' · '.join('['+name+']('+c[k]+')' for k,name in [('youtube','YouTube'),('spotify','Spotify'),('apple','Apple Music'),('tidal','TIDAL')] if re.fullmatch(r'https://[\w./?&=%+-]+',c.get(k,'') or ''))
            links.append('## [['+path.stem+']]\n'+caption+' · '+(c.get('track') or 'Escolher trilha')+'  \n'+listen)
        except Exception as e:errors.append(type(e).__name__)
    board=vault/'00 - Sincronização.md'
    atomic(board,'# Contraponto · Versões e escutas\n\nPainel automático · [[00 - Contraponto|Fichas e imagens]] · [Curadoria](https://gryphon13.github.io/biblioteca-jogos/#contraponto/curadoria)\n\nEdite o corpo do ensaio e as propriedades da música. As fichas e notas de escuta ficam privadas. Para iniciar um ensaio novo em **02 - Em desenvolvimento**, adicione a propriedade booleana **sincronizar** marcada. Publicação apenas na Curadoria. O Substack tem revisão separada.\n\n'+'\n\n'.join(links)+'\n')
    api('done',versions=confirmed)
    return {'total':len(rows),'ok':len(confirmed),'errors':errors,'duplicates':len(dups)}
if __name__=='__main__':
    with open(root/'lock','w') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        try:report=main()
        except Exception as e:report={'error':type(e).__name__,'code':getattr(e,'code',0),'line':e.__traceback__.tb_next.tb_lineno if e.__traceback__.tb_next else 0}
        report['time']=datetime.datetime.now().isoformat()
        atomic(root/'resultado.json',json.dumps(report))
        print(report)
