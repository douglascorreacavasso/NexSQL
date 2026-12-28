# NexSQL 39.0.2 — candidato CAIN Studio R24

A análise rápida permanece manual. Quando há discrepância entre contagem esperada e retorno
fornecido, ou quando a correção conhecida se abstém, a opção CAIN (marcada por padrão, pode
desativar) procura combinações inéditas de diagnósticos agregados. Só usa tabela
encontrada no SQL, coluna de chave observada no retorno e ambas confirmadas no esquema informado.
Sem esquema e chave compatíveis, abstém. Nunca executa a consulta, conecta a banco, altera
o SELECT original, troca regras de negócio ou libera rotas profissionais bloqueadas.

R24 recebe contrato tipado sem nomes/valores/SQL. Seleciona combinações de duas métricas
com contagem total, entre nulos, chaves distintas e linhas repetidas. O receptor reproduz o
caminho tipado, rejeita identificadores não simples e constrói exclusivamente SELECT agregado
para copiar e executar manualmente somente em ambiente autorizado. Os três desenhos distintos
foram comparados com o motor de consulta nativo em fixture SQLite independente; valores
esperados 4 linhas/1 nula/2 distintas/1 repetida. Sem reexecução sobre dados do cliente.

Propostas estruturais e feedback explícito (Útil/Não útil) persistem em
`cain24-nexsql-experiencia.sqlite`, recibos deduplicados, sem SQL, dados, nomes de tabela/coluna,
credenciais ou retorno. Grafo de CAIN R17 original, separado do NexSQL, atualiza peso de acerto/erro
e ordena as sugestões futuras. Não é treinamento neural profundo ou promoção de pesos; o core 3D
e seus pulsos não são acionados. Sem ganho universal comprovado. Node local necessário só para CAIN.
A cópia original do motor tem 33 hashes verificados.

21 gates HTTP/fixture e UI local Edge: 3 alternativas automáticas por divergência, feedback,
SQL original preservado, guarda de entrada obsoleta, zero erro JS, nenhuma requisição de aplicação externa.
Regressões do modo manual preservadas. CI inclui build e teste de instalação QA do executável,
sem acesso a dados reais. Versão 39.0.1 publicada permanece separada até o artefato 39.0.2 ser validado.

