# Caso Real 018 — reconstrução de filtros, parâmetros e vigências

## Objetivo e fluxo
A ferramenta **Causa raiz** (também acessível por Casos e memória) ganhou a opção **Decompor condições do WHERE (preservar OR e BETWEEN)**. Informe o SELECT e de uma a quatro colunas simples da fonte inicial. Marque a opção, clique Decompor SELECT e examine o mapa dos filtros. Execute manualmente as consultas diagnósticas somente em ambiente autorizado, com a mesma fotografia, permissões e valores de parâmetros. Cole os resultados agrupados com cabeçalho K1, Z1, ..., N. A ferramenta compara as perdas por chave em cada prefixo cumulativo. Alterar SQL, chave ou opção invalida o plano. Exportação JSON contém métricas, contexto e resumo de quantidade dos filtros, sem linhas ou valores de chaves individuais. Desmarcar a opção preserva o comportamento anterior.

## Regras implementadas
- Separa somente AND na raiz lógica do WHERE (inclusive após remover parênteses externos balanceados). OR na raiz permanece indivisível. O AND que pertence a BETWEEN e os operadores internos a CASE, parênteses e subconsultas não separam condições.
- Mantém texto de cada condição, monta prefixos cumulativos entre parênteses e preserva literalmente a última consulta de estágio da versão 017, incluindo o WHERE completo. Não altera ON, subconsultas nem o SELECT original. O resultado de cada prefixo é condicionado às expressões anteriores: não mede efeito isolado, causalidade funcional ou ordem física.
- Identifica potenciais filtros opcionais por testes de NULL em ramos de OR com literais ou variáveis @. Os valores não são substituídos. NULL IS NULL é verdadeiro; literais não nulos produzem falso em lógica padrão, ressalvado literal vazio dependente de dialeto. Comparações diretas com NULL recebem aviso de UNKNOWN em lógica padrão. Parâmetros posicionais e marcadores não suportados (como ?, : e $ fora de literais) bloqueiam o novo plano, para evitar alterar vinculação. Operadores ambíguos como XOR, ||, && preservam o WHERE integral.
- Identifica literais temporais e BETWEEN; não infere vigência de negócio nem corrige datas automaticamente. As subconsultas são preservadas e não investigadas internamente.

## Primeiro desafio real
Com chave SCO_ID_HR, o motor gera sete estágios: fonte inicial, INNER JOIN, LEFT JOIN e quatro filtros cumulativos: 1=1; grupo de período e ausência de envio; grupo de filtro opcional por pessoa; grupo de filtro por unidade 110. Os dois limites ODBC são preservados. O grupo de pessoa contém NULL IS NULL, verdadeiro para os valores recebidos; o teste '110' IS NULL é falso. O primeiro estágio de filtro contém apenas 1=1; o último mantém a consulta de estágio final da 017. Os estágios iniciais não estão restritos à unidade 110 e podem ter grande custo. O resultado fornecido contém 23 linhas, 12 pessoas e 11 linhas excedentes; sem evidências intermediárias reais, não é possível atribuir perdas ou duplicidades a uma causa específica.

## Limites
Herda o subconjunto da versão 017 (SELECT único, fonte inicial física, INNER/LEFT JOIN, sem DISTINCT, agregações externas, UNION, CTE externa, comentários, paginação ou identificadores delimitados). Até 24 condições principais; acima disso mantém o WHERE completo. Não interpreta todos os dialetos, funções, parâmetros ou lógica de negócio. Expressões voláteis, erros de avaliação, concorrência, conversões, collation e parâmetros podem invalidar a comparação. Até 200 mil grupos e 10 MB por evidência. A memória SQLite não recebe automaticamente as evidências desta ferramenta. Não executa SQL automaticamente. Não é um tradutor completo. Não houve teste em Windows nativo ou banco real.

## Testes executados
- `node APP/testes/t_filtros.js`: estrutura do SELECT real, casos com OR, BETWEEN, NOT, CASE, texto, subconsultas, operadores ambíguos e parâmetros; 150 populações sintéticas, 900 consultas SQLite comparadas com cálculo independente de grupos, 600 transições de filtros conferidas.
- `python APP/contrato.py`: 29/29 conjuntos aprovados.
- `python APP/testes/test_ui_filtros.py`: Chromium, mapa de filtros, opção cumulativa, evidências, preservação do SQL, invalidação e retorno ao modo anterior.
