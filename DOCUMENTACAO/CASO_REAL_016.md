# Caso Real 016 — Regras de negócio

Base: ZIP 015, preservado. Módulos `APP/web/js/nucleo/negocio.js`, `APP/web/js/modulos/negocio.js`, `APP/negocio.py`. Integração com Casos e memória e a mesma base SQLite. A linhagem agora expõe o estado de cada dependência de expressão calculada, para rejeitar uma origem que já foi calculada em subconsulta.

## Uso
1. Abra Regras de negócio ou o atalho da tela Casos e memória (transfere contexto, data e SQL).
2. Clique Analisar regras. O relatório distingue classificação observada, compatível com contrato e divergente; nada é gravado por analisar.
3. Em Revisar / cadastrar contrato, informe rótulos esperados para NULL/não NULL, significado funcional e fonte da confirmação. Confirme explicitamente antes de gravar. Não inclua dados pessoais.
4. Em uma nova consulta, use o mesmo cliente e ambiente e a data da fotografia. Compare as classificações. Para atualizar o contrato, consulte a revisão e altere os rótulos ou significado. Desmarque ativo para descontinuar sem apagar o histórico.

## Caso inicial
`CASE WHEN C.CBR_STATUS IS NULL THEN 'NÃO ENVIADO' ELSE 'ENVIADO' END STATUS_ENVIO` foi reconhecido na consulta original estrutural completa, com origem `M4CBR_CJF_ENVFOLHA.CBR_STATUS` por `C -> X`. A lógica classifica como enviado qualquer valor não nulo, inclusive 0, e não enviado tanto um NULL armazenado quanto um NULL introduzido pelo LEFT JOIN. Não há prova de que 0 signifique sucesso, nem de que a ausência de registro seja a mesma coisa que status nulo. Não foi cadastrado contrato real nem armazenado resultado de funcionários.

## Persistência e limites
Identidade do contrato: cliente/ambiente normalizados como nos casos, nomes físicos e alias de saída comparados exatamente (sensíveis a caixa). Data observada ISO, data de recebimento separada, revisões imutáveis, rejeição de atualização retroativa e concorrente desatualizada; desativação preserva versões anteriores. A leitura seleciona última revisão até a data informada. O significado e a fonte são declaração do analista, não evidência automaticamente verificada. Contratos referem-se ao valor projetado e à classificação, não à existência física. O mesmo nome de saída pode ter significado distinto em consultas distintas; revisar aplicabilidade e granularidade. Não há vinculação à assinatura integral do SELECT. Não há criptografia própria ou exclusão específica do histórico de contratos nesta versão.

Reconhece somente CASE binário IS [NOT] NULL, rótulos literais de texto, alias explícito ou implícito identificável, origem direta ou por curinga único resolvido pela linhagem. Não interpreta CASE múltiplo, expressões arbitrárias, códigos de status, regras compostas, operações de conjuntos, colunas de saída ambíguas ou curinga no SELECT principal. Não integra os contratos automaticamente ao tradutor português → SQL nem ao planejador. Compatibilidade é igualdade dos rótulos no padrão suportado, não prova de equivalência ou validade funcional. Nenhum SQL é executado no banco real.

## Verificação
- `node APP/testes/t_negocio.js`: classificação, inversão IS NOT NULL, divergência, regra inativa, ambiguidade, rejeição de estruturas não suportadas, 100 variações de nomes e estrutura do primeiro SELECT sem linhas pessoais.
- `python APP/testes/test_negocio.py`: 4 testes, versionamento, data histórica, isolamento, rejeições, desativação.
- `python APP/contrato.py`: 27/27 conjuntos (relatório JSON).
- `python APP/testes/test_ui_negocio.py`: Chromium com backend local por dispatch; cadastro, confirmação, divergência, revisão, leitura histórica, isolamento e invalidação. Não é teste de instalador Windows nem de banco de produção.
