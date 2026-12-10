// Reconhecimento conservador de classificações CASE; contrato sobre valor projetado, não sobre existência física.
'use strict';
(function(G){
 const ident=s=>/^[A-Za-z_][\w$]*$/.test(s||'');
 const text=t=>t?.tipo==='texto'&&!t.aberto&&!t.v.includes('\\')?/^(?:N)?'((?:[^']|'')*)'$/i.exec(t.v)?.[1].replace(/''/g,"'"):undefined;
 function analisar(sql,rules=[]){
  const e=G.SQLEstrutura.analisar(sql),cmd=e.comandos[0],q=cmd?.consulta;
  if(e.comandos.length!==1||cmd.tipo!=='SELECT'||!q||q.invalida||q.uniao.length||e.tokens.some(t=>t.aberto))return {observacoes:[],ignoradas:[],limite:'Somente SELECT único, sem operação de conjuntos.'};
  const l=G.SQLLinhagem.analisar(e),obs=[],skip=[];
  for(let j=0;j<q.itens.length;j++){
   const i=q.itens[j];if(!i.temCase)continue;
   const t=e.sig.slice(i.ini,i.fimExpr),o=l.saidas[j],origin=o?.resultado?.origens||[];
   const fail=()=>skip.push({saida:i.nomeSaida,motivo:'CASE não suportado, origem ambígua ou nome de saída não único.'});
   if(!ident(i.alias)||q.itens.filter(x=>String(x.nomeSaida).toUpperCase()===i.alias.toUpperCase()).length!==1||q.itens.some(x=>x.estrela)||origin.length!==1||o.resultado.estado!=='calculada'||o.resultado.dependencias?.length!==1||!['direta','via_curinga'].includes(o.resultado.dependencias[0])){fail();continue;}
   // CASE WHEN [alias.]col IS [NOT] NULL THEN 'rótulo' ELSE 'rótulo' END
   let k=0;const take=s=>t[k++]?.up===s;
   if(!take('CASE')||!take('WHEN')||!ident(t[k]?.v)){fail();continue;}
   let ref=t[k++].v;if(t[k]?.v==='.'){k++;if(!ident(t[k]?.v)){fail();continue;}ref+='.'+t[k++].v;}
   if(!take('IS')){fail();continue;}const neg=t[k]?.up==='NOT';if(neg)k++;
   if(!take('NULL')||!take('THEN')){fail();continue;}
   const a=text(t[k++]);if(!take('ELSE')){fail();continue;}const b=text(t[k++]);if(a===undefined||b===undefined||!take('END')||k!==t.length){fail();continue;}
   const src=origin[0],nullable=q.fontes.some(f=>['LEFT','RIGHT','FULL','OUTER APPLY'].includes(f.tipoJuncao))||src.caminho.length>1;
   const v={tabela:src.tabela,coluna:src.coluna,saida:i.alias,referencia:ref,nulo:neg?b:a,nao_nulo:neg?a:b,caminho:src.caminho,origem_condicional:src.caminho.length>1,alerta:nullable?'NULL projetado pode resultar de ausência de correspondência ou da própria fonte; confirme a granularidade e o JOIN.':'NULL é o valor avaliado pela expressão; não demonstra ausência de evento.'};
   const matches=rules.filter(r=>r.tabela===v.tabela&&r.coluna===v.coluna&&r.saida===v.saida&&r.ativo!==false);
   v.regra=matches.length===1?matches[0]:null;v.estado=matches.length>1?'ambiguo':!v.regra?'observado':v.regra.nulo===v.nulo&&v.regra.nao_nulo===v.nao_nulo?'compativel':'divergente';
   obs.push(v);
  }
  return {observacoes:obs,ignoradas:skip,limite:'Classificação sintática de CASE binário IS [NOT] NULL com rótulos literais. Compatibilidade não prova a regra de negócio nem a equivalência das consultas.'};
 }
 G.SQLNegocio={analisar};
})(typeof window!=='undefined'?window:globalThis);
