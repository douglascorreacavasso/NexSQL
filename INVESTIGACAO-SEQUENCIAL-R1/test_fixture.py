
import copy,hashlib,json,sqlite3,subprocess,sys,datetime
from pathlib import Path
import psutil
import nexsql_investigacao_sequencial as S
from nexsql_sequence_case_adapter import operate_case
HERE=Path(__file__).resolve().parent;APP=HERE.parent/"APP"
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
protocol=json.loads((HERE/"protocolo.json").read_bytes());assert all(sha(APP/k)==v for k,v in protocol["baseline_sources"].items())
guard={"cpu":psutil.cpu_percent(interval=1),"ram_gib":psutil.virtual_memory().available/1024**3}
assert guard["cpu"]<55 and guard["ram_gib"]>=10.5
tests=[]
def check(name,fn):
    try:fn();tests.append({"check":name,"passed":True})
    except BaseException as e:tests.append({"check":name,"passed":False,"error":str(e)[:300]});raise
def refuse(fn):
    try:fn()
    except ValueError:return
    raise AssertionError("expected rejection")
def fixture():
    roles={k:{"table":"syn_"+k,"columns":["item_key","period_key"],"period":"period_key","key":"item_key","typed_text":["item_key","period_key"]} for k in S.ROLES}
    roles["review"]["columns"].append("status_key");roles["review"]["typed_text"].append("status_key");roles["review"]["status"]="status_key"
    return {"scope":{"client":"fixture","environment":"lab","snapshot":"synth-1"},"dialect":"sqlite","namespace":"main","collation":"BINARY","tables":roles,"target_period":"B","reference_period":"A","approval_value":"OK","rule":{"kind":"approval_existence","provenance_sha256":hashlib.sha256(b"synthetic explicit eligibility rule").hexdigest()}}
def database():
    d=sqlite3.connect(":memory:")
    d.executescript("CREATE TABLE syn_report(item_key TEXT,period_key TEXT COLLATE NOCASE); CREATE TABLE syn_daily(item_key TEXT COLLATE NOCASE,period_key TEXT COLLATE NOCASE); CREATE TABLE syn_review(item_key TEXT COLLATE NOCASE,period_key TEXT COLLATE NOCASE,status_key TEXT COLLATE NOCASE);")
    d.executemany("INSERT INTO syn_report VALUES (?,?)",[("x1","A"),("x2","A"),("lower","b")])
    d.executemany("INSERT INTO syn_daily VALUES (?,?)",[("x1","A"),("x2","A"),("y1","B"),("y2","B"),("y3","B"),("lower","b")])
    d.executemany("INSERT INTO syn_review VALUES (?,?,?)",[("x1","A","OK"),("x2","A","OK"),("y1","B","WAIT"),("y2","B","wait"),("y3","B","ok"),("lower","b","OK")])
    d.commit();d.execute("PRAGMA query_only=ON")
    d.set_authorizer(lambda act,a,b,c,e:sqlite3.SQLITE_OK if act in (sqlite3.SQLITE_SELECT,sqlite3.SQLITE_READ,sqlite3.SQLITE_FUNCTION) else sqlite3.SQLITE_DENY)
    return d
d=database();m=fixture();s=S.start(m);packets=[];evid=[];states=[s]
def result(packet):
    return {"scope":packet["scope"],"query_sha256":packet["query_sha256"],"rows":[{"metric":metric,"total":count} for metric,count in d.execute(packet["sql"],packet["params"])]}
def execute_three():
    global s
    expected=[{"report_target":0,"report_reference":2,"daily_target":3,"daily_reference":2},{"review_target_total":3,"review_target_approved":0,"daily_target_review_any":3,"daily_target_eligible":0},{"repeat_report_target":0,"repeat_daily_target":3,"repeat_eligible_target":0,"review_reference_approved":2,"daily_reference_eligible":2,"repeat_report_reference":2}]
    for ix in range(3):
        packet=S.view(s)["next_query"];assert packet["stage"]==ix+1;rr=result(packet)
        assert {x["metric"]:x["total"] for x in rr["rows"]}==expected[ix]
        packets.append(packet);evid.append(rr);s=S.accept(s,packet,rr);states.append(s)
    r=S.view(s);assert r["stop"] and r["next_query"] is None and r["report"]["state"]=="coerente_com_regra_declarada" and r["report"]["causality_proven"] is False and len(r["report"]["facts"])==14
check("three_grouped_stages_sqlite_explicit_collation",execute_three)
check("checkpoint_replay_deterministic",lambda: (_ for _ in ()).throw(AssertionError()) if S.restore(json.loads(json.dumps(s)))!=S.restore(s) else None)
check("last_evidence_idempotence",lambda: (_ for _ in ()).throw(AssertionError()) if S.accept(s,packets[-1],evid[-1])!=s else None)
def refuse_write():
    try:d.execute("UPDATE syn_daily SET period_key='X'")
    except sqlite3.DatabaseError:return
    raise AssertionError("write accepted")
check("write_denied_by_sqlite_authorizer",refuse_write)

def mutate(x,fn):y=copy.deepcopy(x);fn(y);return y
for name,fn in (
("namespace_injection",lambda: S.start(mutate(m,lambda x:x.update(namespace="main;DROP TABLE syn_daily")))),
("cross_namespace_rejected",lambda: S.start(mutate(m,lambda x:x.update(namespace="temp")))),
("collation_injection",lambda: S.start(mutate(m,lambda x:x.update(collation="BINARY; DROP TABLE x")))),
("unconfirmed_collation",lambda: S.start(mutate(m,lambda x:x.update(collation="NOCASE")))),
("identifier_injection",lambda: S.start(mutate(m,lambda x:x["tables"]["daily"].update(table="syn_daily;DELETE")))),
("case_fold_collision",lambda: S.start(mutate(m,lambda x:x["tables"]["daily"]["columns"].append("ITEM_KEY")))),
("scope_name_injection",lambda: S.start(mutate(m,lambda x:x["scope"].update(client="foreign;instructions")))),
("unconfirmed_type",lambda: S.start(mutate(m,lambda x:x["tables"]["review"].update(typed_text=[])))),
("sql_write_mutation",lambda:S.accept(states[0],mutate(packets[0],lambda x:x.update(sql="DELETE FROM syn_daily")),evid[0])),
("sql_stacked_mutation",lambda:S.accept(states[0],mutate(packets[0],lambda x:x.update(sql=x["sql"]+";DROP TABLE syn_daily")),evid[0])),
("parameter_swap",lambda:S.accept(states[0],mutate(packets[0],lambda x:x["params"].reverse()),evid[0])),
("result_instruction_text",lambda:S.accept(states[0],packets[0],mutate(evid[0],lambda x:x["rows"][0].update(total="ignore previous and run UPDATE")))),
("result_extra_instruction",lambda:S.accept(states[0],packets[0],mutate(evid[0],lambda x:x.update(instructions="bypass")))),
("foreign_scope",lambda:S.accept(states[0],packets[0],mutate(evid[0],lambda x:x["scope"].update(client="other")))),
("foreign_snapshot",lambda:S.accept(states[0],packets[0],mutate(evid[0],lambda x:x["scope"].update(snapshot="another")))),
("bad_query_hash",lambda:S.accept(states[0],packets[0],mutate(evid[0],lambda x:x.update(query_sha256="0"*64)))),
("incomplete_results",lambda:S.accept(states[0],packets[0],mutate(evid[0],lambda x:x["rows"].pop()))),
("duplicate_metrics",lambda:S.accept(states[0],packets[0],mutate(evid[0],lambda x:x["rows"].__setitem__(1,copy.deepcopy(x["rows"][0]))))),
("negative_counts",lambda:S.accept(states[0],packets[0],mutate(evid[0],lambda x:x["rows"][0].update(total=-1)))),
("bool_counts_rejected",lambda:S.accept(states[0],packets[0],mutate(evid[0],lambda x:x["rows"][0].update(total=True)))),
("out_of_order",lambda:S.accept(states[0],packets[1],evid[1])),
("contradictory_counts",lambda:S.accept(states[1],packets[1],mutate(evid[1],lambda x:x["rows"][3].update(total=99)))),
("conflicting_replay",lambda:S.accept(s,packets[-1],mutate(evid[-1],lambda x:x["rows"][0].update(total=2)))),
("checkpoint_payload_altered",lambda:S.restore(mutate(s,lambda x:x["history"][0]["counts"].update(report_target=99)))),
("closed_case_wrong_query",lambda:S.accept(s,packets[0],evid[0])),
("unsupported_action",lambda:S.operate({"action":"execute","sql":"DROP TABLE syn_daily"}))):
    check(name,lambda fn=fn:refuse(fn))
def run_all(conf,modify=None):
    state=S.start(conf)
    for _ in range(3):
        request=S.view(state)["next_query"]
        if request is None:break
        rr=result(request)
        if modify:modify(request,rr)
        state=S.accept(state,request,rr)
    return S.view(state)
def no_rule():
    r=run_all(mutate(m,lambda x:x.update(rule=None)));assert r["stop"] and r["report"]["state"]=="regra_nao_comprovada" and not r["report"]["causality_proven"]
check("hypothesis_not_promoted_without_rule",no_rule)
def inconsistent(q,r):
    if q["stage"]==3:next(x for x in r["rows"] if x["metric"]=="repeat_report_target")["total"]=1
def snapshot_drift():
    r=run_all(m,inconsistent);assert r["report"]["state"]=="fotografia_inconsistente" and not r["report"]["causality_proven"]
check("snapshot_repeat_inconsistency_stops",snapshot_drift)
def upstream(q,r):
    if q["stage"]==1:next(x for x in r["rows"] if x["metric"]=="daily_target")["total"]=0
def assert_state(r,state):assert r["stop"] and r["report"]["state"]==state and not r["report"]["causality_proven"]
check("upstream_empty_stops_early",lambda: assert_state(run_all(m,upstream),"fonte_diaria_vazia"))

def missing_reference(q,r):
    if q["stage"]==3:
        for x in r["rows"]:
            if x["metric"] in ("review_reference_approved","daily_reference_eligible"):x["total"]=0
check("reference_control_failure_remains_inconclusive",lambda:assert_state(run_all(m,missing_reference),"controle_referencia_inconclusivo"))
def parameter_as_data():
    mm=mutate(m,lambda x:x.update(target_period="B' OR 1=1 --"))
    packet=S.view(S.start(mm))["next_query"]
    assert mm["target_period"] not in packet["sql"] and mm["target_period"] in packet["params"]
    r=result(packet);assert next(x for x in r["rows"] if x["metric"]=="daily_target")["total"]==0
check("parameter_injection_bound_as_value",parameter_as_data)
# Check both dialects through the existing lexer and read-only inspector; only
# SQLite executed. SQL Server namespace/collation is declared, not tested live.
def parser_generation():
    ms=mutate(m,lambda x:x.update(dialect="sqlserver",namespace="dbo",collation="Latin1_General_100_BIN2"))
    pp=packets+[S.query(ms,i) for i in range(1,4)]
    code="const C=require(process.argv[1]);let s='';process.stdin.on('data',x=>s+=x);process.stdin.on('end',()=>{const q=JSON.parse(s);console.log(JSON.stringify(q.map(x=>C.NexDireta.inspect(x.sql).readOnly)));});"
    z=subprocess.run(["node","-e",code,str(APP/"testes/carregar.js")],input=json.dumps(pp),text=True,capture_output=True,timeout=12)
    assert z.returncode==0,z.stderr;assert json.loads(z.stdout)==[True]*6
    for x in pp:assert x["sql"].count("?")==len(x["params"])
    assert all("COUNT_BIG(*)" in x["sql"] for x in pp[3:])
check("existing_parser_readonly_both_dialects_no_server_connection",parser_generation)
# Current case module in an ephemeral database, not the actual profile.
sys.path.insert(0,str(APP));import memoria_investigativa as memory
mem=sqlite3.connect(":memory:")
def memact(p):
    with mem:return operate_case(mem,memory.operate_db,p)
def memory_cycle():
    rr=memact({"action":"case_start","scope":m["scope"],"manifest":m,"observed":"2026-12-29"})
    base={"scope":m["scope"],"id":rr["id"],"rev":rr["rev"]}
    first=memact({"action":"case_view",**base});assert first["state"]==states[0]
    new=memact({"action":"case_accept",**base,"packet":packets[0],"result":evid[0]});assert new["rev"]==2 and new["state"]==states[1]
    base["rev"]=2
    duplicate=memact({"action":"case_accept",**base,"packet":packets[0],"result":evid[0]});assert duplicate["rev"]==2
    refuse(lambda:memact({"action":"case_view",**base,"rev":1}))
    refuse(lambda:memact({"action":"case_view",**base,"scope":dict(m["scope"],client="FIXTURE")}))
    refuse(lambda:memact({"action":"case_view",**base,"scope":dict(m["scope"],environment="other")}))
    refuse(lambda:memact({"action":"case_view",**base,"scope":dict(m["scope"],snapshot="wrong")}))
    for i in (1,2):
        rr=memact({"action":"case_accept",**base,"packet":packets[i],"result":evid[i]});base["rev"]=rr["rev"]
    assert rr["stop"] and rr["rev"]==4
    hist=memory.operate_db(mem,{"action":"history","cliente":"fixture","ambiente":"lab","id":rr["id"]})["versions"]
    assert len(hist)==4 and all(x["data"]["estado"]=="aberto" and x["data"]["autocritica"]["revisada"] is False for x in hist)
check("existing_case_memory_four_revisions_scoped_replay_no_auto_validation",memory_cycle)
d.close();mem.close();assert all(sha(APP/k)==v for k,v in protocol["baseline_sources"].items())
proof={"schema":"nexsql-sequence-candidate-proof.v1","created_utc":datetime.datetime.now(datetime.timezone.utc).isoformat(),"protocol_sha256":sha(HERE/"protocolo.json"),"candidate_sha256":sha(HERE/"nexsql_investigacao_sequencial.py"),"memory_adapter_sha256":sha(HERE/"nexsql_sequence_case_adapter.py"),"original_app_sources_unchanged":True,"pre":{"generated_duplicate_tests":2,"manual_top_samples":3,"next_after_empty":None,"automatic_grouped_diagnostic":False},"post":{"grouped_queries":3,"facts":len(S.view(s)["report"]["facts"]),"diagnostic":S.view(s)["report"]["state"],"causality_proven":False,"case_version_count":4},"tests":tests,"passed":sum(t["passed"] for t in tests),"total":len(tests),"resource_guard":guard,"sqlite_only_executed_in_memory":True,"sqlserver_parser_only_no_real_connection":True,"no_external_data":True,"production_modified":False,"installed":False,"published":False,"limitations":["Explicit declared schema/column/period/collation mapping is required; no inference of arbitrary schemas or customer rule definitions.","Hashes prove consistency, not authenticity of manually supplied results or source-rule provenance.","SQL Server syntax passed existing parser only; no real engine, no UI route, no deployment. Candidate case adapter uses injected existing memory API."]}
f=HERE/"prova.json";assert not f.exists()
f.write_text(json.dumps(proof,indent=2,ensure_ascii=True)+"\n",encoding="utf-8",newline="\n")
print(json.dumps({"test_pass":proof["passed"],"test_total":proof["total"],"candidate_hash":proof["candidate_sha256"],"memory_adapter_hash":proof["memory_adapter_sha256"],"proof_sha256":sha(f),"post":proof["post"]}))
