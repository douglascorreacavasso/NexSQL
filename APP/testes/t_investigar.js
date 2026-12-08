const C=require('./carregar.js');
(async()=>{
 // pedido x itens: cada pedido repete por item
 let txt='id_pedido\tcliente\tproduto\tqtd\tCOUNT(*)\n';
 for(let p=1;p<=2000;p++){const n=1+(p%3);for(let k=0;k<n;k++)txt+=`${p}\tCliente ${p%50}\tProd ${k}\t${k+1}\t1\n`;}
 txt+='5\tCliente 5\tProd 0\t1\t1\n';
 const tab=await C.SQLTabela.lerTexto(txt);
 console.log('linhas',tab.n,'cab',tab.temCabecalho);
 const sql="SELECT p.id AS id_pedido, c.nome AS cliente, pr.nome AS produto, i.qtd, COUNT(*) FROM pedidos p JOIN clientes c ON c.id = p.cliente_id JOIN itens_pedido i ON i.pedido_id = p.id JOIN produtos pr ON pr.id = i.produto_id";
 console.log(C.SQLInvestigar.conferirNomes(tab,sql).map(a=>a.msg));
 const ex=await C.SQLInvestigar.duplicadosExatos(tab); console.log('exatos',ex.grupos,ex.linhasExtras);
 const ch=C.SQLInvestigar.chaveCandidata(tab); const d=await C.SQLInvestigar.duplicadosPorChave(tab,[ch]);
 console.log('chave',tab.nomes[ch],d.grupos,d.linhasExtras,d.colunasQueMudam.map(c=>c.nome+':'+c.pct+'%'),'identicos',d.identicos);
 const r=C.SQLInvestigar.causaNoSelect(sql,d,tab);
 console.log(r.pistas); for(const c of r.correcoes){console.log('##',c.titulo);console.log(c.sql);}
 const n=C.SQLInvestigar.ligarTabelaNova("SELECT p.id, c.nome FROM pedidos p JOIN clientes c ON c.id = p.cliente_id WHERE p.status = 'ok' ORDER BY p.id",{tabela:'cidades',colunas:['nome','uf'],exemplo:'SELECT * FROM clientes cl JOIN cidades ci ON ci.id = cl.cidade_id'});
 console.log(n.sql); console.log(n.notas);
 // estresse 500k x 50
 const t0=Date.now(); let linhas=['c'+Array.from({length:50},(_,j)=>j).join('\tc')];
 for(let i=0;i<500000;i++){const l=[i];for(let j=1;j<50;j++)l.push((i*j)%97);linhas.push(l.join('\t'));}
 const big=linhas.join('\n'); linhas=null; console.log('texto MB',(big.length/1e6).toFixed(0));
 const tb=await C.SQLTabela.lerTexto(big); console.log('leu',tb.n,'x',tb.nomes.length,'em',Date.now()-t0,'ms');
 const t1=Date.now(); const e2=await C.SQLInvestigar.duplicadosExatos(tb); console.log('dup exatos',e2.grupos,'em',Date.now()-t1,'ms');
 const t2=Date.now(); for(let j=0;j<50;j++)C.SQLInvestigar.perfil(tb,j); console.log('perfis em',Date.now()-t2,'ms', 'mem MB',(process.memoryUsage().heapUsed/1e6).toFixed(0));
})().catch(e=>console.log('FALHA',e));
