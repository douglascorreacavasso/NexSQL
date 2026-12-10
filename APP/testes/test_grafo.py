import unittest,tempfile,pathlib,sqlite3
from memoria_investigativa import operate
class Graph(unittest.TestCase):
 def test_paths_and_probes(self):
  with tempfile.TemporaryDirectory() as td:
   p=pathlib.Path(td)/'m.db';sc={'cliente':'X','ambiente':'P'}
   def req(**kw):return operate(p,dict(sc,**kw))
   def save(a,b,ps,**kw):return req(action='save',titulo=a+b,observado='2026-12-09',data={'plano':{'relacoes':[{'esquerda':a,'direita':b,'pares':ps,'juncao':'LEFT'}]}},**kw)
   x=save('a','b',[['id','id'],['unit','unit']]);save('b','c',[['id','id']]);save('b','a',[['unit','unit'],['id','id']]);g=req(action='graph');self.assertEqual(len(g['edges']),2);self.assertEqual(len(g['edges'][0]['observacoes']),2);self.assertEqual(req(action='graph',**{'from':'a','to':'c'})['paths'][0]['nodes'],['a','b','c']);self.assertEqual(operate(p,{'cliente':'X','ambiente':'T','action':'graph'})['edges'],[])
   e=next(e for e in g['edges'] if e['a']=='a');ts=req(action='graph',edge=e['id'])['tests'];self.assertEqual(len(ts),8)
   db=sqlite3.connect(':memory:');db.executescript('CREATE TABLE a(id,unit); CREATE TABLE b(id,unit); INSERT INTO a VALUES (1,1),(1,1),(2,2),(3,NULL); INSERT INTO b VALUES (1,1),(1,2);');self.assertEqual(db.execute(ts[0]['sql']).fetchall(),[(1,1,2)]);self.assertEqual(db.execute(ts[1]['sql']).fetchone(),(1,));self.assertEqual(db.execute(ts[2]['sql']).fetchone(),(1,));self.assertEqual(db.execute(ts[3]['sql']).fetchone(),(4,));self.assertEqual(db.execute(ts[5]['sql']).fetchone(),(1,));db.close()
   req(action='delete',id=x['id'],confirm='EXCLUIR CASO');self.assertEqual(len(req(action='graph')['edges']),2)
   with self.assertRaises(ValueError):req(action='graph',edge='unknown')

 def test_lineage_catalog(self):
  with tempfile.TemporaryDirectory() as td:
   path=pathlib.Path(td)/'m.db';scope={'cliente':'A','ambiente':'P'}
   plan={'fontes':[{'tabela':'b','alias':'B','tipo':'fisica'},{'tabela':'c','alias':'C','tipo':'cte'}],'linhagem':{'escopos':[{'saidas':[{'resultado':{'origens':[{'tabela':'b','coluna':'id'}]}}]}]},'relacoes':[{'esquerda':'a','direita':'b','pares':[['id','id']],'derivada':True,'linhagem':[{'condicional':True}]}]}
   operate(path,dict(scope,action='save',titulo='CTE',observado='2026-12-09',data={'plano':plan}))
   catalog=operate(path,dict(scope,action='catalog'));self.assertEqual([t['tabela'] for t in catalog['tables']],['b']);self.assertEqual(catalog['tables'][0]['colunas'],['id'])
   edge=operate(path,dict(scope,action='graph'))['edges'][0];self.assertTrue(edge['observacoes'][0]['derivada']);self.assertTrue(edge['observacoes'][0]['linhagem'][0]['condicional'])
