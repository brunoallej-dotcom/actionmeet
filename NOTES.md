# NOTES — ActionMeet AI

Memória de trabalho do projeto. A fonte da verdade do roadmap é
[`docs/plan/implementation-waves.md`](docs/plan/implementation-waves.md), e a tabela
abaixo espelha a coluna Status de lá.

## Status atual

- **Data:** 2026-12-04
- **Etapa:** Fundação da API — [spec 0001](docs/specs/0001-api-foundation.md) (aprovada).
- **Branch:** `feat/api-foundation`.
- **Concluídas:** ondas 0 a 6. Commits:
  - Onda 0: `40335c1`
  - Onda 1: `38a62a7`
  - Onda 5: `d997e0a`
  - Onda 2: `05c4f3b`
  - Onda 3: `22930cb`
  - Onda 4: `cf99860`
  - Onda 6: commit de fechamento
- **Verificação:** gates verificados pelo gerente sem cache (4/4), 53 testes, 100% de
  linhas. `pnpm check`, `pnpm validate:agents` (36/36) e `pnpm audit` limpos. Revisões:
  OWASP APROVADO e CONTRATO OK.
- **Em andamento:** nada. O PR de `feat/api-foundation` para `main` aguarda revisão e
  merge pelo usuário.
- **Próximo passo:**
  1. O usuário revisa e faz o merge do PR.
  2. Decidir as pendências abaixo.
  3. Escrever a spec da próxima etapa.
- **Bloqueios:** nenhum.

## Roadmap (espelho de `docs/plan/implementation-waves.md`)

| Onda | Entrega                                                                                              | Responsável                         | Depende de | Paralela com | Status |
| ---- | ---------------------------------------------------------------------------------------------------- | ----------------------------------- | ---------- | ------------ | ------ |
| 0    | Contrato OpenAPI, ADRs, `AGENTS.md`/`CLAUDE.md`/`NOTES.md`/`README.md`                               | Claude (gerente)                    | —          | 1            | ✅     |
| 1    | Monorepo + scaffold NestJS (TS estrito, lint, Prettier, Vitest, Turbo, todas as dependências)        | **wk1**                             | — ¹        | 0, 5         | ✅     |
| 2    | Configuração: validação de env com Zod + `.env.example`                                              | **wk2**                             | 1          | 5            | ✅     |
| 3    | Plataforma HTTP: erros RFC 9457, baseline OWASP (helmet, throttler, CORS off), request-id, logs JSON | **wk1**                             | 2          | 5            | ✅     |
| 4    | Slice `health` + Swagger só em dev + teste de contrato                                               | **wk2**                             | 3          | 5            | ✅     |
| 5    | Tooling de agentes: `.claude/` (agents, skills, hooks, settings), `.mcp.json`, validador             | Claude + **wk3** (validador)        | 0          | 1, 2, 3, 4   | ✅     |
| 6    | Verificação final: gates, smoke em runtime, security scan, revisão, ajustes                          | Claude + **wk3** (ajustes pontuais) | 1–5        | —            | ✅     |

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

## Riscos resolvidos nesta etapa

- Turbo 2.11 × pnpm 12: cache hit comprovado (Onda 1).
- unplugin-swc 2 × Vitest 5: smoke de DI verde (Onda 1).
- `ConsoleLogger` JSON no Nest 12: existe e está em uso (Onda 3).
- helmet 8 × Express 5: cabeçalhos conferidos em e2e e em runtime (Onda 3).

## Pendências para a próxima etapa

- **Contrato (achados MENORES do contract-guardian):**
  - o Express responde `HEAD /health` a partir da rota GET, e isso não está declarado
    no contrato;
  - os body parsers globais respondem 400/413 a um GET com corpo inválido, sem
    declaração no contrato.
  - Decidir entre declarar esses comportamentos ou ignorar corpo em GET/HEAD.
- `Cache-Control: no-store` só sai no 200 de `/health`; as respostas de erro não trazem
  o cabeçalho, e a spec não o exige.
- **Hook `guard-commands.mjs`, falso positivo:** qualquer `>` (inclusive o `=>` de
  arrow function) num comando que cite `pnpm-lock.yaml` é bloqueado como edição do
  lockfile.
  - Ajuste proposto: bloquear só quando o lockfile for o alvo do redirecionamento, do
    `tee` ou do `sed -i`.
  - Por ser guardrail, a decisão é do usuário.
- **Scanners ausentes na máquina:** gitleaks, semgrep, osv-scanner e trivy. O
  `pnpm audit` está limpo. Ainda não há CI: SAST, SCA e secret scanning entram junto com
  o pipeline.
- Os agents do projeto (`contract-guardian`, `owasp-reviewer`) só carregam numa sessão
  nova do Claude Code.
- **Atrito com os workers:** em sandbox somente leitura, as escritas deles caem na
  reserva do usuário. Abrir os workers com `workspace-write` reduz esse atrito
  (decisão do usuário).

## Fora do escopo desta etapa (não criar)

Banco · autenticação · usuários · reuniões · gravações · transcrições · IA · filas ·
pagamentos · frontend · desktop/mobile · cloud · serviços pagos.
