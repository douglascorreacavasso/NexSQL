# Caso Real 009 — Planejador inteligente de investigações

## Uso
Abra **Casos e memória**, selecione cliente/ambiente, preencha objetivo, modalidade, SELECT e resultado. Clique em **Montar / atualizar plano**. O cartão **Planejador inteligente — próximo passo** mostra a agenda, a razão da prioridade e atalhos para ferramentas relevantes. **Ir ao próximo teste** focaliza o campo de resultado correspondente. Execute o SQL apenas no ambiente autorizado. Registre resultados com cabeçalho ou o erro; grave a revisão com consentimento. A agenda é recalculada ao receber evidências e ao reabrir a revisão; não armazena uma segunda cópia dos dados.

## Motor
`APP/web/js/nucleo/planejador.js`: função pura `agenda(plano,evidencias,contexto)`. Classifica testes em referência, cruzamento, empate, fonte, cardinalidade, temporal, ausência, manual e outros. Prioridade base por modalidade (100, 90, ...; demais 30), +15 para referência se há excedentes e +35 para cruzamento com dependências positivas. Empates resolvidos pelo identificador. A pontuação é heurística, não probabilidade. Testes prontos têm precedência sobre erros; dependências ausentes, erros ou ciclos bloqueiam descendentes. Limite de profundidade de 128. A geração de cruzamentos permanece no motor investigativo anterior, com invalidação de descendentes quando se substitui uma evidência. O módulo não executa SQL automaticamente.

Atalhos condicionais: comparação, perfil temporal, cardinalidade, engenharia reversa, linhagem e ramo manual. A modalidade é escolhida pelo analista; o texto livre não é interpretado semanticamente. O planejador não decide chaves funcionais ou convenções de vigência sem confirmação. Pontuação e agenda são recalculadas sobre o plano e evidências armazenados por cliente/ambiente. O catálogo histórico continua acessível, mas não altera automaticamente as pontuações. Não há aprendizagem autônoma de estratégias nesta etapa.

## Validação
- `python APP/contrato.py`: 19 conjuntos de regressão, incluindo `t_planejador.js` (prioridades, erros, dependências, atalhos, 300 permutações determinísticas).
- `python APP/testes/test_ui_planejador.py`: Chromium com recursos inline e chamada local ao backend; registra erro, segue teste independente, registra evidências, prioriza cruzamento, grava e reabre.
- Testes sintéticos. Sem execução em Windows nativo, SQL Server/MySQL real ou teste com usuários finais. Não substitui revisão do analista, nem comprova causalidade.
