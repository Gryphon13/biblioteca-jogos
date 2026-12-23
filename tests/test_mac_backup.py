import json
import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from unittest.mock import patch, MagicMock
from mac import acervo as mac


class Rotina(unittest.TestCase):
    def test_dia_com_copia_manual(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            morning=datetime(2026,12,23,10,17,tzinfo=mac.BR)
            tables=dict.fromkeys(mac.TABLES,0)
            (root/'resultado.json').write_text(json.dumps(dict(ok=True,day='2026-12-23',tables=tables,saved=morning.isoformat())))
            (root/'backup.key').write_text('teste')
            previous=root/'Universo Gryphon 2026-12-23.zip'
            previous.write_bytes(b'antigo')
            reply=MagicMock()
            reply.status=200
            reply.headers.get_content_type.return_value='application/zip'
            reply.read.return_value=b'novo'
            with patch.multiple(mac,LOCAL=root,CLOUD=root,TARGET=root), patch.object(mac.urllib.request,'build_opener') as make, patch.object(mac,'validate',side_effect=[ValueError(),dict(tables=tables)]), patch('builtins.print'):
                make.return_value.open.return_value.__enter__.return_value=reply
                mac.run(morning.replace(hour=21))
                make.assert_not_called()
                mac.run(morning.replace(hour=22,minute=0))
                mac.run(morning.replace(hour=23,minute=0))
                make.assert_called_once()
            self.assertEqual(previous.read_bytes(),b'antigo')
            self.assertEqual((root/'Universo Gryphon 2026-12-23 22h.zip').read_bytes(),b'novo')
