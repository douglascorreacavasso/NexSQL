27 – CRIAR ANALISAR E CORRIGIR SQL| MYSQL | JSON + PERPECTIVA (novo)

Material de base: E:\PROJETOS NERAEL\27 - SQL MySQL JSON\MATERIAL_BASE\INDICE.md





27 · SQL · JSON · Perspectiva: desenho V2 (16/11/2026)

Estado

O desenho V2 das telas está pronto e ainda não existe programa. São 18 telas em `E:\PROJETOS NERAEL\27 - SQL MySQL JSON\TELAS_V2\`, cada uma com 1440×900. Usam a moldura de programa do Windows (`_MOLDURA_WINDOWS`) e um visual próprio (`sqlj.css`): fundo azul de "papel de planta", código em letra de máquina e uma faixa de conexão sempre visível abaixo da fita. A faixa é verde para TESTE e vermelha listrada para BANCO REAL do site, com cores próprias para arquivo, cópia do cérebro e MODO ALTERAR. `NAVEGACAO.md` liga cada botão a uma tela ou a uma ação descrita; um script conferiu que todos os links existem. `PESQUISA.md` tem 24 fontes. O desenho corrige as falhas de gravidade alta e média da bancada de 26 atacantes (`achados_i27.json`).

Arquitetura atualizada

Conexão: PyMySQL (MIT) para MySQL e MariaDB, sqlite3 para arquivos e DuckDB (MIT) para usar SQL direto sobre JSON e Excel. O Connector/Python da Oracle (GPL-2.0) fica de fora. As senhas vão para o Cofre do Windows (keyring).

Proteção de leitura: no banco do site a proteção vem do próprio banco, não de um filtro de texto. O usuário é só de leitura, conferido por SHOW GRANTS e sem FILE. Comandos empilhados ficam desligados. Toda consulta recebe `MAX_EXECUTION_TIME` e `LIMIT` com páginas, e as linhas acrescentadas aparecem marcadas com ». O programa conta as linhas antes e roda EXPLAIN antes; acima de 100 mil linhas lidas, pergunta. No site usa só EXPLAIN, porque o EXPLAIN ANALYZE executa a consulta.

Análise: sqlglot monta a árvore da consulta, que serve para explicar, qualificar colunas e converter dialeto. SQLFluff cuida do estilo. As versões ficam congeladas.

Escrita: só pelo Modo alterar. Ele mostra a prévia, faz o backup só das linhas afetadas e confere esse backup (contagem e sha256). A escrita roda numa transação, e no banco real é preciso digitar o nome do banco. Depois o programa volta sozinho para só leitura.

JSON: leitura aos pedaços (ijson) com o tipo de cada campo guardado e reparo só da escrita. A volta ao JSON é conferida; no Excel (openpyxl), números longos são gravados como texto.

Privacidade: resultados só na memória e pasta provisória limpa ao abrir. Backups cifrados e com prazo. O histórico guarda só a forma da consulta, com os valores trocados por ?. Colunas com dado pessoal ficam escondidas.

Processador: tudo roda no processador. Nenhuma parte precisa de placa de vídeo, e não há modelo de IA dentro do programa.

Cada tela e para que serve

1. Início: atalhos por tarefa, conexões coloridas, últimas consultas (só a forma), arquivos recentes, a sessão, avisos e a ordem de construção.

2. Conexões: dados da conexão, teste em 7 passos (porta, TLS, método de login, só leitura conferido, codificação, hospedagem compartilhada) e erros do banco em português.

3. Diagnóstico do site: o doug cola o código e os dados do painel. A tela aponta 6 problemas (porta, charset, root, erro silencioso, senha no código, injeção), mostra o código corrigido e o passo a passo.

4. Esquema: desenho do banco com chaves, motor, codificação, colunas pessoais e o dicionário de apelidos editável.

5. Perguntar: padrão fixo reconhecido, a ligação de cada palavra ao banco, a frase de conferência e o SQL com parâmetros. Diz quando não reconhece a pergunta.

6. Consulta: resultado paginado, frase de conferência, conferência das junções, custo e envio ao programa 16.

7. Plano: árvore do plano desenhada, varredura completa em vermelho e sugestão de índice (só pelo Modo alterar).

8. Explicar: linha a linha em 3 níveis, com as armadilhas de NULL, BETWEEN e JOIN interno. Devolve o .sql anotado.

9. Corrigir: separa forma (aplicada direto) de sentido (só com ok), com antes/depois do resultado e conversão de dialeto.

10. Comparar: A × B por chave, diferenças com motivo, banco-gabarito e 86 perguntas aprovadas.

11. Investigar: busca de um valor no banco todo numa leitura única. Estima cada passo, pede aprovação para os caros e termina num SELECT final.

12. JSON ↔ Tabela ↔ Excel: níveis, sub-tabelas, visões de perspectiva, reparo e conferências de ida e volta.

13. Modo alterar: prévia, checagens e nome do banco digitado.

14. Backups: só linhas afetadas, conferidos e com prazo. Desfaz só o que o programa mudou e mostra conflitos com mudanças do site.

15. Exportar: formatos, colunas pessoais escondidas, aviso LGPD, limites do Excel e arquivo travado.

16. Grafo: camadas, contradições e bateria de proteção.

17. Configurações: limites, segurança, privacidade, regras do cérebro, licenças e aparência.

18. Ajuda: modo instrução com balões e lições por nível.

Caminho entre telas

As abas da fita levam a 01, 02, 04, 05, 06, 11, 12, 14, 16, 17 e 18. A barra lateral das telas de consulta leva a Executar 06, Plano 07, Explicar 08, Corrigir 09, Comparar 10, Alterar 13, Desfazer 14 e Exportar 15. Os caminhos principais:

pergunta → resultado: 01 → 05 → 07 → 06 → 15;

número estranho: 09 → 10 → 09 → 06;

achar um dado: 11 → 06;

mudar dados: 07 ou 06 → 13 → 14, e o desfazer volta por 13 com prévia;

JSON: 12 → 15 ou 12 → 06;

site que não conecta: 03 → 02 → 04.

Ferramentas

Perguntar, Consulta, Plano, Explicar, Corrigir, Comparar, Investigar, JSON ↔ Tabela ↔ Excel, Conectar/Diagnosticar, Modo alterar, Backups/Desfazer, Exportar/Relatório, Grafo e Ajuda.

Grafo de aprendizado

O aprendizado fica em `E:\NERAEL_GEP\sqljson.gep.sqlite`, no contrato GEP V1 (gep_nos, gep_arestas, gep_variaveis, gep_episodios), em duas camadas:

sql_geral: padrões de pergunta, peças de SQL e regras genéricas, como "BETWEEN em data-hora" e "JOIN que multiplica antes de SUM". Só esta camada pode subir ao cérebro.

conexao:<impressão do esquema>: termos e colunas do cliente, com id `banco.tabela.coluna`. Uma regra só vale onde a conexão e o esquema batem.

Os episódios guardam só a forma da consulta. As correções do doug (origem douglas_feedback) reforçam ou enfraquecem pesos sem apagar nada. Uma contradição vira pergunta. A cada aprendizado roda a bateria das perguntas aprovadas; se algum resultado mudar, o aprendizado volta. As estruturas do próprio cérebro nunca viram nó, só referência ao id existente.

Como ajuda o Nerael

O programa dá ao Nerael uma região de raciocínio sobre dados com prova pelo resultado:

receitas de consulta;

armadilhas conhecidas (NULL, junção, datas);

explicação por peças;

conferência "rodou ≠ respondeu certo".

Ele também permite ler cópias das tabelas do cérebro sem risco e com os nomes conferidos no term_contract_v1. O programa não junta, não renomeia e não apaga nada.

Buracos que ainda ficam

Pergunta livre fora dos 23 padrões não é atendida. É o limite honesto sem modelo de linguagem: modelos grandes chegam a ~21% no Spider 2.0.

A leitura única não cobre tabelas MyISAM. Nelas a escrita não tem volta automática, só backup conferido e aviso.

O acento quebrado em latin1 é detectado e comparado sem acento, mas os dados continuam errados no banco.

O nome do cliente ainda sai nas exportações. Só CPF, e-mail e pagamento ficam escondidos por padrão.

O diagnóstico de código cobre PHP/PDO no desenho. Node e Python ficam para a V3.

A lista de "38 truques" e a bateria de 86 perguntas são metas de desenho e ainda precisam ser escritas e rodadas no programa real.

Os números das telas são de exemplo e não foram medidos no Nerael.

Todas as telas



tela_01_inicio.html — Início: Tela inicial com 6 atalhos de tarefa, lista de conexões com cor (TESTE verde, REAL vermelho, ARQ, CÉR), últimas consultas guardadas só pela forma (valores trocam por ?), arquivos recentes, números da sessão (escritas, consultas no site, memória), números do aprendizado, avisos (latin1, prazo de back



tela_02_conexoes.html — Conexões: Lista as conexões e mostra os dados da conexão escolhida (senha no Cofre do Windows, TLS, etiqueta REAL, limites de tempo, linhas e consultas por sessão, escrita só pelo Modo alterar). Mostra o teste em 7 passos (endereço, porta, TLS, método de login, só leitura conferido por SHOW GRANTS, codificaçã



tela_03_diagnostico_site.html — Diagnóstico do código do site: O doug cola o código de conexão (PHP/PDO) e os dados do painel da hospedagem. A tela marca 6 problemas por linha (porta no host, falta de charset, root, erro silencioso, senha no código, injeção pelo $_GET), mostra o código corrigido com + e − na margem e o passo a passo para banco no PC ou no site 



tela_04_esquema.html — Esquema: Desenho do banco (7 tabelas com chaves, chaves estrangeiras, motor InnoDB/MyISAM, codificação, colunas pessoais marcadas 🛡, apelidos em azul, avisos em laranja). Painel lateral com o dicionário editável de apelidos (vendi → vlr_liq confirmado, faturamento ambíguo), valores distintos guardados com au



tela_05_perguntar.html — Perguntar: Pergunta em português e o padrão fixo reconhecido (SOMAR … POR + filtros). Mostra a ligação de cada palavra ao banco com o motivo, pergunta quando a palavra serve para duas colunas, monta a frase de conferência antes do SQL, mostra o SQL com parâmetros (:status, :ini, :fim) e a tabela de parâmetros.



tela_06_consulta.html — Consulta (resultado): Editor com as linhas que o programa acrescenta marcadas por » (MAX_EXECUTION_TIME, LIMIT/OFFSET), contagem antes de trazer, frase de conferência com totais e nulos fora da soma, tabela paginada (10 de 312, página 1 de 32), conferência das junções (×1,00 não multiplicou), aviso de custo, resumo curto



tela_07_plano.html — Plano de execução: Árvore do EXPLAIN ANALYZE desenhada em caixas encaixadas (de baixo para cima), com tempo, linhas estimadas → reais e voltas. A varredura completa aparece em vermelho com ▲. Mostra também o texto original do banco, a explicação em português, a sugestão de índice com estimativa, e as regras: no site s



tela_08_explicar.html — Explicar: Explicação linha a linha (SQL à esquerda, frase fixa por tipo de peça à direita) em 3 níveis, com armadilhas reais: NULL fora do SUM, JOIN interno que some com órfãos, BETWEEN em data-hora, GROUP BY por id. Bloco do nível profissional. Devolve o comando anotado com comentários e trata arquivos com v



tela_09_corrigir.html — Corrigir: Antes/depois com + e − na margem. As mudanças ficam em dois grupos: forma, aplicada direto (regras SQLFluff, regra recusada desligada no projeto), e sentido, que precisa de ok (itens_pedido multiplicava ×3,05; BETWEEN perdia 41 pedidos). Mostra o resultado antes × depois no banco de teste (R$ 612 mi



tela_10_comparar.html — Comparar resultados: Compara A × B pela chave: iguais, só em A, só em B, valor diferente, diferenças com motivo provável e diferença por coluna. Mostra a bateria de gabarito (banco gabarito_27 com nulos, duplicados, datas-limite, apóstrofo; 86 perguntas, aceite = mesmas linhas, não mesmo texto) e a medição num segundo b



tela_11_investigar.html — Investigar: Série de investigação no banco do site para achar um valor no banco todo. Passo 0 abre uma leitura única (START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY). Depois mapeia as colunas de texto, estima o custo de cada uma, procura nas baratas com LIMIT 1 e 2 s e para nas caras (MyISAM 2,1 mi) espe



tela_12_json_tabela.html — JSON ↔ Tabela ↔ Excel: Abre um JSON de 48 MB aos pedaços (bloco 3/49), com a árvore de níveis e o tipo de cada campo. Repara só a escrita (BOM, vírgula, aspas simples, comentários) e pergunta sobre NaN. A tabela é editável e mostra o tipo no cabeçalho; a sub-tabela de variações é o nível 2. Tem visões de perspectiva (1 li



tela_13_alterar.html — Modo alterar (prévia e confirmação): Janela de confirmação sobre a Consulta, com faixa MODO ALTERAR e contagem para voltar a só leitura. Mostra ▲ ESTE COMANDO ALTERA DADOS NO BANCO REAL, o que muda (132 linhas, status 2 → 4), 5 linhas de amostra com − e +, transação InnoDB, backup b-0154 conferido, comando contrário guardado e espaço e



tela_14_backups.html — Backups e desfazer: Lista de backups e versões: só linhas afetadas, conferido por contagem e sha256, prazo para apagar, incompleto apagado e refeito. Mostra as versões do SQL sugerido (v1 a v4) e as regras por motor (InnoDB, MyISAM) e de disco. O desfazer seletivo confere se o site mudou as mesmas linhas (129 iguais, 3



tela_15_exportar.html — Exportar e relatório: Escolhe o formato (xlsx, CSV, JSON, relatório, só contagem) e as colunas: 🛡 escondidas por padrão, nome completo, iniciais ou código. Aviso LGPD. Prévia do relatório com a frase de conferência e o SQL explicado em anexo. Conferências: limite do Excel, 15 dígitos, arquivo aberto em outro programa (sa



tela_16_grafo.html — Grafo de aprendizado: Desenho do sqljson.gep.sqlite (contrato GEP V1) em duas camadas: sql_geral, que pode subir ao cérebro, e conexao:a91f (termos e colunas do cliente, com id banco.tabela.coluna). Mostra episódio, variável, contradição em vermelho e referência ao cérebro só por id. Traz as contagens de gep_nos, arestas



tela_17_configuracoes.html — Configurações: Limites (linhas, tempo local e site, consultas por sessão, aviso de varredura, tamanho do JSON inteiro, limiar de junção), segurança (usuário só leitura, sem comandos empilhados, bloqueio de OUTFILE/LOAD_FILE/SLEEP, volta a só leitura, digitar nome, cofre), aprendizado, privacidade, regras do banco 



tela_18_ajuda.html — Ajuda e modo instrução: A Consulta com balões amarelos, como no CIS: ferramentas laterais, faixa de conexão, linhas », frase de conferência, parâmetros, Alterar, paginação e colunas escondidas. Traz também o guia rápido em 5 passos, os atalhos (F1 liga os balões) e as lições por nível (básico, médio, profissional) usando o

Caminho entre as telas (clicou → vai para)



Falhas da bancada corrigidas neste desenho



Simulação: 300 mil ciclos de ataque e 100 mil cenários difíceis





Pesquisa (fontes)



Desenho anterior (v7.2, 15–16/11)

Texto original do Douglas: v6, seção "27 – CRIAR ANALISAR E CORRIGIR SQL| MYSQL | JSON + PERPECTIVA". Pesquisa no GitHub de 12–13/11 também está lá (não repetida aqui).





Logo proposto: SQL · JSON.



Mockup proposto pelo Claude (tela, ícones e cores próprios). Pergunta em português → consulta explicada linha a linha, resultado resumido, JSON como tabela, backup.

Estrutura lógica proposta

Pergunta → SELECT (ou série de investigação → 1 SELECT final).

Explicar e anotar cada parte; corrigir SQL (SQLFluff/sqlglot) e JSON com antes/depois.

JSON ↔ tabela editável ↔ Excel.

Conexões (local, site) com diagnóstico do que falta no código.

Backup/desfazer sempre; dados do banco só na sessão.

Mercado



Análise: juntar "perguntar, explicar, corrigir e mudar a perspectiva" num lugar é útil para o trabalho do doug. A regra de aprender as regras e descartar os dados é boa para privacidade.

Primeiros passos

1. Conectar num MySQL local de teste.

2. Perguntas em português → SQL explicado.

3. JSON ↔ tabela.

Plano completo (16/11/2026)



Arquitetura completa proposta (um programa só, com o grafo de aprendizado por baixo).

Ferramentas na mesma tela (fácil de usar)

Perguntar · Consulta · Explicar · Corrigir · JSON ↔ tabela · Excel · Conectar · Desfazer · Relatório

Buracos na lógica e como fechar



Versão híbrida: o melhor de cada um, sem as falhas



Versão híbrida proposta: juntar o que cada fonte faz bem numa tela só, acrescentar o que nenhuma tem (as ferramentas acima, o grafo de aprendizado e o uso offline) e corrigir as falhas da última coluna.

Como ajuda o Nerael

Consultar e explicar bancos e estruturas de dados (inclusive os do próprio cérebro).



↑ voltar ao índice

