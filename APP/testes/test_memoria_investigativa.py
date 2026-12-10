import unittest,tempfile,pathlib
from memoria_investigativa import operate
class TestMemory(unittest.TestCase):
 def test_scope_version_and_reopen(self):
  with tempfile.TemporaryDirectory() as td:
   p=pathlib.Path(td)/'data.sqlite'; sc={'cliente':'Cliente X','ambiente':'Produção'}; data={'sql':'SELECT 1','estado':'aberto','resumo':{'linhas':23},'plano':{'fontes':[{'tabela':'historico','alias':'A','ligacao':''}],'origens':[{'coluna':'id','refs':['A.id']}]}}
   a=operate(p,dict(sc,action='save',titulo='Caso 1',observado='2026-11-23',data=data));self.assertEqual(a['rev'],1)
   b=operate(p,dict(sc,action='save',titulo='Caso 1',observado='2026-12-09',data=dict(data,resumo={'linhas':12}),id=a['id'],rev=1));self.assertEqual(b['rev'],2)
   h=operate(p,dict(sc,action='history',id=a['id']))['versions'];self.assertEqual([x['data']['resumo']['linhas'] for x in h],[12,23]);self.assertEqual(len(operate(p,{'cliente':'cliente x','ambiente':'produção'})['cases']),1)
   self.assertEqual(operate(p,dict(sc,ambiente='Teste'))['cases'],[]);self.assertEqual(operate(p,dict(sc,cliente='Cliente Y',action='history',id=a['id']))['versions'],[])
   with self.assertRaises(ValueError):operate(p,dict(sc,action='save',titulo='Caso',observado='2026-12-09',data=data,id=a['id'],rev=1))
   with self.assertRaises(ValueError):operate(p,dict(sc,ambiente='Teste',action='save',titulo='Caso',observado='2026-12-09',data=data,id=a['id'],rev=2))
   with self.assertRaises(ValueError):operate(p,dict(sc,action='save',titulo='Caso',observado='2026-11-22',data=data,id=a['id'],rev=2))
   cat=operate(p,dict(sc,action='catalog'));self.assertEqual(cat['tables'][0]['ultima_observacao'],'2026-12-09');self.assertEqual(cat['tables'][0]['colunas'],['id']);self.assertEqual(operate(p,dict(sc,ambiente='Teste',action='catalog'))['tables'],[])
   self.assertEqual(operate(p,dict(sc,action='delete',id=a['id'],confirm='EXCLUIR CASO'))['deleted_versions'],2)
