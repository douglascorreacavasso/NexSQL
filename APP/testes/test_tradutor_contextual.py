import unittest, tempfile,pathlib,sqlite3
import memoria_investigativa as mem, engenharia_reversa as er
C='\t'.join(er.COLS)+'\n'+'\n'.join(['dbo\tPessoa\tid\t1\tint\tNO','dbo\tPessoa\tempresa\t2\tint\tNO','dbo\tPessoa\tnome\t3\tvarchar\tYES','dbo\tFolha\tpessoa\t1\tint\tNO','dbo\tFolha\tempresa\t2\tint\tNO','dbo\tFolha\tvalor\t3\tdecimal\tYES','dbo\tFolha\tdt\t4\tdate\tYES','dbo\tFolha\tstatus\t5\tint\tYES','dbo\tOutra\tid\t1\tint\tNO'])
H='\t'.join(er.KEYS)+'\n'
K=H+'\n'.join(['dbo\tPessoa\tPK_P\tPK\t1\tid\tNULL\tNULL\tNULL','dbo\tPessoa\tPK_P\tPK\t2\tempresa\tNULL\tNULL\tNULL','dbo\tFolha\tFK_F\tFK\t1\tpessoa\tdbo\tPessoa\tid','dbo\tFolha\tFK_F\tFK\t2\tempresa\tdbo\tPessoa\tempresa'])
class Tradutor(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup);self.path=pathlib.Path(self.tmp.name)/'m.sqlite';self.ctx={'cliente':'X','ambiente':'PROD','observado':'2026-01-01'}
  self.call('metadata_save',dialect='mysql',columns=C,keys=K,rev=0,consent=True)
  self.gl('funcionário','dbo.Pessoa','nome');self.gl('matrícula','dbo.Pessoa','id');self.gl('remuneração','dbo.Folha','valor');self.gl('data de início','dbo.Folha','dt')
  self.db=sqlite3.connect(':memory:');self.addCleanup(self.db.close);self.db.executescript("ATTACH DATABASE ':memory:' AS dbo; CREATE TABLE dbo.Pessoa(id,empresa,nome); CREATE TABLE dbo.Folha(pessoa,empresa,valor,dt,status); INSERT INTO dbo.Pessoa VALUES (1,1,'Ana'),(2,1,'Bia'),(1,2,'Caio'); INSERT INTO dbo.Folha VALUES (1,1,10,'2026-01-01',0),(1,1,20,'2026-01-02',NULL),(1,2,50,'2026-02-01',0);")
 def call(self,action,**kw):return mem.operate(self.path,{**self.ctx,'action':action,**kw})
 def gl(self,term,t,c,**kw):return self.call('glossary_save',**{**dict(termo=term,tabela=t,coluna=c,significado='Teste',fonte='Analista',ativo=True,confirm=True,rev=0),**kw})
 def tr(self,p,**kw):return self.call('translate_pt',**{'pedido':p,'dialect':'mysql',**kw})
 def run_sql(self,p):
  r=self.tr(p);self.assertTrue(r['sql'],r);return self.db.execute(r['sql']).fetchall()
 def test_list_and_filter(self):
  self.assertEqual(self.run_sql('Listar funcionário onde matrícula igual a 1 ordenar por funcionário crescente'),[('Ana',),('Caio',)])
  self.assertEqual(self.run_sql('Listar funcionário onde funcionário igual a "Ana"'),[('Ana',)])
  self.assertEqual(self.run_sql('Listar funcionário onde funcionário igual a "O\'Neil"'),[])
 def test_aggregates(self):
  self.assertEqual(self.run_sql('Contar registros de tabela Pessoa'),[(3,)])
  self.assertEqual(self.run_sql('Contar distintos matrícula'),[(2,)])
  self.assertEqual(self.run_sql('Somar remuneração onde data de início entre 2026-01-01 e 2026-01-31'),[(30,)])
  self.assertEqual(self.run_sql('Média de remuneração onde status não nulo'),[(30.0,)])
  self.assertEqual(self.run_sql('Somar remuneração por Folha.empresa ordenar por resultado decrescente'),[(2,50),(1,30)])
 def test_join(self):
  self.assertEqual(self.run_sql('Listar funcionário, remuneração de tabela Pessoa com junção esquerda ordenar por funcionário'),[('Ana',10),('Ana',20),('Bia',None),('Caio',50)])
  self.assertEqual(len(self.run_sql('Listar funcionário, remuneração de tabela Pessoa com junção interna')),3)
 def test_reject(self):
  for p in ['Listar funcionário onde funcionário igual a @literal4@', 'Listar funcionário onde funcionário igual a "Ana"lixo', 'Listar funcionário onde funcionário igual a "Ana""Bia"', 'Listar inexistente','Listar id','Listar funcionário, remuneração','Listar funcionário, remuneração de tabela Pessoa','Listar funcionário, Outra.id de tabela Pessoa com junção interna','Listar funcionário onde matrícula = 1 ou matrícula = 2','Listar funcionário onde matrícula = 1; DROP TABLE pessoa','Listar funcionário onde matrícula = 1 lixo','Somar funcionário','Listar funcionário por matrícula','Excluir registros de tabela Pessoa','Listar funcionário onde funcionário igual a "a\\b"','Listar funcionário onde matrícula entre 2026-02-30 e 2026-03-01']:
   with self.subTest(p=p):self.assertIsNone(self.tr(p)['sql'])
 def test_isolation_and_revision(self):
  for ctx in [{'cliente':'Y'},{'ambiente':'HML'},{'observado':'2025-12-31'}]:self.assertIsNone(self.tr('Listar funcionário',**ctx)['sql'])
  self.gl('funcionário','dbo.Pessoa','id',observado='2026-02-01');self.assertIsNotNone(self.tr('Listar funcionário')['sql']);self.assertIsNone(self.tr('Listar funcionário',observado='2026-02-01')['sql'])
  self.call('metadata_save',dialect='mysql',columns=C,keys=H,rev=1,consent=True,observado='2026-03-01');q='Listar funcionário, remuneração de tabela Pessoa com junção interna';self.assertIsNotNone(self.tr(q)['sql']);self.assertIsNone(self.tr(q,observado='2026-03-01')['sql'])
 def test_rule(self):
  self.call('business_save',tabela='dbo.Folha',coluna='status',saida='STATUS_ENVIO',nulo='NÃO ENVIADO',nao_nulo='ENVIADO',significado='Classificação',fonte='Analista',ativo=True,rev=0,confirm=True)
  self.assertEqual(self.run_sql('Listar classificação STATUS_ENVIO de tabela Folha'),[('ENVIADO',),('NÃO ENVIADO',),('ENVIADO',)])
 def test_observed(self):
  self.ctx['ambiente']='OBS';r={'esquerda':'A','direita':'B','pares':[['ID','PESSOA_ID']],'derivada':False};self.call('save',titulo='observado',data={'plano':{'relacoes':[r]}});self.gl('chave','A','ID');self.gl('referência','B','PESSOA_ID');p='Listar chave, referência de tabela A com junção interna';self.assertIsNone(self.tr(p)['sql']);self.assertIsNotNone(self.tr(p,confirm_observed_join=True)['sql']);self.assertIsNone(self.tr(p,confirm_observed_join=True,observado='2025-12-31')['sql'])
 def test_sqlserver(self):
  self.ctx['ambiente']='SQL';self.call('metadata_save',dialect='sqlserver',columns=C,keys=K,rev=0,consent=True);q=self.tr('Listar nome onde nome igual a "O\'Neil"',dialect='sqlserver')['sql'];self.assertIn("N'O''Neil'",q);self.assertIn('[dbo].[Pessoa]',q)
if __name__=='__main__':unittest.main()
