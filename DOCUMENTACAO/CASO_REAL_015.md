# Caso Real 015 — interpretação de objetivos

Base: distribuição 014, preservada em arquivo separado. Novo módulo local `APP/web/js/nucleo/intencao.js` e integração em Casos e memória. Não realiza execução nem envia dados a terceiros.

## Como usar
1. Abra Casos e memória e informe cliente e ambiente.
2. Descreva em português o objetivo; clique em **Interpretar objetivo**.
3. Examine os sinais reconhecidos e clique em **Usar [modalidade]**. Se houver várias alternativas, escolha a primeira a investigar; nenhuma é aplicada automaticamente.
4. Cole SELECT, chave e resultado quando disponível. Monte o plano e prossiga normalmente.
5. Se o objetivo mudar, remonte o plano antes de gravar. Alterações de objetivo não reaproveitam automaticamente a conclusão e as evidências anteriores como se fossem atuais.

## Traduções: comparação de arquivos
Comparação direta entre NexSQL.zip e 014: `descrever.js` (português → SQL) e `regras.js` (diagnóstico e sugestões de dialeto) são idênticos em bytes. `explicador.js` difere na passagem de opções de formatação para a anotação; o diff por linhas não mostrou novas regras de explicação. Lexer, estrutura e formatador diferem; isso não comprova equivalência de tradução semântica. A versão 015 adiciona tradução de objetivos para modalidades investigativas, não substitui esses módulos. Conversão integral entre dialetos ainda não demonstrada.

## Limites
Classificador baseado em padrões e pesos, em português, 11 modalidades reconhecíveis mais Livre/manual. Os pesos não são probabilidades. A interpretação de negações é limitada a formas explícitas e alguns pedidos mistos podem ser mal classificados. Pedidos de escrita reconhecidos não geram recomendações; isto não é um controle de segurança geral. A modalidade é confirmada pelo usuário. Sem aprendizado automático de vocabulário, sem resolução de entidades específicas nem interpretação geral de negócio. O motor de linguagem natural não gera SQL novo diretamente; ele encaminha ao planejador existente, sujeito aos limites das receitas. Testes sintéticos, sem banco de produção nem Windows nativo.

## Verificações
- `node APP/testes/t_intencao.js`: 147 verificações, incluindo 44 frases e variações de capitalização/acentuação, ambiguidade, negação explícita, pedidos de escrita, objetivo vazio e integração com o planejador.
- `python APP/contrato.py`: 25 conjuntos aprovados (relatório JSON).
- `python APP/testes/test_ui_intencao.py`: Chromium, fluxo com backend local por dispatch; confirmação, plano, persistência, alternativas, invalidação e ausência de botões de recomendação em pedido de escrita reconhecido.
- Não executado: teste de usabilidade humano, tradução de dialetos em bancos reais, instalador Windows.
