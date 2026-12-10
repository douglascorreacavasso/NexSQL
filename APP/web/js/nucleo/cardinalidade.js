// Evidence parser: no raw keys persisted, exact nonnegative integer counts only.
'use strict';
(function(G){
 const fields=['TOTAL','NULAS','CHAVES','MAXIMO','LINHAS_CASADAS','CHAVES_CASADAS','MAX_CASADO','PARES'];
 const safe=n=>Number.isSafeInteger(n)&&n>=0;
 const require=(v,msg)=>{if(!v)throw Error(msg);};
 function classify(x,y){return x===0||y===0?'indeterminada':(x===1?'1':'N')+':'+(y===1?'1':'N');}
 function analyze(a,b){
  for(const x of [a,b]){
   require(fields.every(k=>safe(x[k])),'Contagens fora do intervalo inteiro seguro.');
   const {TOTAL:t,NULAS:n,CHAVES:k,MAXIMO:m,LINHAS_CASADAS:l,CHAVES_CASADAS:c,MAX_CASADO:q,PARES:p}=x, v=t-n;
   require(n<=t&&k<=v&&m<=v&&((v===0)===(k===0))&&((k===0)===(m===0))&&(!k||m<=v-k+1)&&BigInt(k)*BigInt(m)>=BigInt(v),'Perfil de chaves inconsistente.');
   require(l<=v&&c<=k&&c<=l&&q<=m&&q<=l&&((l===0)===(c===0))&&((c===0)===(q===0))&&(!c||q<=l-c+1)&&BigInt(c)*BigInt(q)>=BigInt(l)&&v-l>=k-c&&p>=l&&((l===0)===(p===0)),'Perfil de correspondência inconsistente.');
  }
  require(a.CHAVES_CASADAS===b.CHAVES_CASADAS&&a.PARES===b.PARES,'Lados A e B discordam; confira a exportação e a consistência da fotografia.');
  const p=a.PARES,ua=a.TOTAL-a.LINHAS_CASADAS,ub=b.TOTAL-b.LINHAS_CASADAS;
  require(BigInt(p)<=BigInt(a.LINHAS_CASADAS)*BigInt(b.MAX_CASADO)&&BigInt(p)<=BigInt(b.LINHAS_CASADAS)*BigInt(a.MAX_CASADO),'Quantidade de pares incompatível com a multiplicidade.');
  const joins={inner:p,left:p+ua,right:p+ub,full:p+ua+ub};require(Object.values(joins).every(safe),'Resultado estimado ultrapassa o intervalo seguro.');
  return {a,b,global:classify(a.MAXIMO,b.MAXIMO),casada:classify(a.MAX_CASADO,b.MAX_CASADO),joins,semParA:ua,semParB:ub,extrasA:p-a.LINHAS_CASADAS,extrasB:p-b.LINHAS_CASADAS};
 }
 async function evidencia(txt){
  const t=await G.SQLTabela.lerTexto(txt,{cabecalho:true}),names=t.nomes.map(n=>n.toUpperCase());
  require(!t.avisos.length&&t.n===2&&names.length===9&&new Set(names).size===9&&['LADO',...fields].every(k=>names.includes(k)),'Esperadas exatamente duas linhas A/B e os nove cabeçalhos do perfil.');
  const rows={};for(let i=0;i<t.n;i++){const row=t.linha(i),label=row[names.indexOf('LADO')].trim().toUpperCase();require(['A','B'].includes(label)&&!rows[label],'Lados A/B ausentes ou repetidos.');const x={};for(const f of fields){const v=row[names.indexOf(f)].trim();require(/^\d+(?:\.0+)?$/.test(v)&&safe(Number(v)),'Contagem inválida: '+f);x[f]=Number(v);}rows[label]=x;}
  return {status:'recebido',linhas:2,colunas:t.nomes,cardinalidade:analyze(rows.A,rows.B)};
 }
 G.SQLCardinalidade={analyze,evidencia};
})(typeof window!=='undefined'?window:globalThis);
