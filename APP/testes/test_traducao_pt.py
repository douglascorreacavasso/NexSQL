import unittest,tempfile,pathlib
import memoria_investigativa as m
class Contexto(unittest.TestCase):
 def setUp(self):
  t=tempfile.TemporaryDirectory();self.addCleanup(t.cleanup);self.p=pathlib.Path(t.name)/'db.sqlite';self.scope={'cliente':'X','ambiente':'PROD','observado':'2026-01-01'}
 def call(self,action,**kw):return m.operate(self.p,{**self.scope,'action':action,**kw})
 def test_contexto(self):
  g=dict(termo='nome',tabela='P',coluna='N',significado='nome',fonte='Analista',ativo=True,confirm=True,rev=0)
  self.call('glossary_save',**g);self.call('business_save',tabela='P',coluna='N',saida='R',nulo='A',nao_nulo='B',significado='Regra',fonte='Analista',ativo=True,confirm=True,rev=0)
  r=self.call('explain_context');self.assertEqual(len(r['entries']),1);self.assertEqual(len(r['rules']),1)
  for scope in [{'cliente':'Y'},{'ambiente':'HML'},{'observado':'2025-12-31'}]:
   r=self.call('explain_context',**scope);self.assertEqual(r['entries'],[]);self.assertEqual(r['rules'],[])
  self.call('glossary_save',**{**g,'rev':1,'ativo':False,'observado':'2026-02-01'});self.assertTrue(self.call('explain_context')['entries'][0]['ativo']);self.assertFalse(self.call('explain_context',observado='2026-02-01')['entries'][0]['ativo'])
 def test_data_invalida(self):
  with self.assertRaises(ValueError):self.call('explain_context',observado='2026-02-30')
if __name__=='__main__':unittest.main()
