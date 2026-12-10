import unittest,tempfile,pathlib,sys
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]))
from memoria_investigativa import operate
class Glossary(unittest.TestCase):
 def setUp(self):
  self.t=tempfile.TemporaryDirectory();self.addCleanup(self.t.cleanup);self.path=pathlib.Path(self.t.name)/'mem.sqlite';self.ctx=dict(cliente='X',ambiente='PROD',observado='2026-01-01');self.entry=dict(termo='unidade de trabalho',tabela='M4SCO_H_HR_WUNIT',coluna='SCO_ID_WORK_UNIT',significado='Identificador da unidade',fonte='Analista de teste',ativo=True,confirm=True,rev=0)
 def op(self,a,**kw):return operate(self.path,{**self.ctx,'action':a,**kw})
 def save(self,**kw):return self.op('glossary_save',**{**self.entry,**kw})
 def match(self,objective='listar unidade de trabalho',**kw):return self.op('glossary_match',objetivo=objective,**kw)['matches']
 def test_versions(self):
  self.assertEqual(self.save()['rev'],1);self.save(rev=1,observado='2026-02-01',significado='Revisado');self.assertEqual(self.match()[0]['opcoes'][0]['rev'],1);self.assertEqual(self.match(observado='2026-02-01')[0]['opcoes'][0]['significado'],'Revisado');self.assertEqual(len(self.op('glossary_history',**self.entry)['versions']),2)
 def test_isolation(self):
  self.save();self.assertEqual(self.match(cliente='Y'),[]);self.assertEqual(self.match(ambiente='HML'),[]);self.assertEqual(len(self.match(cliente='x',ambiente='prod')),1);self.assertIn(dict(cliente='x',ambiente='prod'),self.op('scopes')['scopes'])
 def test_boundaries(self):
  self.save(termo='RH');self.assertEqual(self.match('horh'),[]);self.assertEqual(len(self.match('RH, por favor')),1);self.assertEqual(self.match('R H'),[]);self.save(termo='situação');self.assertEqual(len(self.match('SITUAÇÃO')),1);self.assertEqual(self.match('situacao'),[])
 def test_ambiguity(self):
  self.save();self.save(tabela='OUTRA',coluna='ID');self.assertEqual(self.match()[0]['estado'],'ambiguo');self.assertEqual(len(self.match()[0]['opcoes']),2);self.save(tabela='OUTRA',coluna='ID',rev=1,ativo=False);self.assertEqual(self.match()[0]['estado'],'candidato')
 def test_reject(self):
  self.save()
  for kw in [dict(rev=0),dict(rev=1,observado='2025-01-01'),dict(rev=True),dict(rev=1,confirm=False),dict(rev=1,fonte=''),dict(rev=1,tabela='A;DROP'),dict(rev=1,observado='2026-02-30'),dict(rev=1,ativo='true'),dict(termo='---')]:
   with self.subTest(kw=kw),self.assertRaises(ValueError):self.save(**kw)
 def test_retire(self):
  self.save();self.save(rev=1,ativo=False,observado='2026-02-01');self.assertEqual(self.match(observado='2026-02-02'),[]);self.assertEqual(len(self.match()),1)
 def test_no_future(self):
  self.save(observado='2026-03-01');self.assertEqual(self.match(),[])
if __name__=='__main__':unittest.main()
