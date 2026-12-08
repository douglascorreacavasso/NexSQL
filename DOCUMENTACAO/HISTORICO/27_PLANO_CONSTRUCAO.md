# 27 – SQL / MySQL / JSON + perspectiva: plano de construção

Escrito em 01/12/2026 por agente do Claude, a pedido do doug ("todos os programas do documento de domingo devem ser construídos"). Base: a pesquisa `C:\Users\Douglas\Downloads\PESQUISA_PROFUNDA_DOMINGO\27_SQL_MYSQL_JSON.md` (não repetida), o texto do item `...\_FONTE\fonte_27_SQL.txt`, a pasta do projeto e as regras do doug. Nada foi baixado, instalado, executado nem gravado fora de `PLANOS_CONSTRUCAO`. O que está marcado "não verificado" não foi aberto por mim; "conhecimento geral" quer dizer que não veio da pesquisa e precisa ser conferido na construção.

Pastas reais (a primeira é junção da segunda, que tem dois espaços no nome): `E:\PROJETOS NERAEL\27 - SQL MySQL JSON` → `E:\PROJETOS\CRIAR ANALISAR E CORRIGIR SQL MYSQL  JSON + PERPECTIVA`. Lá existem `DESENHO.md`, `ESTADO.md`, imagens de 15–16/11, `MATERIAL_BASE` (índice de links e clones de editores de JSON) e `TELAS_V2` (18 telas HTML, `NAVEGACAO.md`, `PESQUISA.md`, `sqlj.css`, `_gerador\`). Não existe pasta `PROGRAMA`.

## 1. Veredito

**Adaptar peças prontas e escrever o miolo.** Analisar, formatar e converter SQL (sqlglot, SQLFluff), falar com MySQL/MariaDB (PyMySQL), consultar JSON e Excel com SQL (DuckDB) e validar JSON (jsonschema) já existem como bibliotecas livres; o que não existe, nem nos clientes de banco abertos, é o fluxo "explicar → corrigir separando forma de sentido → comparar resultado → mudar com prévia, backup conferido e desfazer seletivo" numa tela só, nem a conferência "rodou ≠ respondeu certo". Isso é o programa. Texto → SQL fica como padrões fixos (sem modelo de linguagem), como o desenho já decidiu.

**MVP (marco M1): "colar um SQL e entender e consertar".** O doug abre o programa, cola ou abre um `.sql`, e vê: (a) a explicação linha a linha em 3 níveis (básico, médio, profissional), com as armadilhas apontadas (NULL fora do SUM, JOIN que multiplica linhas antes de SUM, BETWEEN em data-hora, GROUP BY por id); (b) o antes/depois da correção em dois grupos: **forma** (aplicada direto) e **sentido** (só com "ok" dele, incluindo conversão de dialeto); (c) opcionalmente, o resultado antes × depois rodado num banco de teste SQLite embutido, para provar que a "forma" não mudou nada; (d) o `.sql` anotado para baixar. Não conecta em banco do site, não grava nada, sem rede. É o que a bancada de atacantes recomendou como V1 (explicar, corrigir, JSON) e é testável com SQL que o doug já tenha. JSON ⇄ Tabela ⇄ Excel é o M2.

## 2. Inventário do que já existe (unificar antes de criar)

| O que | Onde | Como entra |

|---|---|---|

| Contrato GEP V1 (`gep.py`, `validar_gep.py`, `importar_gep.py`, `minerar_receitas.py`) | `C:\Users\Douglas\Downloads\ARCH-NEURAL 3D-MNLS v3\FORJA\CONTRATO_GRAFO_PROGRAMAS\` | Aprendizado em `E:\NERAEL_GEP\sqljson.gep.sqlite` (`E:\NERAEL_GEP` é junção oculta para `E:\PROJETOS\_COMUM\NERAEL_GEP\`; existe e resolve; ainda não há `sqljson.gep.sqlite`). |

| Moldura de janela do Windows | `E:\PROJETOS\_COMUM\_MOLDURA_WINDOWS\` (`moldura.css`, `icones.js`) | Já usada pelas telas V2. |

| Padrão de programa (servidor local `ThreadingHTTPServer` + janela Edge/Chrome `--app`, `INICIAR.bat`, `INSTALAR - Windows.bat`) | `E:\PROJETOS\CIS\PROGRAMA\cis.py`, `plataforma.py`, `servidor.py` | Copiar o padrão sem editar o CIS. |

| Modo instrução F1 (balões) | `E:\PROJETOS\CIS\PROGRAMA\web\marca.js` (`BALOES`), `editor.js` | Mesma ideia, tela 18. |

| Gerador das 18 telas | `E:\PROJETOS\CRIAR ANALISAR E CORRIGIR SQL MYSQL  JSON + PERPECTIVA\TELAS_V2\_gerador\` (`base.py`, `telas_a/b/c.py`; `ajustes.py` já aplicado, não rodar de novo) | Referência visual; as telas reais saem do programa, não deste gerador. |

| SUTIL / MCR (itens 16 e 15), formato TROCA_MCR v1 | `E:\PROJETOS\MCRF - padrões de dados menores\PROGRAMA_V1\` (`sutil_cmd.py`, `ENTRADA_DOS_PROGRAMAS\`, ponte em `E:\NERAEL_MCR\troca\fila`), `E:\PROJETOS\MCR - padro de dados massivos\` | Botão "Mandar para o 16": entrega a tabela em vez de resumir de novo. |

| Leitura do cérebro só leitura, em lotes, com teto de RAM | `E:\PROJETOS\MCR - padro de dados massivos\MCR_NO_CEREBRO\mcr_cerebro.py` e `...\FORJA\FABRICA_REGRAS_V1\DESTILACAO_PAGINADA_V1\paginacao.py` (`limitar(pid, gb)`) | Molde para "ler cópia das tabelas do cérebro" (modo `ro` do SQLite) e para resultados grandes. |

| Catálogo de nomes do cérebro | `...\FORJA\PERMANENT_REASONING_BRIDGE_V1\PADRAO_TERMINOLOGIA.md` e as tabelas `term_contract_v1`, `term_alias_v1`, `term_inventory_v1` | O programa só **mostra** nomes conferidos; ver lei LS13. |

| VIGIA, executor, trava pesada | `...\FORJA\VIGIA_V1\` (molde `programas\cis_site.py`), `...\FORJA\EXECUTOR_SEM_CLAUDE\`, `...\FORJA\TRAVA_PROCESSO_PESADO.json` | Testes e baterias longas. |

| Página padrão de feedback | `C:\Users\Douglas\Downloads\Feedbacks\_montar\` | Aval do doug. |

| BIM (ações pela voz só com "sim") | `E:\PROJETOS\BIM - o Jarvis\PROGRAMA\bat\bim_acoes.py`, `bim_gerente.py` | Seção 4.5. |

| Python compartilhado | `C:\Users\Douglas\Downloads\ARCH-NEURAL 3D-MNLS v3\.venv`: tem `jsonschema 4.26.0`, `openpyxl 3.1.5`, `python-docx`, `reportlab`; **não tem** `sqlglot`, `sqlfluff`, `pymysql`, `duckdb`, `keyring`, `ijson` (conferido por listagem) | Os que faltam entram no `.venv` do próprio programa, com OK do doug. |

| Servidor MySQL/MariaDB no PC | **Não achei** (`mysql` fora do PATH, sem `C:\Program Files\MySQL`, `MariaDB`, XAMPP, Laragon nos lugares comuns; não varri o disco inteiro) | Até M3 tudo roda com SQLite e DuckDB; MySQL de teste é decisão 3. |

| Módulo comum de versão/desfazer (Escriba, RIP, PLAYER) | o desenho cita; **não achei pronto** | Se não existir em M5, criar em `E:\PROJETOS\_COMUM\` e avisar os outros, em vez de fazer um quinto sistema de desfazer. |

## 3. Peças de terceiros (da pesquisa)

| Peça | Licença | Entra como | Motivo |

|---|---|---|---|

| sqlglot | MIT | biblioteca (versão congelada, dialeto `mysql`) | Árvore da consulta: explicar, qualificar colunas, converter dialeto, checar "é só leitura" como **segunda** barreira. O executor interno dele é só para teste. |

| SQLFluff | MIT | biblioteca (versão congelada) | Estilo e correção de forma; regra recusada pelo doug é desligada no projeto (`exclude_rules`). |

| PyMySQL | MIT | biblioteca | Conector MySQL/MariaDB em Python puro. O conector da Oracle (GPL-2.0) fica de fora. Conhecimento geral, **a conferir no M3**: com MySQL 9 (`caching_sha2_password`) sem TLS o PyMySQL costuma pedir o pacote `cryptography`. |

| DuckDB | MIT | biblioteca | SQL sobre JSON, CSV e Excel; limitar `memory_limit` e threads. |

| ijson | (licença não conferida na pesquisa) | biblioteca, a conferir | Leitura de JSON grande em pedaços. |

| jsonschema | MIT | já instalada | Validar JSON contra esquema. |

| openpyxl | (já no venv) | já instalada | Excel; números longos como texto. |

| keyring | (não conferida) | biblioteca | Senhas no Gerenciador de Credenciais do Windows, nunca em arquivo. |

| jsonrepair (josdejong) | (não conferida na pesquisa) | **só ideia/regras**, reimplementar em Python | É JavaScript; o reparo é só da escrita. |

| SQLCheck (Apache-2.0, 29 anti-padrões, provável abandono) | Apache-2.0 | só lista de regras, reimplementadas sobre a árvore do sqlglot | Sem dependência de projeto parado. |

| Squawk (Apache-2.0 ou MIT) | | só ideias de "migração perigosa" para o Modo alterar | Só PostgreSQL. |

| DBML (Apache-2.0) | Apache-2.0 | formato de saída do Esquema | Texto simples, abre em várias ferramentas. |

| Azimutt (MIT) | MIT | só referência ("mostrar só o entorno desta tabela") | |

| JSON Crack (Apache-2.0, ler o `LICENSE.md`) | | referência de interface; embutir só depois de ler o LICENSE | Visão de JSON como grafo; alternativa é tela própria em SVG. |

| ChartDB e DrawDB (AGPL-3.0), DbGate e Beekeeper Community (GPL-3.0) | copyleft | **não embutir**, só referência | Contaminam o programa se distribuído. |

| DBeaver (Apache-2.0), MySQL Workbench (fim de vida), HeidiSQL, SQLiteStudio (licença não conferida) | | só referência de interface (plano, abas, ERD) | Nome, ícones e telas não se copiam. |

| Vanna (arquivado em 29/03/2026), sqlcoder (pesos CC BY-SA 4.0) | | **não usar**; referência de como montar "esquema + exemplos" | Dependem de modelo de linguagem; regra do doug. |

| BIRD, Spider 1.0 (CC BY-SA 4.0), Spider 2.0 (licença não conferida) | | só bancada de comparação, sem redistribuir os dados | Share-alike. |

| Sakila / Chinook | licença **não conferida** | **não usar** | Em vez disso, banco de teste sintético gerado por script próprio (4.1). |

Nenhum modelo de IA entra. Modelo de fora só como alvo de comparação, em pasta de pesquisa, e só se o doug quiser ouvir.

## 4. Arquitetura

### 4.1 Pastas e dados

- Programa: `E:\PROJETOS\CRIAR ANALISAR E CORRIGIR SQL MYSQL  JSON + PERPECTIVA\PROGRAMA\` (Python, servidor local em porta livre + janela `--app`, como o CIS).

- Dentro da pasta do projeto: `DADOS\conexoes.json` (sem senha), `DADOS\bancos_de_teste\` (`loja_exemplo.sqlite`, `vendas_2025.sqlite`, gerados por `gerar_bancos_teste.py`, **dados sintéticos** com armadilhas plantadas: nulos, duplicados, datas-limite, apóstrofo, acento quebrado em latin1, pedido com 3 itens que multiplica a junção), `DADOS\gabarito\` (as perguntas aprovadas e o resultado esperado), `SAIDA\`, `BACKUPS\` (cifrados, com prazo), `LICENCAS.md`. Resultados de consulta só na memória; pasta provisória limpa ao abrir.

- Grafo: `E:\NERAEL_GEP\sqljson.gep.sqlite`. Relatórios: `C:\Users\Douglas\Downloads\RELATORIOS_SAIDA_CLAUDE_douglas.cavasso\<DATA>_sql_json\`.

- Interface de chamada por outros programas (`INTERFACE.md` + `sqlj_cmd.py explicar|corrigir|json2tab|perguntar`, saída JSON), só leitura.

### 4.2 Módulos (pacote `sqlj`)

`analise/` (explicar por tipo de peça, armadilhas, forma × sentido, dialeto) · `conexao/` (SQLite/arquivo, MySQL/MariaDB, DuckDB; teste em 7 passos; erros do banco em português: 1045, 1130, 2003, 2059, 1226) · `seguranca/` (limites, só leitura, nome do banco digitado, volta sozinha a só leitura) · `plano/` (EXPLAIN em árvore) · `comparar/` · `investigar/` · `jsontab/` (ijson, tipos por campo, reparo da escrita, sub-tabelas, ida e volta) · `alterar/` + `backup/` · `esquema/` (leitura de `information_schema`/`sqlite_master`, DBML) · `perguntar/` (23 padrões + dicionário de apelidos) · `grafo/` · `exportar/` · `web/`.

### 4.3 Proteção (decisões do desenho V2 mantidas)

No banco do site a proteção de leitura vem **do banco**: usuário só leitura conferido por `SHOW GRANTS`, sem `FILE`, sem `PROCESS`/`SUPER`; comandos empilhados desligados no conector; `START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY` na investigação. Toda consulta recebe `MAX_EXECUTION_TIME` positivo (o valor 0 no hint é ignorado) e `LIMIT` com páginas, acréscimos marcados com `»`; conta antes e `EXPLAIN` simples antes (`EXPLAIN ANALYZE` executa a consulta, então não no site). O filtro de texto do sqlglot é só segunda barreira. Escrita só no Modo alterar: prévia, backup só das linhas afetadas conferido (contagem e sha256), transação InnoDB, nome do banco digitado, volta sozinha a só leitura. MyISAM não tem volta automática: backup conferido e aviso escrito. Senhas no Cofre do Windows. Histórico guarda só a forma (valores viram `?`). Colunas pessoais (CPF, e-mail, telefone, pagamento, nome) escondidas por padrão nas exportações.

### 4.4 Texto → SQL sem modelo de linguagem

23 padrões fixos ligados ao esquema por um dicionário de apelidos editável por conexão, todo valor como parâmetro, frase de conferência em português **antes** do SQL, e "não reconheço esta pergunta" quando não cabe. **Proposta de lista para o doug aprovar** (não vem do documento): contar · contar distintos · somar · média · mínimo/máximo · somar por grupo · contar por grupo · média por grupo · maiores N · menores N · intervalo de datas · por mês · por ano · filtrar por valor (status/categoria) · últimos N dias · existe · não existe · período contra período · percentual do total · duplicados · nulos ou vazios · maior por grupo · buscar texto. A V2 do desenho já inverteu a ordem: pergunta→SQL fica depois de explicar, corrigir e JSON.

### 4.5 O "cérebro": grafo, Nerael e BIM

- **Grafo `sqljson.gep.sqlite`**, em duas camadas: `sql_geral` (padrões de pergunta, peças de SQL, armadilhas) e `conexao:<impressão do esquema>` (termos e colunas do cliente com id `banco.tabela.coluna`). Só `sql_geral` sobe ao cérebro. Estruturas do cérebro nunca viram nó: só referência ao id existente.

- **Nerael:** recebe a camada `sql_geral` pelo `importar_gep.py` (região `regiao:sqljson`), com validador, portão JARVIS e desfazer exato, só com ordem do doug; no sentido contrário, o programa **mostra** tabelas do cérebro lendo só uma cópia em modo leitura, em lotes, nunca a que está em uso, e nunca sugere juntar, renomear ou apagar (tabelas com as mesmas colunas não são dado duplicado). As cópias antigas do E: e o canônico não recebem nada; cópia experimental ativa citada no `AGENTS.md`: `C:\Users\Douglas\Downloads\NERAEL_PUC47_AB_C`.

- **BIM:** o doug poderá pedir por voz "quanto vendemos em março?" ao BIM, que chama o `sqlj_cmd.py perguntar` **só em conexão TESTE ou arquivo**, pelo mecanismo de ações dele, sempre com "sim" falado. Banco REAL nunca por voz (decisão 6). O BIM usa modelos locais externos (o ESTADO dele diz gemma4 e o 27B); eles ficam fora deste programa, que não depende deles para nada.

- **Honestidade:** não verificado se o Nerael consegue hoje raciocinar sobre dados tabulares; isso é medição do M7, pela conversa, etiquetada "no Nerael".

### 4.6 Recursos

Tudo no processador, um processo, sem GPU e sem modelo. JSON grande lido em pedaços; DuckDB com `memory_limit`; resultados paginados; `paginacao.limitar` como teto de RAM. "Rodar numa cópia local" (Investigar) e baterias longas só pela fila do executor, com a trava pesada. O programa nunca varre o banco do site inteiro de uma vez: cada passo estima custo e pede aprovação.

## 5. Telas e caminho entre elas

As 18 telas do desenho ficam: 01 Início, 02 Conexões, 03 Diagnóstico do site, 04 Esquema, 05 Perguntar, 06 Consulta, 07 Plano, 08 Explicar, 09 Corrigir, 10 Comparar, 11 Investigar, 12 JSON ⇄ Tabela ⇄ Excel, 13 Modo alterar, 14 Backups, 15 Exportar, 16 Grafo, 17 Configurações, 18 Ajuda. Caminhos principais (do `NAVEGACAO.md`): pergunta→resultado 01→05→07→06→15; número estranho 09→10→09→06; achar um dado 11→06; mudar dados 07 ou 06→13→14 (desfazer volta por 13 com prévia); JSON 12→15 ou 12→06; site que não conecta 03→02→04. Fita de abas e barra lateral como no desenho. **Acrescentar a tela 19 "Novo banco"**, porque os 3 modos de criação do doug só aparecem de forma implícita: **clone por imagem** (print de tabela ou de esquema → `CREATE TABLE` e dados de amostra num SQLite de teste, tudo marcado "inferido, conferir"), **réplica** (ler um banco existente e reproduzir a estrutura em teste, **sem dados reais**, com explicação e DBML) e **do zero** (leva ao 05 Perguntar). A leitura do print usa o Ocrota como processo separado, só depois de o doug aprovar (decisão 5), e o resultado exige confirmação humana.

Faixa de conexão (sempre visível): TESTE, ARQUIVO, CÓPIA DO CÉREBRO, BANCO REAL, MODO ALTERAR, cada uma com **nome em letra grande, ícone e borda**. **Ajuste ao desenho V2:** a faixa "vermelha listrada" do banco real e as listras repetidas conflitam com a regra de conforto visual do doug (visão sensível, sem listras repetidas, sem neon, nada piscando). Trocar por faixa sólida de vermelho dessaturado com texto "BANCO REAL" e borda grossa; a contagem dos 5 minutos do Modo alterar em número fixo, sem piscar. "Papel de planta" azul suave e letra de máquina legível, texto maior opcional (130%), contraste ≥ 4,5:1, janela do Windows com efeito vidro discreto, modo instrução F1 com balões amarelos pastel.

## 6. Aprendizado em grafo (GEP)

- **Nós** (`sqljson:<nome>`): `entidade` (tabela), `conceito` (coluna, só na camada da conexão), `padrao` (um dos 23), `regra` (armadilhas: "BETWEEN em data-hora", "JOIN que multiplica antes de SUM"), `receita` (consulta aprovada, só a forma com `?`), `palavra` (apelido: "vendi" → `vlr_liq`), `variavel` (limiar de junção ×1,05, linhas para perguntar, tempos), `arquivo` (relatórios, com sha256).

- **Arestas:** "junta com" e "corrigiu" do desenho **não são tipos do contrato V1** (válidos: `causa, parte_de, usa, variavel_de, antes_de, similar_a, oposto_de, gera, corrige, exemplo_de, receita_de, coativacao, nome_de, eh`). Usar `coativacao` para "junta com" (a chave no campo `fatos`), `corrige` para correção, `usa` consulta→tabela, `parte_de` coluna→tabela, `nome_de` apelido→coluna, `exemplo_de` consulta→padrão.

- **Nunca valores do banco:** o nó guarda a forma; teste com valores-canário prova que nenhum chega ao grafo.

- **Episódios e feedback:** cada pergunta, explicação ou correção vira episódio (forma, nós usados, nota). "Não era isso: corrigir a ligação" é `douglas_feedback` e reforça ou enfraquece pesos, sem apagar. Uma contradição ("faturamento" bruto × líquido) vira pergunta ao doug, com contexto.

- **Bateria a cada aprendizado:** as perguntas aprovadas rodam depois de cada aprendizado; se algum resultado mudar, o aprendizado **não ativa**. Como o contrato diz "nada se apaga", a implementação é por estágio: o aprendizado entra como `pendente` e só vira ativo se a bateria passar; reprovado fica `enfraquecido`, não apagado.

- **Receitas e fórmulas:** acrescentar o grafo à ficha `minerar_receitas` do executor (regra de 18/11).

- **Origens:** `claude_infraestrutura` marca a estrutura e as regras escritas por mim (não é aprendizado); `uso_programa` e `douglas_feedback` são o aprendizado real; `simulacao_propria` para a bateria sintética, com teto de peso; `modelo_externo_alvo` não é usado. Código de terceiros fica em `LICENCAS.md` com a origem, nunca como "aprendizado autônomo do Nerael".

## 7. Marcos de construção

| Marco | Entrega observável | Critério de pronto | Tamanho |

|---|---|---|---|

| M0 | Pasta `PROGRAMA`, `.venv` próprio com versões congeladas (pedir OK antes: pacote, versão, licença), `INICIAR.bat`, janela com moldura e faixa de conexão, `gerar_bancos_teste.py`, grafo `sqljson` criado, `LICENCAS.md` | `validar_gep.py` passa; bancos de teste gerados; `sqlglot` com dialeto `mysql` roda em 20 consultas (as do doug, se ele mandar; senão 40 sintéticas) e as que falham ficam listadas | 0,5 sessão |

| **M1 (MVP)** | Telas 01, 06 (executar no SQLite de teste), 08 Explicar, 09 Corrigir; `.sql` anotado para baixar; modo instrução F1 só dessas | Cada armadilha plantada é apontada; toda correção de **forma** devolve resultado idêntico no banco de teste (lei LS11); correção de sentido nunca aplicada sem ok; dialeto conta como sentido; 30 consultas de teste explicadas sem erro; doug cola SQL dele e aprova ou aponta | 1 sessão |

| M2 | Tela 12 JSON ⇄ Tabela ⇄ Excel e 15 Exportar | JSON de 48 MB abre aos pedaços dentro do teto de RAM; ida e volta mantém tipos (19 dígitos e `007` como texto, `""` ≠ null, listas viram sub-tabelas); reparo só da escrita; Excel > 1.048.576 linhas vira abas ou CSV; célula começando com `=`, `+`, `-` ou `@` é neutralizada na exportação (conhecimento geral) | 1 sessão |

| M3 | Telas 02, 03, 04: conexões (TESTE/arquivo/REAL), teste em 7 passos, só leitura conferido por `SHOW GRANTS`, diagnóstico do código PHP/PDO, esquema com DBML, tela 19 (réplica e clone) | Os truques de escrita da lista (seção 8; meta de 38 no desenho) são barrados **pela conta do banco**, não pelo texto; senha nunca em arquivo ou log (canário); erro 2059 do MySQL 9 explicado. Precisa de MySQL ou MariaDB de teste (decisão 3) | 1–1,5 sessões |

| M4 | Telas 05, 07, 10: 23 padrões, plano de execução, comparar A × B, bateria das 86 perguntas | Bateria por **resultado** (mesmas linhas, não mesmo texto) em dois bancos (`loja_exemplo` e `vendas_2025`); pergunta fora dos padrões diz que não reconhece; frase de conferência sempre antes do SQL; custo e junção ×1,05 avisados | 1–1,5 sessões |

| M5 | Telas 11, 13, 14: investigar em leitura única, Modo alterar, backups e desfazer seletivo | Backup incompleto nunca libera escrita; desfazer devolve só as linhas ainda como o programa deixou e lista as em conflito; transação interrompida não deixa meia alteração (InnoDB); MyISAM avisa | 1,5 sessões |

| M6 | Telas 16, 17, 18: grafo em duas camadas, configurações (limites, privacidade, licenças), ajuda por nível; leitura da cópia das tabelas do cérebro; mineração de receitas | Canários de valor não chegam ao grafo; regra de uma conexão não vale em outra; aprendizado só ativa com bateria igual; LS13 passa | 1 sessão |

| M7 | Ligações: `INTERFACE.md`, BIM por voz (só leitura, TESTE/arquivo), importação GEP com portão, medição no Nerael | JARVIS não cai; sugestão do BIM nunca entra no grafo sem o "aprovo" do doug; medição pela conversa etiquetada | 1 sessão |

Total estimado: 8 a 9 sessões. Cada marco termina com relatório, linha no `ESTADO.md` e página de avaliação em `Feedbacks`.

## 8. Testes

**Contrato para o VIGIA** (novo `programas\sqlj.py`, molde `cis_site.py`): o VIGIA só mexe em parâmetros (limiares e tempos); o resto é lei. Atacantes sobre SQL e JSON com resposta certa conhecida:

- SQL: junção que multiplica linhas; `BETWEEN` em data-hora; `NULL` em agregação; apóstrofo e aspas (`O'Brien`); comentários `--` e `/* */`; letras parecidas (homóglifos); comando empilhado; `INTO OUTFILE`, `INTO DUMPFILE`, `LOAD_FILE`, `LOAD DATA LOCAL INFILE`, `SLEEP`, `BENCHMARK`, `GET_LOCK`, `SELECT … FOR UPDATE`, `LOCK TABLES`, variáveis `@x`, `SET`, `CALL`, e o comentário executável do MySQL `/*!50000 … */` (todos conhecimento geral, **validar no MySQL 8.4/9 de teste** antes de virar a lista dos 38 truques do desenho);

- JSON: BOM, vírgula sobrando, comentários, aspas simples, `NaN`/`Infinity`, chave duplicada, inteiro de 19 dígitos, `007`, `""` × `null`, aninhamento profundo, array gigante, texto em latin1 lido como UTF-8, `1e400`, tipos misturados na mesma coluna.

**Leis (testadas por propriedade e por canário):**

LS1 nada que escreve chega ao banco real (barrado pela conta, provado com os truques) · LS2 toda consulta ao banco tem `LIMIT` e `MAX_EXECUTION_TIME` positivos · LS3 todo valor vai como parâmetro · LS4 Explicar não abre conexão · LS5 ida e volta JSON preserva tipos e, se nada mudou, o sha256 · LS6 Excel e CSV sem fórmula injetada, número > 15 dígitos como texto · LS7 backup só vale com contagem e sha256 · LS8 desfazer não toca linha mudada por outro · LS9 senha nunca em arquivo, log, histórico ou relatório · LS10 colunas pessoais ocultas por padrão · LS11 correção de forma nunca muda o resultado (se mudar, vira "sentido") · LS12 nenhum valor de dado em nó do grafo · LS13 do cérebro só cópia em modo leitura, nomes conferidos no `term_contract_v1`, nunca sugestão de juntar, renomear ou apagar tabela, bloco msgpack/CSU aparece como "formato próprio, não lido" e não como corrompido.

**Bateria de 86 perguntas e "38 truques":** hoje só existem como meta de desenho; o Claude escreve o rascunho, o **doug aprova** (sem aprovação não é gabarito), o gabarito é por resultado e conferido à mão (pesquisa sobre anotações erradas em BIRD e Spider 2.0-Snow mostra mudança de −4% a +19% no acerto quando se corrige o gabarito). Medir sempre em dois bancos para não sobreajustar.

**Dentro do Nerael:** só no M7, pela conversa, com a vaga pesada livre; número de script meu é "fora do Nerael".

**Teste manual do doug:** SQL real dele no Explicar e no Corrigir; um JSON real grande; a leitura do banco do site com usuário só leitura (nunca com o de escrita); o Modo alterar numa cópia de teste; conforto visual; a frase de conferência faz sentido para quem não é de banco.

## 9. Riscos e correção da pesquisa

- **Correção do placar Spider 2.0 (pedida pelo doug).** O documento diz "modelos grandes chegam a ~21% no Spider 2.0". Esse número vem do artigo de novembro de 2024 (arXiv 2411.07763). A pesquisa de 30/11 abriu a página atual do benchmark e registra placares bem maiores para sistemas com agentes: **96,70 no Spider 2.0-Snow, 65,6 no DBT e 76,23 no Lite** (valores da pesquisa; **não os conferi de novo**). Logo, a frase não pode usar 21% como argumento. Texto sugerido para o "Buraco que ainda fica" e para a tela 05: "Pergunta livre fora dos 23 padrões não é atendida: é o limite honesto sem modelo de linguagem. Benchmarks recentes mostram que sistemas com agentes e modelos grandes acertam bem mais do que os 21% do artigo original de 2024, mas esses sistemas dependem de modelo externo, o que a regra do doug não permite como peça, e os próprios gabaritos têm erro. Por isso o programa mede 'rodou ≠ respondeu certo' com gabarito próprio, por resultado." Outros números do mesmo parágrafo da pesquisa: BIRD, topo 83,40 contra 92,96 de pessoas; Spider 1.0 não aceita novas submissões desde 02/2024.

- **Licença:** AGPL (ChartDB, DrawDB), GPL (DbGate, Beekeeper Community, conector Oracle), CC BY-SA dos benchmarks e dos pesos do sqlcoder, SQLiteStudio e MySQL Workbench sem licença conferida, JSON Crack com `LICENSE.md` por ler. O servidor MySQL/MariaDB de teste (GPL) rodaria como **processo externo** de teste, sem ser ligado ao programa (conhecimento geral; sem parecer jurídico).

- **Segurança e dados:** um bug aqui grava no banco de produção de um site. Por isso a proteção vem da conta do banco e o REAL é minoria de uso; LGPD em colunas pessoais (modelo de aviso a revisar com profissional); backup guarda dado do cliente no HD: cifrar com chave no Cofre do Windows (biblioteca de cifra a escolher e conferir no M5, **não verificada**) e prazo de 7 dias.

- **Técnico:** sqlglot e SQLFluff mudam regra entre versões (congelar e só atualizar com a bateria igual); `EXPLAIN` do MySQL 8.4 e 9 pode divergir; hospedagem compartilhada derruba conexão (teto de 40 consultas por sessão); `latin1` com acento quebrado continua errado no banco; MyISAM sem transação; sqlglot não foi testado em consulta real do doug (esta é a tarefa do M0).

- **Dependência de rede:** nenhuma para o uso normal (tudo local). Só o instalador de pacotes e o banco do site.

- **Lacunas da pesquisa:** versão e licença do JSON Schema, licença do ijson, keyring, jsonrepair não conferidas; DuckDB e a documentação do MySQL não reabertas; sem avaliação de texto→SQL em português.

## 10. Decisões que dependem do doug (padrão se ele não responder)

1. **Ordem de construção:** explicar/corrigir (M1) antes de JSON (M2), pergunta→SQL só no M4, como a bancada recomendou. *Padrão: assim.*

2. **Perguntas reais:** mandar 20 consultas SQL reais e 2 ou 3 JSON dele (sem dado sensível) para o M0/M1. *Padrão: gerar sintéticas e pedir as dele no M1.*

3. **MySQL ou MariaDB de teste** no PC (precisa baixar; peço o OK com nome, versão, tamanho, licença, e só no M3). *Padrão: SQLite e DuckDB até lá; instalar MariaDB local só com o OK explícito.*

4. **Lista dos 23 padrões, das 86 perguntas e dos 38 truques:** o doug aprova o rascunho. *Padrão: rascunho do Claude, marcado "não aprovado" até ele aprovar.*

5. **Clone por imagem / réplica de banco pelo Ocrota** (motores externos): *padrão: processo separado, confirmação humana, nada ligado ao cérebro.*

6. **BIM por voz:** só TESTE e arquivo, nunca o banco REAL. *Padrão: assim.*

7. **Exportação com nome do cliente:** hoje sai; só CPF, e-mail e pagamento ficam escondidos. *Padrão: esconder também nome completo (opções iniciais ou código).*

8. **Outros formatos além de SQL, MySQL e JSON** (o doug disse estar aberto): *padrão V1: CSV, XLSX, SQLite, JSONL; XML e YAML só na V3; Postgres só leitura se aparecer cliente.*

9. **Visual:** faixa do banco real sólida e dessaturada, sem listras (seção 5). *Padrão: assim.*

10. **Aprendizado só com bateria igual** (entra pendente, só ativa se passar). *Padrão: assim.*

## 11. Prompt de abertura da conversa dona

> Você vai construir o item 27, "Criar, analisar e corrigir SQL, MySQL e JSON + perspectiva", do documento de domingo. Leia primeiro, nesta ordem: `C:\Users\Douglas\Downloads\PESQUISA_PROFUNDA_DOMINGO\PLANOS_CONSTRUCAO\27_SQL_PLANO.md` (siga-o), `...\PESQUISA_PROFUNDA_DOMINGO\27_SQL_MYSQL_JSON.md`, `...\_FONTE\fonte_27_SQL.txt`, o `AGENTS.md` do ARCH-NEURAL (nomes do cérebro: ler `FORJA\PERMANENT_REASONING_BRIDGE_V1\PADRAO_TERMINOLOGIA.md` e conferir o `term_contract_v1` antes de citar qualquer nome) e a pasta do projeto `E:\PROJETOS\CRIAR ANALISAR E CORRIGIR SQL MYSQL  JSON + PERPECTIVA` (`ESTADO.md`, `DESENHO.md`, `TELAS_V2\NAVEGACAO.md`). Regras do doug: unificar antes de criar (use `gep.py`, a moldura `E:\PROJETOS\_COMUM\_MOLDURA_WINDOWS` e o padrão de servidor e janela do CIS, sem editar o CIS); nenhum modelo de IA dentro do programa; aprendizado só em regras e formas, nunca valores do banco, em `E:\NERAEL_GEP\sqljson.gep.sqlite`; do cérebro só ler cópia em modo leitura, nunca juntar, renomear ou apagar tabela; visual suave, sem neon nem listras (ajuste da seção 5 do plano), F1 com modo instrução; um processo pesado por vez, com paginação; autoria honesta (código é infraestrutura do Claude, terceiros atribuídos); pedir permissão antes de baixar ou instalar pacote (nome, versão, licença, tamanho) e usar `.venv` próprio; tudo que espera aval vai em `C:\Users\Douglas\Downloads\Feedbacks` com a página padrão; relatórios em `C:\Users\Douglas\Downloads\RELATORIOS_SAIDA_CLAUDE_douglas.cavasso\<DATA>_sql_json\`; uma linha no `ESTADO.md` do projeto a cada marco. Resuma em uma frase o que entendeu e execute M0 e M1 (MVP: colar SQL, explicar em 3 níveis, corrigir separando forma de sentido, banco de teste SQLite sintético, `.sql` anotado). Corrija no documento de domingo a frase do "~21% no Spider 2.0" com o texto sugerido na seção 9, depois de mostrar ao doug. Termine com a lista honesta do que foi feito, do que é aproximado e do que o doug precisa testar.