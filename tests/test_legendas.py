from pathlib import Path
import sys
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from sinopses import summary
from garimpo import line

class Captions(unittest.TestCase):
    def test_complete(self):
        first='A aventura começa em uma cidade abandonada no interior da França.'
        text=first+' Você precisa escapar de uma ameaça que ninguém conseguiu identificar antes do fim do dia.'
        self.assertEqual(summary(text,'Exemplo'),first)
        self.assertEqual(line(text,'Exemplo'),first)
        self.assertFalse(line('A aventura começa em uma cidade abandonada no interior da…','Exemplo'))
