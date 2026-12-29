# NexSQL — investigação sequencial assistida R1 (candidato)
Motor declarativo isolado para falta de saída em um relatório, com três camadas explicitamente mapeadas: relatório, fonte diária e revisão/aprovação. Não descobre regras arbitrárias. Nenhuma execução automática ou conexão externa; o operador executa os SELECTs parametrizados em ambiente autorizado e fornece apenas as contagens agrupadas. A regra e o snapshot são declarações cuja origem precisa ser validada.

- Agrupa verificações em até três consultas, com parâmetros separados do SQL.
- Revisa hipóteses, mantém fatos/recibos, verifica a fotografia de referência, interrompe se inconclusivo.
- Adaptador de Casos usa a API de memória existente, sem validar automaticamente uma conclusão.
- SQLite em memória foi executado nos testes. SQL Server foi apenas gerado e analisado pelo parser já existente; não é prova de conexão real.
- O hash do checkpoint não autentica evidência externa. Exige verificação da proveniência das fontes, regra e collation.
- Sem instalação, sem alteração de produção, sem dados reais. Não há integração GUI/rota nesta entrega R1.

## Teste
Requer Python com psutil e Node. A partir da pasta deste candidato, execute `python -B test_fixture.py` em uma cópia de trabalho nova; cria somente `prova.json` com métricas agregadas sintéticas. O teste falha de propósito se já existir recibo com o mesmo nome, evitando sobrescrever evidências. Nenhum banco externo é acessado. A base dos módulos do NexSQL é verificada por hashes.

Os testes reproduzem a fixture artificial de relatório vazio, fonte com dados e condição de aprovação ausente; a conclusão é apenas coerência com a regra declarada, não causalidade.
