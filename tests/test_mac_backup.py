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
            with patch.multiple(mac,LOCAL=root,CLOUD=root,TARGET=root), patch.object(mac.urllib.request,'build_opener') as make, patch.object(mac,'validate',side_effect=[ValueError()]+[dict(tables=tables,exportedAt=morning.replace(hour=22).isoformat())]*2), patch.object(mac,'acknowledge') as ack, patch('builtins.print'):
                make.return_value.open.return_value.__enter__.return_value=reply
                mac.run(morning.replace(hour=21))
                make.assert_not_called()
                mac.run(morning.replace(hour=22,minute=0))
                mac.run(morning.replace(hour=23,minute=0))
                make.assert_called_once()
                ack.assert_called_once()
            self.assertEqual(previous.read_bytes(),b'antigo')
            self.assertEqual((root/'Universo Gryphon 2026-12-23 22h.zip').read_bytes(),b'novo')

    def test_queda(self):
        before=dict(covers=50,tables=dict(works=10,games=100,cp_desk=2))
        after=dict(covers=26,tables=dict(works=5,games=90,cp_desk=0))
        self.assertEqual(mac.reduced(before,after),['cp_desk','works'])

    def test_falha_nao_mascara_ultimo_sucesso(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            status=root/'resultado.json'
            status.write_text(json.dumps(dict(ok=True,saved='2026-12-25T22:00:00-03:00')))
            with patch.multiple(mac,LOCAL=root,CLOUD=root/'ausente'), patch.object(mac,'acknowledge') as ack:
                with self.assertRaises(OSError):
                    mac.run(datetime(2026,12,26,22,tzinfo=mac.BR))
                ack.assert_not_called()
            result=json.loads(status.read_text())
            self.assertFalse(result['ok'])
            self.assertTrue(result['saved'].startswith('2026-12-25'))
            self.assertTrue(result['attempt'].startswith('2026-12-26'))

    def test_confirma_so_depois_de_validar_e_repete_sem_novo_download(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            now=datetime(2026,12,26,22,tzinfo=mac.BR)
            stamp=now.isoformat()
            dest=root/'Universo Gryphon 2026-12-26.zip'
            dest.write_bytes(b'arquivo')
            receipt=dict(exportedAt=stamp,tables=dict.fromkeys(mac.TABLES,1))
            with patch.multiple(mac,LOCAL=root,CLOUD=root,TARGET=root), patch.object(mac,'validate',side_effect=lambda d:dict(receipt)), patch.object(mac,'acknowledge',side_effect=[OSError(),None]) as ack, patch('builtins.print'):
                with self.assertRaises(mac.ConfirmacaoPendente):
                    mac.run(now)
                result=json.loads((root/'resultado.json').read_text())
                self.assertEqual(result['error'],'ConfirmacaoPendente')
                self.assertFalse(result['ok'])
                mac.run(now.replace(hour=23))
                self.assertTrue(json.loads((root/'resultado.json').read_text())['ok'])
                self.assertEqual(ack.call_count,2)

    def test_auxiliar_sem_permissao_preserva_e_repete(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            (root/'backup.bookmark').touch()
            (root/'verificar').touch()
            pending=root/'Pendentes'
            pending.mkdir()
            f=pending/'Universo Gryphon 2026-12-26 22h0000.zip'
            f.write_bytes(b'conteudo')
            now=datetime(2026,12,26,22,tzinfo=mac.BR)
            receipt=dict(exportedAt=now.isoformat(),tables=dict.fromkeys(mac.TABLES,1))
            with patch.multiple(mac,LOCAL=root,CLOUD=root/'ausente'), patch.object(mac,'validate',side_effect=lambda d:dict(receipt)), patch.object(mac,'acknowledge') as ack, patch.object(mac,'transfer',side_effect=[PermissionError(),None]), patch('builtins.print'):
                with self.assertRaises(PermissionError):
                    mac.run(now)
                ack.assert_not_called()
                self.assertTrue(f.exists())
                self.assertTrue((root/'verificar').exists())
                mac.run(now.replace(hour=23))
                self.assertFalse((root/'verificar').exists())
                ack.assert_called_once()
                self.assertEqual((root/'Ultima-copia-validada.zip').read_bytes(),b'conteudo')
                self.assertFalse(f.exists())

    def test_fila_isolada_e_queda_preserva_ultima_boa(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            (root/'backup.bookmark').touch()
            older=root/'Pendentes'/'Universo Gryphon 2026-12-25.zip'
            older.parent.mkdir()
            older.write_bytes(b'antigo')
            good=root/'Ultima-copia-validada.zip'
            good.write_bytes(b'boa')
            status=root/'resultado.json'
            status.write_text(json.dumps(dict(ok=False,tables={'games':100})))
            (root/'backup.key').write_text('teste')
            now=datetime(2026,12,26,22,tzinfo=mac.BR)
            def validate(f):
                if f==older and now.hour==22:
                    raise PermissionError()
                return dict(exportedAt=now.isoformat(),tables=dict.fromkeys(mac.TABLES,1))
            with patch.multiple(mac,LOCAL=root,CLOUD=root/'ausente'), patch.object(mac,'validate',side_effect=validate), patch.object(mac,'acknowledge') as ack, patch.object(mac,'transfer') as deliver, patch.object(mac.urllib.request,'build_opener') as make, patch('builtins.print'):
                reply=make.return_value.open.return_value.__enter__.return_value
                reply.status=200
                reply.headers.get_content_type.return_value='application/zip'
                reply.read.return_value=b'menor'
                mac.run(now)
                self.assertTrue(json.loads(status.read_text())['pendingOlder'])
                self.assertEqual(good.read_bytes(),b'boa')
                self.assertEqual((root/'Copia-para-revisao.zip').read_bytes(),b'menor')
                self.assertTrue(older.exists())
                now=now.replace(hour=23)
                mac.run(now)
                self.assertFalse(json.loads(status.read_text())['pendingOlder'])
                self.assertFalse(older.exists())
                self.assertEqual(deliver.call_count,2)
                make.assert_called_once()
                ack.assert_called_once()
