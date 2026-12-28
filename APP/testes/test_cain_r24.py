"""NexSQL CAIN integration: isolated synthetic HTTP and native read-only oracle."""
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
    with TemporaryDirectory(prefix="nexsql-cain-") as temp:
        os.environ["SQLP_DATA_DIR"]=temp
        import servidor
        from cain_design import Design
        s=ThreadingHTTPServer(("127.0.0.1",0),servidor.Handler);worker=Thread(target=s.serve_forever,daemon=True);worker.start()
        base=f"http://127.0.0.1:{s.server_port}"
        token=json.load(urlopen(base+"/api/token"))["token"]
        def post(path,p,valid=True,origin=None):
            hdr={"Content-Type":"application/json","X-SQLP-Token":token if valid else "invalid","Origin":origin or base}
            try:
                with urlopen(Request(base+path,data=json.dumps(p).encode(),headers=hdr),timeout=15) as f:return f.status,json.load(f)
            except HTTPError as e:return e.code,json.load(e)
        payload={"table":"items","column":"k","dialect":"sqlite","reason":"mismatch"}
        try:
            ck("native legacy query stays blocked",post("/api/query",{"sql":"SELECT 1"})[0]==400)
            ck("invalid token blocked",post("/api/cain/design",payload,False)[0]==403)
            ck("foreign origin blocked",post("/api/cain/design",payload,origin="http://example.invalid")[0]==403)
            ck("injection refused",post("/api/cain/design",{**payload,"column":"k); DROP TABLE items; --"})[0]==400)
            ck("wrong reason refused",post("/api/cain/design",{**payload,"reason":"automatic_execution"})[0]==400)
            ck("extra raw SQL refused",post("/api/cain/design",{**payload,"sql":"SELECT 1"})[0]==400)
            status,r=post("/api/cain/design",payload)
            ck("real R24",status==200 and r["status"]=="proposed" and r["engine"]=="24.0.1")
            alts=r["alternatives"]
            ck("three distinct aggregate designs",len(alts)==3 and len({tuple(x["metrics"]) for x in alts})==3)
            with closing(sqlite3.connect(":memory:")) as db:
                db.executescript("CREATE TABLE items(k INTEGER); INSERT INTO items VALUES(1),(1),(2),(NULL);")
                for a in alts:
                    native=servidor.query(a["sql"],db=db)
                    observed=dict(zip(native["columns"],native["rows"][0]))
                    exact={"total_rows":4,"null_rows":1,"distinct_keys":2,"duplicate_rows":1}
                    assert observed=={k:exact[k] for k in observed}
                ck("native query guard verified aggregate values on fixture",db.execute("SELECT count(*) FROM items").fetchone()[0]==4)
            db=Path(temp)/"cain24-nexsql-experiencia.sqlite"
            ck("native host graph untouched",not (Path(temp)/"aprendizado.sqlite").exists())
            ck("unknown receipt blocked",post("/api/cain/feedback",{"receipt":"0"*64,"ok":True})[0]==400)
            receipt=alts[0]["receipt"]
            ck("feedback accepted",post("/api/cain/feedback",{"receipt":receipt,"ok":True})[1]["total"]==1)
            ck("feedback dedup",post("/api/cain/feedback",{"receipt":receipt,"ok":True})[1]["total"]==1)
            ck("conflicting feedback refused",post("/api/cain/feedback",{"receipt":receipt,"ok":False})[0]==400)
            with closing(sqlite3.connect(db)) as c:
                ck("native CAIN graph weight",json.loads(c.execute("SELECT snapshot FROM graph").fetchone()[0])["projeto"]=="cain24-nexsql")
                ck("all proposals isolated",c.execute("SELECT count(*) FROM proposals").fetchone()[0]==3)
                ck("no raw query schema or rows persisted",all("items" not in x[0] and "SELECT" not in x[0] for x in c.execute("SELECT record FROM proposals")))
                ck("integrity",c.execute("PRAGMA integrity_check").fetchone()[0]=="ok")
            server2=Design();new=server2.run(Path(temp),payload)
            ck("restart reorders preferred variant",new["alternatives"][0]["receipt"]==receipt)
            ck("restart feedback dedup",server2.feedback(Path(temp),{"receipt":receipt,"ok":True})["total"]==1)
            ck("manual mode remains blocked",post("/api/sqlserver/query",{})[0]==400 and post("/api/alter",{})[0]==400)
        finally:s.shutdown();s.server_close();worker.join(5)
    print(json.dumps({"status":"PASS","gates":gates,"passed":len(gates)},ensure_ascii=False))
if __name__=="__main__":run()

