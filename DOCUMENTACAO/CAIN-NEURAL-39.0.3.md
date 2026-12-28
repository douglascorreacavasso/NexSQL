# NexSQL 39.0.3 — receptor neural CAIN (candidato)

Mantém o diagnóstico agregado 39.0.2 e o modo manual. A nova opção de validar
contagens para CAIN requer as três propostas do mesmo lote, preenchimento manual
de suas colunas agregadas (inteiros não negativos) e confirmação explícita
do mesmo snapshot autorizado. Nenhuma consulta é executada pelo NexSQL,
nenhuma conexão ou credencial é enviada e nenhum SQL original é alterado.

O rótulo independente é somente a coerência aritmética **dos resultados
informados pelo usuário**: contagem total igual nos três resultados, métricas
sobrepostas iguais, limites não negativos e compatíveis com o total, e identidade
total = nulos + distintos + repetidos. Erro de formato ou falta de dado causa
abstenção, não negativo. Não certifica procedência do banco, semântica SQL,
identidade do snapshot ou verdade de regras de negócio; não confundir consistência
de números com qualidade do banco. A identidade é testável por matemática,
mas a origem continua declarada manualmente.

Oito descritores normalizados **anteriores** às novas consultas são obtidos do
diagnóstico original (discrepância de contagem, nulos, repetições, distintos,
largura de cabeçalho, dialeto, modo e número de tabelas). Um único exemplo por lote
de três resultados; recibo das flags, fingerprint agregado e ciclo, sem tabelas,
colunas, SQL, contagens originais ou registros brutos persistidos. Lotes repetidos
e evidências com fingerprint já visto são recusados. Rede MLP autêntica CAIN
R17/laboratory via receptor v2 com snapshot canonical estável, modelo separado
de NexSQL, grafo CAIN separado das expressões antigas. Nenhum peso, treino ou
grafo do NexSQL é combinado.

Cold start exige 20 exemplos, cinco ciclos e classes em treino/reserva fixa. O score
fica desativado até prova independente no domínio. Testes locais: 15 novos gates
incluem uma fixture coerente em SQLite independente e uma fixture de resultados
contraditórios sintéticos, sem treino. A interface real de browser recebeu
três contagens manuais e exibiu cold-start com uma amostra sintética.
Não há demonstração de aprendizado em dados reais, alteração de pesos ou melhoria
de qualidade SQL; estado sintético de QA não acompanha versão publicada.
39.0.2 permanece histórico; 39.0.3 candidato Windows em CI. Sem instalação local
existente identificada, não criamos duplicata.

