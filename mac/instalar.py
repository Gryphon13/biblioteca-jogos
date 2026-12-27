"""Instala a rotina de leitura para o usuário atual após vincular o dispositivo."""
from pathlib import Path
import os
import plistlib
import shutil
import subprocess
import time

os.umask(0o077)
root=Path.home()/'Library'
local=root/'Application Support/Universo Gryphon'
if not (local/'backup.key').is_file():
    raise SystemExit('Vincule antes a chave exclusiva de leitura deste Mac.')
label='br.gryphon.acervo'
domain='gui/'+str(os.getuid())
plist=root/'LaunchAgents'/(label+'.plist')
plist.parent.mkdir(exist_ok=True)
script=local/'acervo.py'
shutil.copyfile(Path(__file__).with_name('acervo.py'),script)
script.chmod(0o600)
(local/'verificar').touch()
spec=dict(Label=label,ProgramArguments=['/usr/bin/python3',str(script)],
          WorkingDirectory=str(local),RunAtLoad=True,StartCalendarInterval=dict(Minute=0),
          StandardOutPath=str(local/'execucao.log'),StandardErrorPath=str(local/'erros.log'))
if plist.exists():
    subprocess.run(['launchctl','bootout',domain+'/'+label],check=False)
plist.write_bytes(plistlib.dumps(spec))
# O encerramento da instalação anterior pode terminar depois do bootout.
for attempt in range(3):
    try:
        subprocess.run(['launchctl','bootstrap',domain,str(plist)],check=True)
        break
    except subprocess.CalledProcessError:
        if attempt==2:
            raise
        time.sleep(attempt+1)
