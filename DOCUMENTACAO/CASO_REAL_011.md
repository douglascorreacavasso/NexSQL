# Caso Real 011 — Autocrítica e contraprovas

## Uso
Em Casos e memória, monte um plano com SELECT e resultado. Execute a recontagem e as sondagens de fontes no mesmo ambiente, instante lógico e parâmetros. Após registrar um cruzamento gerado automaticamente, surge uma contraprova de cobertura. Execute-a e cole o resultado com cabeçalho CHAVE e QUANTIDADE, mesmo quando vazio. A agenda prioriza essa contraprova. Veja o painel Autocrítica e contraprovas. Para marcar validado, conclua todos os testes, resolva conflitos, registre uma conclusão e confirme a revisão das alternativas. Grave como inconclusivo se não houver prova suficiente.

## Regras e limitações
- Para cada fonte comparável com multiplicidade e cruzamento registrado, gera o complemento por LEFT JOIN ... WHERE S.CHAVE IS NULL, utilizando a referência e a fonte do próprio plano. Não usa resultados históricos como evidência.
- Compara grupos e excedentes (soma de QUANTIDADE - 1) com a fotografia; a comparação é textual no resultado importado, pode divergir de collation/conversões do banco. Chaves nulas ou vazias recebem alerta e não são comparadas automaticamente à fotografia. Valida também se cruzamento excede os grupos de origem ou se cruzamento + complemento não recompõem a referência.
- Cobertura parcial limita a hipótese de explicação única por multiplicidade observada; cobertura integral não demonstra causalidade. Um erro de SQL não refuta uma hipótese. Fontes não comparáveis, chaves compostas e outras modalidades precisam de contraprovas manuais. Os testes de fonte isolada não reproduzem necessariamente os filtros externos.
- O registro rejeita contagens não inteiras e chaves textuais repetidas nos resultados agrupados, exceto teste de empate, que pode conter várias ordens por chave. Não guarda chaves individuais nesses resultados. A checagem de partição usa totais, não prova igualdade de conjuntos linha a linha.
- Substituir evidências remove contraprovas e cruzamentos dependentes e reabre a conclusão. Casos legados precisam reimportar a referência e cruzamentos sem a nova métrica para uma nova validação. A revisão antiga não é apagada. A confirmação humana é exigida pela interface, não é uma barreira de segurança da API local. Sem leitura semântica da conclusão, sem prova automática de causa raiz ou execução remota.

## Testes
Contrato 21/21 conjuntos; 150 populações sintéticas SQLite, três consultas por população (450 comparações com enumeração independente). Teste Chromium com assets inline e dispatch local confirmou conflito, contraprova, confirmação, gravação, reabertura e invalidação. Relatórios CASO_REAL_011_CONTRATO.json e CASO_REAL_011_UI.txt. Não houve homologação em Windows nativo nem em banco de produção.
