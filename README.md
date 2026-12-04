# ActionMeet AI

Aplicativo multiplataforma (em desenvolvimento) de gravação, transcrição e inteligência
de reuniões. Este repositório está na **etapa de fundação**: um monorepo com a API
NestJS. O desenvolvimento é incremental. O que existe hoje está descrito na
[spec 0001](docs/specs/0001-api-foundation.md).

## Requisitos

- Node.js 24 (`^24.15.0`, veja `.nvmrc`) ou 26+
- pnpm 12.21.0 (fixado em `packageManager`)
- Funciona em Linux, macOS, Windows e WSL2

## Começando

```bash
pnpm install
cp apps/api/.env.example apps/api/.env   # ajuste se quiser; não há segredos nesta etapa
pnpm dev                                  # API em http://127.0.0.1:3000
```

- Health check: `GET http://127.0.0.1:3000/health`
- Swagger UI (só com `NODE_ENV=development`): `http://127.0.0.1:3000/docs`

## Scripts

| Comando                             | O que faz                                                    |
| ----------------------------------- | ------------------------------------------------------------ |
| `pnpm dev`                          | API em modo watch                                            |
| `pnpm build`                        | Build de produção (`apps/api/dist`)                          |
| `pnpm lint`                         | ESLint com tipos, sem warnings                               |
| `pnpm typecheck`                    | `tsc --noEmit` em modo estrito                               |
| `pnpm test` / `pnpm test:cov`       | Testes unitários, e2e e de contrato (Vitest) / com cobertura |
| `pnpm format` / `pnpm format:check` | Prettier                                                     |
| `pnpm check`                        | Gate completo: formatação, lint, tipos, testes e build       |
| `pnpm audit:deps`                   | Auditoria de dependências (high/critical)                    |

## Documentação

- Contrato HTTP: [`contracts/openapi.v1.yaml`](contracts/openapi.v1.yaml)
- Decisões de arquitetura: [`docs/adr/`](docs/adr/)
- Plano de implementação: [`docs/plan/implementation-waves.md`](docs/plan/implementation-waves.md)
- Regras para agentes e contribuidores: [`AGENTS.md`](AGENTS.md)
