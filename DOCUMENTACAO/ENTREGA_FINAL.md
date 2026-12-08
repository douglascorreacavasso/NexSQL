# SQL Perspectiva — revisão final da V4
## Alterações efetivamente aplicadas
- Preservados os 30 módulos, motores e contratos anteriores.
- Comparação estrutural inclui definições SQL de views, triggers, índices e tabelas. Diferenças de formatação podem ser sinalizadas; não implica equivalência semântica.
- Medição de evidência de relação: cobertura dos valores não nulos e unicidade do destino. Não cria constraints, não presume causalidade.
- Validação de migração ADD/DROP COLUMN em cópia descartável com verificação de metadados e quick_check. Limite 32 MiB. Não executa na origem. Não resolve migrações gerais nem garante igualdade de dados.
- Validação do tipo de documento JSON, serialização do acesso ao grafo, comparação de token em tempo constante, timeout de POST e rejeição de Transfer-Encoding.
- Inicialização verifica versão Python; caminho de dados fora do bundle compilado; preparação de build e CI Windows/Linux, ainda não executados no GitHub.
## Verificação local
FINAL_REGRESSAO.json: 45 testes Python, 68 gabaritos e testes JS complementares. FINAL_500000.json: nova execução de 500 mil propriedades, 150 mil adversariais, zero falhas. FINAL_UI.json: 54 verificações Chromium isoladas, zero erros JS. Teste HTTP real separado na regressão. O conjunto determinístico reutiliza a semente V4; não representa novas 500 mil situações independentes.
## Pendências que não devem ser declaradas prontas
- Homologação em MySQL/MariaDB e SQL Server reais, Windows e integração Nerael/GEP, BIM, OCROTA, Triângulo. Escrita remota bloqueada.
- Instalador único autossuficiente não compilado. Build experimental e CI são preparativos, não executável entregue.
- Conversão de dialetos aproximada, migração restrita a adição de coluna, edição massiva JSON via CLI, aprendizado supervisionado (sem reescrita automática), privacidade heurística. Consultar ENTREGA_V4.md para a matriz dos 20 itens.
- Não é auditoria de segurança de produção; nenhuma promessa de anonimização irreversível.
- Licença do código original e e-mail do autor não fornecidos.


## Revisão de distribuição
A instalação PowerShell anterior foi substituída por INICIAR.bat e APP/inicializar.py. O histórico de testes permanece válido para a versão de motores preservada; veja INSTALACAO_EXECUCAO.md para o procedimento atual.
