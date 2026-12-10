import unittest,tempfile,pathlib,sqlite3,json
import engenharia_reversa as e, memoria_investigativa as m
C='\t'.join(e.COLS)+'\n'+'\n'.join(['dbo\tPessoa\tid\t1\tint\tNO','dbo\tPessoa\tempresa\t2\tint\tNO','dbo\tFolha\tpessoa\t1\tint\tNO','dbo\tFolha\tempresa\t2\tint\tNO','dbo\tPessoaExtra\tPessoa_id\t1\tint\tYES','dbo\tSimples\tid\t1\tint\tNO','dbo\tPessoaExtra\tSimples_id\t2\tint\tYES'])
H='\t'.join(e.KEYS)+'\n'
K=H+'\n'.join(['dbo\tPessoa\tPK_P\tPK\t1\tid\tNULL\tNULL\tNULL','dbo\tPessoa\tPK_P\tPK\t2\tempresa\tNULL\tNULL\tNULL','dbo\tFolha\tFK_F\tFK\t1\tpessoa\tdbo\tPessoa\tid','dbo\tFolha\tFK_F\tFK\t2\tempresa\tdbo\tPessoa\tempresa','dbo\tSimples\tPK_S\tPK\t1\tid\tNULL\tNULL\tNULL'])
class TestMetadata(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.path=pathlib.Path(self.tmp.name)/'m.sqlite';self.scope={'cliente':'X','ambiente':'Y'}
 def tearDown(self):self.tmp.cleanup()
 def call(self,action,**kw):return m.operate(self.path,{**self.scope,'action':action,**kw})
 def save(self,rev=0,keys=K,**kw):return self.call('metadata_save',**{'dialect':'sqlserver','columns':C,'keys':keys,'rev':rev,'observado':'2026-12-09','consent':True,**kw})
 def test_parse(self):
  s=e.parse('sqlserver',C,K);self.assertEqual(len(s['tables']),4);self.assertEqual(len(s['constraints']),3);self.assertEqual(len(s['candidates']),1);self.assertEqual(s['candidates'][0]['column'],'Simples_id');self.assertIn('NOT EXISTS',s['candidates'][0]['probe']);self.assertEqual(next(k for k in s['constraints'] if k['kind']=='FK')['target_columns'],['id','empresa'])
 def test_snapshot_graph(self):
  self.save();g=self.call('graph');self.assertEqual(len(g['edges']),1);self.assertEqual(len(g['edges'][0]['pares']),2);self.assertIn('FK declarada',g['edges'][0]['estado']);self.assertEqual(len(self.call('graph',**{'from':'dbo.Folha','to':'dbo.Pessoa'})['paths']),1);self.assertEqual(self.call('graph',ambiente='outro')['edges'],[]);self.assertEqual(self.call('scopes')['scopes'],[{'cliente':'x','ambiente':'y'}]);self.save(1,H);self.assertEqual(self.call('graph')['edges'],[]);self.assertEqual(len(self.call('metadata_history',rev=1)['snapshot']['constraints']),3);self.assertEqual(len(self.call('metadata_latest')['history']),2)
 def test_stale_and_consent(self):
  self.save()
  for args in ({'rev':0},{'rev':1,'consent':False},{'rev':1,'observado':'2026-12-08'},{'rev':1,'dialect':'mysql'}):
   with self.assertRaises(ValueError):self.save(**args)
 def test_invalid(self):
  for k in (K.replace('FK\t2','FK\t3'),K.replace('FK\t2','FK\t1'),K.replace('FK\t2\tempresa','FK\t2\tausente'),K.replace('FK\t2\tempresa\tdbo\tPessoa','FK\t2\tempresa\tdbo\tOutra')):
   with self.assertRaises(ValueError):e.parse('sqlserver',C,k)
  with self.assertRaises(ValueError):e.parse('sqlserver',C+'\n'+C.splitlines()[1],K)
 def test_partial(self):
  s=e.parse('sqlserver',C,K.replace('pessoa\tdbo\tPessoa\tid','pessoa\tdbo\tPessoa\tausente'));self.assertTrue(s['warnings']);self.assertEqual(json.loads(e.graph_rows({'snapshot':s,'rev':1,'observado':'2026-12-09'})[0][4])['plano']['relacoes'],[])
 def test_probe_sql(self):
  s=e.parse('sqlserver',C,K);db=sqlite3.connect(':memory:');db.execute("ATTACH DATABASE ':memory:' AS dbo");db.executescript('CREATE TABLE dbo.PessoaExtra(Simples_id int); CREATE TABLE dbo.Simples(id int); INSERT INTO dbo.PessoaExtra VALUES (1),(2),(NULL); INSERT INTO dbo.Simples VALUES (1);');self.assertEqual(db.execute(s['candidates'][0]['probe']).fetchone()[0],1)
 def test_primary_candidates(self):
  snap=e.parse('sqlserver',C,H);cand=next(x for x in snap['primary_candidates'] if x['table']==['dbo','Pessoa']);db=sqlite3.connect(':memory:');db.execute("ATTACH DATABASE ':memory:' AS dbo");db.executescript('CREATE TABLE dbo.Pessoa(id int); INSERT INTO dbo.Pessoa VALUES (1),(1),(NULL),(2);');self.assertEqual(db.execute(cand['probe']).fetchone(),(4,3,2));self.assertFalse(any(x['table']==['dbo','Pessoa'] for x in e.parse('sqlserver',C,K)['primary_candidates']))
 def test_queries(self):
  for dialect in ('sqlserver','mysql'):
   q=self.call('metadata_queries',dialect=dialect)['queries'];self.assertEqual(len(q),2);self.assertTrue(all(x.startswith('SELECT') for x in q))
if __name__=='__main__':unittest.main()
