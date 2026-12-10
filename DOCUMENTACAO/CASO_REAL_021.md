# Caso Real 021 — investigação paralela por hipóteses

## Utilização
Em **Casos e memória**, abra o cliente/ambiente, monte o plano e procure **Investigação paralela — hipóteses concorrentes**. Cada fonte diagnosticada gera um ramo; os testes de empate, cruzamento e contraprova relacionados aparecem nele. A referência original é compartilhada. A frente de trabalho mostra testes prontos distintos, com atalhos para registrar resultados. Execute-os manualmente no banco autorizado e sob a mesma fotografia lógica. Um erro não bloqueia testes independentes. Em **Criar hipótese alternativa**, informe um título e selecione testes já existentes. É possível incluir um teste manual pelo fluxo anterior e depois associá-lo a um ramo. Grave a revisão com consentimento para persistir a configuração e evidências; remover uma hipótese não apaga testes ou evidências. Atualizar a fotografia reconstrói as hipóteses automáticas e não copia as hipóteses manuais, para evitar vínculos desatualizados.

## Implementação e segurança lógica
- O módulo hipoteses.js usa IDs do plano atual, expande dependências e associa os testes gerados de cada fonte. Compartilhamento por identidade do teste no mesmo caso/revisão, nunca por similaridade do SQL, nem entre ambientes.
- A agenda existente continua decidindo disponibilidade e prioridade; a frente de trabalho reúne os testes prontos sem repetição, inclusive quando vários ramos aguardam o mesmo teste. Não há execução concorrente automática.
- A interpretação automática de cobertura vem da autocrítica existente; ramos manuais não inferem causalidade. A cobertura de ramos pode se sobrepor e não deve ser somada. A conclusão global mantém os bloqueios existentes e exige revisão de vínculos manuais desaparecidos. O bloqueio adicional é na interface.
- Alterar evidência usa a invalidação transitiva existente; ramos automáticos são recalculados. Se um teste manualmente vinculado desaparecer, o ramo indica revisão necessária. Remover o ramo não altera evidências. A configuração manual é armazenada no JSON da revisão SQLite do caso, sob o controle de contexto e revisão já existente.

## Testes executados
- `node testes/t_hipoteses.js`: verificações direcionadas e 243 combinações de estados (pendente, indício e erro) comparadas com a ordem invertida; verifica unicidade dos testes prontos, dependências, criação manual e vínculos ausentes. Caso estrutural equivalente ao primeiro SELECT: 3 ramos, 5 testes prontos distintos, uma referência compartilhada.
- `python contrato.py`: 33/33 conjuntos aprovados.
- `python testes/test_ui_hipoteses.py`: Chromium com assets inline e dispatch local, SQLite real temporário; criação de hipótese, erro isolado, navegação, gravação, reabertura, invalidação e retirada aprovados.
- Reteste adicional das interfaces antigas de autocrítica e receitas não terminou no limite da ferramenta; não contabilizado como aprovado. O relatório de regressão do contrato permanece aprovado.

## Limites
Até 32 hipóteses manuais e 64 testes selecionados por hipótese. A investigação paralela organiza o plano; não inventa novas hipóteses semânticas nem executa SQL em paralelo. A comparação causal entre ramos é limitada à autocrítica existente, sem cálculo de interseções de conjuntos entre causas. Não há confirmação de causa raiz no banco do cliente. A memória permanece sem criptografia própria; Windows nativo e banco de produção não homologados. Tradutores português→SQL e entre dialetos inalterados.
