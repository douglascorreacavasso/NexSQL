import unittest, tempfile, pathlib
import test_tradutor_contextual as fixture
import cofre

class Dicionario(unittest.TestCase):
 def setUp(self):
  self.f=fixture.Tradutor();self.f.setUp();self.addCleanup(self.f.doCleanups)
 def call(self,action,**kw):return self.f.call(action,**kw)
 def alias(self,variant='colaborador',**kw):return self.call('dictionary_save',**{**dict(tipo='coluna',variante=variant,termo='funcionário',tabela='dbo.Pessoa',coluna='nome',glossario_rev=1,ativo=True,confirm=True,rev=0,fonte='Revisado'),**kw})
 def action(self,variant='exibir dados',**kw):return self.call('dictionary_save',**{**dict(tipo='acao',variante=variant,destino='listar',ativo=True,confirm=True,rev=0,fonte='Revisado'),**kw})
 def tr(self,p,**kw):return self.f.tr(p,**kw)
 def test_alias_action_and_literal(self):
  self.alias();self.action();self.alias('mat',termo='matrícula',coluna='id');r=self.tr('Exibir dados COLABORADOR onde mat igual a 1 ordenar por colaborador');self.assertEqual(self.f.db.execute(r['sql']).fetchall(),[('Ana',),('Caio',)]);self.assertTrue(any('Dicionário:' in x for x in r['entendido']))
  self.assertIn("'colaborador'",self.tr('Listar colaborador onde colaborador igual a "colaborador"')['sql']);self.assertIsNone(self.tr('Listar colaborador desconhecido')['sql'])
  self.assertIn('colaborador',[e['termo'] for e in self.call('explain_context')['entries']])
 def test_versions_and_dates(self):
  self.alias();self.alias(rev=1,ativo=False,observado='2026-02-01');self.assertIsNotNone(self.tr('Listar colaborador')['sql']);self.assertIsNone(self.tr('Listar colaborador',observado='2026-02-01')['sql']);self.assertEqual([x['rev'] for x in self.call('dictionary_history',tipo='coluna',variante='colaborador')['versions']],[2,1])
  with self.assertRaises(ValueError):self.alias(rev=1,observado='2026-03-01')
  with self.assertRaises(ValueError):self.alias(rev=2,observado='2026-01-01')
 def test_stale_anchor_and_reapproval(self):
  self.alias();self.f.gl('funcionário','dbo.Pessoa','nome',rev=1,observado='2026-02-01',significado='Revisto');p='Listar colaborador';self.assertIsNotNone(self.tr(p)['sql']);self.assertIsNone(self.tr(p,observado='2026-02-01')['sql']);self.assertEqual(self.call('dictionary_list',observado='2026-02-01')['entries'][0]['estado'],'revisar');self.alias(rev=1,glossario_rev=2,observado='2026-02-01');self.assertIsNotNone(self.tr(p,observado='2026-02-01')['sql'])
 def test_conflicts(self):
  self.alias('matrícula');self.assertIsNone(self.tr('Listar matrícula')['sql']);self.action();
  for variant in ['listar tudo','exibir','exibir dados completos','mostrar','exibir onde','exibir; DROP']:
   with self.subTest(variant=variant),self.assertRaises(ValueError):self.action(variant)
  for kwargs in [dict(confirm=False),dict(glossario_rev=2),dict(tabela='dbo.Outra'),dict(variante='x e y'),dict(variante='x por y'),dict(variante='funcionario')]:
   with self.subTest(kwargs=kwargs),self.assertRaises(ValueError):self.alias(**kwargs)
 def test_isolation(self):
  self.alias();self.action();
  for scope in [{'cliente':'Y'},{'ambiente':'HML'},{'observado':'2025-12-31'}]:
   self.assertEqual(self.call('dictionary_list',**scope)['entries'],[]);self.assertIsNone(self.tr('Exibir dados colaborador',**scope)['sql'])
 def test_variations(self):
  self.alias();self.action();self.alias('mat',termo='matrícula',coluna='id');n=0
  for action in ['listar','LISTAR','Exibir dados','EXIBIR DADOS','exibir   dados']:
   for term in ['colaborador','COLABORADOR','Colaborador']:
    for ident in [1,2,3]:
     r=self.tr(f'{action} {term} onde MAT igual a {ident} ordenar por {term}');self.assertEqual(self.f.db.execute(r['sql']).fetchall(),self.f.db.execute('SELECT nome FROM dbo.Pessoa WHERE id=? ORDER BY nome',(ident,)).fetchall());n+=1
  self.assertEqual(n,45)
 def test_vault(self):
  p=self.f.path;pw='Senha forte dicionario teste';self.addCleanup(cofre.SESSION.clear);cofre.operate(p,dict(action='enable',password=pw,repeat=pw,confirm='ATIVAR COFRE'))
  cofre.memory(p,{**self.f.ctx,'action':'dictionary_save','tipo':'acao','variante':'Exibir CANARIOABC','destino':'listar','ativo':True,'confirm':True,'rev':0,'fonte':'Revisado'});self.assertNotIn(b'CANARIOABC',p.with_suffix('.nexvault').read_bytes());self.assertIn('dictionary_save',[x[1] for x in cofre.operate(p,{'action':'audit'})['entries']]);cofre.operate(p,{'action':'lock'});
  with self.assertRaises(ValueError):cofre.memory(p,{**self.f.ctx,'action':'dictionary_list'})
  cofre.operate(p,{'action':'unlock','password':pw});self.assertEqual(len(cofre.memory(p,{**self.f.ctx,'action':'dictionary_list'})['entries']),1)
