import json
import unittest
from pathlib import Path
import sys
import datetime as dt
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from psn import product, snapshot

class Offers(unittest.TestCase):
    def setUp(self):
        self.card = dict(path='/pt-br/product/ABC', image='https://image.api.playstation.com/test?w=100')
        self.data = dict(id='ABC',name='Exemplo',price=dict(base='R$ 1.000,00',discount='R$ 99,90',isExclusive=True))

    def parse(self):
        return product(dict(self.card,meta=json.dumps(self.data)))

    def test_brazil(self):
        item = self.parse()
        self.assertEqual((item['price'],item['original'],item['discount']),(9990,100000,90))
        self.assertTrue(item['member'])
        self.assertEqual(item['id'],'PS Store:ABC')
        self.assertEqual(item['url'],'https://store.playstation.com/pt-br/product/ABC')

    def test_ignore(self):
        for bad in ['R$ 1.000,00','US$ 10,00','Indisponível',None]:
            self.data['price']['discount']=bad
            self.assertIsNone(self.parse())

    def test_history(self):
        item = self.parse()
        stamp = dt.datetime(2026,12,19)
        old = snapshot([item],1,{},stamp)
        new = snapshot([item],1,old,stamp)
        self.assertEqual(len(new['history'][item['id']]),1)
        item['price']=5000
        self.assertEqual(len(snapshot([item],1,new,stamp)['history'][item['id']]),2)
