import unittest,tempfile,pathlib,base64,sqlite3,concurrent.futures
from unittest.mock import patch
import cofre as c, memoria_investigativa as m, servidor as s
class Cofre(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup);self.p=pathlib.Path(self.tmp.name).resolve()/'investigacoes.sqlite';self.v=self.p.with_suffix('.nexvault');self.pw='Senha forte teste 2026!';self.ctx={'cliente':'Cliente X','ambiente':'Prod'};self.addCleanup(c.SESSION.clear)
 def enable(self):return c.operate(self.p,dict(action='enable',password=self.pw,repeat=self.pw,confirm='ATIVAR COFRE'))
 def save(self,**kw):return c.memory(self.p,dict(self.ctx,action='save',titulo='Caso',observado='2026-01-01',data={'sql':'SELECT 1','conclusao':'CANARIO_PRIVADO_NEXSQL'},**kw))
 def test_migrate_lock_reopen(self):
  old=self.save();self.enable();self.assertTrue(self.p.exists());self.assertNotIn(b'CANARIO_PRIVADO_NEXSQL',self.v.read_bytes());self.assertFalse(self.v.read_bytes().startswith(b'SQLite format'))
  self.assertEqual(c.memory(self.p,self.ctx)['cases'][0]['id'],old['id']);c.operate(self.p,{'action':'lock'})
  with self.assertRaises(ValueError):c.memory(self.p,self.ctx)
  with self.assertRaises(ValueError):c.operate(self.p,{'action':'unlock','password':'senha totalmente errada'})
  c.operate(self.p,{'action':'unlock','password':self.pw});self.assertEqual(c.memory(self.p,dict(self.ctx,ambiente='HML'))['cases'],[])
  c.operate(self.p,{'action':'remove_legacy','confirm':'REMOVER COPIA ABERTA'});self.assertFalse(self.p.exists());self.save();self.assertFalse(self.p.exists());self.assertIn('save',[x[1] for x in c.operate(self.p,{'action':'audit'})['entries']]);c.SESSION.clear();self.assertFalse(c.operate(self.p,{'action':'status'})['unlocked'])
 def test_tamper_and_restore(self):
  self.enable();self.save();backup=c.operate(self.p,{'action':'backup'});blob=self.v.read_bytes();self.v.write_bytes(blob[:-1]+bytes([blob[-1]^1]));
  with self.assertRaises(ValueError):c.memory(self.p,self.ctx)
  q=self.p.parent/'restore'/'investigacoes.sqlite';p=dict(action='restore',base64=backup['base64'],password=self.pw,confirm='RESTAURAR COFRE VAZIO');c.operate(q,p);self.assertEqual(len(c.memory(q,self.ctx)['cases']),1)
  with self.assertRaises(ValueError):c.operate(q,p)
  bad=dict(p,base64=base64.b64encode(self.v.read_bytes()).decode());q2=self.p.parent/'bad'/'investigacoes.sqlite';
  with self.assertRaises(ValueError):c.operate(q2,bad)
  self.assertFalse(q2.with_suffix('.nexvault').exists())
 def test_atomic_fail_and_missing(self):
  self.save();self.enable();before=self.v.read_bytes()
  with patch.object(c,'atomic',side_effect=OSError('falha simulada')):
   with self.assertRaises(OSError):self.save()
  self.assertEqual(self.v.read_bytes(),before);self.assertEqual(len(c.memory(self.p,self.ctx)['cases']),1);self.v.unlink();c.SESSION.clear()
  with self.assertRaises(ValueError):c.memory(self.p,self.ctx)
 def test_legacy_divergence(self):
  self.save();self.enable();m.operate(self.p,dict(self.ctx,action='save',titulo='Alterado pela versão antiga',observado='2026-01-01',data={'sql':'SELECT 2'}))
  with self.assertRaises(ValueError):c.operate(self.p,{'action':'remove_legacy','confirm':'REMOVER COPIA ABERTA'})
  self.assertTrue(self.p.exists())
 def test_idle_and_revision(self):
  self.enable();a=self.save();self.save(id=a['id'],rev=1)
  with self.assertRaises(ValueError):self.save(id=a['id'],rev=1)
  key,salt,_=c.SESSION[self.v];c.SESSION[self.v]=(key,salt,-10000)
  with self.assertRaises(ValueError):c.memory(self.p,self.ctx)
  c.operate(self.p,{'action':'unlock','password':self.pw});self.assertEqual(len(c.memory(self.p,dict(self.ctx,action='history',id=a['id']))['versions']),2)
 def test_concurrency(self):
  self.enable()
  with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:res=list(ex.map(lambda _:self.save(),range(8)))
  self.assertEqual(len({x['id'] for x in res}),8);self.assertEqual(len(c.memory(self.p,self.ctx)['cases']),8)
 def test_api(self):
  with patch.object(s,'DATA',self.p.parent):
   s.dispatch('/api/investigation/security',dict(action='enable',password=self.pw,repeat=self.pw,confirm='ATIVAR COFRE'))
   self.assertEqual(s.dispatch('/api/investigation/memory',{'action':'scopes'}),{'scopes':[]})
   s.dispatch('/api/investigation/security',{'action':'lock'})
   with self.assertRaises(ValueError):s.dispatch('/api/investigation/memory',{'action':'scopes'})
if __name__=='__main__':unittest.main()
