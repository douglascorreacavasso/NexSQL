const assert=require('assert');const C=require('./carregar');const fs=require('fs'),path=require('path');
(async()=>{
 const t=await C.SQLTabela.lerTexto('id;texto\r\n1;"linha 1\nlinha 2"\r\n2;"ele disse ""oi"""\r\n3;extra;campo',{separador:';',cabecalho:true});
 assert.equal(t.n,3);assert.equal(t.linha(0)[1],'linha 1\nlinha 2');assert.equal(t.linha(1)[1],'ele disse "oi"');assert.equal(t.linha(2)[2],'campo');assert(t.avisos.length);
 await assert.rejects(()=>C.SQLTabela.lerTexto('id;texto\n1;"aberto',{separador:';',cabecalho:true}));
 const r=(a)=>({colunas:['x','y'],linhas:[a]});assert(!C.SQLMotor.iguais(r(['a|b','c']),r(['a','b|c']),false).ok);assert(!C.SQLMotor.iguais(r(['001','A']),r(['1','a']),false).ok);assert(C.SQLMotor.iguais(r([1,'a']),r([1,'a']),false).ok);
 const buf=fs.readFileSync(path.join(__dirname,'dados','planilha_teste.xlsx'));const abas=await C.SQLXlsx.ler(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));assert(abas.length);assert(abas[0].linhas.length>0);
 const s=C.SQLEsquema.ler('CREATE TABLE clientes(id INT PRIMARY KEY); CREATE TABLE pedidos(id INT PRIMARY KEY);');assert.equal(C.SQLDescrever.montar('clientes e pedidos',s,'mysql').sql,null);
 console.log('Novos testes JS: CSV multilinha/aspas/campos extras, comparador exato, XLSX real, recusa JOIN sem relação — OK');
})().catch(e=>{console.error(e);process.exitCode=1;});
