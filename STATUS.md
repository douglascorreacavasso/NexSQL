<!-- PLANO-MELHORIAS-2026-12-21 -->
# STATUS — NexSQL

**Status oficial:** ATIVO
**Atualizado em:** 21/12/2026 (plano de melhorias consolidado)

**Prioridade no plano:** Melhoria de segurança

## Checklist (lista fechada — sem feature nova no meio)

- [ ] Bloquear escrita por padrão no nível da conexão (usuário/conn read-only), não só no prompt
- [ ] Separar no README o histórico V3 da atualização de 30 módulos

## Por quê

Segurança de banco não pode depender de disciplina de prompt.

<!-- EXECUCAO-2026-12-21 -->
## Execução 21/12/2026

- Auditado: escrita já bloqueada na conexão — SQLite com `PRAGMA query_only=ON`, SQL Server com `readonly=True` e `ApplicationIntent=ReadOnly`, a origem abre com `mode=ro`. Nenhum código alterado.

---
Plano mestre: `DOCUMENTA-O-BASE/PLANO-MELHORIAS-2026-12.md`
