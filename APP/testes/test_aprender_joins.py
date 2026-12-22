"""Controlled relational schemas. Only built-in SELECT runs after query_only."""
import json,sqlite3,tempfile,unittest
from pathlib import Path
from memoria_investigativa import operate
from grafo_relacional import build,cardinality_probe
from aprender_joins import _feature

KEYS=["LADO","TOTAL","NULAS","CHAVES","MAXIMO","LINHAS_CASADAS","CHAVES_CASADAS","MAX_CASADO","PARES"]

def fixture(api,s,variant):
    src,dst=f"{s}.entrada",f"{s}.catalogo"
    train=[]
    with sqlite3.connect(":memory:") as db:
        db.execute(f'ATTACH ":memory:" AS {s}')
        db.executescript(f"CREATE TABLE {src}(id, reflocal, antigo); CREATE TABLE {dst}(id, substituto, desativado);")
        db.executemany(f"INSERT INTO {src} VALUES (?,?,?)",[(i, i if variant%2==0 else (10 if i>4 else i), i%2) for i in range(1,11)])
        db.executemany(f"INSERT INTO {dst} VALUES (?,?,?)",[(i,i%2, None if i>4 else i) for i in range(1,11)])
        db.execute("PRAGMA query_only=ON")
        with unittest.TestCase().assertRaises(sqlite3.OperationalError):
            db.execute(f"DELETE FROM {src}")
        options=[('antigo','substituto',False),('id','desativado',False),('id','id',True)]
        k=variant%len(options)
        for left,right,good in options[k:]+options[:k]:
            rel={'esquerda':src,'direita':dst,'pares':[[left,right]],'juncao':'LEFT'}
            e=build([('x',0,'d','t',json.dumps({'plano':{'relacoes':[rel]}}))])["edges"][0]
            probe=cardinality_probe(e)
            values=[dict(zip(KEYS,x)) for x in db.execute(probe['sql'])]
            assert len(values)==2
            profile={x["LADO"].lower():{k:v for k,v in x.items() if k!="LADO"} for x in values}
            # Verifies aggregate PARES against the actual read-only join independently.
            want=db.execute(f"SELECT COUNT(*) FROM {src} X JOIN {dst} Y ON X.{left}=Y.{right}").fetchone()[0]
            assert profile["a"]["PARES"]==profile["b"]["PARES"]==want
            if good:assert want==10
            api(action='save',titulo=s+left+right,observado='2026-11-26',data={'plano':{'relacoes':[rel],'testes':[probe]},
                'evidencias':[{'id':probe['id'],'status':'recebido','cardinalidade':profile}]})
            train.append(dict(edge=e["id"],aprovado=good))
    return src,dst,train

def compare(tmp):
    path=Path(tmp)/"native.sqlite"
    def api(**kwargs):return operate(path,dict(cliente="sintético",ambiente="laboratório",**kwargs))
    reviews=[]
    for n in range(4):
        _,_,r=fixture(api,"treino"+str(n),n);reviews+=r
    out=[]
    for n in range(5):
        src,dst,r=fixture(api,"holdout"+str(n),n+4)
        correct=next(x["edge"] for x in r if x["aprovado"])
        graph=api(action="graph")
        opts={'from':src,'to':dst}
        before=api(action="graph",**opts)
        ranked=api(action="graph_rank",reviews=reviews,**opts)
        assert ranked["baseline"]==before["paths"] and ranked["candidato_usado"]
        assert ranked["treino"]==len(reviews)
        assert all(x["cobertura_completa"] for x in ranked["paths"])
        assert api(action="graph_rank",**opts)["abster"]
        # Labels for the target paths themselves are never used to fit.
        shadow=api(action="graph_rank",reviews=reviews+r,**opts)
        assert shadow==ranked
        assert graph==api(action="graph")
        heur=sorted(ranked["paths"],key=lambda x:-x["baseline_perfil"])[0]
        out.append(dict(schema="holdout"+str(n),baseline=before["paths"][0]["edges"][0]==correct,
                        aprender=ranked["paths"][0]["edges"][0]==correct,perfil=heur["edges"][0]==correct))
        assert not operate(path,dict(cliente="outro",ambiente="laboratório",action="graph_rank",**opts))["paths"]
    assert all(x["aprender"] for x in out)
    return dict(treino_esquemas=4,revisoes=len(reviews),holdout_esquemas=len(out),linhas=out,
                baseline_bfs=sum(x["baseline"] for x in out),baseline_perfil=sum(x["perfil"] for x in out),
                candidato=sum(x["aprender"] for x in out),grafo_inalterado=True,
                sql_somente_leitura=True,escopo="SQLite com esquemas sintéticos e API real; não valida dados atuais, filtros ou outros bancos")

class AprenderJoins(unittest.TestCase):
 def test_graph_rank_holdout(self):
  with tempfile.TemporaryDirectory() as tmp:
   r=compare(tmp)
   self.assertEqual(r["candidato"],r["baseline_perfil"])

if __name__=="__main__":
 with tempfile.TemporaryDirectory() as tmp:print(json.dumps(compare(tmp),indent=2,ensure_ascii=False))
