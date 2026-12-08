"""500,000 deterministic property checks, 10 families, independent oracles. No real data."""
import sys,pathlib,sqlite3,random,time,json,io,collections
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]))
import diagnostico as d, servidor as s, avancado
N=500000; rng=random.Random(27122026);start=time.monotonic();counts=collections.Counter();fail=[]
db=sqlite3.connect(':memory:');db.executescript('CREATE TABLE t(id INTEGER PRIMARY KEY, v INTEGER, label TEXT); INSERT INTO t VALUES(1,10,"a"),(2,20,"b"),(3,30,"c");')
for i in range(N):
 f=i%10;counts[f]+=1
 try:
  n=rng.randrange(-10**12,10**12);v=f'{n} \\" < > Ω';
  if f==0:
   x=[{'id':n,'s':v,'nullable':None}];r=s.json_table(s.dump_exact(x));assert s.strict_json(s.json_rebuild(r))==x
  elif f==1:
   x=[n,v,{'id':n}];b=s.dump_exact(x).encode();r=avancado.scan(io.BytesIO(b),len(b),s.strict_json);assert r['count']==3 and s.strict_json(r['sample_json'][1])==v
  elif f==2:
   threshold=rng.randrange(-5,40);r=d.builder(db,{'table':'t','columns':['id'],'filter_column':'v','operator':'>','value':threshold,'sort':'id'});assert db.execute(r['sql'],r['params']).fetchall()==[(j,) for j in (1,2,3) if j*10>threshold]
  elif f==3:
   payload=f'id); DROP TABLE t; --{n}';
   try:d.builder(db,{'table':'t','columns':[payload]})
   except ValueError:pass
   else:raise AssertionError('identifier accepted')
  elif f==4:
   payload=f"' OR 1=1 --{n}";r=d.builder(db,{'table':'t','columns':['id'],'filter_column':'label','value':payload});assert db.execute(r['sql'],r['params']).fetchall()==[]
  elif f==5:
   seed=rng.randrange(2**32);k=rng.randrange(1,9);r=d.synthetic(k,seed);assert len(r['rows'])==k and r==d.synthetic(k,seed) and all(0<=x[2]<=100000 for x in r['rows'])
  elif f==6:
   name='new_'+str(abs(n));r=d.migration(db,{'table':'t','column':name});assert r['forward']==f'ALTER TABLE "t" ADD COLUMN "{name}" TEXT;' and r['rollback']==f'ALTER TABLE "t" DROP COLUMN "{name}";'
  elif f==7:
   col=rng.choice(['email','cpf','password','token','nome','telefone'])+str(n);assert d.sensitive(col) and not d.sensitive('quantidade_'+str(n))
  elif f==8:
   x=f't_{n}"';assert db.execute('SELECT '+"'ok'"+' AS '+d.q(x)).description[0][0]==x
  else:
   bad=f'[{n},]'.encode();
   try:avancado.scan(io.BytesIO(bad),len(bad),s.strict_json)
   except ValueError:pass
   else:raise AssertionError('invalid JSON accepted')
 except Exception as e:
  if len(fail)<30:fail.append({'iteration':i,'family':f,'error':repr(e)})
  counts['fail']+=1
assert db.execute('SELECT COUNT(*) FROM t').fetchone()[0]==3
print(json.dumps({'seed':27122026,'executed':N,'passed':N-counts['fail'],'failed':counts['fail'],'families':{str(i):counts[i] for i in range(10)},'attack_cycles':counts[3]+counts[4]+counts[9],'seconds':round(time.monotonic()-start,3),'first_failures':fail},indent=2));sys.exit(bool(counts['fail']))
