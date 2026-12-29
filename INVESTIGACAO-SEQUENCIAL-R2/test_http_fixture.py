
"""End-to-end isolated NexSQL candidate: localhost, synthetic SQLite, no real DB."""
import os,sys,time,hashlib,json,sqlite3,threading,urllib.request,urllib.error,copy
from pathlib import Path
from http.server import ThreadingHTTPServer
import psutil
HERE=Path(__file__).resolve().parent;APP=HERE.parent/"APP";RUNTIME=HERE/"runtime" if (HERE/"runtime").is_dir() else APP;DATA=HERE/"fixture-http-data"
assert not DATA.exists()
DATA.mkdir();os.environ["SQLP_DATA_DIR"]=str(DATA)
sys.path.insert(0,str(RUNTIME))
import servidor as srv
assert srv.ROOT==RUNTIME and srv.DATA==DATA
hashf=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
p=json.loads((HERE/"protocolo.json").read_bytes())
expected=dict(p["baseline_sources"]); patch_manifest=json.loads((HERE/"runtime_patch_manifest.json").read_bytes())
if RUNTIME==APP:expected.update({k:v["after_sha256"] for k,v in patch_manifest.items()})
assert all(hashf(APP/k)==v for k,v in expected.items())
assert all(hashf(RUNTIME/k)==v["after_sha256"] for k,v in patch_manifest.items())
guard={"cpu_pct":psutil.cpu_percent(interval=1),"ram_gib":psutil.virtual_memory().available/1024**3};assert guard["cpu_pct"]<55 and guard["ram_gib"]>=10.5
server=ThreadingHTTPServer(("127.0.0.1",0),srv.Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
ROOT=f"http://127.0.0.1:{server.server_port}"
token=json.loads(urllib.request.urlopen(ROOT+"/api/token",timeout=10).read())["token"]
route="/api/investigation/sequence";tests=[];ui={"attempted":False}
def request(path,obj=None,raw=None,auth=True,origin=None):
    data=(json.dumps(obj).encode() if raw is None else raw)
    header={"Content-Type":"application/json"}
    if auth:header["X-SQLP-Token"]=token
    if origin:header["Origin"]=origin
    q=urllib.request.Request(ROOT+path,data,headers=header,method="POST")
    try:
        with urllib.request.urlopen(q,timeout=12) as r:return r.status,json.loads(r.read())
    except urllib.error.HTTPError as e:return e.code,json.loads(e.read())
def record(name,ok):
    tests.append({"case":name,"passed":bool(ok)});assert ok,name
def manifest(rule=True,snapshot="synth-1"):
    roles={k:{"table":"syn_"+k,"columns":["item_key","period_key"],"period":"period_key","key":"item_key","typed_text":["item_key","period_key"]} for k in ("report","daily","review")}
    roles["review"]["columns"].append("status_key");roles["review"]["typed_text"].append("status_key");roles["review"]["status"]="status_key"
    return {"scope":{"client":"fixture","environment":"lab","snapshot":snapshot},"dialect":"sqlite","namespace":"main","collation":"BINARY","tables":roles,"target_period":"B","reference_period":"A","approval_value":"OK","rule":{"kind":"approval_existence","provenance_sha256":hashlib.sha256(b"synthetic declared rule").hexdigest()} if rule else None}
def db():
    c=sqlite3.connect(":memory:");c.executescript("CREATE TABLE syn_report(item_key TEXT,period_key TEXT); CREATE TABLE syn_daily(item_key TEXT,period_key TEXT); CREATE TABLE syn_review(item_key TEXT,period_key TEXT,status_key TEXT);")
    c.executemany("INSERT INTO syn_report VALUES (?,?)",[("x1","A"),("x2","A")]);c.executemany("INSERT INTO syn_daily VALUES (?,?)",[("x1","A"),("x2","A"),("y1","B"),("y2","B"),("y3","B")]);c.executemany("INSERT INTO syn_review VALUES (?,?,?)",[("x1","A","OK"),("x2","A","OK"),("y1","B","WAIT"),("y2","B","WAIT"),("y3","B","ok")]);c.commit()
    c.execute("PRAGMA query_only=ON");c.set_authorizer(lambda a,b,d,e,f:sqlite3.SQLITE_OK if a in (sqlite3.SQLITE_SELECT,sqlite3.SQLITE_READ,sqlite3.SQLITE_FUNCTION) else sqlite3.SQLITE_DENY)
    return c
fixture=db();m=manifest();s=m["scope"];start={"action":"case_start","scope":s,"manifest":m,"observed":"2026-12-29"}
try:
    record("route_requires_token",request(route,start,auth=False)[0]==403)
    record("route_rejects_foreign_origin",request(route,start,origin="https://example.invalid")[0]==403)
    record("route_rejects_duplicate_json",request(route,raw=b'{"action":"case_view","action":"case_start"}')[0]==400)
    record("route_rejects_execute_action",request(route,{"action":"execute","sql":"DELETE FROM syn_daily"})[0]==400)
    record("legacy_external_query_route_remains_blocked",request("/api/sqlserver/query",{})[0]==400)
    rc,v=request(route,start);record("route_starts_case",rc==200 and v["rev"]==1 and v["next_query"]["stage"]==1)
    id_=v["id"]
    def value(v):
        q=v["next_query"]
        return {"query_sha256":q["query_sha256"],"scope":s,"rows":[{"metric":k,"total":n} for k,n in fixture.execute(q["sql"],q["params"])]}
    def accept(v):
        return {"action":"case_accept","scope":s,"id":id_,"rev":v["rev"],"packet":v["next_query"],"result":value(v)}
    q1=accept(v);bad=copy.deepcopy(q1);bad["packet"]["sql"]="DELETE FROM syn_daily"
    record("altered_query_rejected_without_revision",request(route,bad)[0]==400 and request(route,{"action":"case_view","scope":s,"id":id_,"rev":1})[0]==200)
    bad=copy.deepcopy(q1);bad["result"]["scope"]["snapshot"]="other";record("foreign_snapshot_rejected",request(route,bad)[0]==400)
    rc,v=request(route,q1);record("first_evidence_and_next_stage",rc==200 and v["rev"]==2 and v["next_query"]["stage"]==2)
    stale=copy.deepcopy(q1);record("stale_revision_rejected",request(route,stale)[0]==400)
    dup=copy.deepcopy(q1);dup["rev"]=2;rc,k=request(route,dup);record("same_evidence_idempotent",rc==200 and k["rev"]==2 and k["checkpoint_sha256"]==v["checkpoint_sha256"])
    record("case_scope_rejected",request(route,{"action":"case_view","scope":dict(s,environment="other"),"id":id_,"rev":2})[0]==400)
    for i in (2,3):rc,v=request(route,accept(v));record("grouped_evidence_stage_"+str(i),rc==200 and v["rev"]==i+1)
    record("terminal_report_not_causal",v["stop"] and v["report"]["state"]=="coerente_com_regra_declarada" and not v["report"]["causality_proven"] and len(v["report"]["facts"])==14)
    rc,hist=request("/api/investigation/memory",{"action":"history","cliente":"fixture","ambiente":"lab","id":id_});record("existing_case_memory_preserved",rc==200 and len(hist["versions"])==4 and all(x["data"]["estado"]=="aberto" for x in hist["versions"]))
    # Optional existing vault; only synthetic fixture is encrypted in candidate DATA.
    password="synthetic-fixture-password-2026"
    rc,vault=request("/api/investigation/security",{"action":"enable","confirm":"ATIVAR COFRE","password":password,"repeat":password})
    record("existing_vault_enabled_in_fixture",rc==200 and vault["protected"])
    record("existing_vault_lock",request("/api/investigation/security",{"action":"lock"})[0]==200 and request(route,{"action":"case_view","scope":s,"id":id_,"rev":4})[0]==400)
    record("existing_vault_unlock_and_replay",request("/api/investigation/security",{"action":"unlock","password":password})[0]==200 and request(route,{"action":"case_view","scope":s,"id":id_,"rev":4})[1]["checkpoint_sha256"]==v["checkpoint_sha256"])
    m2=manifest(False,"synth-vault");rc,v2=request(route,{"action":"case_start","scope":m2["scope"],"manifest":m2,"observed":"2026-12-29"});record("new_sequence_inside_vault",rc==200 and v2["rev"]==1)
    rc,audit=request("/api/investigation/security",{"action":"audit"});record("sequence_write_audited",rc==200 and any(x[1]=="sequence_case_start" for x in audit["entries"]))
    # Headless only, no real GUI. Route any non-local URL to abort.
    from playwright.sync_api import sync_playwright
    edges=[Path(os.environ.get("ProgramFiles(x86)","C:/Program Files (x86)"))/"Microsoft/Edge/Application/msedge.exe",Path(os.environ.get("ProgramFiles","C:/Program Files"))/"Microsoft/Edge/Application/msedge.exe"]
    edge=next((x for x in edges if x.is_file()),None)
    if edge is not None and psutil.virtual_memory().available/1024**3>=10.5 and psutil.cpu_percent(interval=.5)<55:
        ui["attempted"]=True
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=str(edge),headless=True,args=["--disable-gpu","--disable-background-networking"])
            try:
                page=browser.new_page();page.route("**/*",lambda r:r.continue_() if r.request.url.startswith(ROOT+"/") else r.abort())
                faults=[];page.on("pageerror",lambda e:faults.append(str(e)))
                page.goto(ROOT+"/sequence.html",wait_until="domcontentloaded",timeout=10000)
                record("headless_page_loaded",page.locator("h1").inner_text()=="Investigação sequencial assistida" and page.locator("#accept").is_disabled())
                page.locator("#manifest").fill(json.dumps(manifest(False,"synth-ui")))
                page.locator("#start").click();page.wait_for_function("document.querySelector('#sql').textContent.startsWith('SELECT')",timeout=10000)
                for i in range(3):
                    sql=page.locator("#sql").inner_text();params=json.loads(page.locator("#params").inner_text());assert sql.startswith("SELECT") and "?" in sql
                    rows=[{"metric":k,"total":n} for k,n in fixture.execute(sql,params)]
                    page.locator("#result").fill(json.dumps(rows))
                    page.locator("#accept").click()
                    page.wait_for_function("n=>document.querySelector('#status').textContent.includes('revisão '+n)",arg=i+2,timeout=10000)
                diag=json.loads(page.locator("#diagnosis").inner_text());record("headless_ui_three_steps_with_facts_hypothesis",diag["estado"]=="regra_nao_comprovada" and not diag["causalidade_comprovada"] and len(json.loads(page.locator("#facts").inner_text()))==14 and page.locator("#accept").is_disabled())
                saved=page.locator("#resume").input_value();checkpoint=page.locator("#checkpoint").inner_text()
                page.reload(wait_until="domcontentloaded");page.locator("#resume").fill(saved);page.locator("#open").click()
                page.wait_for_function("v=>document.querySelector('#checkpoint').textContent===v",arg=checkpoint,timeout=10000)
                record("headless_resume_after_reload",not faults and page.locator("#accept").is_disabled());ui["passed"]=True
            finally:browser.close()
    else:ui["reason"]="No suitable installed headless Edge or resource guard; not visually homologated."
finally:
    fixture.close();server.shutdown();server.server_close();srv.DB.close();srv.SALES.close()
expected=dict(p["baseline_sources"]); patch_manifest=json.loads((HERE/"runtime_patch_manifest.json").read_bytes())
if RUNTIME==APP:expected.update({k:v["after_sha256"] for k,v in patch_manifest.items()})
assert all(hashf(APP/k)==v for k,v in expected.items())
assert all(hashf(RUNTIME/k)==v["after_sha256"] for k,v in patch_manifest.items())
proof={"schema":"nexsql-sequence-r2-local-route-proof.v1","protocol_sha256":hashf(HERE/"protocolo.json"),"r1_validation_sha256":hashf((HERE/"prova.json") if (HERE/"prova.json").is_file() else (HERE.parent/"INVESTIGACAO-SEQUENCIAL-R1"/"VALIDACAO_R1.json")),"patch_manifest":json.loads((HERE/"runtime_patch_manifest.json").read_bytes()),"tests":tests,"passed":sum(x["passed"] for x in tests),"total":len(tests),"ui":ui,"resource_guard":guard,"local_loopback_only":True,"fixture_data_only":True,"existing_app_unchanged":True,"installation_or_production_modified":False}
f=HERE/"prova_r2_http.json";f.write_text(json.dumps(proof,indent=2)+"\n",encoding="utf-8",newline="\n")
print(json.dumps({"passed":proof["passed"],"total":proof["total"],"ui":ui,"sha256":hashf(f)}))
