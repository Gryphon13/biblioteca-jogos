import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'scripts'))
import acervo


class Acervo(unittest.TestCase):
    @patch.object(acervo, 'fetch')
    def test_exact_game(self, fetch):
        data = dict(steam_appid=12, name='Teste', type='game', website='https://example.org',
                    movies=[{}], price_overview=dict(currency='BRL',initial=1000,final=900,discount_percent=10))
        fetch.side_effect = [json.dumps({'items':[dict(name='Teste II',type='app',id=11),dict(name='Teste',type='app',id=12)]}),
                             json.dumps({'12':{'data':data}})]
        result = acervo.get_title('Teste',{},'2026-12-21')
        self.assertEqual(result['price']['price'],900)
        self.assertTrue(result['trailer'])
        self.assertEqual(result['app'],12)

    @patch.object(acervo, 'fetch')
    def test_wrong_product(self, fetch):
        fetch.return_value = json.dumps({'12':{'data':{'name':'Teste', 'type':'dlc'}}})
        self.assertNotIn('price', acervo.get_title('Teste',{'app':12},'2026-12-21'))
        fetch.return_value = json.dumps({'items':[dict(name='Teste',type='app',id=i) for i in [11,12]]})
        self.assertNotIn('app', acervo.get_title('Teste',{},'2026-12-21'))
