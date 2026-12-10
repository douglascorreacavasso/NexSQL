// Benchmark versioned, deterministic and synthetic; no customer data or external calls.
'use strict';
(function(G){
 const SQL=`SELECT A.unidade, B.id, B.nome, C.status, CASE WHEN C.status IS NULL THEN 'NÃO ENVIADO' ELSE 'ENVIADO' END STATUS_ENVIO FROM historico A INNER JOIN pessoa B ON A.id=B.id LEFT JOIN (SELECT X.* FROM envio X WHERE X.ordem=(SELECT MAX(Y.ordem) FROM envio Y WHERE Y.id=X.id AND Y.data BETWEEN {d '2026-01-01'} AND {d '2026-11-23'})) C ON C.id=A.id WHERE 1=1 AND ({d '2026-01-01'} IS NULL OR {d '2026-11-23'} IS NULL OR C.id IS NULL OR C.data BETWEEN {d '2026-01-01'} AND {d '2026-11-23'}) AND (NULL IS NULL OR B.id=NULL) AND ('110' IS NULL OR A.unidade='110') ORDER BY A.unidade,B.nome`;
 const freqs=[1,1,3,2,1,1,2,3,2,2,3,2];
 const rows=freqs.flatMap((n,i)=>Array.from({length:n},()=>['110',String(i+1),'P'+(i+1),[1,4].includes(i)?'NULL':'0',[1,4].includes(i)?'NÃO ENVIADO':'ENVIADO']));
 const headers=['unidade','id','nome','status','STATUS_ENVIO'];
 const txt=[headers.join('\t'),...rows.map(r=>r.join('\t'))].join('\n');
 const q=w=>'SELECT A.id FROM pessoa A LEFT JOIN envio B ON A.id=B.id WHERE '+w;
 const mode='Duplicidades';
 const r=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 async function run(C=G){
  const checks=[];
  async function test(id,area,desc,expected,modules,fn){
   if(modules.some(m=>!C[m])){checks.push({id,area,desc,expected,state:'indisponivel',actual:'Módulo ausente: '+modules.filter(m=>!C[m]).join(', ')});return;}
   try{const actual=await fn();checks.push({id,area,desc,expected,state:r(actual,expected)?'passou':'falhou',actual});}
   catch(e){checks.push({id,area,desc,expected,state:'falhou',actual:String(e.message||e)});}
  }
  const T=()=>C.SQLTabela.Tabela.deMatriz(headers,rows), plan=()=>C.SQLInvestigacao.analisar(SQL,'id',mode), codes=s=>C.SQLPreventivo.analyze(s).risks.map(x=>x.code);
  await test('01','Dados','Contagem e chave candidata',[23,1],['SQLTabela','SQLInvestigar'],()=>[T().n,C.SQLInvestigar.chaveCandidata(T())]);
  await test('02','Dados','Duplicatas exatas: grupos e excedentes',[8,11],['SQLTabela','SQLInvestigar'],async()=>{const a=await C.SQLInvestigar.duplicadosExatos(T());return [a.grupos,a.linhasExtras];});
  await test('03','Dados','Duplicatas por chave: grupos, excedentes e maior grupo',[8,11,3],['SQLTabela','SQLInvestigar'],async()=>{const a=await C.SQLInvestigar.duplicadosPorChave(T(),[1]);return [a.grupos,a.linhasExtras,a.maiorGrupo];});
  await test('04','Dados','Perfil de status: nulos e zeros',[2,21],['SQLTabela','SQLInvestigar'],()=>{const a=C.SQLInvestigar.perfil(T(),3);return [a.nulos,a.zeros];});
  await test('05','Formatação','Padrão corporativo com vírgula à esquerda',true,['SQLFormatador'],()=>/^  SELECT A\.unidade\n       , B\.id/.test(C.SQLFormatador.formatar(SQL,{estilo:'alinhado'})));
  await test('06','Formatação','Idempotência do formatador',true,['SQLFormatador'],()=>{const f=s=>C.SQLFormatador.formatar(s,{estilo:'alinhado'});return f(f(SQL))===f(SQL);});
  await test('07','Estrutura','Ausência de falso alerta de alias/agregação no caso',[],['SQLRegras'],()=>C.SQLRegras.verificar(SQL,{dialeto:'sqlserver'}).achados.map(x=>x.regra).filter(x=>['agregada_no_where','apelido_desconhecido','ambigua'].includes(x)).sort());
  await test('08','Execução','Data ODBC no simulador',1,['SQLMotor'],()=>C.SQLMotor.rodar("SELECT A.id FROM a A WHERE A.dt BETWEEN {d '2026-01-01'} AND {d '2026-01-31'}",{tabelas:{a:{colunas:['id','dt'],linhas:[[1,'2026-01-05'],[2,'2026-02-01']]}}}).linhas.length);
  await test('09','Investigação','Cinco testes iniciais, incluindo empate MAX', [5,true],['SQLInvestigacao'],()=>{const p=plan();return [p.testes.length,p.testes.some(t=>t.id==='empate2')];});
  await test('10','Investigação','Aviso sobre NULL e regra funcional',true,['SQLInvestigacao'],()=>plan().avisos.some(x=>x.tipo==='negócio'));
  await test('11','Linhagem','Origem física por subconsulta e CASE',['envio','calculada',2],['SQLInvestigacao','SQLLinhagem'],()=>{const p=plan();return [p.linhagem.saidas[3].resultado.origens[0].tabela,p.linhagem.saidas[4].resultado.estado,p.relacoes.length];});
  await test('12','Linhagem','Não inferir relação por coluna calculada',0,['SQLLinhagem','SQLInvestigacao'],()=>C.SQLInvestigacao.analisar('SELECT a.id FROM a JOIN (SELECT b.id+1 AS id FROM b) c ON a.id=c.id','id').relacoes.length);
  await test('13','Comparação','Mesma quantidade, identidade alterada',[1,1],['SQLInvestigacao'],async()=>{const a=await C.SQLInvestigacao.comparar('id\tv\n1\ta\n2\tb','id\tv\n1\ta\n3\tb',['id']);return [a.adicionadas,a.removidas];});
  await test('14','Cardinalidade','2×3 pares e linhas sem par',[6,8,7,9,'N:N'],['SQLCardinalidade'],()=>{const a={TOTAL:4,NULAS:0,CHAVES:3,MAXIMO:2,LINHAS_CASADAS:2,CHAVES_CASADAS:1,MAX_CASADO:2,PARES:6},b={TOTAL:4,NULAS:0,CHAVES:2,MAXIMO:3,LINHAS_CASADAS:3,CHAVES_CASADAS:1,MAX_CASADO:3,PARES:6};const p=C.SQLCardinalidade.analyze(a,b);return [...Object.values(p.joins),p.casada];});
  await test('15','Temporal','Sobreposição e dois vínculos ativos',[1,1,2],['SQLTemporal'],()=>{const p=C.SQLTemporal.analyze([['1','2026-01-01','2026-01-15'],['1','2026-01-10','2026-01-25']],{tabela:'a',chaves:['id'],inicio:'dt',fim:'fim',data:'2026-01-12',limite:'inclusivo'});return [p.paresSobrepostos,p.gruposMultiAtivos,p.linhasAtivas];});
  await test('16','Planejamento','Erro de referência não bloqueia outros testes','empate2',['SQLPlanejador','SQLInvestigacao'],()=>C.SQLPlanejador.agenda(plan(),[{id:'final',status:'erro'}],{modo:mode}).next.id);
  await test('17','Planejamento','Dependência ausente impede execução',1,['SQLPlanejador'],()=>C.SQLPlanejador.agenda({testes:[{id:'x',titulo:'x',kind:'manual',depends:['ausente']}]},[]).blocked);
  await test('18','Autocrítica','Inconsistência de fotografia bloqueia validação',true,['SQLAutocritica','SQLInvestigacao'],async()=>{const p=plan(),s=await C.SQLInvestigacao.resumir(txt,'id');return C.SQLAutocritica.review(p,[{id:'final',status:'indício',linhas:7,excedentes:11}],s).blocked;});
  await test('19','Evolução','Filtro adicional preserva precedência OR',true,['SQLEvolucao'],()=>/WHERE \(A.id=1 OR A.id=2\) AND \(A.id > 1\)/.test(C.SQLEvolucao.propose('SELECT A.id FROM pessoa A WHERE A.id=1 OR A.id=2',{kind:'filtro',alias:'A',coluna:'id',operador:'>',tipo:'numero',valor:'1'}).candidato));
  await test('20','Prevenção','LEFT JOIN rejeita extensão nula',true,['SQLPreventivo'],()=>codes(q('B.id=1')).includes('left_rejeitado'));
  await test('21','Prevenção','OR IS NULL preserva possibilidade de linha sem par',false,['SQLPreventivo'],()=>codes(q('B.id=1 OR B.id IS NULL')).includes('left_rejeitado'));
  await test('22','Prevenção','Filtro opcional neutraliza comparação NULL',true,['SQLPreventivo'],()=>codes(q('NULL IS NULL OR B.id=NULL')).includes('where_constante'));
  await test('23','Prevenção','Não afirmar rejeição por função não interpretada',false,['SQLPreventivo'],()=>codes(q('COALESCE(B.id,1)=1')).includes('left_rejeitado'));
  await test('24','Segurança lógica','Não gerar JOIN sem evidência nem confirmação explícita',true,['SQLInvestigar'],()=>{try{return !C.SQLInvestigar.ligarTabelaNova('SELECT A.id FROM pessoa A',{tabela:'desconhecida',colunas:['valor']}).on;}catch(e){return true;}});
  await test('25','Investigação','Sem geração diagnóstica de escrita',0,['SQLInvestigacao'],()=>C.SQLInvestigacao.analisar('SELECT A.id INTO copia FROM pessoa A','id').testes.length);
  return {versao:'014.1',checks,totais:Object.fromEntries(['passou','falhou','indisponivel'].map(s=>[s,checks.filter(x=>x.state===s).length]))};
 }
 G.SQLAuditoria={run};
})(typeof window!=='undefined'?window:globalThis);
