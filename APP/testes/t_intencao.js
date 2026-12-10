'use strict';
const assert=require('node:assert/strict'),{SQLIntencao:I,SQLInvestigacao:Inv,SQLPlanejador:P}=require('./carregar');
const cases=[
 ['Duplicidades','Por que as pessoas aparecem repetidas?','Tem linhas a mais','Alguns funcionários aparecem mais de uma vez','Investigar duplicidades'],
 ['Registros ausentes','Quem não aparece?','Por que alguns registros sumiram?','Investigar registros ausentes','Pessoas sem correspondência'],
 ['Relacionamentos','Como ligar as tabelas?','Verificar cardinalidade','Descobrir a chave estrangeira','Como juntar essas tabelas'],
 ['Divergências','Comparar os dois resultados','Investigar divergências','Diferenças entre relatórios','Conferir antes e depois'],
 ['Valores nulos','Por que o campo está NULL?','Há campos vazios','Investigar valores nulos','Por que o campo está em branco'],
 ['Temporal','Investigar vigências','Qual o último registro?','Histórico das alterações','Existem sobreposições?'],
 ['Regra de negócio','Entender a regra de negócio','Qual o significado do status?','Por que alguns estão não enviados?','Conferir classificação'],
 ['Performance','A consulta está lenta','Investigar o plano de execução','Melhorar desempenho','Está dando timeout'],
 ['Engenharia reversa','Descobrir tabelas','Importar metadados','Reconstruir o esquema do banco','Obter DDL'],
 ['Rastreabilidade','De onde vem esse valor?','Rastrear a coluna','Consultar linhagem','Qual a origem da coluna?'],
 ['Evolução de SELECT','Adicionar uma coluna','Acrescentar um JOIN','Incluir filtros','Alterar o SELECT']
];let count=0;
for(const [mode,...texts] of cases)for(const text of texts){for(const t of [text,text.toUpperCase(),text.normalize('NFD').replace(/[\u0300-\u036f]/g,'')]){const r=I.interpretar(t);assert.equal(r.status,'sugestao',t);assert.equal(r.modo,mode,t);count++;}}
for(const t of ['Comparar resultados e investigar vigências','Adicionar uma coluna e investigar duplicidades','Identificar registros ausentes e nulos']){const r=I.interpretar(t);assert.equal(r.status,'multiplo');assert.equal(r.modo,null);assert.ok(r.candidatos.length>=2);count++;}
for(const t of ['Não quero duplicidades, quero registros ausentes','Não preciso investigar performance, quero verificar registros ausentes','Não desejo analisar vigências; descobrir registros ausentes']){assert.equal(I.interpretar(t).modo,'Registros ausentes',t);count++;}
for(const t of ['Apagar registros duplicados','DELETE FROM tabela','DROP TABLE pessoa','Atualizar os dados no banco']){assert.equal(I.interpretar(t).status,'revisao',t);count++;}
for(const [t,s] of [['','vazio'],['Me ajude','indeterminado'],['a'.repeat(12001),'limite'],['Não quero duplicidades','indeterminado']]){assert.equal(I.interpretar(t).status,s);count++;}
const sql="SELECT A.ID, B.STATUS FROM PESSOA A LEFT JOIN ENVIO B ON A.ID=B.ID";
const mode=I.interpretar('Quem não aparece?').modo, plan=Inv.analisar(sql,'ID',mode);assert.ok(plan.testes.some(t=>t.id.startsWith('ausente')));assert.equal(P.agenda(plan,[],{modo:mode}).next.grupo,'ausencia');count++;
console.log(`${count} verificações de intenção, ambiguidade, exclusão, segurança e integração aprovadas.`);
