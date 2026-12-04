# NOTES — ActionMeet AI

Memória de trabalho do projeto. A fonte da verdade do roadmap é
[`docs/plan/implementation-waves.md`](docs/plan/implementation-waves.md), e a tabela
abaixo espelha a coluna Status de lá.

## Status atual

- **Data:** 2026-12-04
- **Etapa:** Fundação da API — [spec 0001](docs/specs/0001-api-foundation.md) (aprovada).
- **Branch:** `feat/api-foundation`.
- **Concluídas:** Onda 0 (docs e contrato, `40335c1`) e Onda 1 (monorepo e scaffold, `38a62a7`).
  Gates verificados pelo gerente sem cache (lint, typecheck, test, build: 4/4).
- **Em andamento:** Onda 4 (wk2, health + Swagger + contrato). Ondas 2, 3 e 5 concluídas.
- **Próximo passo:** Onda 6 (verificação final e PR) depois da Onda 4.
- **Bloqueios:** nenhum. Os pedidos de aprovação dos workers caem na reserva do usuário
  (sandbox somente leitura), o que exige o usuário no terminal de cada worker.

## Roadmap (espelho de `docs/plan/implementation-waves.md`)

| Onda | Entrega                                                                                              | Responsável                         | Depende de | Paralela com | Status |
| ---- | ---------------------------------------------------------------------------------------------------- | ----------------------------------- | ---------- | ------------ | ------ |
| 0    | Contrato OpenAPI, ADRs, `AGENTS.md`/`CLAUDE.md`/`NOTES.md`/`README.md`                               | Claude (gerente)                    | —          | 1            | ✅     |
| 1    | Monorepo + scaffold NestJS (TS estrito, lint, Prettier, Vitest, Turbo, todas as dependências)        | **wk1**                             | — ¹        | 0, 5         | ✅     |
| 2    | Configuração: validação de env com Zod + `.env.example`                                              | **wk2**                             | 1          | 5            | ✅     |
| 3    | Plataforma HTTP: erros RFC 9457, baseline OWASP (helmet, throttler, CORS off), request-id, logs JSON | **wk1**                             | 2          | 5            | ✅     |
| 4    | Slice `health` + Swagger só em dev + teste de contrato                                               | **wk2**                             | 3          | 5            | ⬜     |
| 5    | Tooling de agentes: `.claude/` (agents, skills, hooks, settings), `.mcp.json`, validador             | Claude + **wk3** (validador)        | 0          | 1, 2, 3, 4   | ✅     |
| 6    | Verificação final: gates, smoke em runtime, security scan, revisão, ajustes                          | Claude + **wk3** (ajustes pontuais) | 1–5        | —            | ⬜     |

¹ As convenções de que a Onda 1 precisa foram para a própria mensagem da tarefa (ver o
plano).

## Decisões

| Data       | Decisão                                                                                                                             | Onde                                                                            |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| 2026-12-04 | Monorepo pnpm + Turborepo, supply chain endurecida                                                                                  | [ADR-0001](docs/adr/0001-monorepo-pnpm-turborepo.md)                            |
| 2026-12-04 | TypeScript 6.0.3 (não 7.x) + ESM + modo estrito ampliado                                                                            | [ADR-0002](docs/adr/0002-typescript-6-esm.md)                                   |
| 2026-12-04 | Monólito modular, vertical slices, DDD só onde há domínio                                                                           | [ADR-0003](docs/adr/0003-modular-monolith-vertical-slices.md)                   |
| 2026-12-04 | Baseline de segurança, RFC 9457, Turnstile/SQLi/borda adiados com desenho                                                           | [ADR-0004](docs/adr/0004-security-baseline-error-format.md)                     |
| 2026-12-04 | `.mcp.json` vazio; `.env.example` em `apps/api/`; `minimumReleaseAge` de 3 dias; o gerente faz push e PR (merge fica com o usuário) | [Spec §18](docs/specs/0001-api-foundation.md#18-decisões-do-usuário-2026-12-04) |

## Riscos em aberto

- Suporte Turbo 2.11 × pnpm 12 não declarado oficialmente (smoke na Onda 1).
- Suporte unplugin-swc 2 × Vitest 5 não declarado (smoke de DI na Onda 1).
- `ConsoleLogger` com saída JSON no Nest 12 não confirmado (Onda 3).
- helmet 8 × Express 5 sem declaração oficial (e2e na Onda 3).

## Fora do escopo desta etapa (não criar)

Banco · autenticação · usuários · reuniões · gravações · transcrições · IA · filas ·
pagamentos · frontend · desktop/mobile · cloud · serviços pagos.
