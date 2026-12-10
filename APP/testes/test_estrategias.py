import pathlib,tempfile,unittest
from memoria_investigativa import operate
class Strategies(unittest.TestCase):
 def setUp(self):
  self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup);self.p=pathlib.Path(self.temp.name)/'mem.sqlite';self.sc={'cliente':'X','ambiente':'P'}
 def op(self,action,**kwargs):return operate(self.p,{**self.sc,'action':action,**kwargs})
 def data(self,status='sem indício',state='validado',mode='Duplicidades',table='historico'):
  return {'modo':mode,'estado':state,'conclusao':'Revisão humana','sql':'SELECT SEGREDO FROM historico','plano':{'fontes':[{'tabela':table}],'testes':[{'id':'fonte0','kind':'duplicados'},{'id':'fonte1','kind':'duplicados'}]},'evidencias':[{'id':'fonte0','status':status,'recebido':'2026-11-01T09:00:00Z','nota':'SEGREDO'},{'id':'fonte1','status':status,'recebido':'2026-11-01T10:00:00Z'}]}
 def save(self,data=None,**kw):return self.op('save',**{'data':data or self.data(),'titulo':'SEGREDO','observado':'2026-11-01',**kw})
 def learn(self,**kw):return self.op('strategies',**{'modo':'Duplicidades','observado':'2026-12-09','fontes':['HISTORICO'],**kw})
 def test_scope_and_compatibility(self):
  self.save();self.save(ambiente='H');self.save(cliente='Y');self.save(self.data(mode='Temporal'));self.save(self.data(table='outra'));self.save(observado='2027-01-01')
  r=self.learn();self.assertEqual(r['casos'],1);self.assertEqual(r['grupos'],[{'grupo':'fonte','validados':1,'erros':0,'ajuste':3}]);self.assertNotIn('SEGREDO',str(r));self.assertEqual(self.learn(fontes=[])['casos'],0)
 def test_errors_and_revisions(self):
  x=self.save(self.data('erro','aberto'));self.save(id=x['id'],rev=1);r=self.learn();self.assertEqual(r['grupos'][0],{'grupo':'fonte','validados':1,'erros':1,'ajuste':1});self.assertEqual(r['estrategias'][0]['rev'],2)
  self.save(self.data(state='aberto'),id=x['id'],rev=2);r=self.learn();self.assertEqual(r['grupos'][0]['validados'],0);self.assertEqual(r['grupos'][0]['ajuste'],-2);self.assertEqual(r['estrategias'],[])
  self.assertEqual(self.learn(id=x['id'])['casos'],0);self.op('delete',id=x['id'],confirm='EXCLUIR CASO');self.assertEqual(self.learn()['casos'],0)
 def test_no_partial_or_future_validation(self):
  d=self.data();d['evidencias'].pop();self.save(d);x=self.save();self.save(id=x['id'],rev=1,observado='2027-01-01');self.assertEqual(self.learn()['grupos'],[])
 def test_bounded_and_no_duplicate_votes(self):
  for _ in range(8):self.save()
  self.assertEqual(self.learn()['grupos'][0]['ajuste'],12)
  for _ in range(20):self.save(self.data('erro','aberto'))
  self.assertEqual(self.learn()['grupos'][0]['ajuste'],-8)
 def test_sequence_and_empty(self):
  self.assertEqual(self.learn()['estrategias'],[]);d=self.data();d['plano']['testes'][1]['id']='empate1';d['evidencias'][1]['id']='empate1';d['evidencias'].reverse();self.save(d);self.assertEqual(self.learn()['estrategias'][0]['sequencia'],['fonte','empate'])
