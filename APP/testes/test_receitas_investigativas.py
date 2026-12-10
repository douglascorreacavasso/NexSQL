import pathlib,tempfile,unittest,json
from memoria_investigativa import operate
class Recipes(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup);self.p=pathlib.Path(self.tmp.name)/'mem.sqlite'
 def op(self,action,**kw):return operate(self.p,{'cliente':'X','ambiente':'P','action':action,**kw})
 def data(self):return {'modo':'Duplicidades','estado':'validado','conclusao':'SEGREDO','sql':'SEGREDO','autocritica':{'revisada':True,'blocked':False},'plano':{'fontes':[{'tabela':'T'},{'tabela':'B'}],'testes':[{'id':'final','sql':'SEGREDO'},{'id':'fonte1','sql':'SEGREDO'},{'id':'cruza_fonte1','parent':'fonte1','depends':['final','fonte1']},{'id':'contra_fonte1','depends':['cruza_fonte1']}]},'evidencias':[{'id':i,'status':'indício' if n<3 else 'sem indício','recebido':str(n),'nota':'SEGREDO'} for n,i in enumerate(['final','fonte1','cruza_fonte1','contra_fonte1'])]}
 def save(self,d=None,**kw):return self.op('save',**{'titulo':'Caso','observado':'2026-11-01','data':d or self.data(),**kw})
 def propose(self,x):return self.op('recipe_propose',id=x['id'],rev=x['rev'])['receita']
 def approve(self,r,**kw):return self.op('recipe_approve',**{'recipe_id':r['id'],'recipe_rev':r['rev'],'confirm':'APROVAR RECEITA INVESTIGATIVA',**kw})['receita']
 def learn(self,**kw):return self.op('strategies',**{'modo':'Duplicidades','observado':'2026-12-01','fontes':['T','B'],**kw})['receitas']
 def test_lifecycle(self):
  x=self.save();r=self.propose(x);self.assertEqual(r['estado'],'proposta');self.assertEqual(r['passos'][2]['depende'],[1,2]);self.assertNotIn('SEGREDO',json.dumps(r));self.assertEqual(self.learn(),[])
  with self.assertRaises(ValueError):self.propose(x)
  with self.assertRaises(ValueError):self.approve(r,confirm='')
  r=self.approve(r);self.assertEqual(r['rev'],2);self.assertEqual(len(self.learn()),1)
  r=self.op('recipe_retire',recipe_id=r['id'],recipe_rev=2,confirm='RETIRAR RECEITA')['receita'];self.assertEqual(r['rev'],3);self.assertEqual(self.learn(),[])
 def test_scope_date_sources(self):
  x=self.save();self.approve(self.propose(x));self.assertEqual(self.learn(cliente='Y'),[]);self.assertEqual(self.learn(ambiente='H'),[]);self.assertEqual(self.learn(fontes=['T']),[]);self.assertEqual(self.learn(modo='Temporal'),[]);self.assertEqual(self.learn(observado='2026-10-01'),[]);self.assertEqual(self.learn(id=x['id']),[]);self.assertEqual(len(self.learn(fontes=['b','t','T'])),1)
 def test_invalidation(self):
  x=self.save();self.approve(self.propose(x));self.save(id=x['id'],rev=1);self.assertEqual(self.learn(),[]);self.assertEqual(self.op('recipe_list')['receitas'][0]['estado'],'desatualizada')
  x=self.save();r=self.propose(x);self.op('delete',id=x['id'],confirm='EXCLUIR CASO');self.assertRaises(ValueError,self.approve,r)
 def test_refusals(self):
  for change in ('open','unreviewed','blocked','missing','duplicate','error','cycle','absent'):
   d=self.data()
   if change=='open':d['estado']='aberto'
   elif change=='unreviewed':d['autocritica']['revisada']=False
   elif change=='blocked':d['autocritica']['blocked']=True
   elif change=='missing':d['evidencias'].pop()
   elif change=='duplicate':d['evidencias'].append(d['evidencias'][0])
   elif change=='error':d['evidencias'][0]['status']='erro'
   elif change=='cycle':d['plano']['testes'][0]['depends']=['contra_fonte1']
   elif change=='absent':d['plano']['testes'][0]['depends']=['not_exist']
   with self.subTest(change=change):self.assertRaises(ValueError,self.propose,self.save(d))
 def test_errors_and_preview(self):
  d=self.data();d['estado']='aberto';d['evidencias'][1]['status']='erro';x=self.save(d);x=self.save(id=x['id'],rev=1);r=self.op('recipe_preview',id=x['id'],rev=2)['receita'];self.assertEqual(r['familias_com_erro'],['fonte']);self.assertEqual(self.op('recipe_list')['receitas'],[]);self.assertRaises(ValueError,self.op,'recipe_preview',id=x['id'],rev=1)
