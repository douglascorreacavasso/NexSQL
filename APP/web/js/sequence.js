(()=>{"use strict";
const el=id=>document.getElementById(id),fmt=x=>JSON.stringify(x,null,2),safe=(id,text)=>{el(id).textContent=String(text??"")};
let current=null,token=null,busy=false;
const roles={};for(const role of ["report","daily","review"]){const cols=["item_key","period_key"];if(role==="review")cols.push("status_key");roles[role]={table:"syn_"+role,columns:cols,period:"period_key",key:"item_key",typed_text:cols.slice()};if(role==="review")roles[role].status="status_key"}
el("manifest").value=fmt({scope:{client:"fixture",environment:"lab",snapshot:"synth-1"},dialect:"sqlite",namespace:"main",collation:"BINARY",tables:roles,target_period:"B",reference_period:"A",approval_value:"OK",rule:null});
function buttons(){for(const k of ["start","open"])el(k).disabled=busy;for(const k of ["accept","copySql","copyParams"])el(k).disabled=busy||!current?.next_query}
async function api(body){
 if(!token){const rt=await fetch("/api/token",{cache:"no-store"});if(!rt.ok)throw Error("Sessão local indisponível");token=(await rt.json()).token}
 const r=await fetch("/api/investigation/sequence",{method:"POST",headers:{"Content-Type":"application/json","X-SQLP-Token":token},body:JSON.stringify(body),cache:"no-store"});
 const v=await r.json();if(!r.ok)throw Error(v.error||"Operação recusada");return v;
}
function render(v){
 current=v;const s=v.state.manifest.scope;
 el("resume").value=fmt({scope:s,id:v.id,rev:v.rev});
 safe("status","Caso "+v.id+" · revisão "+v.rev+" · "+s.client+"/"+s.environment+"/"+s.snapshot+" · "+(v.stop?"encerrado para revisão":"aguardando evidência"));
 safe("sql",v.next_query?.sql||"Nenhuma consulta adicional. Revise as evidências e os limites abaixo.");
 safe("params",v.next_query?fmt(v.next_query.params):"");
 el("result").value=v.next_query?fmt(v.next_query.expected_metrics.map(metric=>({metric,total:null}))):"";
 safe("facts",v.report.facts.length?fmt(v.report.facts):"Ainda sem fatos recebidos.");
 safe("hypotheses",fmt(v.report.hypotheses));safe("diagnosis",fmt({estado:v.report.state,confianca:v.report.confidence,pendencias:v.report.next_evidence_needed,causalidade_comprovada:v.report.causality_proven,autenticacao:v.report.source_authentication}));safe("checkpoint",v.checkpoint_sha256);buttons();
}
async function action(fn){if(busy)return;busy=true;buttons();safe("error","");try{render(await fn())}catch(e){safe("error",e.message||"Operação recusada")}finally{busy=false;buttons()}}
el("start").addEventListener("click",()=>action(()=>{const m=JSON.parse(el("manifest").value);return api({action:"case_start",scope:m.scope,manifest:m,observed:el("observed").value})}));
el("open").addEventListener("click",()=>action(()=>{const c=JSON.parse(el("resume").value);return api({...c,action:"case_view"})}));
el("accept").addEventListener("click",()=>action(()=>{if(!current?.next_query)throw Error("Sem consulta pendente");const rows=JSON.parse(el("result").value);if(!Array.isArray(rows)||rows.some(x=>!x||!Number.isSafeInteger(x.total)||x.total<0))throw Error("Informe contagens inteiras válidas; sem totais arredondados.");return api({action:"case_accept",scope:current.state.manifest.scope,id:current.id,rev:current.rev,packet:current.next_query,result:{query_sha256:current.next_query.query_sha256,scope:current.state.manifest.scope,rows}})}));
for(const [id,target] of [["copySql","sql"],["copyParams","params"]])el(id).addEventListener("click",async()=>{try{await navigator.clipboard.writeText(el(target).textContent)}catch(e){safe("error","Copie o texto manualmente.")}});
buttons();
})();
