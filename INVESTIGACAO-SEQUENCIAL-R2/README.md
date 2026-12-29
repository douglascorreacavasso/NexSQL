# NexSQL — Investigação sequencial assistida R2 (candidato)
Integra a lógica isolada R1 à rota local manual `/api/investigation/sequence` e à página `/sequence.html`, preservando o cofre e Casos revisionados. Não executa consulta nem conecta a servidores externos. A página recebe apenas mapeamento explícito e grade agregada, separa SQL de parâmetros, fatos de hipóteses, confiança e checkpoint. Resultado final exige revisão; não valida causalidade automaticamente.

Testes locais na fonte exata do candidato anterior: 37/37 R1 e 24/24 HTTP/cofre/UI em Edge headless, com dados artificiais, incluindo bloqueio de sessão externa, rota de SQL Server não acessível, integridade da revisão, dedup, retomada e parada inconclusiva. SQL Server só geração/parser; sem instância real. 

Em uma cópia nova, execute `python -B INVESTIGACAO-SEQUENCIAL-R2/test_http_fixture.py` com Python, psutil, cryptography e Playwright. Edge headless é opcional; quando ausente, a prova registra essa limitação. O teste cria exclusivamente um perfil sintético na própria pasta R2, nunca usa perfil de produção. Não publique a pasta de perfil sintético. Nenhuma instalação ou homologação de produção foi feita.
