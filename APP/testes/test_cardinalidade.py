import unittest,sqlite3,random,tempfile,pathlib
from grafo_relacional import cardinality_probe
from memoria_investigativa import operate
class Cardinalidade(unittest.TestCase):
 def test_random_oracle(self):
  db=sqlite3.connect(':memory:');db.executescript('CREATE TABLE a(id INTEGER,unit INTEGER);CREATE TABLE b(id INTEGER,unit INTEGER);')
  sql=cardinality_probe({'id':'x','a':'a','b':'b','pares':[['id','id'],['unit','unit']]})['sql'];rng=random.Random(20261209)
  for i in range(250):
   db.executescript('DELETE FROM a;DELETE FROM b;')
   for t in ['a','b']:db.executemany('INSERT INTO '+t+' VALUES (?,?)',[(rng.choice([None,0,1,2,3]),rng.choice([None,0,1,2])) for _ in range(rng.randrange(25))])
   x,y=db.execute(sql).fetchall();p=x[-1];self.assertEqual(p,y[-1]);eq='a.id=b.id AND a.unit=b.unit';self.assertEqual(p,db.execute('SELECT COUNT(*) FROM a JOIN b ON '+eq).fetchone()[0]);self.assertEqual(p+x[1]-x[5],db.execute('SELECT COUNT(*) FROM a LEFT JOIN b ON '+eq).fetchone()[0]);self.assertEqual(p+y[1]-y[5],db.execute('SELECT COUNT(*) FROM b LEFT JOIN a ON '+eq).fetchone()[0]);self.assertEqual(p+x[1]-x[5]+y[1]-y[5],db.execute('SELECT COUNT(*) FROM a FULL OUTER JOIN b ON '+eq).fetchone()[0]);
   for row,t in [(x,'a'),(y,'b')]:
    self.assertEqual(row[1],db.execute('SELECT COUNT(*) FROM '+t).fetchone()[0]);self.assertEqual(row[2],db.execute('SELECT COUNT(*) FROM '+t+' WHERE id IS NULL OR unit IS NULL').fetchone()[0]);self.assertEqual(row[3],db.execute('SELECT COUNT(*) FROM (SELECT id,unit FROM '+t+' WHERE id IS NOT NULL AND unit IS NOT NULL GROUP BY id,unit)').fetchone()[0]);self.assertEqual(row[4],db.execute('SELECT COALESCE(MAX(n),0) FROM (SELECT COUNT(*) n FROM '+t+' WHERE id IS NOT NULL AND unit IS NOT NULL GROUP BY id,unit)').fetchone()[0])
  db.close()
 def test_memory(self):
  with tempfile.TemporaryDirectory() as td:
   p=pathlib.Path(td)/'mem.db';sc={'cliente':'X','ambiente':'P'};rel={'esquerda':'a','direita':'b','pares':[['id','id']]};t=operate(p,dict(sc,action='profile',relation=rel))['cardinality'];d={'plano':{'relacoes':[rel],'testes':[t]},'evidencias':[{'id':t['id'],'status':'recebido','cardinalidade':{'global':'N:N'}}]};r=operate(p,dict(sc,action='save',titulo='perfil',observado='2026-12-09',data=d));g=operate(p,dict(sc,action='graph'));self.assertEqual(g['edges'][0]['perfis'][0]['perfil']['global'],'N:N');self.assertEqual(operate(p,dict(sc,action='graph',edge=t['relacao']))['cardinality'],t);self.assertEqual(operate(p,dict(sc,ambiente='T',action='graph'))['edges'],[]);d['evidencias']=[];operate(p,dict(sc,action='save',titulo='perfil',observado='2026-12-10',data=d,id=r['id'],rev=r['rev']));self.assertEqual(operate(p,dict(sc,action='graph'))['edges'][0]['perfis'],[])
