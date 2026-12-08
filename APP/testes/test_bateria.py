"""92 comparisons against independently written expected results, not model-generated SQL.
Two synthetic datasets; each test checks both structured parameters and the guided question.
"""
import sqlite3,unittest,datetime,collections,json,math
import avancado as a
class Battery(unittest.TestCase):
 def test_92_comparisons(self):
  comparisons=0
  for records in [[(1,10,'a','2025-01-01'),(2,20,'a','2025-01-02'),(3,30,'b','2025-02-01'),(4,None,'b','2025-02-02')],[(1,-5,'a','2025-01-01'),(2,0,'b','2025-01-02'),(3,55,'a','2025-02-01'),(4,10,'c','2025-02-02'),(5,None,'c','2025-03-01')]]:
   db=sqlite3.connect(':memory:');db.execute('CREATE TABLE t(id INTEGER,valor NUMERIC,grupo TEXT,data TEXT)');db.executemany('INSERT INTO t VALUES(?,?,?,?)',records);schema=a.schema_db(db)
   numbers=[r[1] for r in records if r[1] is not None];groups=sorted(set(r[2] for r in records));sets={g:[r[1] for r in records if r[2]==g and r[1] is not None] for g in groups};count=collections.Counter(r[2] for r in records);total=sum(numbers)
   ex={'contar':[(len(records),)],'distintos':[(len(set(numbers)),)],'somar':[(total,)],'media':[(total/len(numbers),)],'extremos':[(min(numbers),max(numbers))], 'soma_grupo':[(g,sum(sets[g]) if sets[g] else None) for g in groups], 'contagem_grupo':[(g,count[g]) for g in groups], 'media_grupo':[(g,sum(sets[g])/len(sets[g]) if sets[g] else None) for g in groups], 'maior_grupo':[(g,max(sets[g]) if sets[g] else None) for g in groups], 'percentual':[(g,100.*sum(sets[g])/total if sets[g] and total else None) for g in groups], 'maiores':sorted([r for r in records if r[1] is not None],key=lambda r:r[1],reverse=True)[:2], 'menores':sorted([r for r in records if r[1] is not None],key=lambda r:r[1])[:2], 'intervalo':[r for r in records if '2025-01-01'<=r[3]<'2025-02-01'], 'recentes':[r for r in records if '2025-01-31'<=r[3]<'2025-02-02'], 'mes':sorted(collections.Counter(r[3][:7] for r in records).items()), 'ano':sorted(collections.Counter(r[3][:4] for r in records).items()), 'filtrar':[r for r in records if r[2]=='a'], 'texto':[r for r in records if 'a' in r[2]], 'existe':[(1,)],'nao_existe':[(0,)],'periodos':[(sum('2025-01-01'<=r[3]<'2025-02-01' for r in records),sum('2025-02-01'<=r[3]<'2025-03-01' for r in records))], 'duplicados':[(g,count[g]) for g in groups if count[g]>1], 'nulos':[r for r in records if r[1] is None]}
   for op in a.PATTERNS:
    col='' if op in ('contar','contagem_grupo') else 'data' if op in ('intervalo','recentes','periodos','mes','ano') else 'grupo' if op in ('duplicados','filtrar','existe','nao_existe','texto') else 'valor'
    group='grupo' if op in ('soma_grupo','contagem_grupo','media_grupo','maior_grupo','percentual') else '';v='a' if op in ('filtrar','existe','nao_existe','texto') else '';n='2' if op in ('maiores','menores','recentes') else '';start='2025-01-01' if op in ('intervalo','periodos') else '';end='2025-02-01' if op in ('intervalo','periodos','recentes') else '';a2='2025-02-01' if op=='periodos' else '';b2='2025-03-01' if op=='periodos' else ''
    p={'pattern':op,'table':'t','column':col,'group':group,'value':v,'limit':n or 10,'start':start,'end':end,'start2':a2,'end2':b2};q=';'.join([op,'t',col,group,v,n,start,end,a2,b2]);
    for form in (a.build(p,schema),a.parse_question(q,schema)):
     with self.subTest(dataset=len(records),pattern=op):
      got=db.execute(form['sql'],form['params']).fetchall();self.assertEqual(got,ex[op]);comparisons+=1
   db.close()
  self.assertEqual(comparisons,92);print('Comparações de resultado aprovadas:',comparisons)
if __name__=='__main__':unittest.main()
