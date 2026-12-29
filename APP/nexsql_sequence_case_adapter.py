
"""Draft scoped adapter for NexSQL's existing immutable case memory.
Only a caller-supplied DB/operate_db is used; no connections, no network.
Production routing/UI not changed. Never marks an investigation validated.
"""
import datetime
import nexsql_investigacao_sequencial as seq
def operate_case(db,operate_db,p):
    action=p.get("action");s=seq.scope(p.get("scope"))
    base={"cliente":s["client"],"ambiente":s["environment"]}
    if action=="case_start":
        seq.need(seq.exact(p,("action","scope","manifest","observed")),"pedido caso")
        observed=p["observed"];datetime.date.fromisoformat(observed)
        state=seq.start(p["manifest"]);seq.need(state["manifest"]["scope"]==s,"escopo do manifesto divergente")
        info=operate_db(db,{"action":"save",**base,"titulo":"Investigacao sequencial assistida","observado":observed,"data":{"estado":"aberto","sequence":state,"scope_exact":s,"autocritica":{"revisada":False}}})
        return {**info,**seq.view(state),"state":state}
    seq.need(action in ("case_view","case_accept") and type(p.get("id")) is str,"acao caso")
    keys=("action","scope","id","rev")+(("packet","result") if action=="case_accept" else ())
    seq.need(seq.exact(p,keys),"pedido caso")
    hh=operate_db(db,{"action":"history",**base,"id":p["id"]})["versions"]
    seq.need(bool(hh),"caso ausente no escopo")
    row=hh[0];data=row["data"];state=data.get("sequence")
    seq.need(row["rev"]==p["rev"] and data.get("scope_exact")==s and isinstance(state,dict) and state["manifest"]["scope"]==s,"revisao ou escopo/snapshot divergente")
    seq.restore(state)
    if action=="case_view":return {"id":row["id"],"rev":row["rev"],**seq.view(state),"state":state}
    newer=seq.accept(state,p["packet"],p["result"])
    if newer==state:return {"id":row["id"],"rev":row["rev"],**seq.view(state),"state":state}
    info=operate_db(db,{"action":"save",**base,"id":row["id"],"rev":row["rev"],"titulo":row["titulo"],"observado":row["observado"],"data":{"estado":"aberto","sequence":newer,"scope_exact":s,"autocritica":{"revisada":False}}})
    return {**info,**seq.view(newer),"state":newer}
