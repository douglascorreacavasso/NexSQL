import unittest,io,json,sqlite3,hashlib,sys,os,tempfile,subprocess,http.client
import avancado as a
import servidor as s
class Advanced(unittest.TestCase):
 def test_patterns(self):
  db=sqlite3.connect(':memory:');db.executescript("CREATE TABLE t(id INTEGER, valor REAL, grupo TEXT, data TEXT); INSERT INTO t VALUES(1,10,'a','2025-01-01'),(2,20,'a','2025-01-02'),(3,30,'b','2025-02-01'),(4,NULL,'b','2025-02-02');")
  schema={'t':['id','valor','grupo','data']};expected={'contar':[(4,)],'distintos':[(3,)],'somar':[(60.0,)],'media':[(20.0,)],'extremos':[(10.0,30.0)],'soma_grupo':[('a',30.0),('b',30.0)],'contagem_grupo':[('a',2),('b',2)],'media_grupo':[('a',15.0),('b',30.0)],'maior_grupo':[('a',20.0),('b',30.0)],'percentual':[('a',50.0),('b',50.0)],'duplicados':[('a',2),('b',2)],'existe':[(1,)],'nao_existe':[(0,)],'mes':[('2025-01',2),('2025-02',2)],'ano':[('2025',4)],'periodos':[(2,2)]}
  for op in a.PATTERNS:
   p={'pattern':op,'table':'t','column':'data' if op in ('intervalo','recentes','periodos','mes','ano') else 'grupo' if op in ('duplicados','filtrar','existe','nao_existe','texto') else 'valor','group':'grupo','value':'a','limit':2,'start':'2025-01-01','end':'2025-02-01','start2':'2025-02-01','end2':'2025-03-01'}
   j=a.build(p,schema);rows=db.execute(j['sql'],j['params']).fetchall()
   if op in expected:self.assertEqual(rows,expected[op],op)
   elif op=='maiores':self.assertEqual([x[0] for x in rows],[3,2])
   elif op=='menores':self.assertEqual([x[0] for x in rows],[1,2])
   elif op in ('intervalo','filtrar','texto'):self.assertEqual([x[0] for x in rows],[1,2])
   elif op=='recentes':self.assertEqual([x[0] for x in rows],[3])
   elif op=='nulos':self.assertEqual([x[0] for x in rows],[4])
  j=a.build({'pattern':'filtrar','table':'t','column':'grupo','value':"a' OR 1=1 --"},schema);self.assertEqual(db.execute(j['sql'],j['params']).fetchall(),[]);db.close()
 def test_stream(self):
  data='[ {"id":9007199254740993,"nested":["a,]",{"é":"😀"}]},null, true,1.23e5 ]'.encode();j=a.scan(io.BytesIO(data),len(data),s.strict_json);self.assertEqual(j['count'],4);self.assertEqual(j['sha256'],hashlib.sha256(data).hexdigest());self.assertIn('9007199254740993',j['sample_json'][0])
  for v in (b'[1,]',b'[,1]',b'[1 2]',b'[1] x',b'[{"x":1,"x":2}]',b'[NaN]',b'[{]',b'{"x":1}',b'[1',b'[1,,2]'):
   with self.subTest(v=v),self.assertRaises((ValueError,RecursionError)):a.scan(io.BytesIO(v),len(v),s.strict_json)
  for v in (b'[]',b'[ ]',b'\xef\xbb\xbf[1]'):
   self.assertIn(a.scan(io.BytesIO(v),len(v),s.strict_json)['count'],(0,1))
 def test_large(self):
  with tempfile.TemporaryFile() as f:
   row=b'{"id":9007199254740993,"data":"'+b'x'*2000+b'"}'
   f.write(b'[')
   for i in range(25000):
    if i:f.write(b',')
    f.write(row)
   f.write(b']');n=f.tell();f.seek(0);self.assertGreater(n,48*1024*1024);j=a.scan(f,n,s.strict_json);self.assertEqual(j['count'],25000);self.assertEqual(j['fields']['id'],25000)
 def test_encrypted(self):
  try:import cryptography
  except ImportError:self.skipTest('cryptography opcional não instalada')
  b=b'SQLite format 3\x00canario';e=a.encrypt_snapshot(b,'senha de teste longa');self.assertNotIn(b,e);self.assertEqual(a.decrypt_snapshot(e,'senha de teste longa'),b)
  for blob,pw in ((e,'senha incorreta longa'),(e[:-1]+bytes([e[-1]^1]),'senha de teste longa')):
   with self.assertRaises(ValueError):a.decrypt_snapshot(blob,pw)
 def test_selective(self):
  db=sqlite3.connect(':memory:');db.executescript(s.SCHEMA);db.execute('PRAGMA foreign_keys=ON');before=a.lab_rows(db);db.execute('UPDATE pedidos SET valor=999 WHERE id IN (1,2)');after=a.lab_rows(db);db.execute('UPDATE pedidos SET valor=555 WHERE id=2');current=a.lab_rows(db);changes,conflicts=a.selective_plan(before,after,current);self.assertEqual([x['id'] for x in changes],[1]);self.assertEqual([x['id'] for x in conflicts],[2]);a.apply_selective(db,changes);self.assertEqual(db.execute('SELECT valor FROM pedidos ORDER BY id').fetchall(),[(100,),(555,),(200,)]);db.close()
 def test_http_stream(self):
  p=subprocess.Popen([sys.executable,'servidor.py','--no-browser'],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
  try:
   port=int(p.stdout.readline().strip().split(':')[-1].strip('/'));c=http.client.HTTPConnection('127.0.0.1',port,timeout=5);c.request('GET','/api/token');token=json.loads(c.getresponse().read())['token'];c.request('POST','/api/stream',b'[1,2,3]',{'X-SQLP-Token':token});r=c.getresponse();self.assertEqual(r.status,200);self.assertEqual(json.loads(r.read())['count'],3);c.close()
  finally:p.terminate();p.communicate(timeout=5)
 def test_recipe_gate(self):
  import receitas,pathlib
  with tempfile.TemporaryDirectory() as d:
   path=pathlib.Path(d)/'r.sqlite';rule='somar'
   with self.assertRaises(ValueError):receitas.operate(path,{'action':'approve','recipe':rule,'confirm':'APROVAR RECEITA'})
   receitas.operate(path,{'action':'propose','recipe':rule});r=receitas.operate(path,{'action':'validate','recipe':rule});self.assertEqual(next(x for x in r['recipes'] if x['id']==rule)['status'],'validated')
   r=receitas.operate(path,{'action':'approve','recipe':rule,'confirm':'APROVAR RECEITA'});self.assertEqual(r['recipes'][0]['id'],rule);self.assertEqual(r['recipes'][0]['status'],'active')
   with self.assertRaises(ValueError):receitas.operate(path,{'action':'propose','recipe':'CANARIO_DADO_CLIENTE'})
 def test_clone(self):
  j=a.infer_table('Código\tValor\tNome\n007\t10\tA\n008\t20\tB');self.assertEqual([f['type'] for f in j['fields']],['TEXT','INTEGER','TEXT']);self.assertNotIn('007',j['ddl']);d=sqlite3.connect(':memory:');d.execute(j['ddl']);d.close()
  with self.assertRaises(ValueError):a.infer_table('a\tb\n1')
 def test_ocr_optional(self):
  import shutil
  if not shutil.which('tesseract'):self.skipTest('Tesseract opcional ausente')
  try:from PIL import Image,ImageDraw,ImageFont
  except ImportError:self.skipTest('Pillow opcional ausente')
  try:font=ImageFont.truetype('DejaVuSans.ttf',48)
  except OSError:self.skipTest('Fonte de teste ausente')
  im=Image.new('RGB',(650,170),'white');ImageDraw.Draw(im).text((20,20),'CLIENTES  PEDIDOS',fill='black',font=font);b=io.BytesIO();im.save(b,format='PNG');j=a.ocr_image(b.getvalue());self.assertIn('CLIENTES',j['text'].upper());self.assertIn('PEDIDOS',j['text'].upper())
 def test_portable_restore(self):
  try:import cryptography
  except ImportError:self.skipTest('cryptography opcional não instalada')
  orig=s.DB.serialize();old=list(s.SNAPSHOTS)
  try:
   s.SNAPSHOTS.clear();p=s.alter('UPDATE pedidos SET valor=777 WHERE id=1',[]);s.alter('UPDATE pedidos SET valor=777 WHERE id=1',[],True,p['preview_token']);e=s.dispatch('/api/backup/encrypt',{'password':'senha longa de teste'});q={'base64':e['base64'],'password':'senha longa de teste'};j=s.dispatch('/api/backup/inspect',q);self.assertEqual(j['counts'],{'clientes':3,'pedidos':3});self.assertEqual(s.DB.execute('SELECT valor FROM pedidos WHERE id=1').fetchone()[0],777)
   with self.assertRaises(ValueError):s.dispatch('/api/backup/restore',{**q,'token':j['token']})
   x=s.dispatch('/api/backup/restore',{**q,'token':j['token'],'confirm':'RESTAURAR BACKUP TESTE'});self.assertTrue(x['restored']);self.assertEqual(s.DB.execute('SELECT valor FROM pedidos WHERE id=1').fetchone()[0],100)
  finally:s.DB.deserialize(orig);s.DB.execute('PRAGMA foreign_keys=ON');s.SNAPSHOTS[:]=old
 def test_question_and_dbml(self):
  j=s.dispatch('/api/pattern/question',{'dataset':'vendas','question':'somar; vendas; vendi','aliases':{'vendi':'valor'}});r=s.dispatch('/api/pattern/query',{'dataset':'vendas','sql':j['sql'],'params':j['params']});self.assertEqual(r['rows'],[[425]])
  for q in ('apagar; vendas','contar; vendas; valor','somar; vendas; inexistente','somar; vendas; valor; categoria'):
   with self.assertRaises(ValueError):s.dispatch('/api/pattern/question',{'dataset':'vendas','question':q})
  d=s.dispatch('/api/schema/dbml',{})['dbml'];self.assertIn('Ref: "pedidos"."cliente_id" > "clientes"."id"',d);self.assertNotIn('Curitiba',d)
 def test_selective_route(self):
  orig=s.DB.serialize();old=list(s.SNAPSHOTS)
  try:
   s.SNAPSHOTS.clear();p=s.alter('UPDATE pedidos SET valor=999 WHERE id=1',[]);s.alter('UPDATE pedidos SET valor=999 WHERE id=1',[],True,p['preview_token']);j=s.dispatch('/api/backup/selective',{'id':0});self.assertEqual(j['eligible'],[{'table':'pedidos','id':1}]);s.dispatch('/api/backup/selective',{'id':0,'token':j['token'],'confirm':'REVERTER SELETIVO TESTE'});self.assertEqual(s.DB.execute('SELECT valor FROM pedidos WHERE id=1').fetchone()[0],100)
  finally:s.DB.deserialize(orig);s.SNAPSHOTS[:]=old
if __name__=='__main__':unittest.main()
