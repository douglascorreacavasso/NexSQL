import unittest, sqlite3, tempfile, pathlib, sys, json
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]))
import diagnostico as d, servidor as s, transformar
class V4(unittest.TestCase):
 def setUp(self):
  self.db=sqlite3.connect(':memory:');self.db.executescript('CREATE TABLE clientes(id INTEGER PRIMARY KEY,nome TEXT); CREATE TABLE pedidos(id INTEGER PRIMARY KEY,cliente_id INTEGER REFERENCES clientes(id),status TEXT,valor INTEGER); INSERT INTO clientes VALUES(1,"Ana"); INSERT INTO pedidos VALUES(1,1,"pago",20),(2,9,"pago",30),(3,NULL,NULL,40);');self.db.commit()
 def tearDown(self):self.db.close()
 def test_audit(self):
  r=d.audit(self.db);self.assertEqual(r['declared_relations'][0]['orphans'],1);self.assertEqual(r['tables'][1]['rows'],3);self.assertTrue(r['complete']);self.assertNotIn('Ana',json.dumps(r))
 def test_diff(self):
  with sqlite3.connect(':memory:') as b:
   self.assertFalse(d.diff(self.db,b)['equal']);self.db.backup(b);self.assertTrue(d.diff(self.db,b)['equal'])
 def test_build(self):
  r=d.builder(self.db,dict(table='pedidos',columns=['id'],filter_column='status',value='pago',sort='id'));self.assertEqual(s.query(r['sql'],r['params'],db=self.db)['rows'],[[1],[2]])
 def test_index(self):
  r=d.index_advice(self.db,dict(table='pedidos',column='status',value='pago'),s.query);self.assertTrue(r['suggestion']);self.db.execute(r['suggestion']);self.assertIsNone(d.index_advice(self.db,dict(table='pedidos',column='status',value='pago'),s.query)['suggestion'])
 def test_migration(self):
  r=d.migration(self.db,dict(table='pedidos',column='extra'));self.db.execute(r['forward']);self.assertIn('extra',d.names(d.metadata(self.db),'pedidos'));self.db.execute(r['rollback']);self.assertNotIn('extra',d.names(d.metadata(self.db),'pedidos'))
 def test_convert(self):
  for dialect in ('sqlite','mysql','sqlserver','json'):
   self.assertTrue(d.convert(self.db,dict(table='pedidos',dialect=dialect),s.query))
 def test_correction(self):
  self.assertTrue(d.correction(self.db,dict(before='SELECT id FROM pedidos',after='SELECT id FROM pedidos ORDER BY id DESC'),s.query)['equivalent']);self.assertFalse(d.correction(self.db,dict(before='SELECT id FROM pedidos',after='SELECT id FROM pedidos LIMIT 1'),s.query)['equivalent'])
 def test_privacy(self):
  r=d.anonymize(self.db,dict(table='clientes',keep=['id']),s.query);self.assertEqual(r['rows'],[[1,'[removido]']]);self.assertRaises(ValueError,d.anonymize,self.db,dict(table='clientes',keep=['nome']),s.query);self.assertEqual(d.synthetic(10,7),d.synthetic(10,7))
 def test_stream(self):
  with tempfile.TemporaryDirectory() as tmp:
   a=pathlib.Path(tmp)/'a.json';b=pathlib.Path(tmp)/'b.json';a.write_text('[{"x":9007199254740995},{"x":0}]');r=transformar.transform(a,b,'set','y','1.2300');self.assertEqual(r['count'],2);self.assertIn('1.2300',b.read_text());self.assertIn('9007199254740995',b.read_text());self.assertRaises(ValueError,transformar.transform,a,b,'copy');c=pathlib.Path(tmp)/'bad.json';a.write_text('[{},]');self.assertRaises(ValueError,transformar.transform,a,c,'copy');self.assertFalse(c.exists())
 def test_attack(self):
  for payload in ('id); DROP TABLE pedidos;--','id\x00','id"','*','sqlite_master'):
   self.assertRaises(ValueError,d.builder,self.db,dict(table='pedidos',columns=[payload]));
   if payload!='sqlite_master':self.assertRaises(ValueError,d.migration,self.db,dict(table='pedidos',column=payload))
  r=d.builder(self.db,dict(table='pedidos',columns=['id'],filter_column='status',value="' OR 1=1 --"));self.assertEqual(s.query(r['sql'],r['params'],db=self.db)['rows'],[])
  for sql in ('DELETE FROM pedidos','WITH a AS (SELECT 1) DELETE FROM pedidos','SELECT 1; DROP TABLE pedidos'):
   self.assertRaises(sqlite3.Error,s.query,sql,db=self.db)
  self.assertEqual(self.db.execute('SELECT COUNT(*) FROM pedidos').fetchone()[0],3)
if __name__=='__main__':unittest.main()
