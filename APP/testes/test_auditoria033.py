"""Independent SQLite reference queries, fresh populations, and explicit coverage gaps."""
import unittest, random, collections
import test_tradutor_contextual as fixture

SUPPORTED=[
 ('Mostrar funcionário onde matrícula diferente de 3 ordenar por funcionário','SELECT nome FROM dbo.Pessoa WHERE id<>3 ORDER BY nome'),
 ('Contar matrícula onde funcionário não nulo','SELECT COUNT(id) FROM dbo.Pessoa WHERE nome IS NOT NULL'),
 ('Somar remuneração onde remuneração maior ou igual a 0 e também status nulo','SELECT SUM(valor) FROM dbo.Folha WHERE valor>=0 AND status IS NULL'),
 ('Menor valor de remuneração onde data de início entre 2026-01-03 e 2026-01-07','SELECT MIN(valor) FROM dbo.Folha WHERE dt BETWEEN \'2026-01-03\' AND \'2026-01-07\''),
 ('Maior valor de remuneração por Folha.empresa','SELECT empresa,MAX(valor) FROM dbo.Folha GROUP BY empresa'),
 ('Média de remuneração por Folha.empresa','SELECT empresa,AVG(valor) FROM dbo.Folha GROUP BY empresa'),
 ('Listar funcionário e matrícula onde funcionário igual a "A e B"','SELECT nome,id FROM dbo.Pessoa WHERE nome=\'A e B\''),
 ('Listar funcionário, remuneração de tabela Pessoa com junção esquerda onde Pessoa.empresa igual a 2','SELECT p.nome,f.valor FROM dbo.Pessoa p LEFT JOIN dbo.Folha f ON p.id=f.pessoa AND p.empresa=f.empresa WHERE p.empresa=2'),
 ('Listar remuneração, funcionário de tabela Folha com junção interna onde remuneração menor que 10','SELECT f.valor,p.nome FROM dbo.Folha f JOIN dbo.Pessoa p ON f.pessoa=p.id AND f.empresa=p.empresa WHERE f.valor<10'),
 ('Contar distintos matrícula onde matrícula maior que 1','SELECT COUNT(DISTINCT id) FROM dbo.Pessoa WHERE id>1'),
 ('Listar data de início onde status não nulo','SELECT dt FROM dbo.Folha WHERE status IS NOT NULL'),
 ('Contar registros de tabela Folha onde remuneração nulo','SELECT COUNT(*) FROM dbo.Folha WHERE valor IS NULL'),
]
GAPS=['Quais funcionários não têm folha?', 'Mostre as três maiores remunerações', 'Liste o último pagamento de cada pessoa', 'Liste nomes únicos', 'Liste funcionários com matrícula 1 ou 2', 'Liste o total acumulado por data', 'Quantos funcionários possuem mais de um pagamento?', 'Compare a remuneração de janeiro com fevereiro']
class Auditoria033(unittest.TestCase):
 def setUp(self):
  self.f=fixture.Tradutor();self.f.setUp();self.addCleanup(self.f.doCleanups)
 def test_fresh_populations(self):
  candidates=[self.f.tr(q)['sql'] for q,_ in SUPPORTED];self.assertTrue(all(candidates),list(zip(SUPPORTED,candidates)))
  rng=random.Random(33017);count=0
  for i in range(25):
   self.f.db.execute('DELETE FROM dbo.Pessoa');self.f.db.execute('DELETE FROM dbo.Folha')
   p=[(k,e,rng.choice([None,'A e B','Z','B','C'])) for e in [1,2] for k in range(1,rng.randint(2,7))]
   f=[(rng.randrange(1,7),rng.choice([1,2]),rng.choice([None,-3,0,5,10,50]),'2026-01-%02d'%rng.randrange(1,12),rng.choice([None,0,1])) for _ in range(rng.randrange(0,35))]
   self.f.db.executemany('INSERT INTO dbo.Pessoa VALUES (?,?,?)',p);self.f.db.executemany('INSERT INTO dbo.Folha VALUES (?,?,?,?,?)',f)
   for (request,ref),sql in zip(SUPPORTED,candidates):
    with self.subTest(seed=i,request=request):
     actual=self.f.db.execute(sql).fetchall();expected=self.f.db.execute(ref).fetchall();self.assertEqual(collections.Counter(actual),collections.Counter(expected));
     if 'ORDER BY' in ref:self.assertEqual(actual,expected)
     count+=1
  print(f'{count} comparações executadas em SQLite; 12 pedidos controlados, 25 populações.')
 def test_open_language_gaps(self):
  for request in GAPS:
   with self.subTest(request=request):self.assertIsNone(self.f.tr(request)['sql'])
  print('8 pedidos naturais fora da gramática: nenhum SQL inventado; cobertura linguística não atendida.')
 def test_feedback_conflict(self):
  q='Listar funcionário onde matrícula igual a 1';alt='Listar funcionário onde matrícula igual a 2';kw=dict(pedido=q,corrigido=alt,dialect='mysql');p=self.f.call('correction_preview',**kw);self.f.call('correction_save',**kw,stamp=p['stamp'],rev=p['rev'],ativo=True,confirm=True,revisado=True,motivo='Teste sintético');r=self.f.tr(q);self.assertIsNone(r['sql']);self.assertEqual(r['feedback']['estado'],'correcao_disponivel');self.assertNotIn('feedback',self.f.tr(q+' ',cliente='Outro'));self.assertEqual(self.f.db.execute(r['feedback']['alternativa']['sql']).fetchall(),[('Bia',)])
