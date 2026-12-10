import pathlib, shutil, json, sqlite3, random
dst=pathlib.Path(__file__).resolve().parents[2]
qs=[('sets_intersect','SELECT v FROM a INTERSECT SELECT v FROM b'),('sets_except','SELECT v FROM a EXCEPT SELECT v FROM b'),('sets_union','SELECT v FROM a UNION SELECT v FROM b'),('sets_all','SELECT v FROM a UNION ALL SELECT v FROM b'),('between_null','SELECT id, CASE WHEN v BETWEEN NULL AND 2 THEN 1 WHEN NOT (v BETWEEN NULL AND 2) THEN 0 ELSE -1 END AS flag FROM a'),('between_null_high','SELECT id, CASE WHEN v BETWEEN 2 AND NULL THEN 1 WHEN NOT (v BETWEEN 2 AND NULL) THEN 0 ELSE -1 END AS flag FROM a'),('empty_not_in','SELECT id FROM a WHERE v NOT IN (SELECT v FROM b WHERE 1=0)'),('rank_null','SELECT id, RANK() OVER (ORDER BY v) AS r FROM a'),('dense_rank_null','SELECT id, DENSE_RANK() OVER (ORDER BY v DESC) AS r FROM a'),('lag_offset','SELECT id, LAG(v, 2, 99) OVER (ORDER BY id) AS r FROM a'),('lead_zero','SELECT id, LEAD(v, 0, 99) OVER (ORDER BY id) AS r FROM a'),('range_peers','SELECT id, SUM(v) OVER (ORDER BY v) AS r FROM a'),('right_empty','SELECT a.id, b.id FROM a RIGHT JOIN b ON a.v=b.v'),('cte','WITH c AS (SELECT v, COUNT(*) AS n FROM a GROUP BY v) SELECT v,n FROM c'),('left_join','SELECT a.id,b.id FROM a LEFT JOIN b ON a.v=b.v'),('null_not_in','SELECT id FROM a WHERE v NOT IN (SELECT v FROM b)')]
def fixture(a,b):
 db=sqlite3.connect(':memory:'); db.execute('create table a(id integer, v integer)');db.execute('create table b(id integer, v integer)');db.executemany('insert into a values (?,?)',a);db.executemany('insert into b values (?,?)',b)
 return {'bank':{'tabelas':{'a':{'colunas':['id','v'],'linhas':a},'b':{'colunas':['id','v'],'linhas':b}}},'expected':[list(map(list,db.execute(q))) for _,q in qs]}
a=[[1,2],[2,None],[3,2],[4,5],[5,1],[6,None],[7,5]]; b=[[1,2],[2,2],[3,None],[4,9]]
fs=[fixture(a,b),fixture([],b),fixture(a,[])];rng=random.Random(26001)
for _ in range(37):
 fs.append(fixture([[i,rng.choice([None,-1,0,1,2,3,5])] for i in range(rng.randrange(1,18))],[[i,rng.choice([None,-1,0,1,2,3,5])] for i in range(rng.randrange(0,14))]))
obj={'queries':qs,'fixtures':fs}; (dst/'APP/testes/dados/auditoria026.json').write_text(json.dumps(obj,ensure_ascii=False),encoding='utf8')
print('SQLite', sqlite3.sqlite_version, '—', len(qs)*len(fs), 'gabaritos gerados.')
