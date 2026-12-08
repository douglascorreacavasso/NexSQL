# Regras de continuidade para IA

1. Leia `AUDITORIA_E_STATUS.md` e código real antes de alterar. O Word e a pesquisa são históricos; versões e melhorias observadas no código têm precedência.
2. Preserve os motores JS originais e os 68 gabaritos existentes. Não substitua implementação por mockups. Faça mudanças incrementais.
3. Nunca use banco real para testes de escrita. SQL livre remoto e escrita remota não estão habilitados. Teste local antes de mudar limites ou controles.
4. Dados de sessão, senhas e SQL real não entram no grafo ou nos relatórios. Feedback é sobre IDs genéricos. Não exportar ao Nerael até validar contrato GEP e autorização.
5. Diferencie análise sintática, resultado de execução, equivalência de amostra e equivalência semântica universal. Não declarar que uma correção é segura só por passar em um cenário.
6. Em JSON, preservar tipos, números grandes, campos ausentes e estrutura. Testar canários, casos inéditos e ida/volta. Em XLSX/CSV, impedir fórmula injetada e perdas de identificador.
7. Depois de cada mudança, rode o contrato e testes relevantes, compare com o baseline, documente falhas e próximo passo. Não registrar teste não executado como aprovado.
8. Leia `INTERFACE.md` antes de integrar BIM/Triângulo. Não alterar outros projetos sem autorização. Aplique a regra de maturidade e mantenha propostas claramente identificadas.
