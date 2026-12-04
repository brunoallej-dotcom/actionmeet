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
  - Onda 6: `34f14df`, mais o commit de decisões pós-revisão
- **Verificação:**
  - gates verificados pelo gerente sem cache: 4/4, 56 testes, 98,8% de linhas;
  - `pnpm check`, `pnpm validate:agents` (50/50) e `pnpm audit` limpos;
  - varredura de segredos por padrões (arquivos versionados e histórico git) limpa;
  - revisões: OWASP APROVADO e CONTRATO OK.
- **Entrega:** [PR #1](https://github.com/brunoallej-dotcom/actionmeet/pull/1) mergeado
  em `main` pelo gerente, com autorização explícita do usuário. Foi um merge commit, para
  preservar um commit por onda.
- **Próximo passo:**
  1. Escrever a spec da próxima etapa.
  2. Tratar as pendências abaixo.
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

| Data       | Decisão                                                                                                                                                                                                                        | Onde                                                                            |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| 2026-12-04 | Monorepo pnpm + Turborepo, supply chain endurecida                                                                                                                                                                             | [ADR-0001](docs/adr/0001-monorepo-pnpm-turborepo.md)                            |
| 2026-12-04 | TypeScript 6.0.3 (não 7.x) + ESM + modo estrito ampliado                                                                                                                                                                       | [ADR-0002](docs/adr/0002-typescript-6-esm.md)                                   |
| 2026-12-04 | Monólito modular, vertical slices, DDD só onde há domínio                                                                                                                                                                      | [ADR-0003](docs/adr/0003-modular-monolith-vertical-slices.md)                   |
| 2026-12-04 | Baseline de segurança, RFC 9457, Turnstile/SQLi/borda adiados com desenho                                                                                                                                                      | [ADR-0004](docs/adr/0004-security-baseline-error-format.md)                     |
| 2026-12-04 | `.mcp.json` vazio; `.env.example` em `apps/api/`; `minimumReleaseAge` de 3 dias; o gerente faz push e PR (merge fica com o usuário)                                                                                            | [Spec §18](docs/specs/0001-api-foundation.md#18-decisões-do-usuário-2026-12-04) |
| 2026-12-04 | Pós-revisão, pelo método AISAC (decisão delegada pelo usuário): o contrato declara HEAD e o código ignora corpo em GET/HEAD; o hook do lockfile bloqueia só edição real, com testes; revisores sem `memory` (menor privilégio) | Contrato, spec §7.1, `.claude/`                                                 |
| 2026-12-04 | Merge do PR #1 feito pelo gerente a pedido do usuário (autorização para este PR, não permanente)                                                                                                                               | PR #1                                                                           |

## Riscos resolvidos nesta etapa

- Turbo 2.11 × pnpm 12: cache hit comprovado (Onda 1).
- unplugin-swc 2 × Vitest 5: smoke de DI verde (Onda 1).
- `ConsoleLogger` JSON no Nest 12: existe e está em uso (Onda 3).
- helmet 8 × Express 5: cabeçalhos conferidos em e2e e em runtime (Onda 3).

## Pendências para a próxima etapa

- **CI ausente:** gitleaks, semgrep, osv-scanner e trivy não estão na máquina. Nesta
  etapa houve `pnpm audit` e uma varredura de segredos por padrões. O AISAC pede SAST,
  SCA e secret scanning no CI desde o dia 1, então eles entram com o pipeline.
- `Cache-Control: no-store` só sai no 200 de `/health`. As respostas de erro não trazem
  o cabeçalho, e a spec não o exige.
- **Timeout de e2e sob carga:** com duas suítes rodando ao mesmo tempo na mesma
  máquina, os testes do Swagger levaram de 5 a 9 s e estouraram o timeout padrão de 5 s.
  Rodando sozinhos, passam. Avaliar um `testTimeout` próprio para o projeto e2e quando
  houver CI.
- **Workers em sandbox somente leitura:** cada escrita e cada gate viram pedido de
  aprovação, e o que exige escrita fora do sandbox cai no terminal do usuário. A
  recomendação AISAC (menor privilégio compatível com a tarefa) é abrir os workers com
  `-s workspace-write -a on-request`. É uma ação do usuário.

## Fora do escopo desta etapa (não criar)

Banco · autenticação · usuários · reuniões · gravações · transcrições · IA · filas ·
pagamentos · frontend · desktop/mobile · cloud · serviços pagos.
