import unittest, sqlite3
import test_tradutor_contextual as fixture
import cofre

class Correcoes(unittest.TestCase):
 def setUp(self):
  self.f=fixture.Tradutor();self.f.setUp();self.addCleanup(self.f.doCleanups)
  self.orig='Listar colaborador';self.alt='Listar funcionário';self.p=dict(pedido=self.orig,dialect='mysql')
 def call(self,op,**kw):return self.f.call(op,**{**self.p,**kw})
 def preview(self,**kw):return self.call('correction_preview',**{'corrigido':self.alt,**kw})
 def save(self,**kw):
  p=self.preview(**kw);return self.call('correction_save',**{**dict(corrigido=self.alt,stamp=p['stamp'],rev=p['rev'],ativo=True,confirm=True,revisado=True,motivo='Erro revisado'),**kw})
 def tr(self,**kw):return self.call('translate_pt',**kw)
 def test_learn_blocked(self):
  self.assertIsNone(self.tr()['sql']);self.save();r=self.tr();self.assertIsNone(r['sql']);self.assertEqual(r['feedback']['estado'],'correcao_disponivel');self.assertEqual(self.f.db.execute(r['feedback']['alternativa']['sql']).fetchall(),[('Ana',),('Bia',),('Caio',)]);self.assertEqual(len(self.call('correction_history')['versions']),1)
 def test_wrong_candidate_and_block_only(self):
  self.p['pedido']='Listar matrícula';self.assertIsNotNone(self.tr()['sql']);self.save();r=self.tr();self.assertIsNone(r['sql']);self.assertIn('id',r['feedback']['original_sql']);self.assertIn('nome',r['feedback']['alternativa']['sql']);self.save(corrigido='');r=self.tr();self.assertEqual(r['feedback']['estado'],'erro_registrado');self.assertIsNone(r['feedback']['alternativa'])
 def test_revision_invalidation(self):
  self.save();self.f.gl('funcionário','dbo.Pessoa','nome',rev=1,observado='2026-02-01',significado='Revisto');self.assertEqual(self.tr(observado='2026-02-01')['feedback']['estado'],'revisar');self.assertEqual(self.tr()['feedback']['estado'],'correcao_disponivel');self.save(observado='2026-02-01');self.assertEqual(self.tr(observado='2026-02-01')['feedback']['rev'],2);self.call('correction_save',observado='2026-02-01',rev=2,ativo=False,confirm=True,motivo='Retirado');self.assertNotIn('feedback',self.tr(observado='2026-02-01'));self.assertEqual([x['rev'] for x in self.call('correction_history')['versions']],[3,2,1])
 def test_scope_and_exact(self):
  self.save();
  for p in [dict(cliente='Y'),dict(ambiente='HML'),dict(observado='2025-12-31'),dict(pedido='Listar COLABORADOR')]:self.assertNotIn('feedback',self.tr(**p))
  self.assertEqual(self.tr(confirm_observed_join=True)['feedback']['estado'],'revisar')
 def test_preview_race_and_reject(self):
  p=self.preview();self.f.gl('novo','dbo.Pessoa','nome');
  with self.assertRaisesRegex(ValueError,'Prévia desatualizada'):self.call('correction_save',corrigido=self.alt,stamp=p['stamp'],rev=0,ativo=True,confirm=True,revisado=True,motivo='Teste')
  for a in ['Excluir registros','Listar inexistente',self.orig]:
   with self.assertRaises(ValueError):self.preview(corrigido=a)
  p=self.preview()
  for k in [{'confirm':False},{'revisado':False},{'rev':9},{'stamp':'x'}]:
   with self.assertRaises(ValueError):self.call('correction_save',**{**dict(corrigido=self.alt,stamp=p['stamp'],rev=0,ativo=True,confirm=True,revisado=True,motivo='Teste'),**k})
 def test_no_recursive_learning(self):
  self.save();self.save(pedido=self.alt,corrigido='Listar matrícula');r=self.tr();self.assertEqual(r['feedback']['estado'],'revisar');self.assertIsNone(r['feedback']['alternativa']);
  with self.assertRaises(ValueError):self.preview()
 def test_vault(self):
  p=self.f.path;pw='Senha forte feedback teste';self.addCleanup(cofre.SESSION.clear);cofre.operate(p,dict(action='enable',password=pw,repeat=pw,confirm='ATIVAR COFRE'));ctx={**self.f.ctx,**self.p,'corrigido':self.alt};x=cofre.memory(p,dict(ctx,action='correction_preview'));cofre.memory(p,dict(ctx,action='correction_save',stamp=x['stamp'],rev=x['rev'],ativo=True,confirm=True,revisado=True,motivo='CANARIO_FEEDBACK'));self.assertNotIn(b'CANARIO_FEEDBACK',p.with_suffix('.nexvault').read_bytes());self.assertIn('correction_save',[a[1] for a in cofre.operate(p,{'action':'audit'})['entries']]);cofre.operate(p,{'action':'lock'});
  with self.assertRaises(ValueError):cofre.memory(p,dict(ctx,action='translate_pt'))
  cofre.operate(p,{'action':'unlock','password':pw});self.assertEqual(cofre.memory(p,dict(ctx,action='translate_pt'))['feedback']['estado'],'correcao_disponivel')
 def test_literal_isolation_40(self):
  for n in range(40):
   orig=f'Listar matrícula onde matrícula igual a {n}';alt=f'Listar funcionário onde matrícula igual a {n}';self.save(pedido=orig,corrigido=alt);r=self.tr(pedido=orig);self.assertEqual(self.f.db.execute(r['feedback']['alternativa']['sql']).fetchall(),self.f.db.execute('SELECT nome FROM dbo.Pessoa WHERE id=?',(n,)).fetchall());self.assertNotIn('feedback',self.tr(pedido=orig+'0')) if n!=0 else None
