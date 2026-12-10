# Caso Real 010 — aprendizado reutilizável de estratégias

## Uso
1. Abra um cliente e ambiente, informe objetivo, modalidade, SQL e fotografia.
2. Monte o plano. A seção Aprendizado de estratégias mostra casos comparáveis, famílias de testes, erros de execução históricos, ajuste e até 12 sequências de casos validados.
3. Execute os testes no ambiente autorizado, registre evidências e, quando todos os testes estiverem concluídos sem erro, registre uma conclusão revisada e marque validado. A gravação alimenta o histórico para novos casos.
4. Use Desativar influência do histórico para comparar a agenda original. Atualizar estratégias consulta novamente a memória local. O controle de influência vale para a sessão do caso.

## Regra implementada
- Mesma chave normalizada de cliente e ambiente, mesma modalidade e pelo menos uma fonte física em comum. Não funde nomes qualificados e não qualificados. Exclui o próprio caso, fotografias posteriores e casos excluídos. Usa a última revisão (uma revisão atual aberta retira a validação anterior).
- Uma contribuição por caso e família, não por linha ou revisão. Conta famílias concluídas em casos marcados validados, com conclusão e todos os testes com evidência reconhecida. Resultado sem indício conta como teste concluído, não como falha.
- Erros registrados em até 20 revisões comparáveis por caso contam como atrito de execução, inclusive após correção. Erro não refuta hipótese e não comprova uma estratégia ruim.
- Ajuste = max(-8, min(12, 3 * casos validados - 2 * casos com erro)). Referência inicial, manual e outros não recebem ajuste. Bloqueios e dependências não mudam. Não é probabilidade nem atribuição causal.
- Até 200 casos recentes do contexto são examinados antes da filtragem por modalidade e fonte, até 12 sequências com 40 etapas por exemplo. Ordenação histórica pela data de registro da evidência (não mede duração). Dados antigos sem evidências compatíveis não contribuem para validação.
- A API devolve somente indicadores, identificadores e famílias de testes, não SQL histórico, conclusões, notas ou linhas. Não cria banco adicional, não executa SQL remoto nem promove resultados passados a evidências atuais. A base SQLite existente permanece local e sem criptografia própria.
- A influência é consultada ao montar/reabrir o plano ou acionar atualização; alterações simultâneas em outra janela exigem atualizar estratégias. Não há aprendizagem semântica, extração de novas regras executáveis, compartilhamento entre clientes nem medição de eficiência causal. Sequências são recomendações históricas, não reprodução automática de consultas.

## Verificação
- Contrato: 20/20 conjuntos; 5 novos testes Python específicos e novas asserções do planejador Node. Relatório CASO_REAL_010_CONTRATO.json.
- Chromium: fluxo de histórico com quatro casos sintéticos, ajuste, desligamento, gravação e reabertura, usando interface real com dispatch local. Relatório CASO_REAL_010_UI.txt.
- Sem homologação Windows ou conexão ao banco de produção. Nenhum dado pessoal do primeiro caso incluído nos testes.
