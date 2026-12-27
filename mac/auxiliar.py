"""Cria um aplicativo local para a escolha explícita da pasta de destino."""
from pathlib import Path
import os
import plistlib
import subprocess

os.umask(0o077)
target=Path.home()/'Applications/Backup do Grifo.app'
contents=target/'Contents'
binary=contents/'MacOS/BackupGrifo'
binary.parent.mkdir(parents=True,exist_ok=True)
subprocess.run(['xcrun','swiftc',str(Path(__file__).with_name('Backup.swift')),'-o',str(binary)],check=True)
info=dict(CFBundleName='Backup do Grifo',CFBundleIdentifier='br.gryphon.backup',
          CFBundleExecutable=binary.name,CFBundlePackageType='APPL',CFBundleVersion='1',LSUIElement=True)
(contents/'Info.plist').write_bytes(plistlib.dumps(info))
subprocess.run(['codesign','--force','--sign','-',str(target)],check=True)
