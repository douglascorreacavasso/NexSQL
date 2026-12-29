"""Servidor local SQL Perspectiva. Sem persistência de dados de consulta."""
import base64, hmac, re, argparse, collections, csv, hashlib, io, json, math, os, pathlib, secrets, sqlite3, sys, time, webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit, parse_qs
from decimal import Decimal
from threading import Lock
from contextlib import closing
import formatos
import mysql_leitura
import avancado, sqlserver_leitura, receitas, diagnostico, memoria_investigativa, cofre
ROOT=pathlib.Path(__file__).resolve().parent
MAX=16*1024*1024
TOKEN=secrets.token_urlsafe(32)
LOCK=Lock()
STREAM_LOCK=Lock()
DB=sqlite3.connect(':memory:',check_same_thread=False)
SCHEMA='''CREATE TABLE clientes(id INTEGER PRIMARY KEY,nome TEXT, cidade TEXT); CREATE TABLE pedidos(id INTEGER PRIMARY KEY,cliente_id INTEGER REFERENCES clientes(id),valor NUMERIC,status TEXT); INSERT INTO clientes VALUES(1,'Ana','Curitiba'),(2,'Bruno','Recife'),(3,'Caio',NULL); INSERT INTO pedidos VALUES(1,1,100,'pago'),(2,1,50,'pendente'),(3,2,200,'pago');'''
DB.executescript(SCHEMA); DB.commit()
SALES=sqlite3.connect(':memory:',check_same_thread=False);SALES.executescript(avancado.SALES_SCHEMA);SALES.commit()
SNAPSHOTS=[]
FILE_DB=None
FILE_NAME=""
DB.execute("PRAGMA foreign_keys=ON");DB.execute("PRAGMA max_page_count=1024")
RULES={'forma':'Separar mudanças de forma e sentido','comparacao':'Comparar multiconjunto de linhas','privacidade':'Não guardar dados da sessão','json':'Preservar tipos e números','leitura':'Bloquear escrita em consulta'}
CATALOG=json.loads((ROOT/'regras_catalogo.json').read_text(encoding='utf-8'))
for item in CATALOG:RULES.setdefault(item['id'],item['titulo'])
DATA=pathlib.Path(os.environ.get('SQLP_DATA_DIR') or (pathlib.Path(os.environ.get('LOCALAPPDATA',str(pathlib.Path.home()))) / 'SQLPerspectiva' if getattr(sys,'frozen',False) else ROOT/'dados')); GRAPH=DATA/'aprendizado.sqlite'

def strict_json(s):
 def pairs(items):
  d={}
  for k,v in items:
   if k in d: raise ValueError('Chave duplicada: '+k)
   d[k]=v
  return d
 return json.loads(s,parse_float=Decimal,object_pairs_hook=pairs,parse_constant=lambda x: (_ for _ in ()).throw(ValueError('Constante inválida: '+x)))
def dump_exact(x):
 if isinstance(x,Decimal):
  if not x.is_finite(): raise ValueError('Número não finito')
  return str(x)
 if isinstance(x,dict): return '{'+','.join(json.dumps(k,ensure_ascii=True)+':'+dump_exact(v) for k,v in x.items())+'}'
 if isinstance(x,list): return '['+','.join(map(dump_exact,x))+']'
 return json.dumps(x,ensure_ascii=True,allow_nan=False)
def json_table(s):
 x=strict_json(s); shape='array' if isinstance(x,list) else 'object' if isinstance(x,dict) else 'scalar'
 rows=x if isinstance(x,list) else [x]
 if len(rows)>10000: raise ValueError('Limite de 10 mil linhas nesta perspectiva; divida o arquivo.')
 if all(isinstance(r,dict) for r in rows):
  cols=list(dict.fromkeys(k for r in rows for k in r)); cells=[[dump_exact(r[k]) if k in r else None for k in cols] for r in rows]; kind='objects'
 else: cols=['valor'];cells=[[dump_exact(r)] for r in rows];kind='values'
 if len(cols)>200: raise ValueError('Limite de 200 colunas')
 return {'shape':shape,'kind':kind,'columns':cols,'rows':cells,'sha256':hashlib.sha256(s.encode('utf-8',errors='surrogatepass')).hexdigest()}
def json_rebuild(p):
 cols=p['columns']; rows=p['rows'];kind=p['kind']; shape=p['shape']
 if len(set(cols))!=len(cols) or len(cols)>200 or len(rows)>10000: raise ValueError('Tabela inválida')
 if any(len(r)!=len(cols) for r in rows): raise ValueError('Dimensões inconsistentes')
 if kind=='objects': v=[{k:strict_json(c) for k,c in zip(cols,r) if c is not None} for r in rows]
 elif kind=='values' and len(cols)==1: v=[strict_json(r[0]) for r in rows]
 else: raise ValueError('Perspectiva inválida')
 if shape not in ('array','object','scalar'):raise ValueError('Formato JSON inválido')
 if shape!='array':
  if len(v)!=1: raise ValueError('Objeto/valor exige uma linha')
  v=v[0]
 return dump_exact(v)
def ident(s): return '"'+str(s).replace('"','""')+'"'
def mask(col): return any(k in col.casefold() for k in ('cpf','cnpj','email','e-mail','senha','password','token','telefone','cartao','cartão','nome','address','endereco','endereço'))
def cell(v):
 if isinstance(v,float) and not math.isfinite(v):return str(v)
 if isinstance(v,bytes):return '[BLOB: %d bytes]'%len(v)
 if isinstance(v,int) and abs(v)>2**53-1:return str(v)
 return v if v is None or isinstance(v,(str,int,float)) else str(v)
READ={sqlite3.SQLITE_SELECT,sqlite3.SQLITE_READ,sqlite3.SQLITE_FUNCTION,sqlite3.SQLITE_RECURSIVE}
def auth(action,a,b,c,d):
 if action not in READ: return sqlite3.SQLITE_DENY
 if action==sqlite3.SQLITE_FUNCTION and (b or a or '').lower() in ('load_extension','writefile','readfile','fts3_tokenizer'):return sqlite3.SQLITE_DENY
 return sqlite3.SQLITE_OK

def query(sql,params=(),plan=False,db=DB,masked=True,raw=False):
 if not isinstance(sql,str) or len(sql)>100000:raise ValueError('SQL inválido ou muito longo')
 lead=re.sub(r'^(?:\s+|--[^\n]*(?:\n|$)|/\*[\s\S]*?\*/)*','',sql)
 if not re.match(r'^(SELECT|WITH|VALUES)\b',lead,re.I):raise sqlite3.DatabaseError('Somente SELECT, WITH ou VALUES de leitura.')
 old_readonly=db.execute('PRAGMA query_only').fetchone()[0];db.execute('PRAGMA query_only=ON')
 deadline=time.monotonic()+3
 db.setlimit(sqlite3.SQLITE_LIMIT_LENGTH,8*1024*1024)
 db.set_authorizer(auth);db.set_progress_handler(lambda:int(time.monotonic()>deadline),1000)
 try:
  cur=db.execute(('EXPLAIN QUERY PLAN ' if plan else '')+sql,params)
  if cur.description is None:raise ValueError('Consulta não retornou colunas')
  cols=[d[0] for d in cur.description]; rows=[];size=0;truncated=False
  for r in cur:
   if len(rows)>=1000:truncated=True;break
   size+=sum(len(v.encode('utf-8',errors='replace')) if isinstance(v,str) else len(v) if isinstance(v,bytes) else 16 for v in r)
   if size>8*1024*1024:raise ValueError('Resultado muito grande; reduza colunas ou linhas.')
   rows.append(r)
  return {'columns':cols,'rows':rows if raw else [[('[oculto]' if masked and mask(c) and v is not None else cell(v)) for c,v in zip(cols,r)] for r in rows],'truncated':truncated,'limit':1000,'engine':'SQLite — laboratório em memória'}
 finally: db.set_authorizer(None);db.set_progress_handler(None,0);db.execute('PRAGMA query_only='+str(old_readonly))
def compare(a,b,params):
 x=query(a,params,masked=False,raw=True);y=query(b,params,masked=False,raw=True)
 if x['truncated'] or y['truncated']:return {'equal':None,'message':'Inconclusivo: limite de 1000 linhas atingido.'}
 # JSON serialization keeps boundaries, types and duplicate multiplicity.
 def key(row):return tuple((type(v).__name__,v) for v in row)
 ax=collections.Counter(map(key,x['rows']));by=collections.Counter(map(key,y['rows']))
 return {'equal':x['columns']==y['columns'] and ax==by,'same_order':list(map(key,x['rows']))==list(map(key,y['rows'])),'only_a':sum((ax-by).values()),'only_b':sum((by-ax).values()),'same_columns':x['columns']==y['columns'],'rows_a':len(x['rows']),'rows_b':len(y['rows'])}
def alter(sql,params,apply=False,preview_token=None):
 # Only laboratory; no attached databases, pragmas, DDL, or triggers.
 def guard(op,a,b,c,d):
  if op in (sqlite3.SQLITE_INSERT,sqlite3.SQLITE_UPDATE,sqlite3.SQLITE_DELETE):return sqlite3.SQLITE_OK if a in ('clientes','pedidos') and c=='main' and not d else sqlite3.SQLITE_DENY
  if op==sqlite3.SQLITE_FUNCTION and (b or a or '').lower() not in ('abs','coalesce','ifnull','nullif','length','lower','upper','trim','round','replace','substr','cast','count','sum','min','max','avg','typeof'):return sqlite3.SQLITE_DENY
  return auth(op,a,b,c,d) if op in READ else sqlite3.SQLITE_DENY
 if not isinstance(sql,str) or not re.match(r'^\s*(UPDATE|INSERT|DELETE)\s',sql,re.I):raise ValueError('Somente INSERT, UPDATE ou DELETE no laboratório')
 before=DB.serialize();before_hash=hashlib.sha256(before).hexdigest()
 state_hash=hashlib.sha256(repr(avancado.lab_rows(DB)).encode()).hexdigest()
 signature=hmac.new(TOKEN.encode(),json.dumps([state_hash,sql,params],sort_keys=True,ensure_ascii=True).encode(),hashlib.sha256).hexdigest()
 if apply and (not isinstance(preview_token,str) or not hmac.compare_digest(signature,preview_token)):raise ValueError('Prévia inexistente ou desatualizada: simule novamente.')
 DB.execute('SAVEPOINT preview');DB.set_authorizer(guard); deadline=time.monotonic()+3;DB.set_progress_handler(lambda:int(time.monotonic()>deadline),1000)
 try:
  cur=DB.execute(sql,params)
  if cur.description:cur.fetchall()
  n=cur.rowcount
 except:
  DB.set_authorizer(None);DB.set_progress_handler(None,0);DB.execute('ROLLBACK TO preview');DB.execute('RELEASE preview');raise
 finally:
  DB.set_authorizer(None);DB.set_progress_handler(None,0)
 if apply:
  DB.execute('RELEASE preview');SNAPSHOTS.append((before,before_hash,hashlib.sha256(DB.serialize()).hexdigest(),DB.serialize()));del SNAPSHOTS[:-10]
 else:
  DB.execute('ROLLBACK TO preview');DB.execute('RELEASE preview')
 return {'affected':n,'applied':apply,'backups':len(SNAPSHOTS),'preview_token':None if apply else signature}

def graph(action=None,rule=None):
 DATA.mkdir(parents=True,exist_ok=True)
 with closing(sqlite3.connect(GRAPH)) as g, g:
  g.execute('CREATE TABLE IF NOT EXISTS feedback(rule TEXT PRIMARY KEY, positive INTEGER DEFAULT 0, negative INTEGER DEFAULT 0)')
  if action in ('positive','negative') and rule in RULES:
   g.execute('INSERT OR IGNORE INTO feedback(rule) VALUES(?)',(rule,));g.execute(f'UPDATE feedback SET {action}={action}+1 WHERE rule=?',(rule,))
  data={r[0]:r[1:] for r in g.execute('SELECT * FROM feedback')}
 return {'schema':'sqlp.feedback.v1 (não GEP oficial)','nodes':[{'id':'SQLP','type':'program'}]+[{'id':k,'type':'rule','label':v} for k,v in RULES.items()],'edges':[{'source':'SQLP','target':k,'relation':'feedback','positive':data.get(k,(0,0))[0],'negative':data.get(k,(0,0))[1],'weight':(data.get(k,(0,0))[0]+1)/(sum(data.get(k,(0,0)))+2),'source_type':'feedback_local','observations':sum(data.get(k,(0,0)))} for k in RULES]}
# V37: the distributed HTTP interface only offers text/data processing.
# Legacy laboratory functions remain in source for development, not callable from the app.
MANUAL_ROUTES=frozenset({
 '/api/investigation/memory','/api/investigation/security','/api/investigation/sequence','/api/clone/infer',
 '/api/clone/ocr','/api/recipes','/api/stream/sample','/api/design',
 '/api/json/table','/api/json/repair','/api/json/rebuild','/api/export/xlsx','/api/graph',
 '/api/cain/design','/api/cain/feedback','/api/cain/validate-manual',
})
from cain_design import Design
CAIN_DESIGN=Design()
def manual_dispatch(route,p):
 if route not in MANUAL_ROUTES:
  raise ValueError('Modo manual: NexSQL não executa consultas nem conecta ao banco. Copie o SQL, execute no seu sistema e cole o retorno.')
 return dispatch(route,p)

def dispatch(route,p):
 if route=='/api/cain/validate-manual':return CAIN_DESIGN.validate_manual(DATA,p)
 if route=='/api/cain/design':return CAIN_DESIGN.run(DATA,p)
 if route=='/api/cain/feedback':return CAIN_DESIGN.feedback(DATA,p)
 if route=='/api/investigation/sequence':
  if not isinstance(p,dict) or p.get('action') not in ('case_start','case_view','case_accept'):raise ValueError('Invalid assisted sequence action')
  return cofre.memory(DATA/'investigacoes.sqlite',{'action':'sequence_'+p['action'],'request':p})
 if route=='/api/investigation/memory':return cofre.memory(DATA/'investigacoes.sqlite',p)
 if route=='/api/investigation/security':return cofre.operate(DATA/'investigacoes.sqlite',p)
 if route in ('/api/sqlserver/schema','/api/sqlserver/query'):
  try:return sqlserver_leitura.operate(p,'schema' if route.endswith('schema') else 'query',mask,cell)
  except ValueError:raise
  except Exception as exc:raise ValueError('SQL Server recusado ('+type(exc).__name__+'). Confira permissões e TLS.') from None
 if route=='/api/clone/infer':return avancado.infer_table(p['text'],p.get('name','tabela_inferida'),p.get('delimiter','\t'))
 if route=='/api/clone/ocr':return avancado.ocr_image(base64.b64decode(p['base64'],validate=True))
 if route=='/api/recipes':
  with LOCK:return receitas.operate(DATA/'receitas.sqlite',p)
 if route=='/api/patterns':
  with LOCK:r=receitas.operate(DATA/'receitas.sqlite',{})
  active={x['id'] for x in r['recipes'] if x['status']=='active'}
  return {'patterns':{k:avancado.PATTERNS[k] for k in sorted(avancado.PATTERNS,key=lambda k:k not in active)}}
 if route=='/api/stream/sample':
  b=p['text'].encode('utf-8');return avancado.scan(io.BytesIO(b),len(b),strict_json)

 if route=='/api/design':
  name=p['name'].strip();dialect=p.get('dialect','sqlite');lines=p['fields'].splitlines();ident_re=r'[A-Za-z_][A-Za-z0-9_]{0,63}'
  if not re.fullmatch(ident_re,name) or dialect not in ('sqlite','mysql','sqlserver'):raise ValueError('Nome de tabela ou dialeto inválido.')
  columns=[];seen=set();quote=lambda x: ('`'+x+'`') if dialect=='mysql' else ('['+x+']') if dialect=='sqlserver' else ident(x)
  for line in lines:
   if not line.strip():continue
   m=re.fullmatch(r'('+ident_re+r')\s+(INTEGER|INT|BIGINT|TEXT|REAL|FLOAT|DOUBLE|DATE|DATETIME|BOOLEAN|BLOB|VARCHAR\([1-9][0-9]{0,3}\)|DECIMAL\([1-9][0-9]?,[0-9]{1,2}\))(?:\s+(PRIMARY KEY|NOT NULL|UNIQUE))?',line.strip(),re.I)
   if not m or m[1].casefold() in seen:raise ValueError('Coluna inválida ou duplicada: '+line)
   seen.add(m[1].casefold());columns.append(quote(m[1])+' '+m[2].upper()+(' '+m[3].upper() if m[3] else ''))
  if not columns or len(columns)>200 or sum(' PRIMARY KEY' in c for c in columns)>1:raise ValueError('Informe 1–200 colunas e apenas uma chave primária simples.')
  return {'ddl':'CREATE TABLE '+quote(name)+' (\n    '+',\n    '.join(columns)+'\n);'}
 if route=='/api/json/table':return json_table(p['text'])
 if route=='/api/json/repair':
  text,changes=formatos.repair_json(p['text']);strict_json(text);return {'text':text,'changes':changes}
 if route=='/api/export/xlsx':return {'base64':formatos.xlsx(p['columns'],p['rows'])}
 if route in ('/api/mysql/schema','/api/mysql/query'):
  try:return mysql_leitura.operate(p,'mysql_schema' if route.endswith('schema') else 'mysql_query',mask,cell)
  except ValueError:raise
  except Exception as exc:raise ValueError('Conexão recusada ou consulta falhou ('+type(exc).__name__+'). Confira permissões, TLS e configuração.') from None
 if route=='/api/json/rebuild':return {'text':json_rebuild(p)}
 if route=='/api/graph':
  with LOCK:return graph(p.get('action'),p.get('rule'))
 global FILE_DB,FILE_NAME
 with LOCK:
  if route.startswith('/api/v4/'):
   d=FILE_DB if p.get('source')=='arquivo' else DB
   if route=='/api/v4/history':
    return {'versions':[{'id':i,'before_sha256':x[1],'after_sha256':x[2],'before_counts':{t:len(v) for t,v in avancado.read_snapshot(x[0]).items()},'after_counts':{t:len(v) for t,v in avancado.read_snapshot(x[3]).items()}} for i,x in enumerate(SNAPSHOTS)],'notice':'Até 10 versões em memória, apenas laboratório; sem valores de linhas.'}
   if route=='/api/v4/synthetic':return diagnostico.synthetic(int(p.get('n',100)),int(p.get('seed',42)))
   if route=='/api/v4/diff':
    if FILE_DB is None:raise ValueError('Importe um arquivo para comparar com TESTE')
    return diagnostico.diff(DB,FILE_DB)
   if d is None:raise ValueError('Importe uma cópia primeiro')
   if route=='/api/v4/meta':return {'tables':diagnostico.metadata(d)}
   if route=='/api/v4/audit':return diagnostico.audit(d)
   if route=='/api/v4/build':return diagnostico.builder(d,p)
   if route=='/api/v4/index':return diagnostico.index_advice(d,p,query)
   if route=='/api/v4/correction':return diagnostico.correction(d,p,query)
   if route=='/api/v4/anonymize':return diagnostico.anonymize(d,p,query)
   if route=='/api/v4/migration':return diagnostico.migration(d,p)
   if route=='/api/v4/migration_verify':return diagnostico.verify_migration(d,p)
   if route=='/api/v4/relation_evidence':return diagnostico.relation_evidence(d,p)
   if route=='/api/v4/convert':return diagnostico.convert(d,p,query)
   if route=='/api/v4/query':return query(p['sql'],p.get('params',[]),db=d)
   raise ValueError('Operação desconhecida')
  if route=='/api/file/clear':
   if FILE_DB:FILE_DB.close()
   FILE_DB=None;FILE_NAME='';return {'ok':True}
  if route=='/api/file/import':
   candidate=sqlite3.connect(':memory:',check_same_thread=False);candidate.execute('PRAGMA trusted_schema=OFF')
   try:
    if p['kind']=='sqlite':
     blob=base64.b64decode(p['base64'],validate=True)
     if len(blob)>10*1024*1024 or not blob.startswith(b'SQLite format 3\x00'):raise ValueError('Arquivo SQLite inválido ou acima de 10 MB')
     candidate.deserialize(blob);candidate.execute('PRAGMA trusted_schema=OFF')
     candidate.execute('PRAGMA query_only=ON')
    elif p['kind']=='table':
     cols=p['columns'];rows=p['rows'];
     if not cols or any(not isinstance(c,str) or not c or '\x00' in c or len(c)>128 for c in cols) or len(cols)>200 or len({str(c).casefold() for c in cols})!=len(cols) or len(rows)>10000 or any(len(r)!=len(cols) for r in rows):raise ValueError('Colunas únicas e linhas válidas exigidas (200 × 10 mil)')
     candidate.execute('CREATE TABLE dados('+','.join(ident(c)+' TEXT' for c in cols)+')');candidate.executemany('INSERT INTO dados VALUES('+','.join('?' for _ in cols)+')',rows);candidate.commit();candidate.execute('PRAGMA query_only=ON')
    else:raise ValueError('Formato não suportado')
    tables=[r[0] for r in candidate.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' LIMIT 201")]
    if len(tables)>200:raise ValueError('Limite de 200 tabelas')
   except Exception:
    candidate.close();raise
   if FILE_DB:FILE_DB.close()
   FILE_DB=candidate;FILE_NAME='arquivo de sessão';return {'tables':tables,'mode':'ARQUIVO — cópia em memória, somente leitura'}
  if route=='/api/file/query':
   if FILE_DB is None:raise ValueError('Importe um arquivo antes de consultar')
   r=query(p['sql'],p.get('params',[]),p.get('plan',False),db=FILE_DB);r['engine']='SQLite — arquivo de sessão somente leitura';return r
  if route in ('/api/pattern/build','/api/pattern/question','/api/pattern/schema','/api/pattern/query'):
   dataset=p.get('dataset','loja')
   if dataset not in ('loja','vendas'):raise ValueError('Banco de teste desconhecido')
   d=DB if dataset=='loja' else SALES
   schema=avancado.schema_db(d)
   if route.endswith('/schema'):return {'schema':schema,'dataset':dataset}
   if route.endswith('/query'):
    j=query(p['sql'],p.get('params',[]),db=d);j['engine']='SQLite — banco sintético '+dataset;return j
   if route.endswith('/question'):
    aliases=p.get('aliases',{})
    if not isinstance(aliases,dict) or len(aliases)>50 or any(not isinstance(k,str) or not isinstance(v,str) or len(k)>128 or len(v)>128 for k,v in aliases.items()):raise ValueError('Apelidos inválidos')
    return avancado.parse_question(p['question'],schema,aliases)
   return avancado.build(p,schema)
  if route=='/api/schema/dbml':
   d=FILE_DB if p.get('source')=='arquivo' else DB
   if d is None:raise ValueError('Importe uma cópia primeiro')
   return {'dbml':avancado.dbml(d),'source':p.get('source','teste'),'notice':'Estrutura, sem dados de linhas; tipos e chaves compostas são aproximações.'}
  if route=='/api/backup/encrypt':
   if not SNAPSHOTS:raise ValueError('Nenhum backup disponível')
   try:
    payload=avancado.snapshot_payload(avancado.read_snapshot(SNAPSHOTS[-1][0]));
    if len(payload)>7*1024*1024:raise ValueError('Backup acima do limite de 7 MiB')
    b=avancado.encrypt_snapshot(payload,p['password'])
   except ImportError:raise ValueError('Instale a biblioteca opcional cryptography; veja LEIA-ME.') from None
   return {'base64':base64.b64encode(b).decode(),'sha256':hashlib.sha256(b).hexdigest()}
  if route in ('/api/backup/inspect','/api/backup/restore'):
   try:b=avancado.decrypt_snapshot(base64.b64decode(p['base64'],validate=True),p['password'])
   except ImportError:raise ValueError('Instale cryptography opcional.') from None
   rows=avancado.decode_payload(b);current=DB.serialize();digest=hashlib.sha256(b).hexdigest()
   signature=hmac.new(TOKEN.encode(),repr(avancado.lab_rows(DB)).encode()+b,hashlib.sha256).hexdigest()
   # Verify in an independent synthetic database before allowing lab restore.
   with closing(sqlite3.connect(':memory:')) as candidate:
    candidate.executescript(SCHEMA);candidate.execute('PRAGMA foreign_keys=ON');candidate.execute('PRAGMA max_page_count=1024');avancado.restore_lab(candidate,rows)
   if route.endswith('/restore'):
    if p.get('confirm')!='RESTAURAR BACKUP TESTE' or not hmac.compare_digest(signature,str(p.get('token',''))):raise ValueError('Prévia ou confirmação inválida; verifique novamente.')
    avancado.restore_lab(DB,rows);new=DB.serialize();SNAPSHOTS.append((current,hashlib.sha256(current).hexdigest(),hashlib.sha256(new).hexdigest(),new));del SNAPSHOTS[:-10]
   return {'verified':True,'bytes':len(b),'sha256':digest,'counts':{t:len(v) for t,v in rows.items()},'token':signature if route.endswith('/inspect') else None,'restored':route.endswith('/restore'),'mode':'Somente laboratório; backup lógico autenticado'}
  if route=='/api/backup/selective':
   idx=p['id']
   if not isinstance(idx,int) or not 0<=idx<len(SNAPSHOTS):raise ValueError('Versão inválida')
   before,h,after_hash,after=SNAPSHOTS[idx]
   if hashlib.sha256(before).hexdigest()!=h or hashlib.sha256(after).hexdigest()!=after_hash:raise ValueError('Snapshot adulterado')
   current=DB.serialize();changes,conflicts=avancado.selective_plan(avancado.read_snapshot(before),avancado.read_snapshot(after),avancado.lab_rows(DB))
   signature=hmac.new(TOKEN.encode(),repr(avancado.lab_rows(DB)).encode()+before+after,hashlib.sha256).hexdigest()
   apply=p.get('confirm')=='REVERTER SELETIVO TESTE'
   if apply:
    if not hmac.compare_digest(signature,str(p.get('token',''))):raise ValueError('Prévia desatualizada')
    avancado.apply_selective(DB,changes);new=DB.serialize();SNAPSHOTS.append((current,hashlib.sha256(current).hexdigest(),hashlib.sha256(new).hexdigest(),new));del SNAPSHOTS[:-10]
   return {'eligible':[{'table':x['table'],'id':x['id']} for x in changes],'conflicts':[{'table':x['table'],'id':x['id']} for x in conflicts],'token':None if apply else signature,'applied':apply}
  if route=='/api/query':return query(p['sql'],p.get('params',[]),p.get('plan',False))
  if route=='/api/compare':return compare(p['a'],p['b'],p.get('params',[]))
  if route=='/api/schema':return {'ddl':'\n'.join(r[0]+';' for r in DB.execute("SELECT sql FROM sqlite_master WHERE type='table' AND sql IS NOT NULL"))}
  if route=='/api/alter':return alter(p['sql'],p.get('params',[]),p.get('confirm')=='ALTERAR TESTE',p.get('preview_token'))
  if route=='/api/backups':return {'backups':[{'id':i,'sha256':x[1],'bytes':len(x[0])} for i,x in enumerate(SNAPSHOTS)]}
  if route=='/api/undo':
   if not SNAPSHOTS or p.get('confirm')!='DESFAZER TESTE':raise ValueError('Confirmação necessária ou sem backup')
   b,h,after,after_blob=SNAPSHOTS[-1]
   if hashlib.sha256(b).hexdigest()!=h or hashlib.sha256(after_blob).hexdigest()!=after or repr(avancado.lab_rows(DB))!=repr(avancado.read_snapshot(after_blob)):raise ValueError('Backup divergente ou estado mudou')
   DB.deserialize(b);DB.execute('PRAGMA foreign_keys=ON');DB.execute('PRAGMA max_page_count=1024');SNAPSHOTS.pop();return {'ok':True}
  if route=='/api/find':
   term=p['term']; result=[]
   if not isinstance(term,str) or not term or len(term)>200:raise ValueError('Informe 1–200 caracteres')
   for t, in DB.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"):
    for col in DB.execute('PRAGMA table_info('+ident(t)+')'):
     c=col[1];s=f'SELECT COUNT(*) AS total FROM {ident(t)} WHERE instr(lower(CAST({ident(c)} AS TEXT)),lower(?))>0';n=query(s,[term],masked=False)['rows'][0][0]
     if n:result.append({'table':t,'column':c,'count':n,'sql':f'SELECT * FROM {ident(t)} WHERE instr(lower(CAST({ident(c)} AS TEXT)),lower(?))>0 LIMIT 1000'})
   return {'matches':result}
 raise ValueError('Rota inexistente')
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory=str(ROOT/'web'),**kw)
 def log_message(self,*a):pass
 def list_directory(self,path):self.send_error(403);return None
 def send_json(self,status,data):
  body=json.dumps(data,ensure_ascii=True,allow_nan=False).encode();self.send_response(status);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def end_headers(self):
  self.send_header('X-Content-Type-Options','nosniff');self.send_header('Referrer-Policy','no-referrer');super().end_headers()
 def valid_host(self):return self.headers.get('Host') in (f'127.0.0.1:{self.server.server_port}',f'localhost:{self.server.server_port}')
 def do_GET(self):
  if not self.valid_host():self.send_error(403);return
  if self.path=='/api/token':self.send_json(200,{'token':TOKEN});return
  super().do_GET()
 def do_POST(self):
  origin=self.headers.get('Origin');valid_origins={f'http://127.0.0.1:{self.server.server_port}',f'http://localhost:{self.server.server_port}'}
  if not self.valid_host() or not hmac.compare_digest(self.headers.get('X-SQLP-Token','').encode('utf-8'),TOKEN.encode('utf-8')) or (origin and origin not in valid_origins):self.send_json(403,{'error':'Sessão local inválida'});return
  try:
   self.connection.settimeout(30)
   if self.headers.get('Transfer-Encoding'):raise ValueError('Transfer-Encoding não suportado')
   n=int(self.headers.get('Content-Length','0'))
   if urlsplit(self.path).path=='/api/stream':
    if not STREAM_LOCK.acquire(blocking=False):raise ValueError('Outro processamento massivo está em execução')
    try:
     self.connection.settimeout(30);q=parse_qs(urlsplit(self.path).query);self.send_json(200,avancado.scan(self.rfile,n,strict_json,offset=int(q.get('offset',['0'])[0]),page_size=int(q.get('size',['5'])[0])));return
    finally:STREAM_LOCK.release()
   if not 0<n<=MAX:raise ValueError('Limite de 16 MB por requisição')
   route=urlsplit(self.path).path;raw=self.rfile.read(n)
   p=strict_json(raw.decode('utf-8')) if route=='/api/investigation/sequence' else json.loads(raw)
   r=manual_dispatch(route,p);self.send_json(200,r)
  except (ValueError,KeyError,TypeError,sqlite3.Error,RecursionError,OverflowError) as e:self.send_json(400,{'error':str(e)})
  except Exception:self.send_json(500,{'error':'Falha interna; operação interrompida.'})
 def do_HEAD(self):
  if not self.valid_host():self.send_error(403);return
  super().do_HEAD()
if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=0);parser.add_argument('--no-browser',action='store_true');args=parser.parse_args()
 s=ThreadingHTTPServer(('127.0.0.1',args.port),Handler);url=f'http://127.0.0.1:{s.server_port}/';print(url,flush=True)
 if not args.no_browser:webbrowser.open(url)
 try:s.serve_forever()
 except KeyboardInterrupt:pass
 finally:s.server_close();DB.close();SALES.close()
