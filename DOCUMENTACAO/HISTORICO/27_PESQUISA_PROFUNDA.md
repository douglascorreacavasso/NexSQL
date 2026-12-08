# 27 – SQL, MySQL e JSON (criar, analisar e corrigir): pesquisa profunda

Pesquisa feita em 30/11/2026. As páginas citadas foram abertas nessa data. Nada foi baixado, clonado ou executado; nada foi gravado no E:, nos programas ou no cérebro.

## 1. O que é o item e em que pé está

O item 27 ("Criar, analisar e corrigir SQL | MySQL | JSON + perspectiva") é uma bancada para trabalhar com bancos de dados: perguntar em português e receber a consulta montada, ler o plano de execução, explicar uma consulta linha a linha, corrigir (separando erro de forma e erro de sentido), comparar duas consultas, investigar um valor no banco todo, converter JSON em tabela e Excel e fazer alterações com prévia, backup e desfazer. Os três modos de criação (documento `C:\Users\Douglas\Downloads\PESQUISA_PROFUNDA_DOMINGO\_FONTE\fonte_27_SQL.txt`): clone por imagem (print de tabela ou esquema → banco igual), réplica (ler um banco existente e explicar/reproduzir) e do zero (perguntas em português → consultas na hora).

O que existe no disco:

- `E:\PROJETOS NERAEL\27 - SQL MySQL JSON\ESTADO.md`: não começado; só desenho de 16/11. Não há pasta PROGRAMA.

- `TELAS_V2` tem 18 telas (início, conexões, diagnóstico do site, esquema, perguntar, consulta, plano, explicar, corrigir, comparar, investigar, JSON ↔ tabela ↔ Excel, modo alterar, backups, exportar, grafo, configurações, ajuda), `NAVEGACAO.md` e `PESQUISA.md` (24 fontes).

- Arquitetura V2 já decidida: PyMySQL (MIT) para MySQL/MariaDB, sqlite3 para arquivos e DuckDB para SQL direto sobre JSON e Excel; o conector da Oracle (GPL-2.0) fica de fora; senhas no Cofre do Windows (keyring); proteção de leitura vinda do próprio banco (usuário só leitura conferido por SHOW GRANTS); LIMIT e MAX_EXECUTION_TIME em toda consulta; EXPLAIN antes de rodar; sqlglot para analisar e SQLFluff para estilo; escrita só no "Modo alterar" com backup só das linhas afetadas; JSON lido aos pedaços (ijson) com reparo só da escrita.

- Honestidade do próprio desenho: a "pergunta livre fora dos 23 padrões não é atendida" (sem modelo de linguagem, o limite é esse); a bateria de 86 perguntas aprovadas e a lista de "38 truques" ainda precisam ser escritas; os números das telas são exemplos.

- `E:\PROJETOS NERAEL\27 - SQL MySQL JSON\MATERIAL_BASE\INDICE.md` lista links antigos (sqlglot, SQLFluff, json-repair, keyring, schema-voyager, db-schema-visualizer, SQLens, etc.), sem conferência de licença.

## 2. Como funciona por dentro e o que precisa resolver

1. **Analisar SQL sem executar.** É preciso um analisador sintático (parser) que gere uma árvore da consulta, aceite o dialeto do MySQL, saiba qualificar colunas e reescrever. Isso permite explicar, achar erros de forma, converter dialeto e checar se uma consulta é só leitura antes de rodar.

2. **Linter e boas práticas.** Regras de estilo (maiúsculas, vírgulas, apelidos) e anti-padrões (SELECT *, falta de índice, junção que multiplica linhas antes de SUM).

3. **Plano de execução e custo.** EXPLAIN do MySQL (e EXPLAIN ANALYZE, que executa a consulta, por isso no banco real só EXPLAIN simples) desenhado como árvore, com varredura completa em vermelho e sugestão de índice.

4. **Texto → SQL.** Entender "quanto vendemos por mês em 2025" e produzir SELECT correto. Duas famílias: padrões fixos (o desenho do doug, 23 padrões, garantia de previsibilidade) e modelos de linguagem (Vanna, Defog sqlcoder), que acertam bem em benchmarks acadêmicos, mas erram em esquemas reais (veja 3.5).

5. **JSON.** Ler arquivos grandes, inferir tipos, tornar aninhados em tabelas, validar contra um JSON Schema, reparar JSON quebrado só na escrita.

6. **Visualização de esquema (ERD).** Desenhar tabelas, chaves e relações a partir de um banco real ou de um DDL.

7. **Segurança e alteração.** Permissão mínima, prévia, backup verificado, nome do banco digitado antes de alterar o banco real, LGPD em colunas pessoais.

## 3. Quem já fez algo parecido

### 3.1 Análise e correção de SQL

O **sqlglot** (MIT; 9,8 mil estrelas) é um analisador, transpilador, otimizador e "motor" de SQL em Python puro, sem dependências. A página diz que reconhece mais de 30 dialetos (33 embutidos), com MySQL entre os oficiais, e que existe uma versão opcional compilada (`sqlglot[c]`) de 3 a 5 vezes mais rápida. Formata SQL, traduz entre dialetos, qualifica colunas e otimiza; o executor interno roda consultas sobre dicionários Python e a própria página diz que é para teste unitário, não para velocidade. A página registra que agora só os mantenedores enviam pull requests. É a escolha natural já feita pelo desenho do doug.

O **SQLFluff** (MIT; 10 mil estrelas) é linter e corretor automático (`lint` e `fix`), com cerca de 30 dialetos, incluindo MySQL, templates Jinja e uma versão por mês. O **SQLCheck** (Apache-2.0; 2,5 mil estrelas) detecta 29 anti-padrões (7 de projeto lógico, 5 de projeto físico, 16 de consulta e 1 de aplicação); a página não mostra datas e a última versão citada é a 1.3: provável projeto parado, bom como lista de regras. O **Squawk** (Apache-2.0 ou MIT; 1,3 mil estrelas) é linter de migrações do PostgreSQL; não menciona MySQL, então é só inspiração para "regras de migração arriscada" (por exemplo, operações que bloqueiam escrita). O **libpg_query** (BSD-3-Clause; 1,5 mil estrelas) expõe o analisador real do PostgreSQL como biblioteca C, com ligações em Python (pglast), Ruby, Go, Rust e Node; é só PostgreSQL, então não serve ao MySQL, mas é a prova de que usar o parser real do banco é o jeito mais fiel (para o MySQL não há equivalente tão limpo; o sqlglot cobre).

### 3.2 Clientes, editores e IDEs de banco

O **DBeaver Community** (Apache-2.0; 52,6 mil estrelas) é a ferramenta universal: mais de 350 drivers (JDBC/ODBC), editor SQL, diagramas ER, planos de execução, e a edição paga (PRO) acrescenta NoSQL, arquivos (CSV, JSON, Parquet, XLSX), banco federado e provedores de IA extras; vem com OpenJDK 25 empacotado. O **Beekeeper Studio** (código da edição Community em GPLv3, com funções pagas no mesmo repositório sob licença comercial de código-fonte disponível; 23,9 mil estrelas; Electron e Vue) tem editor com autocompletar, abas, histórico de consultas, visão de JSON e o README o apresenta como multiplataforma e sem exigir cadastro; PostgreSQL, MySQL e SQLite têm suporte completo na Community. O **DbGate** (GPL-3.0; 7,4 mil estrelas) cobre SQL e NoSQL, desktop (Windows) e web, com diagrama ER, gráficos e visão JSON. O **SQLiteStudio** (repositório `pawelsalawa/sqlitestudio`; a página não nomeia a licença e menciona uma mudança de nome do projeto; 6,8 mil estrelas) é um gerenciador específico de SQLite, em C++ e Qt, com pasta de plugins e instalador para Windows. O **MySQL Workbench** (a página do GitHub não nomeia a licença; 1 mil estrelas) está **em fim de vida**: o repositório diz que é a versão 8, descontinuada, e aponta para o substituto baseado em mysql-shell-plugins. O **Datasette** (Apache-2.0; 11,7 mil estrelas) publica um banco SQLite como site interativo com API JSON e pede Python 3.11 ou superior.

### 3.3 Visualização de esquema e ERD

O **ChartDB** (AGPL-3.0; 23,2 mil estrelas; beta público) é um editor de diagrama de banco em navegador: roda uma consulta no banco, cola o resultado em JSON e o diagrama aparece; suporta PostgreSQL, MySQL, SQL Server, MariaDB, SQLite, CockroachDB e ClickHouse; a geração de DDL com IA precisa de chave externa (não usar). O **DrawDB** (AGPL-3.0; 40,5 mil estrelas) é editor de diagrama que exporta e importa scripts SQL, gera migrações, roda local e não exige conta. O **Azimutt** (MIT; 2,2 mil estrelas) é ferramenta de exploração de bancos com foco em ERD para esquemas grandes e bagunçados. O **SchemaSpy** (LGPL-3.0 e GPL-3.0; 3,7 mil estrelas) é uma ferramenta Java sem interface gráfica que gera um relatório HTML com diagramas ER a partir de uma conexão JDBC, lendo só metadados; a página não cita MySQL, só afirma suporte a "mais de uma dúzia" de bancos. O **DBML** (Apache-2.0; 3,7 mil estrelas) é uma linguagem textual simples para descrever bancos, com pacotes npm.

Os repositórios `BOCOVO/db-schema-visualizer`, `mainej/schema-voyager`, `inukshuk/sqleton` e outros do material antigo não foram abertos nesta rodada.

### 3.4 JSON: validar, ver, consultar

O **JSON Schema** (padrão): o site `https://json-schema.org/` descreve o vocabulário para descrever estrutura e validade de dados e aponta um ecossistema de validadores; não consegui ler a versão da especificação nem a licença nesse site. O **Ajv** (MIT; 14,9 mil estrelas) valida em Node e navegador, com drafts 04, 06, 07, 2019-09 e 2020-12. O pacote Python **jsonschema** (MIT; 5 mil estrelas) tem suporte completo ao Draft 2020-12 e anteriores. O **jq** (MIT; 36,5 mil estrelas) é o processador de JSON por linha de comando; a página não menciona Windows. O **jless** (MIT; 5,5 mil estrelas, Rust) é visualizador de terminal, e a página diz que **Windows ainda não é suportado**. O **fx** (MIT; 20,7 mil estrelas, Go) é visualizador e processador de terminal, com código específico para Windows no repositório. O **JSON Crack** (Apache-2.0, mas o README manda ler o LICENSE.md ao distribuir; 44,6 mil estrelas) transforma JSON, YAML, XML e CSV em grafos interativos, com conversão de formatos, validação, geração de código (TypeScript, Go, Kotlin, Rust, JSON Schema) e consultas jq e JSON path, tudo local. O **jsoneditor** de Jos de Jong (Apache-2.0; 12,3 mil estrelas) edita e valida JSON em modos de árvore, código e texto, e o README indica um sucessor (svelte-jsoneditor). O **DuckDB** (MIT; 43,5 mil estrelas) é um banco analítico embutido que lê e grava JSON, CSV e Excel e tem cliente Python: já escolhido no desenho.

### 3.5 Texto para SQL (modelos e benchmarks)

O **Vanna** (MIT; 23,8 mil estrelas) era a biblioteca mais conhecida de texto para SQL com agentes; a página mostra que **o repositório foi arquivado em 29/03/2026**, é somente leitura, e que a versão 2 passou a uma arquitetura baseada em agente. Como base nova, não usar. O **sqlcoder** da Defog (código Apache-2.0; pesos do modelo CC BY-SA 4.0; 4 mil estrelas; modelos de 7B, 34B e 70B e depois 8B) afirma superar o GPT-4 num benchmark próprio (autoavaliado pela empresa); a página avisa que os pesos modificados devem ser abertos sob a mesma licença. Pela regra do doug (nenhum modelo externo é peça do programa), é só referência.

Os benchmarks mostram o limite honesto do desenho do doug. O **BIRD** (dados em CC BY-SA 4.0, mudança de abril de 2024) tem cerca de 12,7 mil pares pergunta-SQL em 95 bancos grandes (33,4 GB) de mais de 37 áreas, com "evidência" de conhecimento externo, e mede acurácia de execução; o placar mostra 83,40 de topo no teste, contra 92,96 de pessoas (engenheiros de dados e alunos de banco). O **Spider 1.0** (CC BY-SA 4.0) tem 10.181 perguntas, 5.693 consultas únicas e 200 bancos em 138 áreas; desde fevereiro de 2024 não aceita novas submissões e o topo está perto do teto (91,2 de execução). O **Spider 2.0** (ICLR 2025, XLANG Lab) usa tarefas de empresa, com esquemas grandes e fluxos de várias consultas, e o placar atual lista 96,70 no Spider 2.0-Snow, 65,6 no DBT e 76,23 no Lite (a licença dos dados não foi informada). Nota: o desenho do doug cita "~21% no Spider 2.0" para modelos grandes (fonte de novembro de 2024); o placar da página hoje é muito maior com agentes. A frase do documento está desatualizada.

## 4. O que reaproveitar e como adaptar ao estilo do doug

1. **Análise: sqlglot como biblioteca** (MIT), já escolhida. Garantir que o desenho use o dialeto `mysql` e fixar a versão. O executor interno do sqlglot serve só como teste, não para consultas reais.

2. **Estilo e correção de forma: SQLFluff como biblioteca ou processo** (MIT). O desenho já tem. Rodar com dialeto `mysql` e regras escolhidas; separar "forma" (aplicar direto) de "sentido" (só com ok), como a tela 9 pede.

3. **Anti-padrões: usar a lista do SQLCheck como inspiração** (Apache-2.0, 29 regras) e implementar as que fizerem sentido sobre a árvore do sqlglot. Squawk dá ideias de "migração perigosa" para o Modo alterar.

4. **Conexão: manter PyMySQL (MIT) e DuckDB (MIT)**; manter o conector oficial da Oracle de fora, como o desenho já faz.

5. **JSON: jsonschema (Python, MIT) para validação** e ijson para leitura em pedaços; o desenho já separa leitura e reparo. JSON Crack como **referência de interface** ("ver o JSON como grafo") e talvez como visor embutido, se a licença do LICENSE.md permitir (ler antes). Ajv só se algum trecho rodar em Node.

6. **ERD: Azimutt (MIT) e DBML (Apache-2.0) como referência de modelo de dados e de linguagem de esquema**; ChartDB e DrawDB como referência de interface, sem embutir (AGPL). O desenho de esquema do doug pode exportar para DBML, que é texto simples e abre em várias ferramentas.

7. **Bancada de comparação e de teste:** usar o BIRD e o Spider 1.0 (CC BY-SA 4.0) apenas para **testes** e relatórios; o dado herdaria a licença share-alike se for redistribuído. O gabarito de "86 perguntas aprovadas" continua sendo do doug.

8. **Texto → SQL:** a decisão de ficar com padrões fixos é coerente com a regra de não usar modelo externo. Vanna (arquivado) e sqlcoder (CC BY-SA) são só referência de como organizar "esquema + exemplos" no pedido. O grafo do Nerael aprende padrões, e a prova é o resultado correto, não só SQL válido ("rodou ≠ respondeu certo").

9. **Interface:** a mistura Beekeeper (limpeza visual, abas, histórico) + DBeaver (plano e ERD) + JSON Crack (grafo) é a referência. A faixa de conexão colorida (verde teste, vermelho listrado banco real) do desenho é uma boa ideia própria; nenhum dos clientes abertos faz isso de forma destacada, o que a torna diferencial.

Todos os componentes acima são infraestrutura de terceiros: registrar como `claude_infraestrutura`; o grafo `sqljson.gep.sqlite` guarda só regras de consulta aprovadas, não dados do banco.

## 5. O que NÃO copiar

- Código AGPL (ChartDB, DrawDB) e GPL (DbGate, Beekeeper Community) dentro do programa se ele for distribuído.

- Nome, ícones e telas do DBeaver, Beekeeper Studio, MySQL Workbench e SQLiteStudio.

- O conector MySQL da Oracle (GPL-2.0), pela decisão já tomada.

- Pesos de modelos de texto para SQL (sqlcoder, CC BY-SA 4.0 com share-alike) e qualquer modelo baixado, pela regra do doug.

- Dados dos benchmarks BIRD e Spider (CC BY-SA 4.0) dentro do produto sem aviso e compatibilidade de licença.

- Dados reais de clientes em exemplos, logs ou exportações (o desenho já limita o histórico a "forma da consulta").

## 6. Modelos 3D/CAD/malhas prontos

Não se aplica ao núcleo do item: bancos e JSON não têm geometria. O que procurei: modelos de ícones 3D ou esquemas físicos em GrabCAD, Printables e Thingiverse não foram abertos nesta rodada (os dois primeiros devolveram 403 para leitura automática e a cota de busca acabou). A única ligação concebível é a "perspectiva" do título do item: visões do mesmo dado (tabela, grafo, Excel). Na ligação com o motor 3D do doug (SCAN3D, S3D), um banco de objetos 3D com metadados poderia usar o SQLite como catálogo, mas isso é decisão do doug, não pesquisa de mercado.

## 7. Bancada e interface de referência

| Referência | O que ensina | Licença | Adaptação ao estilo do doug |

|---|---|---|---|

| DBeaver | Navegador de bancos à esquerda, editor SQL, resultados em grade, plano de execução e ERD em abas; "tudo num lugar". | Apache-2.0 | O modelo mental de abas por tarefa (Consulta, Plano, ERD). |

| Beekeeper Studio | Interface limpa, abas, histórico de consultas, visão JSON, tema escuro. | GPL-3.0 (Community) | Referência de limpeza visual. |

| DbGate | Abas por objeto, ER, visão JSON, gráficos HTML. | GPL-3.0 | Referência de abas por objeto. |

| ChartDB | Diagrama a partir de uma consulta de metadados colada. | AGPL-3.0 | A ideia "uma consulta e o desenho aparece" para a tela Esquema. |

| DrawDB | Editor de diagrama que gera SQL, sem conta. | AGPL-3.0 | Ideia de editar o esquema desenhando. |

| Azimutt | Exploração de esquemas grandes: foco em uma tabela e vizinhas. | MIT | Tela Esquema com "mostrar só o entorno desta tabela". |

| JSON Crack | JSON como grafo interativo; conversão e geração de código. | Apache-2.0 (confirmar LICENSE.md) | Tela JSON ↔ Tabela. |

| jsoneditor | Árvore, código e texto sobre o mesmo JSON. | Apache-2.0 | Visões alternativas do mesmo dado ("perspectiva"). |

| Datasette | Banco como site, com filtros por clique e API JSON. | Apache-2.0 | Exportar visão pública, se um dia fizer sentido. |

| React Flow (xyflow) | Biblioteca de nós, minimapa. | MIT | Árvore do plano de execução como nós. |

| vis-timeline | Linha do tempo de eventos. | Apache-2.0 ou MIT | Histórico de alterações e backups no tempo. |

Para o conforto visual do doug: tons de "papel de planta" suaves, letra de máquina legível e as faixas de modo (TESTE, BANCO REAL, MODO ALTERAR) em cores sem brilho excessivo. Nada de vermelho neon: a faixa de risco pode ser vermelho dessaturado listrado.

## 8. Tabela de achados

Todas abertas em 30/11/2026. Datas de último commit não aparecem nas páginas do GitHub.

| Nome | O que é | Link | Licença | O que dá para reaproveitar | Observação / risco |

|---|---|---|---|---|---|

| sqlglot | Parser, transpilador, otimizador | https://github.com/tobymao/sqlglot | MIT | Biblioteca de análise | Só mantenedores aceitam PR |

| SQLFluff | Linter e corretor de SQL | https://github.com/sqlfluff/sqlfluff | MIT | Biblioteca de estilo | Suporte a dialetos pode ser incompleto |

| SQLCheck | Anti-padrões de SQL | https://github.com/jarulraj/sqlcheck | Apache-2.0 | Lista de 29 regras | Provável abandono |

| Squawk | Linter de migrações PostgreSQL | https://github.com/sbdchd/squawk | Apache-2.0 ou MIT | Ideias de regras | Só PostgreSQL |

| libpg_query | Parser do PostgreSQL | https://github.com/pganalyze/libpg_query | BSD-3-Clause | Referência | Só PostgreSQL |

| DBeaver | Cliente universal | https://github.com/dbeaver/dbeaver | Apache-2.0 | Interface de referência | Recursos PRO pagos |

| Beekeeper Studio | Cliente SQL | https://github.com/beekeeper-studio/beekeeper-studio | GPL-3.0 (Community) + comercial no repositório | Interface de referência | Parte do repositório é comercial |

| DbGate | Cliente SQL/NoSQL | https://github.com/dbgate/dbgate | GPL-3.0 | Interface de referência | GPL |

| SQLiteStudio | Gerenciador de SQLite | https://github.com/pawelsalawa/sqlitestudio | NÃO CONFERIDA | Interface de referência | A página não nomeia a licença |

| MySQL Workbench | Cliente MySQL (EOL) | https://github.com/mysql/mysql-workbench | NÃO CONFERIDA | Só ideia | Fim de vida |

| Datasette | SQLite como site e API | https://github.com/simonw/datasette | Apache-2.0 | Referência | Python 3.11+ |

| ChartDB | Editor de diagrama | https://github.com/chartdb/chartdb | AGPL-3.0 | Só interface | AGPL; IA com chave externa |

| DrawDB | Editor de diagrama | https://github.com/drawdb-io/drawdb | AGPL-3.0 | Só interface | AGPL |

| Azimutt | Exploração de esquemas | https://github.com/azimuttapp/azimutt | MIT | Referência/possível uso | — |

| SchemaSpy | Documentação ER em HTML | https://github.com/schemaspy/schemaspy | LGPL-3.0 e GPL-3.0 | Processo externo | Java; MySQL não citado na página |

| DBML | Linguagem de esquema | https://github.com/holistics/dbml | Apache-2.0 | Formato de esquema | — |

| DuckDB | Banco analítico embutido | https://github.com/duckdb/duckdb | MIT | Biblioteca | — |

| JSON Schema | Padrão de validação | https://json-schema.org/ | NÃO CONFERIDA | Padrão | Versão/licença não aparecem na página |

| Ajv | Validador JSON Schema (JS) | https://github.com/ajv-validator/ajv | MIT | Biblioteca (se usar Node) | — |

| jsonschema (Python) | Validador JSON Schema | https://github.com/python-jsonschema/jsonschema | MIT | Biblioteca | — |

| jq | Processador de JSON | https://github.com/jqlang/jq | MIT | Processo externo | Windows não mencionado na página |

| jless | Visualizador de JSON | https://github.com/PaulJuliusMartinez/jless | MIT | Só ideia | Sem Windows |

| fx | Visualizador de JSON | https://github.com/antonmedv/fx | MIT | Ideia | Windows não afirmado |

| JSON Crack | JSON como grafo | https://github.com/AykutSarac/jsoncrack.com | Apache-2.0 (ler LICENSE.md) | Referência / visor | Confirmar restrições |

| jsoneditor | Editor de JSON | https://github.com/josdejong/jsoneditor | Apache-2.0 | Visões em abas | Há sucessor |

| Vanna | Texto → SQL | https://github.com/vanna-ai/vanna | MIT | Só referência | Arquivado em 29/03/2026 |

| sqlcoder (Defog) | Modelo texto → SQL | https://github.com/defog-ai/sqlcoder | Código Apache-2.0; pesos CC BY-SA 4.0 | Só referência | Avaliação autorreportada |

| BIRD | Benchmark texto → SQL | https://bird-bench.github.io/ | Dados CC BY-SA 4.0 | Testes | Share-alike |

| Spider 1.0 | Benchmark texto → SQL | https://yale-lily.github.io/spider | CC BY-SA 4.0 | Testes | Placar encerrado |

| Spider 2.0 | Benchmark corporativo | https://spider2-sql.github.io/ | NÃO CONFERIDA | Referência de dificuldade | Licença dos dados não informada |

## 9. Lacunas

- A versão e a licença da especificação do JSON Schema: não apareceram na página que abri.

- Licenças do SQLiteStudio e do MySQL Workbench: NÃO CONFERIDAS nas páginas.

- Os projetos do material antigo (`db-schema-visualizer`, `schema-voyager`, `sqleton`, `json-table-editor`, `jsonrepair`, `keyring`, `ijson`) não foram abertos nesta rodada.

- Não abri DuckDB para confirmar as funções JSON nem a documentação do MySQL (EXPLAIN, MAX_EXECUTION_TIME, privilégios) em português; o desenho cita fontes oficiais que não repeti.

- Não achei ferramenta aberta que combine, num programa só, explicar, corrigir, comparar e desfazer com backup; as peças existem separadas (DBeaver, SQLFluff, sqlglot), mas não o fluxo "forma × sentido".

- Não há avaliação em português de ferramentas de texto para SQL; os benchmarks acima são em inglês.

- Datas de último commit: não exibidas.

## 10. Próximos passos sugeridos (só sugestões)

1. Montar a bateria das 86 perguntas aprovadas com um esquema pequeno (pode ser o Sakila/Chinook que o doug escolher; não conferi licença de nenhum dos dois) e medir "rodou ≠ respondeu certo".

2. Testar sqlglot com dialeto `mysql` em 20 consultas reais do doug e registrar as que falham antes de decidir a arquitetura do "Corrigir".

3. Decidir o visor de JSON: JSON Crack embutido (após ler o LICENSE.md) ou uma tela própria com React Flow.

4. Escolher o formato de esquema (DBML ou o próprio GEP) para exportar a tela Esquema.

5. Corrigir no documento a frase "~21% no Spider 2.0", que o placar atual não sustenta.

## Fontes abertas

https://github.com/tobymao/sqlglot · https://github.com/sqlfluff/sqlfluff · https://github.com/jarulraj/sqlcheck · https://github.com/sbdchd/squawk · https://github.com/pganalyze/libpg_query · https://github.com/dbeaver/dbeaver · https://github.com/beekeeper-studio/beekeeper-studio · https://github.com/chartdb/chartdb · https://github.com/dbgate/dbgate · https://github.com/pawelsalawa/sqlitestudio · https://github.com/vanna-ai/vanna · https://github.com/defog-ai/sqlcoder · https://bird-bench.github.io/ · https://yale-lily.github.io/spider · https://spider2-sql.github.io/ · https://github.com/jqlang/jq · https://github.com/PaulJuliusMartinez/jless · https://github.com/antonmedv/fx · https://github.com/AykutSarac/jsoncrack.com · https://github.com/drawdb-io/drawdb · https://github.com/schemaspy/schemaspy · https://github.com/holistics/dbml · https://github.com/duckdb/duckdb · https://json-schema.org/ · https://github.com/ajv-validator/ajv · https://github.com/simonw/datasette · https://github.com/azimuttapp/azimutt · https://github.com/mysql/mysql-workbench · https://github.com/python-jsonschema/jsonschema · https://github.com/josdejong/jsoneditor · https://github.com/xyflow/xyflow · https://github.com/visjs/vis-timeline

Arquivos locais lidos: `C:\Users\Douglas\Downloads\PESQUISA_PROFUNDA_DOMINGO\_FONTE\BRIEF_PADRAO.md`, `...\_FONTE\fonte_27_SQL.txt`, `E:\PROJETOS NERAEL\27 - SQL MySQL JSON\ESTADO.md`, listagem da pasta e `...\MATERIAL_BASE\INDICE.md` (lista de links).