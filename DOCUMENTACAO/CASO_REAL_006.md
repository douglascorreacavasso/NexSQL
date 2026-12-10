# Caso Real 006 — Cardinalidade e validação observacional

## Fluxo
1. Abra cliente e ambiente em Casos e memória; informe objetivo, SQL e, se disponível, resultado.
2. Monte o plano. Em Investigar cardinalidade dos JOINs deste SELECT, clique em Adicionar perfil bilateral. Também disponível no mapa relacional de casos gravados: Gerar testes desta relação → Acrescentar perfil bilateral ao caso.
3. Copie e revise o SQL. Execute manualmente em contexto autorizado, com tipos e regras de comparação compatíveis e fotografia consistente. A consulta pode fazer leituras completas e agregações custosas; não é executada automaticamente.
4. Cole a saída completa com cabeçalho, exatamente duas linhas A e B. O título indica as fontes físicas em ordem canônica. Não altere a consulta nem misture fotografias. A validação rejeita formatos, contagens e algumas inconsistências impossíveis, mas não autentica a proveniência.
5. Examine métricas e grave revisão. O mapa do contexto mostra perfis dos casos em suas últimas revisões, como referências históricas datadas, não como prova de FK. Revisões antigas continuam no histórico; novo resultado invalida evidências da fotografia anterior conforme o fluxo existente.

## Fórmulas
Para cada chave não nula k, sejam a(k), b(k) suas multiplicidades. Chaves compostas com qualquer componente NULL não encontram par em igualdade SQL convencional. A e B são agrupadas antes da junção. Sob igualdade compatível com o agrupamento em ambos os lados:
- P = soma de a(k)*b(k) para chaves em comum.
- UA = total A menos linhas A com par; UB análogo.
- INNER = P; LEFT = P+UA; RIGHT = P+UB; FULL = P+UA+UB.
- Excedentes entre linhas com par por direção: P − linhas casadas daquele lado.
- Cardinalidade global observada: máximos das multiplicidades não nulas em A/B; cardinalidade casada: máximos apenas nas chaves em comum. Máximo 1 representa 1, maior que 1 representa N. Se um dos máximos é zero, classificação indeterminada. N:N significa que ambos os lados têm alguma multiplicidade; não implica que ambos os máximos ocorram na mesma chave.

Exemplo sintético: A com 4 linhas, 2 com par, B com 4 linhas, 3 com par; uma chave com multiplicidades 2 e 3. Resultado INNER 6, LEFT 8, RIGHT 7, FULL 9; excedentes entre linhas com par 4 em A e 3 em B. Não representa o resultado do banco do cliente.

## Limites
Perfil das fontes físicas completas: não reproduz filtros, projeções, vigências, agregações ou demais JOINs do SELECT original. Não comprova integridade referencial declarada nem causalidade para as 23 linhas do primeiro caso real. Não suporta automaticamente operadores não-equi, autorrelações, relações ambíguas ou comparações com conversões/collations que façam grupos de um lado casar com múltiplos grupos do outro. SQL genérico validado em SQLite; outros dialetos, contagens muito grandes (incluindo overflow de COUNT/SUM do banco), permissões, isolamento e custo devem ser revisados. O parser recusa contagens fora do intervalo seguro de inteiros JS; não executa consultas reais. Armazenamento local sem criptografia própria; somente métricas do perfil, não valores de chave, são persistidas. O perfil vem de resultados colados pelo analista, não de metadados autenticados.

## Testes
- Contrato: 16 conjuntos aprovados (JSON em RESULTADOS_TESTES).
- 250 populações determinísticas sintéticas SQLite com chaves compostas, valores nulos, vazios de população e duplicidades: quatro contagens JOIN comparadas por população, além de métricas por fonte.
- JavaScript: classificação global e casada, ausência de correspondência, projeções de JOIN, rejeição de dados inválidos.
- Chromium: fluxo de caso atual, evidência, persistência, mapa e reabertura, assets inline e dispatch local. Primeiro teste falhou por seletor da automação; seletor corrigido e repetição aprovada. Não homologado no Windows nativo nem em banco real.
