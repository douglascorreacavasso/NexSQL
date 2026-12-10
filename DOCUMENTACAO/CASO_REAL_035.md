# Caso 035 — investigação direta

## Antes e depois
O motor dinâmico anterior já gerava cinco sondagens para duplicidades no cenário SQL simples, reconhecia MAX, cruzava contagens e mantinha casos por cliente/ambiente. Entretanto, não havia uma tela única para três listas de período/status/cargo com matriz mensal e saída no código de concatenação. O fluxo antigo foi preservado. A nova tela usa aliases canônicos, chave organização/pessoa/período/ano/mês/ordem, vigência e seleção de última ordem. Ausência de status não implica obrigação funcional: não se exclui tipo de vínculo nem se inventa significado de status.

## Simulação e resultados
- Dados externos reais de Defensoria/DES, unidade 110: 120 linhas do relatório consolidado; 53 pares período/competência entre junho e outubro; 34 status 0, 2 status 3, 17 status nulo/ausente; 11 pessoas pela política última competência + lacunas anteriores. A política é escolha explícita, não uma regra universal.
- Teste Node sintético: concatenação, parâmetros, três consultas, chave completa, preservação de zero, vigência, transferência de período, isolamento, SQL de leitura, reparo localizado MAX, bloqueio de correção sem evidência, mensagens 451/8124.
- Teste Chromium: fluxo por botões, geração, importação por colagem, cruzamento, correção, adaptação, orientação 8124 e largura 390 px sem overflow global. Sem conexão SQL Server.
- Regressão dirigida do motor dinâmico anterior: passou. A suíte completa contrato.py excedeu o limite de execução desta sessão; não se afirma homologação integral.
- Não incluídos dados pessoais, retornos reais nem credenciais na distribuição. O código da receita CJF foi construído com base em esquema observado, não se aplica automaticamente a outros clientes. A correção do executor externo e a instalação Windows não foram homologadas.

## Erros aprendidos
451: normalizar somente collation de expressões textuais quando necessário. 8124: usar COUNT(*) e referências correlacionadas no WHERE ou pré-agregar. O sistema oferece diagnóstico, não uma alteração automática arbitrária. Para consultas livres, revise colunas e filtros e use aliases indicados; TOP 200 é amostra, não prova de cobertura. Reparo MAX localizado não corrige automaticamente junções e empates.
