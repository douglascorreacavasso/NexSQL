# SQL / MySQL / JSON — material de base

Pasta do programa: `E:\PROJETOS NERAEL\27 - SQL MySQL JSON`

Regras: só licença livre; copyleft (GPL, AGPL, LGPL, MPL) só como referência ou mantendo a mesma licença; antes de baixar, conferir vírus;
nenhum modelo de IA baixado entra no programa; o que for baixado fica nesta pasta, no E:.

## 1. Já pesquisado antes (links das pesquisas no E:)

| Link | Do que se trata | Arquivo |
|---|---|---|
| https://github.com/vanna-ai/vanna | [Vanna]( – pergunta em português vira SQL, aprendendo o esquema do banco (MIT). Conferir se o projeto ainda está ativo.
 | DESENHO.md |
| https://github.com/thisdev/json2table | [thisdev/json2table]( – JSON vira tabela editável e volta a JSON, funciona offline e exporta CSV: exatamente a "mudança  | DESENHO.md |
| https://github.com/Control-Edge/jsontable | [Control-Edge/jsontable]( – várias visões sincronizadas do JSON, inclusive planilha (MIT).
 | DESENHO.md |
| https://github.com/nmeylan/json-table-editor | [nmeylan/json-table-editor]( – abre JSON grande como tabela com desempenho (Rust).
 | DESENHO.md |
| https://github.com/OldPeasant/json-canopy | [OldPeasant/json-canopy]( – visualizador/editor de JSON em tabela, vira horizontal ou vertical.
 | DESENHO.md |
| https://dbeaver.com/docs/dbeaver/Query-Execution-Plan/ | DBeaver / Plano de execução em grafo: cada nó mostra custo, linhas e % do custo total; o caminho mais caro fica em verme | TELAS_V2\PESQUISA.md |
| https://dev.mysql.com/doc/workbench/en/wb-performance-explain.html | MySQL Workbench (Visual Explain) / Plano desenhado com cores por tipo de acesso: varredura completa em vermelho, busca p | TELAS_V2\PESQUISA.md |
| https://www.heidisql.com/ | HeidiSQL / Cliente leve e grátis para Windows, MySQL/MariaDB/SQLite/PostgreSQL, exporta grade em CSV, HTML, XML, SQL / S | TELAS_V2\PESQUISA.md |
| https://nmeylan.github.io/json-table-editor/web | JSON Editor Online / JSON Table / Modo tabela: objetos aninhados viram colunas ou abrem num quadro; listas aninhadas vir | TELAS_V2\PESQUISA.md |
| https://dev.mysql.com/doc/refman/8.4/en/explain.html | EXPLAIN ANALYZE / Sempre sai no formato TREE; mostra custo estimado, linhas de verdade e número de voltas de cada etapa; | TELAS_V2\PESQUISA.md |
| https://bugs.mysql.com/bug.php?id=83394 | Tempo máximo / `SELECT /*+ MAX_EXECUTION_TIME(ms) */` vale para SELECT de topo; 0 no hint é ignorado (bug 83394) / Tela  | TELAS_V2\PESQUISA.md |
| https://php.watch/articles/fix-php-mysql-84-mysql_native_password-not-loaded | Login no MySQL 9 / mysql_native_password foi tirado no 9.0; caching_sha2_password é obrigatório; PHP entende desde 7.4 / | TELAS_V2\PESQUISA.md |
| https://dev.mysql.com/doc/en/problems-connecting.html | Erros de conexão / 1045 = acesso negado (usuário, senha ou host); 2003 = porta não respondeu (firewall, servidor parado, | TELAS_V2\PESQUISA.md |
| https://www.hostinger.com/tutorials/how-to-grant-remote-access-mysql/ | MySQL remoto em hospedagem / No painel é preciso liberar o IP; "qualquer host" põe `%` e é menos seguro; porta padrão 33 | TELAS_V2\PESQUISA.md |
| https://dev.mysql.com/doc/refman/8.0/en/select-into.html | Gravação em arquivo / SELECT … INTO OUTFILE exige o privilégio FILE e respeita secure_file_priv / Usuário só de leitura  | TELAS_V2\PESQUISA.md |
| https://mariadb.com/docs/ent/ref/mdb/cli/mariadb-dump/single-transaction/ | Backup consistente / `--single-transaction` dá uma leitura consistente só em InnoDB; MyISAM pode mudar durante a cópia / | TELAS_V2\PESQUISA.md |
| https://support.microsoft.com/en-us/office/excel-specifications-and-limits-1672b34d-7043-467e-8e27-269d656771c3 | Limites do Excel / 1.048.576 linhas × 16.384 colunas; precisão de 15 dígitos / Tela 12 e 15 (ids de 19 dígitos como text | TELAS_V2\PESQUISA.md |
| https://www.rfc-editor.org/rfc/rfc8259#section-6 | Números em JSON / RFC 8259: só inteiros entre −(2^53)+1 e 2^53−1 são seguros entre programas; números maiores devem ir c | TELAS_V2\PESQUISA.md |
| https://github.com/josdejong/jsonrepair | Reparo de JSON / jsonrepair conserta aspas faltando, aspas simples, vírgulas sobrando, comentários; json5 só aceita, não | TELAS_V2\PESQUISA.md |
| https://duckdb.org/docs/current/data/json/loading_json | JSON aninhado em SQL / DuckDB lê JSON direto; `unnest(..., recursive := true)` e `coluna.*` achatam estruturas / "Consul | TELAS_V2\PESQUISA.md |
| https://docs.sqlfluff.com/en/stable/reference/rules.html | Regras de estilo / SQLFluff tem pacote de layout LT01–LT15 e permite ligar/desligar regras por projeto (`--rules`, `excl | TELAS_V2\PESQUISA.md |
| https://github.com/tobymao/sqlglot | Árvore da consulta / sqlglot: qualify (tabelas e colunas com dono), escopos e linhagem de colunas / Tela 08 (explicação  | TELAS_V2\PESQUISA.md |
| https://pypi.org/project/PyMySQL/ | Conector MySQL / PyMySQL é MIT, Python puro, MySQL e MariaDB; o Connector/Python da Oracle é GPL-2.0 / Tela 02 e 17 (lic | TELAS_V2\PESQUISA.md |
| https://github.com/jaraco/keyring | Cofre de senhas / keyring usa o Gerenciador de Credenciais do Windows (WinVaultKeyring) por padrão / Senhas (tela 02, 17 | TELAS_V2\PESQUISA.md |
| https://arxiv.org/abs/2411.07763 | Pergunta → SQL / Spider 2.0: agentes com modelo grande resolvem só ~21% das tarefas de empresa; acerto medido por result | TELAS_V2\PESQUISA.md |
| https://ddkang.substack.com/p/pervasive-annotation-errors-break | Gabaritos com erro / Corrigir erros de anotação mudou o acerto de −4% a +19% e trocou a ordem do ranking / O gabarito do | TELAS_V2\PESQUISA.md |
| https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm | LGPD / Art. 5º, I: dado pessoal = informação de pessoa identificada ou identificável; II: dado sensível (saúde, biometri | TELAS_V2\PESQUISA.md |
| https://tideways.com/profiler/blog/use-timeouts-to-prevent-long-running-select-queries-from-taking-down-your-mysql | 7. 
 | TELAS_V2\PESQUISA.md |
| https://docs.percona.com/proxysql/mysql-9-authentication.html | 9. 
 | TELAS_V2\PESQUISA.md |

## 2. Projetos no GitHub com licença livre (mais estrelas primeiro)

Triagem automática pela busca do GitHub: alguns podem não ter nada a ver com o programa; conferir antes de usar.

| Projeto | Licença | Estrelas | Última mudança | O que é | Achado pela busca |
|---|---|---|---|---|---|
| [codex-team/editor.js](https://github.com/codex-team/editor.js) | Apache-2.0 | 32.003 | 2026-11-17 | A block-style editor with clean JSON output | json editor |
| [jub0t/Concat](https://github.com/jub0t/Concat) | AGPL-3.0 (copyleft) | 18.364 | 2026-11-17 | Beta: The truly free, open-source, local-first, cross-platform video editor. Scriptable through a JSON-RPC API & MCP. | json editor |
| [jagenjo/litegraph.js](https://github.com/jagenjo/litegraph.js) | MIT | 8.185 | 2024-08-01 | A graph node engine and editor written in Javascript similar to PD or UDK Blueprints, comes with its own editor in HTML5 Canvas2D. The engine can run client sid | json editor |
| [jdorn/json-editor](https://github.com/jdorn/json-editor) | MIT | 5.809 | 2018-04-18 | JSON Schema Based Editor | json editor |
| [json-editor/json-editor](https://github.com/json-editor/json-editor) | MIT | 4.904 | 2026-10-30 | JSON Schema Based Editor | json editor |
| [tidwall/jj](https://github.com/tidwall/jj) | MIT | 2.059 | 2023-12-16 | JSON Stream Editor (command line utility) | json editor |
| [vslavik/poedit](https://github.com/vslavik/poedit) | MIT | 2.059 | 2026-11-09 | Simple translation editor for PO, XLIFF, JSON etc. for Mac/Windows/Unix | json editor |
| [OlaProeis/Ferrite](https://github.com/OlaProeis/Ferrite) | MIT | 1.905 | 2026-11-16 | A fast, lightweight text editor for Markdown, JSON, YAML, and TOML files. Built with Rust and egui for a native, responsive experience. | json editor |
| [Open-Federation/json-schema-editor-visual](https://github.com/Open-Federation/json-schema-editor-visual) | MIT | 1.090 | 2023-11-27 | A json-schema editor of high efficient and easy-to-use, base on React. | json editor |
| [mohammed-bahumaish/prisma-editor](https://github.com/mohammed-bahumaish/prisma-editor) | MIT | 1.033 | 2026-09-09 | Prisma Editor - A powerful tool to visualize and edit Prisma Schema. | database schema visualizer |
| [vercel-labs/visual-json](https://github.com/vercel-labs/visual-json) | Apache-2.0 | 963 | 2026-11-11 | The Visual JSON Editor. Schema-aware, embeddable, extensible. | json editor |
| [ronak-create/FableCut](https://github.com/ronak-create/FableCut) | MIT | 800 | 2026-11-17 | Zero-dependency browser video editor that AI agents can drive — JSON timeline, MCP + REST, live-reloading UI | json editor |
| [cloydlau/json-editor-vue](https://github.com/cloydlau/json-editor-vue) | MIT | 698 | 2026-11-08 | Vue 2/3 isomorphic JSON editor, viewer, formatter and validator. | json editor |
| [AHS12/thoth-blueprint](https://github.com/AHS12/thoth-blueprint) | GPL-3.0 (copyleft) | 627 | 2026-08-12 | Design databases the way you think. Create unlimited schemas, import existing designs, visualize relationships, export to multiple formats, and generate framewo | database schema visualizer |
| [alek-sys/sublimetext_indentxml](https://github.com/alek-sys/sublimetext_indentxml) | MIT | 534 | 2022-01-07 | Plugin for Sublime Text editor for reindenting XML and JSON files | json editor |
| [yourtion/vue-json-ui-editor](https://github.com/yourtion/vue-json-ui-editor) | MIT | 526 | 2026-10-30 | Edit JSON in UI form with JSON Schema and Vue.js | json editor |
| [open-ribbi/velocut](https://github.com/open-ribbi/velocut) | MIT | 451 | 2026-10-13 | AI-native, local-first video editor by Ribbi — runs entirely in the browser. Rust/WASM engine, WebGPU compositing, WebCodecs export; humans and LLM agents edit  | json editor |
| [BOCOVO/db-schema-visualizer](https://github.com/BOCOVO/db-schema-visualizer) | MIT | 151 | 2025-11-18 | A Visual Studio Code extension to visualize database schemas as Entity Relationship Diagrams (ERD) from DBML or Prisma files directly within the editor. | database schema visualizer |
| [oslabs-beta/giraffeQL](https://github.com/oslabs-beta/giraffeQL) | MIT | 149 | 2021-03-05 | 🦒 Developer tool to visualize relational databases and export schemas for GraphQL API's. | database schema visualizer |
| [oslabs-beta/LucidQL](https://github.com/oslabs-beta/LucidQL) | MIT | 135 | 2021-01-29 | A developer tool and visualizer that generates a GraphQL schema from an established relational database. | database schema visualizer |
| [oslabs-beta/SQLens](https://github.com/oslabs-beta/SQLens) | MIT | 126 | 2024-07-26 |  SQLens is an open-source tool for visualizing SQL database schemas, making it easier to understand complex relationships in PostgreSQL databases. It's designed | database schema visualizer |
| [inukshuk/sqleton](https://github.com/inukshuk/sqleton) | Apache-2.0 | 120 | 2026-11-10 | Visualize your SQLite database schema | database schema visualizer |
| [seuros/rails_lens](https://github.com/seuros/rails_lens) | MIT | 108 | 2026-11-14 | Comprehensive Rails application visualization and annotation tool - precision optics for the Rails universe | database schema visualizer |
| [rcolinp/clinical_informatics_umls](https://github.com/rcolinp/clinical_informatics_umls) | MIT | 58 | 2024-03-20 | An exploratory, tutorial and analytical view of the Unified Medical Language System (UMLS) & the software/technologies provided via being a free UMLS license ho | database schema visualizer |
| [mainej/schema-voyager](https://github.com/mainej/schema-voyager) | EPL-2.0 (copyleft) | 46 | 2024-04-20 | Visualize schema of Datomic and Datomic-like databases | database schema visualizer |

## 3. Outros sites (buscas prontas)

- PyPI — "sql parser": https://pypi.org/search/?q=sql%20parser

## 4. Baixado de verdade (17/11, zip do GitHub, sem executar nada)

6 repositórios baixados (61.9 MB). Antivírus: **não rodou** (o Windows Defender está desligado neste PC e o comando pede administrador). Rode o seu antivírus nesta pasta antes de executar qualquer coisa.

| Repositório | Licença | Situação | Pasta |
|---|---|---|---|
| [codex-team/editor.js](https://github.com/codex-team/editor.js) | Apache-2.0 | baixado (3.0 MB) | E:\PROJETOS NERAEL\27 - SQL MySQL JSON\MATERIAL_BASE\github\codex-team__editor.js |
| [jagenjo/litegraph.js](https://github.com/jagenjo/litegraph.js) | MIT | baixado (19.7 MB) | E:\PROJETOS NERAEL\27 - SQL MySQL JSON\MATERIAL_BASE\github\jagenjo__litegraph.js |
| [jdorn/json-editor](https://github.com/jdorn/json-editor) | MIT | baixado (0.3 MB) | E:\PROJETOS NERAEL\27 - SQL MySQL JSON\MATERIAL_BASE\github\jdorn__json-editor |
| [json-editor/json-editor](https://github.com/json-editor/json-editor) | MIT | baixado (1.1 MB) | E:\PROJETOS NERAEL\27 - SQL MySQL JSON\MATERIAL_BASE\github\json-editor__json-editor |
| [jub0t/Concat](https://github.com/jub0t/Concat) | AGPL-3.0 | baixado (37.8 MB) | E:\PROJETOS NERAEL\27 - SQL MySQL JSON\MATERIAL_BASE\github\jub0t__Concat |
| [tidwall/jj](https://github.com/tidwall/jj) | MIT | baixado (0.0 MB) | E:\PROJETOS NERAEL\27 - SQL MySQL JSON\MATERIAL_BASE\github\tidwall__jj |
