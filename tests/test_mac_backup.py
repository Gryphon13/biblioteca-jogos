import io
import json
import runpy
import subprocess
import zipfile
import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from unittest.mock import patch, MagicMock
from mac import acervo as mac

transfer=mac.transfer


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
            receipt=dict(tables=tables,exportedAt=morning.replace(hour=22,minute=0).isoformat())
            with patch.multiple(mac,LOCAL=root,CLOUD=root,TARGET=root), patch.object(mac.urllib.request,'build_opener') as make, patch.object(mac,'validate',side_effect=[ValueError(),receipt,receipt]), patch.object(mac,'acknowledge',return_value=dict(hold=False,reduced=[])) as ack, patch('builtins.print'):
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
            with patch.multiple(mac,LOCAL=root,CLOUD=root/'ausente'), patch.object(mac,'acknowledge',return_value=dict(hold=False,reduced=[])) as ack:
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
            with patch.multiple(mac,LOCAL=root,CLOUD=root,TARGET=root), patch.object(mac,'validate',side_effect=lambda d:dict(receipt)), patch.object(mac,'acknowledge',side_effect=[OSError(),dict(hold=False,reduced=[])]) as ack, patch('builtins.print'):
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
            with patch.multiple(mac,LOCAL=root,CLOUD=root/'ausente'), patch.object(mac,'validate',side_effect=lambda d:dict(receipt)), patch.object(mac,'acknowledge',return_value=dict(hold=False,reduced=[])) as ack, patch.object(mac,'transfer',side_effect=[PermissionError(),None]), patch('builtins.print'):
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
                return dict(exportedAt=now.replace(day=25 if f==older else 26).isoformat(),tables=dict.fromkeys(mac.TABLES,1))
            with patch.multiple(mac,LOCAL=root,CLOUD=root/'ausente'), patch.object(mac,'validate',side_effect=validate), patch.object(mac,'acknowledge',return_value=dict(hold=True,reduced=['games'])) as ack, patch.object(mac,'transfer') as deliver, patch.object(mac.urllib.request,'build_opener') as make, patch('builtins.print'):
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


def archive(day,active=20,picks=1,total=20,stamp=None,*,extra=None,legacy=False,modify=None,extra_csv=False,large=False):
    data={k:[] for k in mac.TABLES}
    if legacy:
        for key in ('ug_extra','ug_grifos','ug_grifo_desk','ug_grifo_history'):
            del data[key]
    if extra:
        data[extra]=[{'message':'Exemplo fictício'}]
    data['games']=[dict(data={} if i<active else {'deletedAt':'ontem'}) for i in range(total)]
    data['works']=[dict(kind='LP',collected=True,recommended=False)]
    data['picks']=[{}]*picks
    for key, rows in data.items():
        if key in mac.COLUMNS:
            data[key]=[{**dict.fromkeys(mac.COLUMNS[key]),**row} for row in rows]
    doc=dict(format='universo-gryphon-2',data=data,covers=[],counts={k:len(v) for k,v in data.items()},
             exportedAt=stamp or datetime(2026,12,day,22,tzinfo=mac.BR).isoformat())
    if modify: modify(doc)
    output=io.BytesIO()
    with zipfile.ZipFile(output,'w') as z:
        z.writestr('universo.json',json.dumps(doc))
        z.writestr('LEIA-ME.txt','teste')
        for name,n in [('Jogos',active),('Todas-as-fichas',1),('LPs',1),('Leituras',0),
                       ('Jogos-de-mesa',0),('Indicacoes',0),('Contraponto',0),('Grifo-nosso',picks)]:
            header=mac.HEADERS[name]+(['Extra'] if extra_csv else [])
            row=('x'*150000 if large and name=='LPs' else 'teste')+';'*(len(header)-1)
            z.writestr(name+'.csv',';'.join(header)+'\n'+(row+'\n')*n)
    return output.getvalue()


class Confirmacoes(unittest.TestCase):
    def test_campos_do_exportador(self):
        import re
        export=(Path(__file__).resolve().parents[1]/'supabase/functions/ug-backup/export.js').read_text()
        fields=dict(re.findall(r'"(\w+)":\s*"([\w,]+)"',export))
        self.assertEqual(mac.COLUMNS,{k:set(v.split(',')) for k,v in fields.items()})
        with self.assertRaises(ValueError):
            mac.validate(io.BytesIO(archive(25,extra_csv=True)))
        original_limit=mac.csv.field_size_limit()
        mac.validate(io.BytesIO(archive(25,large=True)))
        self.assertEqual(mac.csv.field_size_limit(),original_limit)
        for change in (lambda doc:doc.update(extra=True),
                       lambda doc:doc.update(covers={}),
                       lambda doc:doc['counts'].update(works=True),
                       lambda doc:doc['data']['works'][0].pop('title'),
                       lambda doc:doc['data']['works'][0].update(extra=True),
                       lambda doc:doc['covers'].append(dict(extra=True))):
            with self.assertRaises(ValueError):
                mac.validate(io.BytesIO(archive(25,modify=change)))

    def test_lista_fechada_mesmo_com_contagens_coerentes(self):
        for legacy in (False, True):
            with self.subTest(legacy=legacy):
                mac.validate(io.BytesIO(archive(25,legacy=legacy)),previous=legacy)
                for extra in ('contributions','ug_letter_members'):
                    raw=archive(25,extra=extra,legacy=legacy)
                    with self.assertRaises(ValueError):
                        mac.validate(io.BytesIO(raw),previous=legacy)
        with self.assertRaises(ValueError):
            mac.validate(io.BytesIO(archive(25,legacy=True)))

    def setUp(self):
        temp=tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root=Path(temp.name)
        self.status=self.root/'resultado.json'
        self.good=self.root/'Ultima-copia-validada.zip'
        self.review=self.root/'Copia-para-revisao.zip'
        (self.root/'backup.bookmark').touch()
        (self.root/'backup.key').write_text('teste')
        self.sent=[]
        self.exports=[]
        self.replies=[]
        for context in (patch.multiple(mac,LOCAL=self.root,CLOUD=self.root/'indisponivel'),
                        patch.object(mac,'transfer'),patch('builtins.print'),
                        patch.object(mac.urllib.request,'build_opener')):
            mock=context.start()
            self.addCleanup(context.stop)
        mock.return_value.open.side_effect=self.service

    def service(self,request,timeout):
        body=json.loads(request.data)
        result=MagicMock()
        reply=result.__enter__.return_value
        reply.status=200
        if not body:
            reply.headers.get_content_type.return_value='application/zip'
            reply.read.return_value=self.exports.pop(0)
            return result
        self.assertEqual(body['action'],'saved')
        self.assertEqual(body['counts'].keys(),mac.GROUPS)
        self.assertEqual(body['reduced'],sorted(set(body['reduced'])))
        self.assertTrue(mac.GROUPS.issuperset(body['reduced']))
        self.assertEqual(bool(body['reduced']),body['warning'])
        if body.get('interrupted'):
            self.assertLess(mac.timestamp(body['interruptedAt']),mac.timestamp(body['exportedAt']))
        self.sent.append(body)
        response=self.replies.pop(0)
        if isinstance(response,Exception):
            raise response
        reply.headers.get_content_type.return_value='application/json'
        if isinstance(response,int):
            reply.status=response
        else:
            answer=dict(exportedAt=body['exportedAt'],baseline=body['counts'],hold=False,reduced=[])
            answer.update(response)
            reply.read.return_value=json.dumps(answer).encode()
        return result

    def execute(self,day):
        mac.run(datetime(2026,12,day,23,tzinfo=mac.BR))
        return json.loads(self.status.read_text())

    def test_referencia_recuperada_fila_e_aceite_por_grupo(self):
        original=archive(23)
        first=archive(24,picks=0)
        second=archive(25,picks=0,active=5)
        self.good.write_bytes(original)
        self.status.write_text('{')
        third=archive(26,picks=0,active=4)
        self.exports=[first,second,third]
        baseline=mac.volumes(mac.validate(self.good))
        self.replies=[OSError(),OSError(),dict(hold=True,reduced=['picks'],baseline=baseline),
                      dict(hold=True,reduced=['active_games'],baseline=dict(baseline,picks=0)),{}]
        for day in (24,25):
            with self.assertRaises(mac.ConfirmacaoPendente):
                self.execute(day)
            state=json.loads(self.status.read_text())
            self.assertEqual(state['baseline'],baseline)
            self.assertEqual(state['reduced'],['picks'])
            self.assertEqual(self.good.read_bytes(),original)
        self.assertEqual(len(list((self.root/'Pendentes').glob('*.zip'))),2)
        state=self.execute(25)
        self.assertEqual(self.sent[:3],[self.sent[0]]*3)
        self.assertTrue(self.sent[0]['warning'])
        self.assertEqual(self.sent[3]['counts']['games'],20)
        self.assertEqual(self.sent[3]['counts']['active_games'],5)
        self.assertEqual(state['reduced'],['active_games'])
        self.assertEqual(self.good.read_bytes(),original)
        self.assertEqual(self.review.read_bytes(),second)
        self.assertFalse(self.execute(26)['hold'])
        self.assertEqual(self.good.read_bytes(),third)
        self.assertEqual(self.exports,[])

    def test_sem_base_e_respostas_invalidas_nao_promovem(self):
        first=archive(24)
        self.exports=[first]
        self.replies=[204,dict(exportedAt='ontem'),dict(baseline={}),dict(hold=0),
                      dict(reduced=['games']),dict(hold=True)]
        for _ in range(5):
            with self.assertRaises(mac.ConfirmacaoPendente):
                self.execute(24)
            self.assertFalse(self.good.exists())
        result=self.execute(24)
        self.assertTrue(result['hold'])
        self.assertEqual(result['reduced'],[])
        self.assertFalse(self.good.exists())
        self.assertEqual(self.review.read_bytes(),first)
        self.assertTrue(all(body['baseline']=={} for body in self.sent))

    def test_migracao_com_pendencia_e_conflito_preserva_anterior(self):
        self.good.write_bytes(archive(23))
        old=archive(24,picks=0)
        folder=self.root/'Pendentes'
        folder.mkdir()
        path=folder/'Universo Gryphon 2026-12-24.zip'
        path.write_bytes(old)
        previous=mac.validate(self.good)
        state=mac.validate(path)
        del state['active_games']
        state.update(error='ConfirmacaoPendente',assisted=True,file=path.name,ok=False,reduced=['picks'],
                     baseline=dict(tables=previous['tables'],covers=0))
        self.status.write_text(json.dumps(state))
        self.exports=[archive(25,picks=0)]
        self.replies=[mac.urllib.error.HTTPError('https://teste.invalid',409,'antiga',{},None),
                      dict(hold=True,reduced=['picks'],baseline=mac.volumes(previous))]
        result=self.execute(25)
        self.assertEqual([b['baseline'] for b in self.sent],[mac.volumes(previous)]*2)
        self.assertEqual([b['exportedAt'][8:10] for b in self.sent],['24','25'])
        self.assertEqual(result['reduced'],['picks'])
        self.assertEqual(mac.validate(self.good),previous)

    def test_interrupcao_entre_confirmacao_e_ultima_boa(self):
        original=archive(23)
        self.good.write_bytes(original)
        new=archive(24)
        self.exports=[new]
        self.replies=[{}]
        with patch.object(mac,'promote',side_effect=OSError()):
            with self.assertRaises(OSError):
                self.execute(24)
        self.assertEqual(self.good.read_bytes(),original)
        self.assertTrue(self.execute(24)['ok'])
        self.assertEqual(self.good.read_bytes(),new)
        self.assertEqual(len(self.sent),1)

    def test_falha_de_download_nao_impede_confirmacao_anterior(self):
        self.exports=[archive(24)]
        self.replies=[OSError(),{}]
        with self.assertRaises(mac.ConfirmacaoPendente):
            self.execute(24)
        with patch.object(mac,'obtain',side_effect=OSError()):
            with self.assertRaises(OSError):
                self.execute(25)
        self.assertEqual(self.sent[0],self.sent[1])
        self.assertTrue(self.good.exists())
        state=json.loads(self.status.read_text())
        self.assertFalse(state['ok'])
        self.assertFalse(state['confirming'])

    def test_tres_noites_sem_permissao_entregues_na_ordem(self):
        self.exports=[archive(day) for day in (24,25,26)]
        with patch.object(mac,'transfer',side_effect=PermissionError()):
            for day in (24,25,26):
                with self.assertRaises(PermissionError):
                    self.execute(day)
            self.assertEqual(len(list((self.root/'Pendentes').glob('*.zip'))),3)
            self.assertEqual(self.sent,[])
        self.replies=[{}, {}, {}]
        self.assertTrue(self.execute(26)['ok'])
        self.assertEqual([b['exportedAt'][8:10] for b in self.sent],['24','25','26'])
        self.assertEqual(list((self.root/'Pendentes').glob('*.zip')),[])
        self.assertEqual(mac.validate(self.good)['exportedAt'],self.sent[-1]['exportedAt'])

    def test_assinatura_e_data_invalidas_nao_travam_a_fila(self):
        folder=self.root/'Pendentes'
        folder.mkdir()
        invalid=[b'bad!'+archive(25),archive(25,stamp='2026-12-25X22:00:00-03:00')]
        for index,raw in enumerate(invalid):
            with self.assertRaises(ValueError):
                mac.validate(io.BytesIO(raw))
            (folder/f'Universo Gryphon 2026-12-25 22h000{index}.zip').write_bytes(raw)
        stamp='2026-12-27T01:00:00.875Z'
        self.exports=[archive(26,stamp=stamp)]
        self.replies=[{}]
        state=self.execute(26)
        self.assertTrue(state['ok'])
        self.assertTrue(state['pendingOlder'])
        self.assertEqual([f.read_bytes() for f in sorted(folder.glob('*.zip'))],invalid)
        mac.transfer.assert_called_once()
        self.assertEqual([body['exportedAt'] for body in self.sent],[stamp])

    def test_datas_com_fuso_do_mac_e_do_servidor(self):
        self.assertEqual(mac.timestamp('2026-12-25T22:00:00.875000-03:00'),
                         mac.timestamp('2026-12-26T01:00:00.875Z'))
        for suffix in ['X22:00:00-03:00','T22:00:00','T22:00:00-03:60','T22:00:00+24:00']:
            with self.assertRaises(ValueError):
                mac.timestamp('2026-12-25'+suffix)

    def test_noite_confirmada_atualiza_pendencia_sem_nova_entrega(self):
        self.exports=[archive(25)]
        self.replies=[{}]
        self.assertFalse(self.execute(25)['pendingOlder'])
        corrupt=self.root/'Pendentes'/'Universo Gryphon 2026-12-24.zip'
        corrupt.write_bytes(b'ilegivel')
        self.assertTrue(self.execute(25)['pendingOlder'])
        self.assertEqual(corrupt.read_bytes(),b'ilegivel')
        corrupt.unlink()
        self.assertFalse(self.execute(25)['pendingOlder'])
        self.assertEqual(len(self.sent),1)

    def test_pendencia_legada_sem_data_valida_preserva_grupos_e_referencia(self):
        self.good.write_bytes(archive(23))
        self.exports=[archive(24,picks=0),archive(25)]
        self.replies=[OSError(),dict(hold=True,reduced=['picks'])]
        with self.assertRaises(mac.ConfirmacaoPendente):
            self.execute(24)
        state=json.loads(self.status.read_text())
        invalid='2026-12-24X22:00:00-03:00'
        state.update(exportedAt=invalid,interruptedAt=invalid,interrupted=['picks'])
        self.status.write_text(json.dumps(state))
        (self.root/'Pendentes'/state['file']).write_bytes(archive(24,picks=0,stamp=invalid))
        self.assertTrue(self.execute(25)['ok'])
        self.assertEqual(self.sent[-1]['baseline'],self.sent[0]['baseline'])
        self.assertEqual(self.sent[-1]['reduced'],['picks'])
        self.assertNotIn('interruptedAt',self.sent[-1])

    def test_noite_com_perda_nao_e_pulada(self):
        self.good.write_bytes(archive(23))
        self.exports=[archive(24,picks=0),archive(25)]
        def fail_old(path):
            if '2026-12-24' in path.name:
                raise PermissionError()
        with patch.object(mac,'transfer',side_effect=fail_old):
            for day in [24,25]:
                with self.assertRaises(PermissionError):
                    self.execute(day)
            self.assertFalse(self.sent)
            self.assertEqual(len(list((self.root/'Pendentes').glob('*.zip'))),2)
        self.replies=[dict(hold=True,reduced=['picks']),dict(hold=True,reduced=['picks'])]
        self.execute(25)
        self.assertEqual([b['counts']['picks'] for b in self.sent],[0,1])
        self.assertEqual(mac.validate(self.good)['exportedAt'][8:10],'23')

    def test_extravio_com_recuperacao_parcial_conserva_os_dois_avisos(self):
        original=archive(22)
        self.good.write_bytes(original)
        baseline=mac.volumes(mac.validate(self.good))
        self.exports=[archive(23,picks=0),archive(24,picks=0,active=0),archive(25,picks=0,active=12)]
        self.replies=[dict(hold=True,reduced=['picks'],baseline=baseline),OSError(),OSError(),
                      dict(hold=True,reduced=['active_games','picks'],baseline=baseline)]
        self.execute(23)
        with self.assertRaises(mac.ConfirmacaoPendente):
            self.execute(24)
        path=next((self.root/'Pendentes').glob('*.zip'))
        path.unlink()
        with self.assertRaises(mac.ConfirmacaoPendente):
            self.execute(25)
        result=self.execute(25)
        self.assertEqual(self.sent[-2],self.sent[-1])
        body=self.sent[-1]
        self.assertEqual(body['interrupted'],['active_games'])
        self.assertEqual(body['interruptedAt'],self.sent[1]['exportedAt'])
        self.assertEqual(body['baseline'],baseline)
        self.assertEqual(body['reduced'],['active_games','picks'])
        self.assertEqual(body['counts']['active_games'],12)
        self.assertFalse(result['confirming'])
        self.assertNotIn('interrupted',result)
        self.assertEqual(self.good.read_bytes(),original)

    def test_troca_de_servidor_mantem_referencia_e_grupos_em_revisao(self):
        original=archive(23)
        self.good.write_bytes(original)
        baseline=mac.volumes(mac.validate(self.good))
        self.exports=[archive(24,picks=0,active=0),archive(25,picks=0,active=12)]
        hold=dict(hold=True,reduced=['picks','active_games'],baseline=baseline)
        self.replies=[hold,hold]
        self.execute(24)
        self.execute(25)
        self.assertEqual(self.sent[-1]['reduced'],['active_games','picks'])
        self.assertEqual(self.sent[-1]['baseline'],baseline)
        self.assertNotIn('interrupted',self.sent[-1])
        self.assertEqual(self.good.read_bytes(),original)

    def test_reaparecimento_de_zip_antigo_antes_da_proxima_confirmacao(self):
        original=archive(22)
        self.good.write_bytes(original)
        self.exports=[archive(24,picks=0),archive(25)]
        self.replies=[OSError(),{},dict(hold=True,reduced=['picks'])]
        with self.assertRaises(mac.ConfirmacaoPendente):
            self.execute(24)
        folder=self.root/'Pendentes'
        next(folder.glob('*.zip')).unlink()
        (folder/'Universo Gryphon 2026-12-23.zip').write_bytes(archive(23))
        (folder/'Universo Gryphon 2026-12-24.zip').write_bytes(archive(24,picks=5))
        self.assertTrue(self.execute(25)['ok'])
        self.assertEqual([b['exportedAt'][8:10] for b in self.sent],['24','23','25'])
        self.assertNotIn('interrupted',self.sent[1])
        self.assertEqual(self.sent[2]['interruptedAt'],self.sent[0]['exportedAt'])
        self.assertEqual(self.sent[2]['interrupted'],['picks'])
        self.assertEqual(self.good.read_bytes(),original)

    def test_zip_estragado_e_download_indisponivel_nao_prendem_a_fila(self):
        self.good.write_bytes(archive(23))
        self.exports=[archive(24,picks=0),archive(25)]
        self.replies=[OSError(),dict(hold=True,reduced=['picks'])]
        with self.assertRaises(mac.ConfirmacaoPendente):
            self.execute(24)
        path=next((self.root/'Pendentes').glob('*.zip'))
        path.write_bytes(b'incompleto')
        with patch.object(mac,'obtain',side_effect=OSError()):
            with self.assertRaises(OSError):
                self.execute(25)
        state=json.loads(self.status.read_text())
        self.assertFalse(state['confirming'])
        self.assertIsNone(state['confirmedAt'])
        self.assertEqual(state['baseline'],self.sent[0]['baseline'])
        self.assertEqual(state['reduced'],['picks'])
        self.assertTrue(self.execute(25)['ok'])
        self.assertEqual(self.sent[1]['interrupted'],['picks'])
        self.assertEqual(path.read_bytes(),b'incompleto')

    def test_pendencia_ug157_sem_newdrops_preserva_o_minimo(self):
        self.good.write_bytes(archive(23))
        self.exports=[archive(24,picks=0),archive(25)]
        self.replies=[OSError(),dict(hold=True,reduced=['picks'])]
        with self.assertRaises(mac.ConfirmacaoPendente):
            self.execute(24)
        legacy=json.loads(self.status.read_text())
        legacy.pop('newDrops')
        self.status.write_text(json.dumps(legacy))
        self.replies.insert(0,OSError())
        with self.assertRaises(mac.ConfirmacaoPendente):
            self.execute(24)
        (self.root/'Pendentes'/legacy['file']).unlink()
        self.execute(25)
        self.assertEqual(self.sent[-1]['interruptedLows'],{'picks':0})

    def test_dois_extravios_e_relogio_atrasado(self):
        original=archive(21)
        self.good.write_bytes(original)
        baseline=mac.volumes(mac.validate(self.good))
        self.exports=[archive(22),archive(23,active=8),archive(24,active=0,picks=0),archive(25)]
        self.replies=[{}, OSError(), OSError(), dict(hold=True,reduced=['active_games','picks'],baseline=baseline)]
        self.execute(22)
        for day in (23,24):
            with self.assertRaises(mac.ConfirmacaoPendente):
                self.execute(day)
            next((self.root/'Pendentes').glob('*.zip')).unlink()
            # Sem rede, o Mac volta para o dia anterior na próxima tentativa.
            self.exports.insert(0,b'')
            with self.assertRaises(zipfile.BadZipFile):
                self.execute(22)
            state=json.loads(self.status.read_text())
            self.assertEqual(state['interruptedAt'],self.sent[-1]['exportedAt'])
        result=self.execute(25)
        self.assertTrue(result['hold'])
        self.assertEqual(self.sent[-1]['confirmedAt'],self.sent[0]['exportedAt'])
        self.assertEqual(self.sent[-1]['interruptedLows'],{'active_games':0,'picks':0})
        self.assertEqual(mac.validate(self.good)['exportedAt'][8:10],'22')

    def test_agravamento_em_grupo_pendente_antes_do_extravio(self):
        self.good.write_bytes(archive(22))
        baseline=mac.volumes(mac.validate(self.good))
        self.exports=[archive(23,active=8),archive(24,active=0),archive(25)]
        self.replies=[dict(hold=True,reduced=['active_games'],baseline=baseline),OSError(),
                      dict(hold=True,reduced=['active_games'],baseline=baseline)]
        self.execute(23)
        with self.assertRaises(mac.ConfirmacaoPendente):
            self.execute(24)
        next((self.root/'Pendentes').glob('*.zip')).unlink()
        self.execute(25)
        self.assertEqual(self.sent[-1]['interruptedLows'],{'active_games':0})

    def test_homonimo_com_mesma_data_e_contagens_nao_substitui_pendente(self):
        first=archive(24)
        self.exports=[first,archive(25)]
        self.replies=[OSError(),{}]
        with self.assertRaises(mac.ConfirmacaoPendente):
            self.execute(24)
        path=next((self.root/'Pendentes').glob('*.zip'))
        with zipfile.ZipFile(path,'a') as z:
            z.comment=b'outro arquivo'
        changed=path.read_bytes()
        self.assertNotEqual(changed,first)
        self.assertTrue(self.execute(25)['ok'])
        self.assertEqual([b['exportedAt'][8:10] for b in self.sent],['24','25'])
        self.assertEqual((path.parent/'Conferir'/path.name).read_bytes(),changed)

    def test_homonimo_com_outras_contagens_preserva_revisao_existente(self):
        self.good.write_bytes(archive(23))
        self.exports=[archive(24,picks=0),archive(25)]
        self.replies=[OSError(),dict(hold=True,reduced=['picks'])]
        with self.assertRaises(mac.ConfirmacaoPendente):
            self.execute(24)
        path=next((self.root/'Pendentes').glob('*.zip'))
        review=path.parent/'Conferir'
        review.mkdir()
        (review/path.name).write_bytes(b'anterior')
        other=archive(24,picks=3)
        path.write_bytes(other)
        self.assertTrue(self.execute(25)['ok'])
        self.assertEqual(self.sent[-1]['interrupted'],['picks'])
        self.assertEqual([body['counts']['picks'] for body in self.sent],[0,1])
        self.assertEqual({f.read_bytes() for f in review.iterdir()},{other,b'anterior'})

    def test_duplicata_do_finder_nao_bloqueia_original(self):
        folder=self.root/'Pendentes'
        folder.mkdir()
        original=folder/'Universo Gryphon 2026-12-24.zip'
        duplicate=folder/'Universo Gryphon 2026-12-24 cópia.zip'
        original.write_bytes(archive(24))
        duplicate.write_bytes(original.read_bytes())
        self.replies=[{}]
        mac.transfer.side_effect=[PermissionError(),None]
        with self.assertRaises(PermissionError):
            self.execute(24)
        self.assertEqual(self.sent,[])
        self.assertTrue(self.execute(24)['ok'])
        self.assertEqual([call.args[0] for call in mac.transfer.call_args_list],[original,original])
        self.assertTrue(duplicate.exists())

    def test_auxiliar_recusa_homonimo_e_reutiliza_nome_alternativo(self):
        name='Universo Gryphon 2026-12-24 23h0000.zip'
        cloud={name:b'preservar'}
        new=archive(24)
        self.exports=[new]
        self.replies=[OSError(),{}]
        def copy(args,stdin,check,timeout):
            target=args[-1]
            self.assertTrue(mac.ZIP_NAME.fullmatch(target))
            raw=stdin.read()
            if cloud.setdefault(target,raw)!=raw:
                raise subprocess.CalledProcessError(5,args)
        with patch.object(mac,'transfer',transfer),patch.object(subprocess,'run',side_effect=copy):
            with self.assertRaises(mac.ConfirmacaoPendente):
                self.execute(24)
            state=self.execute(24)
        self.assertEqual(cloud,{name:b'preservar',state['deliveredFile']:new})
        self.assertEqual(self.sent[0],self.sent[1])
        self.assertEqual(self.good.read_bytes(),new)


class Instalador(unittest.TestCase):
    def test_repete_bootstrap_com_limite(self):
        script=Path(mac.__file__).with_name('instalar.py')
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            support=root/'Library/Application Support/Universo Gryphon'
            support.mkdir(parents=True)
            (support/'backup.key').write_text('teste')
            for success in [True,False]:
                error=subprocess.CalledProcessError(5,['launchctl','bootstrap'])
                outcomes=[error,error,None if success else error]
                def launch(args,check):
                    if args[1]=='bootstrap':
                        result=outcomes.pop(0)
                        if result:
                            raise result
                with patch.object(Path,'home',return_value=root), patch('os.umask'), \
                        patch.object(subprocess,'run',side_effect=launch), patch('time.sleep') as sleep:
                    if success:
                        runpy.run_path(str(script))
                    else:
                        with self.assertRaises(subprocess.CalledProcessError):
                            runpy.run_path(str(script))
                    self.assertEqual(outcomes,[])
                    self.assertEqual(sleep.call_count,2)
