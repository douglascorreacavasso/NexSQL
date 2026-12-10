"""Execução independente em SQLite: verifica os candidatos contra gabaritos Python."""
import json, pathlib, random, sqlite3, subprocess, unittest
from contextlib import closing
ROOT=pathlib.Path(__file__).resolve().parents[1]
class DialetosSQLite(unittest.TestCase):
 def test_paginas_e_null(self):
  rng=random.Random(29); cases=[]; expected=[]
  for i in range(40):
   n=rng.randint(1,12); o=rng.randint(0,20)
   for d,q in [('sqlserver',f'SELECT ID, ISNULL(V, 0) AS V FROM T ORDER BY ID OFFSET {o} ROWS FETCH NEXT {n} ROWS ONLY'),('mysql',f'SELECT ID, IFNULL(V, 0) AS V FROM T ORDER BY ID LIMIT {o}, {n}'),('oracle',f'SELECT ID, NVL(V, 0) AS V FROM T ORDER BY ID OFFSET {o} ROWS FETCH FIRST {n} ROWS ONLY')]:
    cases.append([q,d,'sqlite']);expected.append((n,o))
  js="const D=require('./testes/carregar').SQLDialetos;const a=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(JSON.stringify(a.map(x=>D.convert(...x))));"
  res=json.loads(subprocess.check_output(['node','-e',js],input=json.dumps(cases),text=True,cwd=ROOT))
  for i,(r,(n,o)) in enumerate(zip(res,expected)):
   with self.subTest(i=i):
    rows=[(k, None if rng.random()<.4 else rng.randint(-100,100)) for k in range(rng.randint(0,40))]; rng.shuffle(rows)
    with closing(sqlite3.connect(':memory:')) as db:
     db.execute('CREATE TABLE T(ID INTEGER PRIMARY KEY,V INTEGER)');db.executemany('INSERT INTO T VALUES (?,?)',rows)
     self.assertIsNotNone(r['sql']); self.assertEqual(db.execute(r['sql']).fetchall(),[(k,0 if v is None else v) for k,v in sorted(rows)[o:o+n]])
  print('120 execuções SQLite com gabarito Python; paginação e NULL sobre colunas inteiras.')
if __name__=='__main__':unittest.main()
