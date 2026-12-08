import unittest,sqlite3,diagnostico as d,servidor as s
class Final(unittest.TestCase):
 def setUp(self):
  self.db=sqlite3.connect(':memory:');self.db.executescript('CREATE TABLE p(id INTEGER PRIMARY KEY);CREATE TABLE c(id INTEGER, pid INTEGER);INSERT INTO p VALUES(1),(2);INSERT INTO c VALUES(1,1),(2,9),(3,NULL),(4,1);')
 def tearDown(self):self.db.close()
 def test_relation(self):
  r=d.relation_evidence(self.db,dict(table='c',column='pid',target='p',target_column='id'));self.assertEqual((r['non_null'],r['matched'],r['unmatched']),(3,2,1));self.assertTrue(r['target_unique_nonnull'])
  with self.assertRaises(ValueError):d.relation_evidence(self.db,dict(table='c',column='bad',target='p',target_column='id'))
 def test_migration(self):
  before=list(self.db.iterdump());self.assertTrue(d.verify_migration(self.db,dict(table='c',column='new'))['verified']);self.assertEqual(list(self.db.iterdump()),before)
 def test_diff_objects(self):
  b=sqlite3.connect(':memory:');self.db.backup(b);b.execute('CREATE VIEW v AS SELECT id FROM p');self.assertFalse(d.diff(self.db,b)['equal']);self.assertEqual(d.diff(self.db,b)['object_changes'][0]['name'],'v');b.close()
 def test_json_invalid_shape(self):
  with self.assertRaises(ValueError):s.json_rebuild(dict(shape='bad',kind='values',columns=['valor'],rows=[['1']]))
if __name__=='__main__':unittest.main()
