from datetime import date, datetime
from io import BytesIO
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from urllib.error import HTTPError, URLError
from urllib.parse import unquote, urlsplit
import re
import unittest

from docs import diario

ROOT = Path(__file__).resolve().parents[1]


class Documentacao(unittest.TestCase):
    def test_links(self):
        for page in [ROOT/'README.md', ROOT/'SECURITY.md', *(ROOT/'docs').glob('*.md')]:
            for link in re.findall(r'\]\(([^)]+)\)', page.read_text()):
                ref = urlsplit(link)
                if ref.scheme:
                    continue
                dest = (page.parent/unquote(ref.path)).resolve() if ref.path else page
                self.assertTrue(dest.is_relative_to(ROOT) and dest.exists(), (page, link))
                if ref.fragment and dest.suffix == '.md':
                    titles = re.findall(r'^#+ (.*)$', dest.read_text(), re.M)
                    anchors = {re.sub(r'[^\w -]', '', t.lower()).replace(' ', '-') for t in titles}
                    self.assertIn(unquote(ref.fragment), anchors, (page, link))

    def test_decisoes(self):
        ids = re.findall(r'^\| UG-(\d+) ', (ROOT/'docs/DECISOES.md').read_text(), re.M)
        self.assertGreaterEqual(len(ids), 25)
        self.assertEqual(sorted(map(int, ids)), list(range(1, len(ids)+1)))
        for service in (ROOT/'supabase/functions').iterdir():
            if service.is_dir():
                self.assertIn(f'(../supabase/functions/{service.name})', (ROOT/'docs/FUNCIONAMENTO.md').read_text())

    def test_fechamento_editorial_substack(self):
        decisoes = (ROOT/'docs/DECISOES.md').read_text()
        regra = next(linha for linha in decisoes.splitlines() if linha.startswith('| UG-038 |'))
        manual = (ROOT/'docs/MANUAL.md').read_text()
        procedimento = manual.split('### Vincular o ensaio publicado no Substack\n', 1)[1].split('\n### ', 1)[0]
        self.assertNotIn('UG-038', procedimento)
        self.assertEqual(re.findall(r'^(\d+)\. ', procedimento, re.M), list('12345'))
        for controle in ('Link público do ensaio no Substack', 'Ler no Substack'):
            self.assertIn(controle, regra)
            self.assertIn(controle, procedimento)
        self.assertIn('exclusivamente desse vínculo', regra)
        self.assertIn('somente para esse vínculo', procedimento)
        self.assertIn('rascunho privado', procedimento)
        self.assertIn('autorização própria', procedimento)

    def test_manutencao_do_obsidian(self):
        docs = ROOT/'docs'
        guia = (docs/'RECUPERACAO.md').read_text()
        procedimento = guia.split('### Obsidian e Contraponto\n', 1)[1].split('\n## ', 1)[0]
        tamanho = re.search(r'key.length\s*!==\s*(\d+)', (ROOT/'supabase/functions/cp-obsidian/index.js').read_text())
        caracteres = int(tamanho.group(1))
        self.assertEqual(caracteres % 2, 0)
        self.assertIn(f'secrets.token_hex({caracteres//2})', procedimento)
        self.assertIn(f'{caracteres} caracteres hexadecimais', procedimento)
        inventario = (docs/'INVENTARIO-MODELO.md').read_text()
        for nome in ('Contraponto.app', 'br.gryphon.contraponto.plist', 'sincronizar.py'):
            self.assertIn(nome, inventario)

    def test_rotas_do_manual(self):
        manual = (ROOT/'docs/MANUAL.md').read_text()
        for controle in ('Com trilha sonora · iPhone', 'Manual · iPhone', 'Nome da faixa', 'Como publicar'):
            self.assertIn(controle, manual)
        self.assertNotIn('**Criar link**. Nos **Detalhes**', manual)
        self.assertIn('35 blocos', manual)

    def test_avisos_de_manutencao(self):
        docs = ROOT/'docs'
        decisoes = (docs/'DECISOES.md').read_text()
        self.assertRegex(decisoes, r'\| UG-045 \|.*UG-046')
        regra = next(linha for linha in decisoes.splitlines() if linha.startswith('| UG-046 |'))
        manual = (docs/'MANUAL.md').read_text().split('## Avisos de manutenção\n', 1)[1].split('\n## ', 1)[0]
        for texto in (regra, manual):
            self.assertIn('Lembretes da Apple → 🦅 Universo Gryphon → ⚙️ Manutenção', texto)
            self.assertIn('14h de Brasília', texto)
        self.assertIn('MANUAL.md#avisos-de-manutenção', (docs/'RECUPERACAO.md').read_text())

    def test_historico(self):
        ref=diario.BASE+'/tree/'+'1'*40+')'
        with TemporaryDirectory() as temp, patch.object(diario, 'render', side_effect=lambda day,recorded:str(day)+ref):
            folder = Path(temp)
            for day in ('01', '04'):
                (folder/f'2026-12-{day}.md').write_text('preservado'+ref)
            diario.close(folder, date(2026, 12, 12))
            self.assertEqual(len(list(folder.glob('20*.md'))), 9)
            self.assertEqual((folder/'2026-12-02.md').read_text(), '2026-12-02'+ref)
            self.assertEqual((folder/'2026-12-04.md').read_text(), 'preservado'+ref)
            diario.close(folder, date(2026, 12, 12))
            self.assertEqual(len(list(folder.glob('20*.md'))), 11)
            index = (folder/'README.md').read_text()
            self.assertLess(index.index('11/12'), index.index('04/12'))
            self.assertIn('DECISOES.md', index)

    def test_permanencia(self):
        with patch.object(diario,'snapshot',return_value='simulado'), patch.object(
            diario,'git',side_effect=['a'*40,'b'*40,'','docs/MANUAL.md','docs/DECISOES.md']):
            report = diario.render(date(2026, 12, 26))
            self.assertIn('/blob/'+'a'*40+'/docs/DECISOES.md', report)

    def test_diario_recupera_duas_datas_apos_limite(self):
        previous = diario.BASE + '/tree/' + '1'*40 + ')'
        limit = HTTPError('https://api.github.com/', 403, 'rate limit exceeded',
                          {'Retry-After': '15'}, None)
        def commits():
            return BytesIO(b'[{"sha":"' + b'3'*40 + b'"}]')
        with TemporaryDirectory() as temp, patch.dict(os.environ, GITHUB_TOKEN='ficticio'), \
                patch.object(diario, 'git', side_effect=['2'*40, '', '', '']*2), \
                patch('urllib.request.urlopen', side_effect=[limit, *[commits() for _ in range(4)]]) as get, \
                patch.object(diario, 'sleep') as sleep:
            folder = Path(temp)
            prior = folder/'2026-12-27.md'
            prior.write_text(previous)
            diario.close(folder, date(2026, 12, 30))
            diario.close(folder, date(2026, 12, 30))
            self.assertEqual(prior.read_text(), previous)
            self.assertEqual(get.call_count, 5)
            sleep.assert_called_once_with(15)
            for call in get.call_args_list:
                request = call.args[0]
                self.assertEqual(request.host, 'api.github.com')
                self.assertEqual(request.get_header('Authorization'), 'Bearer ficticio')
                self.assertNotIn('Authorization', request.headers)
            self.assertEqual(get.call_args_list[0].args[0].full_url, get.call_args_list[1].args[0].full_url)
            for day in ('28', '29'):
                name = f'2026-12-{day}.md'
                self.assertIn(name, (folder/'README.md').read_text())
                page = (folder/name).read_text()
                self.assertNotIn('ficticio', page)
                self.assertEqual(page.count('3'*40), 2)

    def test_diario_limita_tentativas_e_nao_repete_recusa(self):
        for error, count in [(URLError('sem rede'), 2),
                             (HTTPError('', 503, 'indisponível', {}, None), 2),
                             (HTTPError('', 429, 'limite', {}, None), 2),
                             (HTTPError('', 403, 'acesso recusado', {}, None), 1),
                             (HTTPError('', 401, 'recusado', {}, None), 1)]:
            with self.subTest(error=error), patch('urllib.request.urlopen', side_effect=error) as get, \
                    patch.object(diario, 'sleep') as sleep:
                with self.assertRaises(URLError):
                    diario.snapshot(diario.REPO, 'edicoes', datetime.now(diario.BR))
                self.assertEqual(get.call_count, count)
                self.assertEqual(sleep.call_count, count-1)

    def test_diario_respeita_reabertura_da_cota(self):
        end = datetime.now(diario.BR)
        for delay in (40, 600):
            limit = HTTPError('', 403, 'Forbidden', {'X-RateLimit-Remaining': '0',
                              'X-RateLimit-Reset': str(1000+delay)}, None)
            with patch.object(diario, 'timestamp', return_value=1000), \
                    patch.object(diario, 'sleep') as sleep, \
                    patch('urllib.request.urlopen', side_effect=[limit, BytesIO(b'[]')]):
                if delay > 180:
                    with self.assertRaises(HTTPError):
                        diario.snapshot(diario.SHORT, 'main', end)
                    sleep.assert_not_called()
                else:
                    self.assertEqual(diario.snapshot(diario.SHORT, 'main', end), 'Sem registro anterior')
                    sleep.assert_called_once_with(delay+1)

    def test_diario_conserva_fechamento_real(self):
        with patch.object(diario,'snapshot',return_value='simulado'), patch.object(
            diario,'git',side_effect=['a'*40,'b'*40+' Chegou tarde','','']) as git:
            page=diario.render(date(2026,12,26),'c'*40)
            self.assertIn('Chegou tarde',page)
            self.assertEqual(git.call_args_list[1].args[-1],'c'*40+'..'+'a'*40)
