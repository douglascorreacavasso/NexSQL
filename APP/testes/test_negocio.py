import unittest,tempfile,pathlib,sys
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]))
from memoria_investigativa import operate
class Business(unittest.TestCase):
 def setUp(self):
  self.t=tempfile.TemporaryDirectory();self.addCleanup(self.t.cleanup);self.path=pathlib.Path(self.t.name)/'base.sqlite';self.base=dict(cliente='X',ambiente='PROD',observado='2026-01-01');self.rule=dict(tabela='ENVIO',coluna='STATUS',saida='ROTULO',nulo='N',nao_nulo='S',significado='Classificação projetada',fonte='Analista',ativo=True,confirm=True,rev=0)
 def op(self,a,**kw):return operate(self.path,{**self.base,'action':a,**kw})
 def save(self,**kw):return self.op('business_save',**{**self.rule,**kw})
 def test_version_and_asof(self):
  self.assertEqual(self.save()['rev'],1);self.assertEqual(self.save(rev=1,observado='2026-02-01',nulo='P')['rev'],2);self.assertEqual(self.op('business_list')['rules'][0]['nulo'],'N');self.assertEqual(self.op('business_list',observado='2026-02-02')['rules'][0]['nulo'],'P');self.assertEqual(len(self.op('business_history',tabela='ENVIO',coluna='STATUS',saida='ROTULO')['versions']),2)
 def test_isolation(self):
  self.save();self.assertEqual(self.op('business_list',cliente='Y')['rules'],[]);self.assertEqual(self.op('business_list',ambiente='HML')['rules'],[]);self.assertEqual(len(self.op('business_list',cliente='x',ambiente='prod')['rules']),1)
 def test_rejections(self):
  self.save()
  for kw in [dict(rev=0),dict(rev=1,observado='2025-01-01'),dict(rev=1,confirm=False),dict(rev=1,fonte=''),dict(rev=1,tabela='A; DROP'),dict(rev=1,observado='2026-02-30'),dict(rev=True),dict(rev=1,ativo='false')]:
   with self.assertRaises(ValueError):self.save(**kw)
 def test_retire(self):
  self.save();self.save(rev=1,ativo=False,observado='2026-02-01');self.assertFalse(self.op('business_list',observado='2026-03-01')['rules'][0]['ativo']);self.assertTrue(self.op('business_list')['rules'][0]['ativo'])
if __name__=='__main__':unittest.main()
