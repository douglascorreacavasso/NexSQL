# Caso real 001 — formatação corporativa e investigação de duplicidades

- Novo perfil Corporativo (vírgula inicial), padrão da tela Início; Convencional continua em Opções detalhadas. Use Só formatado para copiar sem comentários. Recuo convencional só controla o perfil convencional.
- Perfil inicial para SELECT único sem comentários; demais comandos e comentários usam o formatador convencional. Não pretende reproduzir cada caractere de um formatador externo. Preserva BETWEEN ... AND na mesma linha e indentação uniforme. Não altera filtros, JOINs, DISTINCT, agregações ou parâmetros. A prévia avisa se um fragmento qualificado precisou receber SELECT.
- Literais ODBC D/T/TS são unidades léxicas; análise de referências e agregações não entra no escopo de outra subconsulta.
- Investigação: identificadores com _ID_ são candidatos de chave, priorizando mais valores distintos entre candidatos de mesma força. Cópias idênticas na projeção não comprovam a origem do multiplicador.
- Teste automatizado `node APP/testes/t_caso_corporativo.js`: dados sintéticos reproduzem a estrutura do caso e a distribuição 23 linhas / 12 pessoas / 8 grupos repetidos / 11 extras. Nenhum nome ou ID de pessoa real foi incluído. Incluído no contrato.
- Validação de produção: não realizada. Ambiente real, esquema, regras de vigência e critério de desempate não foram fornecidos. Não foi executado SQL no banco do usuário.
