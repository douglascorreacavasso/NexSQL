"""NexSQL manual diagnostics: CAIN proposes bounded aggregate projections.

Metadata only, no connection or query execution. Receipts store anonymous
structural information, not table names, raw SQL or returned rows.
"""
import hashlib,json,sqlite3,re,threading,shutil,subprocess
from pathlib import Path
from collections import OrderedDict
from contextlib import closing

ENGINE=Path(__file__).with_name("cain24")
NAME=re.compile(r"[A-Za-z_][A-Za-z0-9_]{0,63}\Z")
HEX=re.compile(r"[0-9a-f]{64}\Z")
METRICS=("null_rows","distinct_keys","duplicate_rows")
DIALECTS={"sqlite","postgresql","postgres","mysql","mariadb","sqlserver"}
def canonical(x):return json.dumps(x,sort_keys=True,separators=(",",":"),ensure_ascii=False)
def digest(x):return hashlib.sha256(canonical(x).encode("utf-8")).hexdigest()
def invoke(script,body):
    node=shutil.which("node")
    if not node:raise ValueError("CAIN local indisponível: análise manual mantida.")
    try:
        p=subprocess.run([node,str(ENGINE/script)],input=canonical(body),text=True,encoding="utf-8",capture_output=True,timeout=8,
             check=True,creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
        return json.loads(p.stdout)
    except (subprocess.SubprocessError,OSError,ValueError,KeyError,TypeError):raise ValueError("CAIN não retornou proposta válida.") from None
def q():
    return dict(version=3,id="nexsql-diagnostics",goal="plan",context=dict(domain="nexsql-count-diagnostic",initial=[0]*4,limits=[2,1,1,1],
        target=[[0,2,2]],horizon=2,actions=[dict(id=m,role=m,requires=[[0,0,1],[i,0,0]],delta=[[0,1]],assign=[[i,1]]) for i,m in enumerate(METRICS,1)]),
        constraints=dict(budget=100,alternatives=8))
def independently_verify(req,a):
    c=req["context"];s=c["initial"][:];path=a.get("path")
    if not isinstance(path,list) or len(path)!=2 or len(set(path))!=2:return False
    acts={x["id"]:x for x in c["actions"]}
    for id in path:
        x=acts.get(id)
        if not x or not all(l<=s[i]<=h for i,l,h in x["requires"]):return False
        for i,v in x["delta"]:s[i]+=v
        for i,v in x["assign"]:s[i]=v
    return s==a.get("state") and a.get("roles")==path and a.get("cost")==2 and s[0]==2
def identifiers(p):
    if not isinstance(p,dict) or set(p)!={"table","column","dialect","reason"}:
        raise ValueError("Contrato de diagnóstico CAIN inválido.")
    t=p["table"];c=p["column"];d=p["dialect"];r=p["reason"]
    if not isinstance(t,str) or not 1<=len(t.split("."))<=3 or not all(NAME.fullmatch(x) for x in t.split(".")) or not isinstance(c,str) or not NAME.fullmatch(c):
        raise ValueError("Use somente identificadores simples confirmados no esquema.")
    if d not in DIALECTS or r not in ("mismatch","no_safe_correction"):raise ValueError("Escopo ou dialeto não suportado.")
    return t,c,d,r
def sql(table,column,dialect,metrics):
    quotes=("[" ,"]") if dialect=="sqlserver" else ("`","`") if dialect in ("mysql","mariadb") else ('"','"')
    ident=lambda s:quotes[0]+s+quotes[1]
    t=".".join(ident(x) for x in table.split("."));c=ident(column)
    m={"null_rows":f"COUNT(*) - COUNT({c}) AS null_rows","distinct_keys":f"COUNT(DISTINCT {c}) AS distinct_keys",
       "duplicate_rows":f"COUNT({c}) - COUNT(DISTINCT {c}) AS duplicate_rows"}
    return "SELECT COUNT(*) AS total_rows, "+", ".join(m[x] for x in metrics)+" FROM "+t+";"
class Design:
    def __init__(self):
        self.lock=threading.RLock();self.session=OrderedDict()
    def run(self,data,p):
        t,c,d,reason=identifiers(p)
        req=q();r=invoke("bridge-r24.cjs",dict(action="request",request=req,memory={}))
        rr=r.get("result",{})
        if r.get("ok") is not True or rr.get("version")!=3 or rr.get("id")!=req["id"] or type(rr.get("used")) is not int or not 0<=rr["used"]<=100:
            raise ValueError("Resposta de CAIN fora do contrato.")
        variants=[];seen=set();hash_context=digest([t,c,d,reason])
        for a in rr.get("alternatives",[]):
            if not independently_verify(req,a):raise ValueError("Proposta recusada pelo receptor.")
            metrics=tuple(sorted(a["path"]))
            if metrics in seen:continue
            seen.add(metrics)
            record=dict(context=hash_context,metrics=list(metrics),dialect=d,reason=reason,engine="24.0.1")
            receipt=digest(record)
            variants.append(dict(receipt=receipt,metrics=list(metrics),sql=sql(t,c,d,metrics),record=record))
        if not variants:return dict(status="abstain",alternatives=[],note="Sem combinação válida.")
        with self.lock:
            data.mkdir(parents=True,exist_ok=True);db=data/"cain24-nexsql-experiencia.sqlite"
            if db.is_symlink():raise ValueError("Caminho de memória CAIN inválido.")
            with closing(sqlite3.connect(db)) as conn,conn:
                conn.execute("CREATE TABLE IF NOT EXISTS proposals(receipt TEXT PRIMARY KEY,record TEXT NOT NULL)")
                conn.execute("CREATE TABLE IF NOT EXISTS feedback(receipt TEXT PRIMARY KEY,verdict INTEGER NOT NULL)")
                conn.execute("CREATE TABLE IF NOT EXISTS graph(id INTEGER PRIMARY KEY CHECK(id=1),snapshot TEXT NOT NULL)")
                for a in variants:
                    conn.execute("INSERT OR IGNORE INTO proposals VALUES(?,?)",(a["receipt"],canonical(a["record"])))
                    self.session[a["receipt"]]=a["record"]
                while len(self.session)>64:self.session.popitem(last=False)
                row=conn.execute("SELECT snapshot FROM graph WHERE id=1").fetchone()
                graph=row[0] if row else None
            if graph:
                try:
                    rank=invoke("nexsql-graph.cjs",dict(mode="rank",graph=graph,origin=reason))["rank"]
                    order={x["acao"]:i for i,x in enumerate(rank) if x["acertos"]>0}
                    variants.sort(key=lambda a:order.get(">".join(a["metrics"]),len(rank)))
                except ValueError:pass
        for a in variants:a.pop("record")
        return dict(status="proposed",alternatives=variants,used=rr["used"],engine="24.0.1",
               note="Combinações diagnósticas de agregados para execução manual somente em ambiente de leitura autorizado. Não corrigem nem executam seu SQL; confirme esquema e granularidade.")
    def feedback(self,data,p):
        if not isinstance(p,dict) or set(p)!={"receipt","ok"} or not isinstance(p["receipt"],str) or not HEX.fullmatch(p["receipt"]) or type(p["ok"]) is not bool:raise ValueError("Feedback inválido.")
        with self.lock:
            rec=self.session.get(p["receipt"])
            if rec is None:raise ValueError("Proposta não pertence à sessão.")
            db=data/"cain24-nexsql-experiencia.sqlite"
            if db.is_symlink():raise ValueError("Caminho de memória CAIN inválido.")
            with closing(sqlite3.connect(db)) as c,c:
                old=c.execute("SELECT verdict FROM feedback WHERE receipt=?",(p["receipt"],)).fetchone()
                if old and old[0]!=int(p["ok"]):raise ValueError("Feedback conflitante.")
                if old is None:
                    row=c.execute("SELECT snapshot FROM graph WHERE id=1").fetchone()
                    g=invoke("nexsql-graph.cjs",dict(mode="feedback",graph=row[0] if row else None,origin=rec["reason"],signature=">".join(rec["metrics"]),receipt=p["receipt"],ok=p["ok"]))
                    if not isinstance(g.get("graph"),str):raise ValueError("Experiência não registrada.")
                    c.execute("INSERT OR REPLACE INTO graph VALUES(1,?)",(g["graph"],))
                    c.execute("INSERT INTO feedback VALUES(?,?)",(p["receipt"],int(p["ok"])))
                total=c.execute("SELECT count(*) FROM feedback").fetchone()[0]
        return dict(status="recorded",total=total,learned_neural_weights=False)


