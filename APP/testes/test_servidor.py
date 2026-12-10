"""Unit + adversarial contracts; synthetic only. Run python -m unittest discover -s testes."""
import base64, io, json, sqlite3, tempfile, unittest, random, pathlib, subprocess, sys, http.client
import servidor as s
import formatos
class Tests(unittest.TestCase):
 def test_json_types(self):
  x='[{"id":9007199254740993,"p":1.234567890123456789,"x":null,"n":"007","b":true,"a":[1,{"k":0}]},{"id":0,"n":""}]';m=s.json_table(x)
  self.assertEqual(s.strict_json(s.json_rebuild(m)),s.strict_json(x));self.assertIsNone(m['rows'][1][2]);self.assertEqual(m['rows'][0][2],'null')
  self.assertIn('9007199254740993',s.json_rebuild(m));self.assertIn('1.234567890123456789',s.json_rebuild(m))
 def test_json_scalar_and_arrays(self):
  for x in ('null','true','[]','{}','[1,"x",null]','[{},{}]','{"nested":{"v":[]}}','"007"','1e400'):
   self.assertEqual(s.strict_json(s.json_rebuild(s.json_table(x))),s.strict_json(x))
 def test_bad_json(self):
  for x in ('{"a":1,"a":2}','[NaN]','[Infinity]','{"a":}', '[1,]','{"a":1} garbage'):
   with self.subTest(x=x),self.assertRaises((ValueError,TypeError)):s.json_table(x)
 def test_repair(self):
  x='\ufeff{"x":"a,}","y":[1,2,],}';j=s.dispatch('/api/json/repair',{'text':x});self.assertEqual(s.strict_json(j['text']),{'x':'a,}','y':[1,2]});self.assertEqual(len(j['changes']),2)
  with self.assertRaises(ValueError):s.dispatch('/api/json/repair',{'text':'{"a":1,"a":2}'})
 def test_json_fuzz(self):
  rng=random.Random(82)
  for i in range(500):
   x=[{'id':rng.randrange(10**16,10**24),'flag':rng.choice([True,False,None]),'t':rng.choice(['','007','a,}','','á\n"😀']),'v':[i,{'a':rng.randrange(-1000,1000)}]} for _ in range(rng.randrange(0,8))]
   j=json.dumps(x,ensure_ascii=False);self.assertEqual(s.strict_json(s.json_rebuild(s.json_table(j))),x)
 def test_query(self):
  self.assertEqual(s.query('SELECT valor FROM pedidos WHERE id=?',[1])['rows'],[[100]])
  self.assertTrue(s.query('SELECT * FROM pedidos',plan=True)['rows'])
  self.assertEqual(s.query('SELECT nome FROM clientes WHERE id=1')['rows'],[['[oculto]']])
 def test_write_attack(self):
  for q in ['UPDATE pedidos SET valor=0','DELETE FROM pedidos','INSERT INTO pedidos VALUES(10,1,1,\'x\')','DROP TABLE pedidos','CREATE TABLE x(a)','PRAGMA user_version=2','ATTACH DATABASE ":memory:" AS x','VACUUM','SELECT 1; DELETE FROM pedidos','WITH a AS (SELECT 1) DELETE FROM pedidos','SELECT load_extension(\'x\')','REPLACE INTO clientes VALUES(1,\'x\',\'y\')','CREATE TEMP TABLE x(a)','BEGIN','SAVEPOINT x','REINDEX','ANALYZE','PRAGMA table_info(clientes)']:
   with self.subTest(q=q),self.assertRaises(sqlite3.Error):s.query(q)
  self.assertEqual(s.query('SELECT COUNT(*) FROM pedidos')['rows'],[[3]])
 def test_limits(self):
  r=s.query('WITH RECURSIVE x(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM x WHERE n<1005) SELECT n FROM x');self.assertTrue(r['truncated']);self.assertEqual(len(r['rows']),1000)
  with self.assertRaises(sqlite3.Error):s.query('SELECT randomblob(100000000)')
 def test_compare(self):
  self.assertTrue(s.compare('SELECT id FROM pedidos','SELECT id FROM pedidos ORDER BY id DESC',[])['equal'])
  self.assertFalse(s.compare("SELECT 'a|b' AS x,'c' AS y","SELECT 'a' AS x,'b|c' AS y",[])['equal'])
  self.assertFalse(s.compare('SELECT 9007199254740993 AS x',"SELECT '9007199254740993' AS x",[])['equal'])
  self.assertFalse(s.compare("SELECT x'01' AS x","SELECT x'02' AS x",[])['equal'])
  self.assertFalse(s.compare("SELECT 'a' AS x","SELECT 'A' AS x",[])['equal'])
  self.assertFalse(s.compare('SELECT 1 AS x UNION ALL SELECT 1','SELECT 1 AS x',[])['equal'])
 def test_alter(self):
  p={'sql':'UPDATE pedidos SET valor=? WHERE id=?','params':[130,1]};x=s.dispatch('/api/alter',p);self.assertEqual(x['affected'],1);self.assertEqual(s.query('SELECT valor FROM pedidos WHERE id=1')['rows'],[[100]])
  with self.assertRaises(ValueError):s.dispatch('/api/alter',{**p,'confirm':'ALTERAR TESTE'})
  with self.assertRaises(ValueError):s.dispatch('/api/alter',{**p,'params':[140,1],'confirm':'ALTERAR TESTE','preview_token':x['preview_token']})
  y=s.dispatch('/api/alter',{**p,'confirm':'ALTERAR TESTE','preview_token':x['preview_token']});self.assertTrue(y['applied']);self.assertEqual(s.query('SELECT valor FROM pedidos WHERE id=1')['rows'],[[130]])
  with self.assertRaises(ValueError):s.dispatch('/api/alter',{**p,'confirm':'ALTERAR TESTE','preview_token':x['preview_token']})
  s.dispatch('/api/undo',{'confirm':'DESFAZER TESTE'});self.assertEqual(s.query('SELECT valor FROM pedidos WHERE id=1')['rows'],[[100]])
 def test_foreign_key(self):
  with self.assertRaises(sqlite3.Error):s.dispatch('/api/alter',{'sql':'INSERT INTO pedidos VALUES(100,999,1,?)','params':['x']})
 def test_search(self):
  r=s.dispatch('/api/find',{'term':'pago'});self.assertTrue(any(x['table']=='pedidos' and x['column']=='status' and x['count']==2 for x in r['matches']))
  self.assertEqual(s.dispatch('/api/find',{'term':"' OR 1=1 --"})['matches'],[])
 def test_file(self):
  d=sqlite3.connect(':memory:');d.execute('CREATE TABLE x(id INTEGER,v TEXT)');d.execute('INSERT INTO x VALUES(1,\'test\')');d.commit();payload=base64.b64encode(d.serialize()).decode();d.close()
  s.dispatch('/api/file/import',{'kind':'sqlite','base64':payload});self.assertEqual(s.dispatch('/api/file/query',{'sql':'SELECT * FROM x'})['rows'],[[1,'test']])
  with self.assertRaises(sqlite3.Error):s.dispatch('/api/file/query',{'sql':'DELETE FROM x'})
  s.dispatch('/api/file/clear',{})
  with self.assertRaises(ValueError):s.dispatch('/api/file/query',{'sql':'SELECT * FROM x'})
 def test_table_import(self):
  s.dispatch('/api/file/import',{'kind':'table','columns':['id','v'],'rows':[['007','x'],['1','z']]});self.assertEqual(s.dispatch('/api/file/query',{'sql':'SELECT id FROM dados ORDER BY id'})['rows'],[['007'],['1']]);s.dispatch('/api/file/clear',{})
 def test_design(self):
  j=s.dispatch('/api/design',{'name':'t','fields':'id INTEGER PRIMARY KEY\nvalor DECIMAL(10,2)','dialect':'sqlite'});d=sqlite3.connect(':memory:');d.execute(j['ddl']);d.close()
  with self.assertRaises(ValueError):s.dispatch('/api/design',{'name':'t','fields':'id INTEGER; DROP TABLE t','dialect':'mysql'})
 def test_xlsx(self):
  import zipfile
  b=base64.b64decode(formatos.xlsx(['id','formula'],[['9007199254740993','=1+1'],['007','@A1']]))
  with zipfile.ZipFile(io.BytesIO(b)) as z:
   self.assertIsNone(z.testzip());x=z.read('xl/worksheets/sheet1.xml').decode();self.assertIn('9007199254740993',x);self.assertIn('=1+1',x);self.assertNotIn('<f>',x)
  try:import openpyxl
  except ImportError:return
  w=openpyxl.load_workbook(io.BytesIO(b));self.assertEqual(w.active['B2'].data_type,'s');self.assertEqual(w.active['A3'].value,'007')
 def test_graph(self):
  old=s.DATA,s.GRAPH
  with tempfile.TemporaryDirectory() as d:
   try:
    s.DATA=pathlib.Path(d);s.GRAPH=s.DATA/'g.sqlite';s.graph('positive','forma');j=s.graph('positive','CANARIO_DADO_CLIENTE');self.assertNotIn('CANARIO',json.dumps(j));self.assertEqual(next(x for x in j['edges'] if x['target']=='forma')['positive'],1)
   finally:s.DATA,s.GRAPH=old
 def test_http(self):
  p=subprocess.Popen([sys.executable,'servidor.py','--no-browser'],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
  try:
   url=p.stdout.readline().strip();port=int(url.split(':')[-1].strip('/'));c=http.client.HTTPConnection('127.0.0.1',port,timeout=3)
   c.request('GET','/api/token');r=c.getresponse();token=json.loads(r.read())['token'];self.assertEqual(r.status,200)
   c.request('POST','/api/query',json.dumps({'sql':'SELECT 1'}),{'Content-Type':'application/json'});r=c.getresponse();self.assertEqual(r.status,403);r.read()
   c.request('POST','/api/query',json.dumps({'sql':'SELECT 1'}),{'Content-Type':'application/json','X-SQLP-Token':token});r=c.getresponse();self.assertEqual(r.status,400);self.assertIn('Modo manual',json.loads(r.read())['error'])
   c.request('POST','/api/query',json.dumps({'sql':'SELECT 1'}),{'Content-Type':'application/json','X-SQLP-Token':token,'Origin':'https://outside.invalid'});r=c.getresponse();self.assertEqual(r.status,403);r.read();c.close()
  finally:p.terminate();p.communicate(timeout=5)
def tearDownModule():
 if s.FILE_DB:s.FILE_DB.close()
 s.DB.close()
if __name__=='__main__':unittest.main()
