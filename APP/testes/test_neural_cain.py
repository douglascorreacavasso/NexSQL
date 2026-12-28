"""NexSQL CAIN native MLP: manual aggregate consistency, not database provenance."""
from pathlib import Path
from tempfile import TemporaryDirectory
from contextlib import closing
from threading import Thread
from http.server import ThreadingHTTPServer
from urllib.request import Request,urlopen
from urllib.error import HTTPError
import sqlite3,json,os,sys
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
def run():
    gates=[]
    def ck(k,v):
        assert v,k
        gates.append(k)
    with TemporaryDirectory(prefix="nexsql-neural-cain-") as temp:
        os.environ["SQLP_DATA_DIR"]=temp
        import servidor
        from cain_design import Design
        s=ThreadingHTTPServer(("127.0.0.1",0),servidor.Handler);worker=Thread(target=s.serve_forever,daemon=True);worker.start()
        base=f"http://127.0.0.1:{s.server_port}"
        token=json.load(urlopen(base+"/api/token"))["token"]
        def post(path,p,valid=True,origin=None):
            hdr={"Content-Type":"application/json","X-SQLP-Token":token if valid else "invalid","Origin":origin or base}
            try:
                with urlopen(Request(base+path,data=json.dumps(p).encode(),headers=hdr),timeout=20) as f:return f.status,json.load(f)
            except HTTPError as e:return e.code,json.load(e)
        p={"table":"items","column":"k","dialect":"sqlite","reason":"mismatch","descriptors":[.3,.25,.25,.5,.01,.25,1,.08]}
        try:
            code,a=post("/api/cain/design",p)
            ck("proposal batch descriptors",code==200 and a["batch"] and len(a["alternatives"])==3)
            db=Path(temp)/"cain24-nexsql-experiencia.sqlite"
            with closing(sqlite3.connect(db)) as c:ck("no examples invented during generation",not c.execute("SELECT 1 FROM sqlite_master WHERE name='neural_evidence'").fetchone())
            # Native independent read-only fixture; manual transport mimics user input,
            # no real DB is accessed and nothing enters installed profile.
            rows=[]
            with closing(sqlite3.connect(":memory:")) as conn:
                conn.executescript("CREATE TABLE items(k INTEGER); INSERT INTO items VALUES(1),(1),(2),(NULL);")
                for alt in a["alternatives"]:
                    actual=servidor.query(alt["sql"],db=conn)
                    rows.append({"receipt":alt["receipt"],"counts":dict(zip(actual["columns"],actual["rows"][0]))})
            body={"batch":a["batch"],"same_snapshot":True,"results":rows}
            ck("snapshot confirmation required",post("/api/cain/validate-manual",{**body,"same_snapshot":False})[0]==400)
            ck("unverified batch rejected",post("/api/cain/validate-manual",{**body,"batch":"0"*64})[0]==400)
            ck("foreign origin rejected",post("/api/cain/validate-manual",body,origin="http://x.invalid")[0]==403)
            bad=json.loads(json.dumps(body));bad["results"][0]["counts"]["total_rows"]=-1
            ck("invalid counts excluded not false labels",post("/api/cain/validate-manual",bad)[0]==400)
            status,ok=post("/api/cain/validate-manual",body)
            ck("fixture arithmetic verified",status==200 and ok["consistent"] and ok["neural"]["status"]=="cold_start" and ok["neural"]["count"]==1)
            ck("same evidence dedup",post("/api/cain/validate-manual",body)[0]==400)
            # New distinct synthetic contradictory reports verify failure containment,
            # not training or proof of user DB/wrong SQL.
            p2={**p,"descriptors":[.4,.2,.2,.6,.01,.25,1,.08]}
            _,a2=post("/api/cain/design",p2)
            exp=[{"receipt":x["receipt"],"counts":{k:{"total_rows":5,"null_rows":1,"distinct_keys":3,"duplicate_rows":1}[k] for k in ["total_rows",*x["metrics"]]}} for x in a2["alternatives"]]
            exp[0]["counts"]["total_rows"]=6
            status,bad=post("/api/cain/validate-manual",{"batch":a2["batch"],"same_snapshot":True,"results":exp})
            ck("contradictory fixture labelled consistency failure only",status==200 and not bad["consistent"] and bad["neural"]["status"]=="cold_start" and bad["neural"]["count"]==2)
            with closing(sqlite3.connect(db)) as c:
                n=json.loads(c.execute("SELECT snapshot FROM neural_snapshot").fetchone()[0])
                ck("native MLP cold start two objective cycles",n["receiver"]=="nexsql" and n["state"]["functionalGuard"] is None and [x["y"] for x in n["state"]["functionalReplay"]]==[1,0] and [x["cycle"] for x in n["state"]["functionalReplay"]]==[1,2])
                ck("no raw SQL or counts stored in neural evidence",all('"total_rows":4' not in r[0] and 'SELECT' not in r[0] and 'items' not in r[0] for r in c.execute("SELECT proof FROM neural_evidence")))
                ck("native graph absent",not (Path(temp)/"aprendizado.sqlite").exists())
                ck("integrity",c.execute("PRAGMA integrity_check").fetchone()[0]=="ok")
            new=Design()
            try:new.validate_manual(Path(temp),body)
            except ValueError:ck("reopened same evidence rejected",True)
            else:raise AssertionError("repeat")
            ck("professional route stays forbidden",post("/api/query",{"sql":"SELECT 1"})[0]==400 and post("/api/sqlserver/query",{})[0]==400)
        finally:s.shutdown();s.server_close();worker.join(5)
    print(json.dumps({"status":"PASS","tested":len(gates),"gates":gates,"no_neural_training":True},ensure_ascii=False))
if __name__=="__main__":run()

