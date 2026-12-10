'use strict';
(function(G){
 function run(){const checks=[];function test(area,desc,expected,fn){let actual,state;try{actual=fn();state=JSON.stringify(actual)===JSON.stringify(expected)?'passou':'falhou';}catch(e){actual='erro: '+e.message;state='falhou';}checks.push({id:'T'+String(checks.length+1).padStart(3,'0'),area,desc,expected,actual,state});}
 const convert=(q,a,b)=>G.SQLDialetos.convert(q,a,b).status;
 for(const [q,a,b] of [
 ['SELECT 0xFF FROM T','mysql','postgres'],['SELECT 0x10 FROM T','sqlite','sqlserver'],['SELECT 1_000 FROM T','postgres','sqlserver'],['SELECT 1.2.3 FROM T','sqlite','postgres'],['SELECT A FROM T WHERE A == 1','sqlite','sqlserver'],['SELECT A FROM T WHERE A IS 1','sqlite','sqlserver'],['SELECT A FROM T WHERE A IS NOT 1','sqlite','postgres'],['SELECT A FROM T WHERE A GLOB \'a*\'','sqlite','postgres'],['SELECT A FROM T WHERE A MATCH \'abc\'','sqlite','sqlserver'],['SELECT A FROM T WHERE A IS DISTINCT FROM B','postgres','mysql'],['SELECT A FROM T WHERE A IS TRUE','postgres','sqlserver'],['SELECT A FROM T WHERE A = 1 /* x */','sqlite','mysql'],['SELECT A FROM T ORDER BY A LIMIT -1','sqlite','mysql'],['SELECT A FROM T WHERE A = $1','postgres','mysql'],['SELECT DATE_TRUNC(\'day\', A) FROM T','postgres','mysql']])test('dialeto',q+' ('+a+' → '+b+')','blocked',()=>convert(q,a,b));
 for(const [q,a,b] of [['SELECT A FROM T WHERE A IS NULL','sqlite','postgres'],['SELECT A FROM T WHERE A IS NOT NULL','postgres','mysql'],['SELECT 1.25 FROM T','mysql','sqlite'],['SELECT A FROM T WHERE A != 3','sqlite','postgres'],['SELECT COUNT(*) FROM T WHERE A BETWEEN -3 AND 9','mysql','sqlite']])test('dialeto',q+' ('+a+' → '+b+')','review',()=>convert(q,a,b));
 const make=(type,v)=>JSON.stringify({columns:[{name:'X',type}],rows:[[v]]});
 for(const [type,v] of [['date','2026-02-29'],['date','2024-04-31'],['date','0000-01-01'],['date','2026-13-01'],['timestamp','2024-02-30T12:00:00'],['timestamp','2024-02-29T24:00:00'],['timestamp','2024-02-29T12:60:00'],['timestamp','2024-02-29T12:00:60'],['timestamp','2024-02-29T12:00:00+99:00']])test('equivalência','Valor inválido: '+v,'rejeitado',()=>{try{G.SQLEquivalencia.parse(make(type,v),'json','');return 'aceito';}catch(e){return 'rejeitado';}});
 for(const [type,v] of [['date','2024-02-29'],['date','2000-02-29'],['timestamp','2024-02-29T23:59:59.123456-03:00'],['timestamp','2024-02-29 00:00:00Z']])test('equivalência','Valor válido: '+v,'sample-match',()=>G.SQLEquivalencia.compare(make(type,v),make(type,v),{complete:true,sameSnapshot:true}).status);
 const pred=q=>G.SQLTraducaoPT.explain('SELECT T.A FROM T WHERE '+q).scopes[0].filtros[0];
 for(const [q,kind] of [['T.A NOT BETWEEN 0 AND 1 OR T.A IS NULL','OR'],['NOT (T.A IS NULL AND T.B IS NULL)','NOT'],['T.A IN (1,2,3)','literal'],['T.A = 1 OR T.B BETWEEN 2 AND 4 AND T.C IS NULL','OR'],['T.A = NULL','atom'],['T.A IS NOT NULL','atom']])test('explicação',q,kind,()=>pred(q).kind);
 test('explicação','NULL não é igualdade verdadeira',true,()=>pred('T.A = NULL').frase.includes('UNKNOWN'));
 test('explicação','BETWEEN com OR preserva condição interna', 'AND',()=>pred('T.A = 1 OR T.B BETWEEN 2 AND 4 AND T.C IS NULL').children[1].kind);
 const a=JSON.stringify({columns:[{name:'A',type:'text'},{name:'B',type:'integer'}],rows:[['x','1'],['y','2']]});
 const b=JSON.stringify({columns:[{name:'A',type:'text'},{name:'B',type:'integer'}],rows:[['x','2'],['y','1']]});
 test('equivalência','Mesmas distribuições, pares diferentes','different',()=>G.SQLEquivalencia.compare(a,b,{complete:true,sameSnapshot:true}).status);
 test('equivalência','Fotografia não confirmada','inconclusive',()=>G.SQLEquivalencia.compare(a,a,{complete:true}).status);
 test('equivalência','Duplicata a mais','different',()=>G.SQLEquivalencia.compare(a,JSON.stringify({columns:JSON.parse(a).columns,rows:[...JSON.parse(a).rows,['x','1']]}),{complete:true,sameSnapshot:true}).status);
 return {version:'033',checks,totais:{passou:checks.filter(x=>x.state==='passou').length,falhou:checks.filter(x=>x.state==='falhou').length}};
 }
 G.SQLAuditoria033={run};
})(typeof window!=='undefined'?window:globalThis);
