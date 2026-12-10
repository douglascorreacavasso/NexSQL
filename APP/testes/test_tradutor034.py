"""Controlled complex requests; SQLite reference written independently, not generated from candidates."""
import unittest,random,collections
from test_tradutor_contextual import Tradutor

CASES=[
 ('Listar funcionário sem correspondência em tabela Folha','SELECT p.nome FROM dbo.Pessoa p WHERE NOT EXISTS(SELECT 1 FROM dbo.Folha f WHERE p.id=f.pessoa AND p.empresa=f.empresa)',False),
 ('Listar funcionário com correspondência em tabela Folha','SELECT p.nome FROM dbo.Pessoa p WHERE EXISTS(SELECT 1 FROM dbo.Folha f WHERE p.id=f.pessoa AND p.empresa=f.empresa)',False),
 ('Listar remuneração onde remuneração não nulo ordenar por remuneração decrescente limitar a 3','SELECT valor FROM dbo.Folha WHERE valor IS NOT NULL ORDER BY valor DESC LIMIT 3',True),
 ('Listar últimos registros de Folha.pessoa, Folha.empresa, remuneração, data de início por Folha.pessoa e Folha.empresa usando data data de início mantendo empates','SELECT f.pessoa,f.empresa,f.valor,f.dt FROM dbo.Folha f WHERE f.dt=(SELECT MAX(g.dt) FROM dbo.Folha g WHERE g.pessoa=f.pessoa AND g.empresa=f.empresa)',False),
 ('Listar distintos funcionário','SELECT DISTINCT nome FROM dbo.Pessoa',False),
 ('Listar funcionário onde matrícula igual a 1 ou também matrícula igual a 2 e também Pessoa.empresa igual a 1','SELECT nome FROM dbo.Pessoa WHERE (id=1 OR id=2) AND empresa=1',False),
 ('Listar total acumulado de remuneração por data data de início','SELECT d.dt,(SELECT SUM(f.valor) FROM dbo.Folha f WHERE f.dt<=d.dt) FROM (SELECT DISTINCT dt FROM dbo.Folha WHERE dt IS NOT NULL) d ORDER BY d.dt',True),
 ('Contar grupos de Folha.pessoa e Folha.empresa de tabela Folha tendo contagem maior que 1','SELECT COUNT(*) FROM (SELECT pessoa,empresa FROM dbo.Folha GROUP BY pessoa,empresa HAVING COUNT(*)>1)',False),
 ('Comparar soma de remuneração por data data de início entre 2026-01-01 e 2026-01-31 com 2026-02-01 e 2026-02-28',"SELECT (SELECT SUM(valor) FROM dbo.Folha WHERE dt BETWEEN '2026-01-01' AND '2026-01-31'),(SELECT SUM(valor) FROM dbo.Folha WHERE dt BETWEEN '2026-02-01' AND '2026-02-28')",False),
 ('Contar registros de tabela Folha por Folha.empresa tendo resultado maior que 1','SELECT empresa,COUNT(*) FROM dbo.Folha GROUP BY empresa HAVING COUNT(*)>1',False),
 ('Listar funcionário onde funcionário igual a "A ou também B" ou também funcionário nulo',"SELECT nome FROM dbo.Pessoa WHERE nome='A ou também B' OR nome IS NULL",False),
 ('Listar funcionário onde matrícula entre 1 e 2 ou também matrícula igual a 4','SELECT nome FROM dbo.Pessoa WHERE id BETWEEN 1 AND 2 OR id=4',False),
]
class Complex034(unittest.TestCase):
 def setUp(self):
  self.f=Tradutor();self.f.setUp();self.addCleanup(self.f.doCleanups)
 def test_differential(self):
  candidates=[self.f.tr(q) for q,_,_ in CASES];self.assertTrue(all(c['sql'] and c['intencao'] for c in candidates),candidates)
  rng=random.Random(34019);n=0
  for i in range(30):
   self.f.db.execute('DELETE FROM dbo.Pessoa');self.f.db.execute('DELETE FROM dbo.Folha')
   people=[(k,e,rng.choice([None,'A ou também B','C','D','C'])) for e in (1,2) for k in range(1,rng.randrange(1,6))]
   payroll=[(rng.randrange(1,7),rng.choice([1,2]),rng.choice([None,-10,0,5,20]),rng.choice([None,'2026-01-01','2026-01-02','2026-02-01','2026-02-28','2026-03-01']),None) for _ in range(rng.randrange(0,31))]
   self.f.db.executemany('INSERT INTO dbo.Pessoa VALUES (?,?,?)',people);self.f.db.executemany('INSERT INTO dbo.Folha VALUES (?,?,?,?,?)',payroll)
   for (q,ref,ordered),c in zip(CASES,candidates):
    with self.subTest(pop=i,request=q):
     a=self.f.db.execute(c['sql']).fetchall();b=self.f.db.execute(ref).fetchall();self.assertEqual(a if ordered else collections.Counter(a),b if ordered else collections.Counter(b));n+=1
  print(f'{n} comparações SQLite em 30 populações e 12 pedidos.')
 def test_rejections(self):
  for q in ['Listar funcionário sem correspondência em tabela Outra','Listar funcionário sem correspondência em tabela Pessoa','Listar remuneração limitar a 3','Listar remuneração ordenar por remuneração limitar a 0','Listar remuneração ordenar por remuneração limitar a 100000','Listar remuneração ordenar por remuneração limitar a 3 lixo','Listar distintos funcionário ordenar por matrícula','Listar funcionário tendo resultado maior que 1','Contar registros de tabela Folha tendo resultado maior que 1','Listar funcionário onde matrícula igual a 1 ou também','Listar total acumulado de funcionário por data data de início','Listar últimos registros de remuneração por Folha.pessoa usando data status mantendo empates','Comparar soma de remuneração por data data de início entre 2026-01-01 e 2026-02-01 com 2026-02-01 e 2026-02-28','Comparar soma de remuneração por data data de início entre 2026-02-30 e 2026-03-01 com 2026-04-01 e 2026-04-30','Contar grupos de matrícula de tabela Folha tendo contagem maior que 1']:
   with self.subTest(q=q):self.assertIsNone(self.f.tr(q)['sql'])
 def test_dialect_and_context(self):
  from test_tradutor_contextual import C,K
  self.f.ctx['ambiente']='SQL';self.f.call('metadata_save',dialect='sqlserver',columns=C,keys=K,rev=0,consent=True)
  r=self.f.tr('Listar distintos valor ordenar por valor decrescente limitar a 3',dialect='sqlserver');self.assertIn('SELECT DISTINCT TOP (3)',r['sql']);self.assertNotIn('LIMIT',r['sql'])
  self.assertIsNone(self.f.tr('Listar distintos valor',cliente='Outro',dialect='sqlserver')['sql'])
if __name__=='__main__':unittest.main()
