
"""NexSQL R1 candidate. Assisted investigation only, no database/network access.
Generic three-layer missing-report workflow. Confirm table/column provenance,
scope and collation before compiling. SQL is generated, never interpreted from
result content. Checkpoints are consistency receipts, not external attestations.
"""
import copy, hashlib, json, re, unicodedata
VERSION="nexsql-sequence-r1"
ROLES=("report","daily","review")
IDENT=re.compile(r"^[A-Za-z_][A-Za-z0-9_]{0,62}$")
SCOPE=re.compile(r"^[A-Za-z0-9_-]{1,80}$")
SHA=re.compile(r"^[a-f0-9]{64}$")
def need(ok,why):
    if not ok:raise ValueError(why)
def digest(obj):return hashlib.sha256(json.dumps(obj,sort_keys=True,separators=(",",":"),ensure_ascii=False,allow_nan=False).encode()).hexdigest()
def exact(o,ks):return type(o) is dict and set(o)==set(ks)
def ident(s):need(type(s) is str and bool(IDENT.fullmatch(s)),"identificador fisico nao autorizado");return s
def text(s):need(type(s) is str and 0<len(s)<=120 and s==unicodedata.normalize("NFC",s) and not any(ord(x)<32 for x in s),"parametro textual invalido");return s
def scope(s):
    need(exact(s,("client","environment","snapshot")) and all(type(v) is str and SCOPE.fullmatch(v) for v in s.values()),"escopo/snapshot invalido")
    return copy.deepcopy(s)
def manifest(m):
    need(exact(m,("scope","dialect","namespace","collation","tables","target_period","reference_period","approval_value","rule")),"contrato da investigacao")
    m=copy.deepcopy(m);scope(m["scope"]);ident(m["namespace"])
    need((m["dialect"],m["collation"]) in {("sqlite","BINARY"),("sqlserver","Latin1_General_100_BIN2")},"dialeto/collation nao confirmado")
    if m["dialect"]=="sqlite":need(m["namespace"]=="main","namespace SQLite nao autorizado")
    need(exact(m["tables"],ROLES),"mapeamento incompleto")
    seen=set()
    for role,t in m["tables"].items():
        cols=("table","columns","period","key","typed_text")+(("status",) if role=="review" else ())
        need(exact(t,cols),"metadados fisicos incompletos")
        name=ident(t["table"]);need(name.casefold() not in seen,"fontes repetidas/ambiguidade de maiusculas");seen.add(name.casefold())
        need(type(t["columns"]) is list and 2<=len(t["columns"])<=64,"catalogo de colunas invalido")
        declared=[ident(c) for c in t["columns"]]
        need(len({c.casefold() for c in declared})==len(declared),"colunas colidem por case-fold")
        logical=[t["period"],t["key"]]+([t["status"]] if role=="review" else [])
        need(len(set(logical))==len(logical) and all(c in declared for c in logical),"coluna ausente ou nome nao exato")
        need(type(t["typed_text"]) is list and len(set(t["typed_text"]))==len(t["typed_text"]) and set(logical)<=set(t["typed_text"])<=set(declared),"comparacao textual nao confirmada")
    text(m["target_period"]);text(m["reference_period"]);text(m["approval_value"]);need(m["target_period"]!=m["reference_period"],"periodos iguais")
    rule=m["rule"]
    need(rule is None or (exact(rule,("kind","provenance_sha256")) and rule["kind"]=="approval_existence" and type(rule["provenance_sha256"]) is str and SHA.fullmatch(rule["provenance_sha256"])),"regra declarada sem proveniencia")
    return m
def quote(m,s):
    ident(s);return ('"'+s+'"') if m["dialect"]=="sqlite" else ('['+s+']')
def table(m,role):return quote(m,m["namespace"])+"."+quote(m,m["tables"][role]["table"])
def field(m,alias,role,kind):return alias+"."+quote(m,m["tables"][role][kind])
def collate(m,expr):return expr+" COLLATE "+m["collation"]
def query(m,stage_no):
    pieces=[];params=[];keys=[];count="COUNT(*)" if m["dialect"]=="sqlite" else "COUNT_BIG(*)"
    def part(key,role,period,extra=None,args=()):
        alias={"report":"r","daily":"d","review":"v"}[role]
        sql="SELECT '"+key+"' AS metric, "+count+" AS total FROM "+table(m,role)+" "+alias+" WHERE "+collate(m,field(m,alias,role,"period"))+" = ?"
        if extra:sql+=" AND "+extra
        pieces.append(sql);params.extend([period,*args]);keys.append(key)
    B,A,approved=m["target_period"],m["reference_period"],m["approval_value"]
    def status():return collate(m,field(m,"v","review","status"))+" = ?"
    def exists(only_approved):
        s="EXISTS (SELECT 1 FROM "+table(m,"review")+" v WHERE "+collate(m,field(m,"v","review","period"))+" = "+collate(m,field(m,"d","daily","period"))+" AND "+collate(m,field(m,"v","review","key"))+" = "+collate(m,field(m,"d","daily","key"))
        if only_approved:s+=" AND "+status()
        return s+")"
    if stage_no==1:
        for role in ("report","daily"):
            part(role+"_target",role,B);part(role+"_reference",role,A)
    elif stage_no==2:
        part("review_target_total","review",B)
        part("review_target_approved","review",B,status(),(approved,))
        part("daily_target_review_any","daily",B,exists(False))
        part("daily_target_eligible","daily",B,exists(True),(approved,))
    elif stage_no==3:
        part("repeat_report_target","report",B);part("repeat_daily_target","daily",B)
        part("repeat_eligible_target","daily",B,exists(True),(approved,))
        part("review_reference_approved","review",A,status(),(approved,))
        part("daily_reference_eligible","daily",A,exists(True),(approved,))
        part("repeat_report_reference","report",A)
    else:raise ValueError("etapa desconhecida")
    sql=" UNION ALL ".join(pieces)
    need(sql.startswith("SELECT ") and sql.count("?")==len(params) and ";" not in sql and "--" not in sql and "/*" not in sql,"SQL gerado fora do contrato")
    packet={"stage":stage_no,"dialect":m["dialect"],"sql":sql,"params":params,"expected_metrics":keys,"scope":copy.deepcopy(m["scope"]),"manifest_sha256":digest(m),"notice":"SELECT agrupado e parametrizado; executar externamente apenas no escopo/snapshot autorizado; nenhuma execucao automatica."}
    return dict(packet,query_sha256=digest(packet))
def _new(m):return {"version":VERSION,"manifest":manifest(m),"history":[]}
def _seal(core):return dict(core,checkpoint_sha256=digest(core))
def start(m):return _seal(_new(m))
def _next(records):
    if not records:return 1
    a=records[0]
    if a["report_target"]>0 or a["daily_target"]==0:return None
    if len(records)==1:return 2
    b=records[1]
    if b["daily_target_eligible"]>0 or b["review_target_approved"]>0:return None
    if len(records)==2:return 3
    return None
def normalize_rows(rows,expected):
    need(type(rows) is list and len(rows)==len(expected),"grade agrupada incompleta ou duplicada")
    data={}
    for row in rows:
        need(exact(row,("metric","total")) and row["metric"] in expected and row["metric"] not in data and type(row["total"]) is int and 0<=row["total"]<=2**63-1,"resultado agregado invalido")
        data[row["metric"]]=row["total"]
    need(set(data)==set(expected),"metricas esperadas ausentes");return {k:data[k] for k in expected}
def verify_query(m,packet,stage):
    expected=query(m,stage);need(packet==expected,"SQL, parametros, escopo ou hash alterado; nao execute");return expected
def _check_counts(records,counts,stage):
    if stage==2:
        a=records[0];need(counts["review_target_approved"]<=counts["review_target_total"] and counts["daily_target_eligible"]<=counts["daily_target_review_any"]<=a["daily_target"] and (counts["review_target_approved"]!=0 or counts["daily_target_eligible"]==0),"contagens contraditorias: revisar escopo/grade")
    elif stage==3:
        a,b=records
        need(counts["daily_reference_eligible"]<=a["daily_reference"] and (counts["review_reference_approved"]!=0 or counts["daily_reference_eligible"]==0),"contagens de referencia contraditorias")
        # A repeated target different from an earlier snapshot is recorded as an
        # explicit inconsistency; never silently equate different photographs.
def _records(core):return [r["counts"] for r in core["history"]]
def _accept_core(core,packet,result):
    m=core["manifest"];rec=_records(core);stage=_next(rec);need(stage is not None,"investigacao encerrada; abrir novo caso")
    p=verify_query(m,packet,stage)
    need(exact(result,("query_sha256","scope","rows")) and result["query_sha256"]==p["query_sha256"] and result["scope"]==m["scope"],"resultado de outro escopo, snapshot ou consulta")
    counts=normalize_rows(result["rows"],p["expected_metrics"]);_check_counts(rec,counts,stage)
    prior=core["history"][-1]["receipt_sha256"] if rec else None
    entry={"stage":stage,"query_sha256":p["query_sha256"],"scope":m["scope"],"counts":counts,"previous_receipt_sha256":prior,"evidence_origin":"resultado manual declarado; hash de consistencia, nao autenticacao externa"}
    core=copy.deepcopy(core);core["history"].append(dict(entry,receipt_sha256=digest(entry)));return core
def restore(state):
    need(exact(state,("version","manifest","history","checkpoint_sha256")) and state["version"]==VERSION and type(state["history"]) is list and len(state["history"])<=3,"checkpoint invalido")
    core=_new(state["manifest"]);need(state["manifest"]==core["manifest"],"manifesto alterado")
    for r in state["history"]:
        n=_next(_records(core));need(n is not None and type(r) is dict and r.get("stage")==n and type(r.get("counts")) is dict,"ordem de evidencias invalida")
        p=query(core["manifest"],n);result={"query_sha256":p["query_sha256"],"scope":core["manifest"]["scope"],"rows":[{"metric":k,"total":v} for k,v in r["counts"].items()]}
        core=_accept_core(core,p,result);need(core["history"][-1]==r,"cadeia/recibo alterado")
    need(_seal(core)==state,"hash do checkpoint divergente");return core
def accept(state,packet,result):
    core=restore(state);need(type(packet) is dict,"consulta invalida")
    # Re-submitting the exact last evidence is idempotent but changing contents is not.
    if core["history"] and packet.get("query_sha256")==core["history"][-1]["query_sha256"]:
        entry=core["history"][-1];p=verify_query(core["manifest"],packet,entry["stage"])
        need(exact(result,("query_sha256","scope","rows")) and result["query_sha256"]==entry["query_sha256"] and result["scope"]==entry["scope"] and normalize_rows(result["rows"],p["expected_metrics"])==entry["counts"],"reenvio conflitante")
        return state
    return _seal(_accept_core(core,packet,result))
def report(core):
    records=_records(core);m=core["manifest"];facts=[]
    for entry in core["history"]:
        for k,v in entry["counts"].items():facts.append({"metric":k,"total":v,"evidence_sha256":entry["receipt_sha256"]})
    code="coletando";confidence="insuficiente";hyp=[];needed=[]
    if records:
        a=records[0]
        if a["report_target"]>0:code="sintoma_nao_reproduzido";confidence="fato agregado declarado";needed=["verificar filtros/fotografia do relato"]
        elif a["daily_target"]==0:code="fonte_diaria_vazia";confidence="fato agregado declarado";hyp=["ausencia a montante possivel; nenhuma causa provada"];needed=["proveniencia de ingestao e mapeamento de periodo"]
        elif len(records)==1:hyp=["relatorio vazio e fonte diaria preenchida: testar filtro ou relacao de aprovacao"]
        else:
            b=records[1]
            if b["review_target_approved"]>0 or b["daily_target_eligible"]>0:
                code="ausencia_total_aprovacao_nao_confirmada";confidence="inconclusivo";hyp=["verificar chaves, elegibilidade parcial e outros filtros"];needed=["regra do relatorio, grao e joins"]
            elif len(records)==2:hyp=["nenhum status aprovado e nenhuma linha diaria elegivel; testar periodo de referencia e repetibilidade"]
            else:
                c=records[2];repeat=(c["repeat_report_target"],c["repeat_daily_target"],c["repeat_eligible_target"],c["repeat_report_reference"])==(a["report_target"],a["daily_target"],b["daily_target_eligible"],a["report_reference"])
                if not repeat:code="fotografia_inconsistente";confidence="inconclusivo";needed=["nova fotografia consistente; nao fundir resultados"]
                elif not m["rule"]:code="regra_nao_comprovada";confidence="fatos, hipotese nao verificada";hyp=["ausencia de aprovacao pode explicar o relatorio, se a regra for essa"];needed=["definicao verificavel do filtro/regra do relatorio"]
                elif c["review_reference_approved"]>0 and c["daily_reference_eligible"]>0 and a["report_reference"]>0:
                    code="coerente_com_regra_declarada";confidence="indicio condicionado a regra e fotografia declaradas";hyp=["desaparecimento de aprovacao e elegibilidade e coerente com filtro declarado; nao exclui outros fatores"];needed=["validar definicao e execucao reais do relatorio antes de atribuir causalidade exclusiva"]
                else:code="controle_referencia_inconclusivo";confidence="inconclusivo";hyp=["filtro de aprovacao e uma explicacao possivel"];needed=["controle de referencia valido e regra comprovada"]
    return {"state":code,"confidence":confidence,"facts":facts,"hypotheses":hyp,"next_evidence_needed":needed,"causality_proven":False,"rule_provenance_declared":m["rule"] is not None,"source_authentication":"nao certificada; resultados externos declarados, nao valores inventados"}
def view(state):
    core=restore(state);n=_next(_records(core))
    return {"checkpoint_sha256":state["checkpoint_sha256"],"next_query":query(core["manifest"],n) if n is not None else None,"report":report(core),"stop":n is None,"max_stages":3}
def operate(p):
    need(type(p) is dict,"pedido invalido");op=p.get("action")
    if op=="start":need(exact(p,("action","manifest")),"pedido start");s=start(p["manifest"])
    elif op=="accept":need(exact(p,("action","state","packet","result")),"pedido accept");s=accept(p["state"],p["packet"],p["result"])
    elif op=="view":need(exact(p,("action","state")),"pedido view");s=p["state"];restore(s)
    else:raise ValueError("acao nao autorizada")
    return {"state":s,**view(s)}
