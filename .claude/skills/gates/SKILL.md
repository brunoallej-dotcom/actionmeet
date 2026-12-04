---
name: gates
description: >
  Roda os gates de qualidade do monorepo ActionMeet AI na ordem certa e interpreta as
  falhas. Use antes de dizer que uma onda, um fix ou um PR está pronto, e quando o
  usuário disser "roda os gates", "pnpm check", "tá verde?" ou "por que o CI quebrou?".
---

# Gates do ActionMeet AI

O gate único é `pnpm check`. Ele roda, nesta ordem: `format:check` → `lint` →
`typecheck` → `test` → `build` (via Turborepo). Use os passos individuais só para
diagnosticar.

## Sequência

1. **Dependências** (só se `package.json` ou o lockfile mudaram):
   `pnpm install --frozen-lockfile`. Se falhar com `ERR_PNPM_IGNORED_BUILDS`, um pacote
   novo quer rodar um build script. Avalie e decida em `allowBuilds`
   (`pnpm-workspace.yaml`); nunca use curinga. Se falhar por `minimumReleaseAge`, use o
   patch anterior. Nunca relaxe a regra.
2. **Gate completo**: `pnpm check`.
3. **Cobertura** (fechamento de onda): `pnpm test:cov`. Linhas ≥ 80% em `src/**`.
4. **Supply chain** (precisa de rede): `pnpm audit:deps`. Qualquer high/critical bloqueia.
5. **Tooling de agentes** (se `.claude/` ou `.mcp.json` mudaram): `pnpm validate:agents`.

## Lendo falhas

| Sintoma                                                 | Causa provável                               | Ação                                                                                                  |
| ------------------------------------------------------- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `format:check` falha                                    | Arquivo não formatado                        | `pnpm format` e revise o diff                                                                         |
| `@typescript-eslint/no-unsafe-*`                        | `any` vazando de lib ou JSON                 | Tipar na fronteira (Zod), não desligar a regra                                                        |
| `extraneous-class` em módulo Nest                       | Classe sem decorator                         | Módulos precisam de `@Module`                                                                         |
| Erro de DI no teste ("can't resolve dependencies")      | Decorator metadata não emitido               | Confira se o `unplugin-swc` está ativo no `vitest.config.ts` e se o parâmetro não virou `import type` |
| `ERR_MODULE_NOT_FOUND` em runtime                       | Import relativo sem `.js` (ESM)              | Adicione a extensão `.js`                                                                             |
| `ReferenceError: Cannot access X before initialization` | Import circular entre classes decoradas      | Quebre o ciclo                                                                                        |
| Teste falha só no CI                                    | Dependência de `.env`, rede ou tempo         | Torne-o determinístico (AGENTS.md › Testes)                                                           |
| Turbo "cache miss" inesperado                           | Variável de env não declarada (modo estrito) | Declare em `turbo.json` (`env` ou `passThroughEnv`)                                                   |

## Relatório

Reporte cada gate com o comando, o exit code e as linhas finais relevantes. "Passou"
sem a saída não conta. Falha é falha: não reporte como sucesso parcial.
