import datetime as dt
import sys
import unittest
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from xbox import announced_total, product
from saude import due


class Catalog(unittest.TestCase):
    def test_total(self):
        self.assertEqual(announced_total('Ofertas de jogos (3.737 jogos)'),3737)
        self.assertEqual(announced_total('25 jogos mostrados de 3.737 jogos'),3737)
        self.assertIsNone(announced_total('Nenhum resultado'))

    def test_deal(self):
        card=dict(title='Teste',image='',label='Teste R$ 249,90 R$ 99,90',url='https://www.xbox.com/pt-BR/games/store/teste/abcdef123456')
        self.assertEqual(product(card)['price'],9990)
        self.assertIsNone(product(dict(card,label='Preço desconhecido')))
        self.assertTrue(product(dict(card,label=card['label']+' com Game Pass'))['member'])

    def test_next_window(self):
        check={'at':'2026-12-21T08:57:06+00:00','ok':False}
        now=dt.datetime.fromisoformat('2026-12-21T09:40:00+00:00')
        self.assertFalse(due(check,now,'schedule'))
        self.assertTrue(due(check,now+dt.timedelta(minutes=25),'schedule'))
        self.assertFalse(due(dict(check,ok=True),now+dt.timedelta(minutes=25),'schedule'))

    def test_coverage(self):
        from xbox import verified
        cards = [dict(title='Teste',image='https://store-images.s-microsoft.com/example.jpg',
                     label='Teste R$ 249,90 R$ 99,90',
                     url='https://www.xbox.com/pt-BR/games/store/teste/'+str(i).zfill(12)) for i in range(100)]
        rows,total,advertised=verified([cards[:50],cards[40:96]],100)
        self.assertEqual((len(rows),total,advertised),(96,96,100))
        with self.assertRaises(ValueError):
            verified([cards[:50],cards[:50]],100)
