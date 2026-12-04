# Spec 0001 — Fundação da API (ActionMeet AI)

| Campo    | Valor                                                                  |
| -------- | ---------------------------------------------------------------------- |
| Status   | **Aprovada — 2026-12-04** (decisões em §18)                            |
| Data     | 2026-12-04                                                             |
| Autor    | Claude (gerente), com pesquisa de compatibilidade                      |
| Plano    | [`docs/plan/implementation-waves.md`](../plan/implementation-waves.md) |
| Contrato | `contracts/openapi.v1.yaml` (criado na Onda 0)                         |

---

## 1. Contexto

O ActionMeet AI será um aplicativo multiplataforma de gravação, transcrição e
inteligência de reuniões. O desenvolvimento é incremental. Esta etapa entrega
**somente a fundação do backend**: um monorepo com uma API NestJS segura,
testada e pronta para receber os primeiros bounded contexts nas próximas etapas.

O alvo final de distribuição é um aplicativo desktop Windows. O desenvolvimento
acontece em WSL2 (Linux). Por isso, tudo nesta etapa precisa rodar igual em
Windows nativo e em Linux: scripts sem sintaxe de shell específica, hooks em
Node e fins de linha normalizados.

## 2. Objetivo

Ter um repositório em que `pnpm install && pnpm check` passa do zero, e em que
`GET /health` responde conforme o contrato OpenAPI. A resposta precisa trazer os
cabeçalhos de segurança, os erros precisam sair padronizados, a configuração de
ambiente precisa ser validada no boot, e o Swagger só pode existir em
desenvolvimento.

## 3. Escopo

### 3.1 Dentro do escopo

1. Monorepo com pnpm Workspaces + Turborepo.
2. Aplicação backend em `apps/api` (NestJS 12, Express 5).
3. TypeScript em modo estrito, com flags adicionais (§5.3).
4. Validação das variáveis de ambiente no boot, com falha imediata (§8).
5. Tratamento global de erros no formato RFC 9457 (`application/problem+json`) (§10).
6. Swagger/OpenAPI habilitado **apenas** com `NODE_ENV=development` (§7.4).
7. Endpoint `GET /health` (§7.1).
8. Testes automatizados com Vitest: unitários, e2e em processo e teste de contrato (§12).
9. Scripts `dev`, `build`, `lint`, `typecheck`, `test`, `format` e `check` (§13).
10. Baseline de segurança OWASP Top 10:2025 aplicável a esta superfície (§9).
11. Documentação de projeto e tooling de agentes: `CLAUDE.md`, `AGENTS.md`,
    `NOTES.md`, ADRs, `.claude/` (agents, skills, hooks, settings), `.mcp.json`,
    `.env.example` (§14).

### 3.2 Fora do escopo (restrições explícitas do usuário)

Banco de dados · autenticação · cadastro de usuários · reuniões · gravações ·
transcrições · IA · filas · pagamentos · frontend · aplicativos desktop/mobile ·
infraestrutura em nuvem · serviços pagos · **módulos vazios para etapas futuras**.

Consequências práticas:

- `src/modules/` contém apenas `health`. Nenhuma pasta `meetings/`, `auth/` etc.
- Nenhuma pasta Diátaxis vazia. Só existem `docs/specs`, `docs/plan` e `docs/adr`.
- Nenhum pacote em `packages/` enquanto não houver um segundo consumidor
  (DRY "três vezes, extraia"). As configs compartilhadas ficam na raiz.
- Nenhuma variável de ambiente que o código ainda não lê.

### 3.3 Requisitos registrados e adiados

O usuário pediu proteção contra SQL Injection e Cloudflare Turnstile (anti-bot/DDoS).
Nesta etapa **não existe banco, formulário, frontend nem deploy**. Implementar
agora violaria a restrição "não antecipe funcionalidades". O desenho fica
registrado (§9.3 e §9.4, ADR-0004) e entra no plano na onda em que aparecer o
primeiro consumidor real. O que já é aplicável nesta etapa está em §9.2.

## 4. Estado inicial do repositório (inspeção de 2026-12-04)

| Item                                 | Esperado (pelo pedido) | Encontrado                                                           |
| ------------------------------------ | ---------------------- | -------------------------------------------------------------------- |
| `CLAUDE.md`, `AGENTS.md`, `NOTES.md` | vazios                 | **não existem** — serão criados                                      |
| `docs/`, `contracts/`                | vazios                 | **não existem** — serão criados                                      |
| `.claude/agents,hooks,skills`        | vazias                 | vazias ✔                                                             |
| `.claude/settings*.json`             | `{}`                   | `{}` ✔                                                               |
| `.mcp.json`                          | `{"mcpServers": {}}`   | `{"mcpServers": {}}` ✔                                               |
| `.env.local`                         | —                      | existe, 0 bytes, ignorado pelo git (não tocar)                       |
| `venv/`                              | —                      | venv Python 3.14, ignorado pelo git (não tocar)                      |
| `.gitignore`                         | —                      | `.env`, `.env.local*`, `node_modules`, `venv`, `settings.local.json` |
| Git                                  | —                      | `main`, 1 commit (`dc12575`), remoto `origin` no GitHub              |
| Toolchain                            | —                      | Node 24.22.3 (nvm), pnpm 12.21.0, git 2.53; sem turbo global         |

## 5. Decisões técnicas

### 5.1 Versões (verificadas em 2026-12-04)

Fontes: metadados do registry npm (`engines`, `peerDependencies`, datas de
publicação) e documentação oficial. Versões fixadas com exatidão no
`package.json`; o lockfile é a fonte da verdade.

| Pacote                                          | Versão alvo                    | Evidência / observação                                                                                                                                                                                |
| ----------------------------------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js                                         | 24.22.3 (`^24.15.0 \|\| >=26`) | O guia de migração do Nest 12 exige 24.15+ na linha 24 para CLI/schematics                                                                                                                            |
| pnpm                                            | 12.21.0                        | `packageManager: "pnpm@12.21.0"`                                                                                                                                                                      |
| turbo                                           | 2.11.13                        | Suporte declarado a "pnpm 8+"; **pnpm 12 não é citado** → smoke test na Onda 1                                                                                                                        |
| typescript                                      | **6.0.3**                      | **Não 7.0.2.** `typescript-eslint@8.74.0` exige `<6.1.0`; `@nestjs/swagger@12.1.3` aceita `^5.5 \|\| ^6`; `@nestjs/cli@12.0.15` usa `~6.0.2`; o TS 7.0 não publica API programática (anúncio oficial) |
| @nestjs/core, common, platform-express, testing | 12.6.3                         | Pacotes ESM (`"type": "module"`); Express 5.3.0 como dependência                                                                                                                                      |
| @nestjs/cli                                     | 12.0.15                        | Builder `tsc` (padrão)                                                                                                                                                                                |
| @nestjs/config                                  | 12.1.1                         | Peer `@nestjs/common ^11 \|\| ^12`; `validate` customizado suportado                                                                                                                                  |
| @nestjs/swagger                                 | 12.1.3                         | `class-validator`/`class-transformer` são peers opcionais → não instalar                                                                                                                              |
| @nestjs/throttler                               | 6.8.0                          | Peer `^12.0.0`                                                                                                                                                                                        |
| helmet                                          | 8.3.0                          | Sem peer de Express; compatibilidade com Express 5 **não declarada** → coberta por testes e2e                                                                                                         |
| zod                                             | 4.6.7                          | Validação do env                                                                                                                                                                                      |
| reflect-metadata / rxjs                         | 0.2.2 / 7.8.2                  | Dentro dos ranges de peer                                                                                                                                                                             |
| vitest / @vitest/coverage-v8                    | 5.1.2                          | Node `^22.12 \|\| ^24 \|\| >=26`; `vite` agora é peer → declarar `vite` 8.x explicitamente                                                                                                            |
| unplugin-swc / @swc/core                        | 2.0.0 / 1.16.22                | Emite decorator metadata nos testes; **suporte a Vitest 5 não declarado** → smoke test de DI na Onda 1                                                                                                |
| supertest / @types/supertest                    | 7.3.2 / 7.2.1                  | e2e em processo                                                                                                                                                                                       |
| eslint / @eslint/js / typescript-eslint         | 10.16.0 / 10.0.1 / 8.74.0      | Flat config, `projectService`, `strictTypeChecked` + `stylisticTypeChecked`                                                                                                                           |
| prettier                                        | 3.10.x                         | A 3.10.2 foi publicada em 2026-12-03; usar a mais nova que satisfaça `minimumReleaseAge`                                                                                                              |
| yaml                                            | 2.9.1                          | Só para o teste de contrato ler `openapi.v1.yaml`                                                                                                                                                     |

**Não usados, de propósito:** `eslint-config-prettier`, porque o `typescript-eslint` v8
não tem regras de formatação, e menos dependências reduzem a superfície de supply
chain. Também ficam de fora `class-validator`/`class-transformer`, porque o projeto
usa Zod; `@nestjs/terminus`, porque não há dependências a checar; e `nestjs-pino`,
salvo se o logger JSON nativo não existir no v12 (§11).

### 5.2 Módulos ESM

O Nest 12 publica todos os pacotes como ESM, e os projetos novos nascem com
`"type": "module"`. `apps/api` adota ESM: `module`/`moduleResolution` `nodenext`,
imports relativos com extensão `.js` e nada de `__dirname`.

### 5.3 TypeScript estrito

`tsconfig.base.json` na raiz, estendido por `apps/api`:

- `strict: true` (inclui `useUnknownInCatchVariables`, `strictNullChecks` etc.)
- `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`,
  `noImplicitReturns`, `noFallthroughCasesInSwitch`,
  `noPropertyAccessFromIndexSignature`, `forceConsistentCasingInFileNames`
- `experimentalDecorators` e `emitDecoratorMetadata` (exigidos pela DI do Nest)
- `isolatedModules: true` (paridade com SWC nos testes); `verbatimModuleSyntax: false`
  (conflita com `emitDecoratorMetadata`)
- `types: ["node"]` explícito

Uma flag adicional só pode ser removida se conflitar com tipos do framework. Nesse
caso, a remoção é justificada num adendo da ADR-0002. `any` exige comentário
justificando.

## 6. Arquitetura

Monólito modular, organizado por vertical slices e preparado para DDD (ADR-0003).

### 6.1 Monorepo

```
actionmeet/
├── apps/
│   └── api/                    # única aplicação desta etapa
├── contracts/
│   └── openapi.v1.yaml         # contrato API-first (fonte da verdade do HTTP)
├── docs/
│   ├── adr/                    # 0001..0004
│   ├── plan/implementation-waves.md
│   └── specs/0001-api-foundation.md
├── scripts/
│   └── validate-agent-config.mjs
├── .claude/                    # agents, skills, hooks, settings
├── AGENTS.md  CLAUDE.md  NOTES.md  README.md
├── eslint.config.mjs  tsconfig.base.json  turbo.json
├── pnpm-workspace.yaml  package.json  .prettierrc.json  .prettierignore
├── .editorconfig  .gitattributes  .nvmrc  .gitignore  .mcp.json
```

### 6.2 `apps/api`

```
apps/api/
├── src/
│   ├── main.ts                       # só bootstrap: cria app, aplica plataforma, listen
│   ├── app.module.ts                 # composition root
│   ├── platform/                     # infraestrutura técnica transversal (não é domínio)
│   │   ├── config/                   # env.schema.ts (Zod) + tipo AppConfig
│   │   ├── http/                     # problem-details.filter.ts, request-id.middleware.ts,
│   │   │                             # security.ts (helmet, x-powered-by, body limit)
│   │   └── openapi/                  # swagger.ts (setup só em development)
│   └── modules/
│       └── health/                   # primeira vertical slice
│           ├── health.module.ts
│           ├── health.controller.ts
│           └── health.response.ts    # DTO de resposta (decorators Swagger)
├── test/                             # e2e + contrato (*.e2e-spec.ts)
├── .env.example
├── nest-cli.json  tsconfig.json  tsconfig.build.json  vitest.config.ts  package.json
```

Testes unitários ficam ao lado do código (`*.spec.ts`).

### 6.3 Regras de dependência

- `modules/*` pode importar de `platform/*`. `platform/*` **nunca** importa de `modules/*`.
- Um módulo nunca importa internals de outro módulo (só o que o `*.module.ts` exporta).
- As camadas DDD (`domain/`, `application/`, `infrastructure/`, `presentation/`)
  **só aparecem dentro de uma slice que tenha regra de negócio**. O `health` não tem
  domínio. Criar camadas para ele seria abstração desnecessária, e por isso o slice
  fica plano. A ADR-0003 registra o formato que as próximas slices vão seguir.
- Controllers são finos: recebem, delegam e respondem.

## 7. Contrato HTTP

A fonte da verdade é `contracts/openapi.v1.yaml` (OpenAPI 3.1), escrito na Onda 0,
**antes** do código. O resumo abaixo precisa bater com ele.

### 7.1 `GET /health`

- **Público por decisão explícita.** Não há autenticação nesta etapa, e o health
  check precisa ser acessível a orquestradores. O contrato declara `security: []`
  com a justificativa na descrição.
- **200** `application/json`:
  ```json
  { "status": "ok", "timestamp": "2026-12-04T14:00:00.000Z" }
  ```
  `status` é o enum `["ok"]` e `timestamp` é ISO 8601 UTC (`date-time`). A resposta
  **não** traz versão, hostname, uptime nem dados do ambiente, para evitar
  divulgação de informação.
- Cabeçalhos: `Cache-Control: no-store`, `X-Request-Id`, cabeçalhos de segurança (§9.2).
- **429** `application/problem+json` + `Retry-After` quando o rate limit estoura.
- **500** `application/problem+json` (genérico).
- `HEAD /health` responde 200 sem corpo (comportamento nativo do Express para rotas GET).
  O contrato declara essa regra para todo GET.
- Corpo enviado em GET ou HEAD é ignorado, sem passar pelos body parsers. Um GET com
  JSON malformado ou acima de 100 kb recebe o mesmo 200, e o contrato continua completo
  (200/429/500).

### 7.2 Formato de erro — RFC 9457

Todas as respostas de erro, inclusive 404 de rota inexistente, usam
`Content-Type: application/problem+json`:

```json
{
  "type": "about:blank",
  "title": "Not Found",
  "status": 404,
  "instance": "/rota-inexistente",
  "requestId": "1f0c3c2e-..."
}
```

- `title` é a frase padrão do status HTTP.
- `detail` é opcional e **nunca** carrega stack, mensagem de biblioteca, caminho de
  arquivo, SQL ou entrada do usuário ecoada. Em 5xx, é sempre omitido.
- `requestId` é uma extensão (RFC 9457 §3.2) para correlacionar com os logs.

### 7.3 Cabeçalhos comuns

- `X-Request-Id`: o valor recebido é aceito somente se casar com `^[A-Za-z0-9_-]{1,64}$`.
  Caso contrário, o servidor gera um UUID v4. A resposta sempre devolve o valor efetivo.
- Sem `X-Powered-By`.
- Sem cabeçalhos CORS: CORS fica desabilitado porque não há frontend nesta etapa
  (deny by default).
- Cabeçalhos de segurança em **todas** as respostas, inclusive erros (baseline AISAC):

  | Cabeçalho                      | Valor                                                                            |
  | ------------------------------ | -------------------------------------------------------------------------------- |
  | `Content-Security-Policy`      | `default-src 'none'; frame-ancestors 'none'` (API JSON não carrega recursos)     |
  | `Strict-Transport-Security`    | `max-age=63072000; includeSubDomains; preload`                                   |
  | `X-Content-Type-Options`       | `nosniff`                                                                        |
  | `X-Frame-Options`              | `DENY`                                                                           |
  | `Referrer-Policy`              | `no-referrer` (mais estrito que o `strict-origin-when-cross-origin` do baseline) |
  | `Permissions-Policy`           | `camera=(), microphone=(), geolocation=(), payment=(), usb=()`                   |
  | `Cross-Origin-Resource-Policy` | `same-origin`                                                                    |

  O helmet não emite `Permissions-Policy`, que é definido por um middleware próprio
  em `platform/http/security.ts`.

### 7.4 Swagger (somente desenvolvimento)

- Com `NODE_ENV=development`: UI em `/docs` e JSON em `/docs-json`.
- Com qualquer outro `NODE_ENV`: as duas rotas respondem 404 problem+json.
- O CSP do helmet é relaxado **apenas** nas rotas `/docs*` e **apenas** em
  desenvolvimento, porque a Swagger UI precisa de scripts e estilos inline.
- Os decorators são escritos à mão. O plugin CLI do Swagger não é usado, porque
  depende da API do compilador.

## 8. Configuração (variáveis de ambiente)

O schema Zod em `platform/config/env.schema.ts` é aplicado via
`ConfigModule.forRoot({ validate })` no boot.

| Variável          | Tipo / regra                                                  | Default                                    |
| ----------------- | ------------------------------------------------------------- | ------------------------------------------ |
| `NODE_ENV`        | `development` \| `test` \| `production`                       | `production` (default seguro)              |
| `HOST`            | string não vazia (IP ou hostname)                             | `127.0.0.1` (não expõe na rede por padrão) |
| `PORT`            | inteiro 1–65535                                               | `3000`                                     |
| `LOG_LEVEL`       | `fatal` \| `error` \| `warn` \| `log` \| `debug` \| `verbose` | `log`                                      |
| `THROTTLE_TTL_MS` | inteiro ≥ 1000                                                | `60000`                                    |
| `THROTTLE_LIMIT`  | inteiro ≥ 1                                                   | `100`                                      |

Regras:

- Uma configuração inválida faz o processo sair com código ≠ 0 antes do `listen`. A
  mensagem lista **as chaves** inválidas e o motivo, e **nunca os valores**.
- O `.env` é lido pelo `@nestjs/config` a partir de `apps/api/.env`. Variáveis já
  presentes no processo têm precedência.
- Os testes **nunca** leem o `.env` do desenvolvedor: com `NODE_ENV=test`, o arquivo
  é ignorado e os testes injetam o que precisam.
- `apps/api/.env.example` contém só as chaves acima, com valores de exemplo e sem
  segredos. Não há segredo nesta etapa.

## 9. Segurança

### 9.1 Threat model (STRIDE) — superfície desta etapa

A superfície desta etapa é uma porta HTTP com `GET /health`, mais `/docs` em
desenvolvimento.

| Ameaça                 | Vetor nesta etapa                                                          | Mitigação                                                                                                             |
| ---------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Spoofing               | Não há identidade. `X-Request-Id` forjado para poluir logs                 | Validação de formato; valor inválido é descartado e substituído                                                       |
| Tampering              | Não há escrita                                                             | Não aplicável. Body limit de 100 kb como defesa                                                                       |
| Repudiation            | —                                                                          | Logs estruturados com `requestId`                                                                                     |
| Information disclosure | Stack trace em erro; Swagger em produção; `X-Powered-By`; versão no health | Filtro global sem internals; Swagger só em dev; helmet; health mínimo                                                 |
| Denial of service      | Flood em `/health`                                                         | Rate limit por IP (throttler); body limit. Proteção L3/L4/L7 de borda fica com a Cloudflare na etapa de deploy (§9.3) |
| Elevation of privilege | Não há privilégios                                                         | Não aplicável                                                                                                         |

### 9.2 OWASP Top 10:2025 — o que se aplica agora

| Categoria                                  | Nesta etapa                                                                                                                                         | Adiado para                                                     |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| A01 Broken Access Control                  | CORS desabilitado; `/health` público declarado no contrato; Swagger fechado fora de dev                                                             | Guard global de auth (deny by default) na etapa de autenticação |
| A02 Security Misconfiguration              | Cabeçalhos de §7.3 (helmet + `Permissions-Policy`); sem `X-Powered-By`; env validado com defaults seguros (`production`, `127.0.0.1`)               | —                                                               |
| A03 Software Supply Chain Failures         | Versões exatas; lockfile congelado; `packageManager` fixo; `minimumReleaseAge`; allowlist de build scripts (`allowBuilds`); `pnpm audit` no `check` | SAST/SCA no CI quando houver pipeline                           |
| A04 Cryptographic Failures                 | Não há dado sensível. HSTS ativo                                                                                                                    | TLS na borda (deploy)                                           |
| A05 Injection                              | Não há entrada nem banco. Regra registrada (§9.4)                                                                                                   | `ValidationPipe` com Zod no primeiro endpoint com input         |
| A06 Insecure Design                        | Spec-driven; STRIDE acima; ADRs                                                                                                                     | —                                                               |
| A07 Authentication Failures                | Não há autenticação                                                                                                                                 | Etapa de autenticação (+ Turnstile no login/cadastro)           |
| A08 Software or Data Integrity Failures    | Integridade do lockfile; sem `eval`/import dinâmico de input                                                                                        | —                                                               |
| A09 Security Logging and Alerting Failures | Logs JSON estruturados, `requestId`, sem PII                                                                                                        | Métricas/alertas no deploy                                      |
| A10 Mishandling of Exceptional Conditions  | Filtro global; nada de stack para o cliente; fail-fast do env; shutdown hooks; rejeição não tratada derruba o processo (fail closed)                | —                                                               |

Os nomes das categorias seguem https://top10.owasp.org/2025.

### 9.3 Cloudflare Turnstile e proteção de borda — desenho registrado

**Por que não agora:** o Turnstile protege uma **ação de usuário vinda de um
frontend** (formulário de login, cadastro ou contato). O token nasce no widget do
navegador. Nesta etapa não há frontend nem endpoint de ação, e o único endpoint
(`/health`) precisa continuar acessível a orquestradores. A proteção DDoS de borda
(L3/L4/L7) é uma função do proxy da Cloudflare, ou seja, infraestrutura, que está
fora do escopo.

**Desenho para a etapa em que aparecer o primeiro formulário público** (é o plano
que ficará na ADR-0004):

- Um `TurnstileGuard` aplicado por decorator **só** nas rotas de ação pública.
- Validação server-side via `POST https://challenges.cloudflare.com/turnstile/v0/siteverify`
  com `secret` e `response`, e opcionalmente `remoteip` e `idempotency_key`
  (somente em retries). Timeout curto, sem retry em resposta negativa.
- Rejeitar quando `success=false` e conferir `hostname` e `action` esperados. O
  token tem no máximo 2048 caracteres, validade de 300 s e é de uso único.
- `TURNSTILE_SECRET_KEY` entra no schema de env **nessa** etapa. Os testes usam as
  chaves dummy oficiais da Cloudflare.
- O IP real atrás da Cloudflare vem de `CF-Connecting-IP`, que só é confiável se a
  origem aceitar exclusivamente tráfego da Cloudflare (Tunnel ou Authenticated
  Origin Pulls). Até lá, `trust proxy` fica desligado.
- O plano Free do Turnstile não tem custo, o que respeita a restrição "não
  contrate serviços pagos".

### 9.4 SQL Injection — regra registrada

Não há SQL nesta etapa. Fica registrado em `AGENTS.md`, na ADR-0004 e no checklist
do agent `owasp-reviewer`:

- Acesso a dados só por ORM ou query builder com **parâmetros vinculados**. É
  proibido concatenar ou interpolar entrada em SQL, inclusive em `raw`/`$queryRaw`
  sem placeholders.
- Toda entrada externa é validada com Zod na fronteira, antes de chegar a um repositório.
- O usuário do banco segue o princípio de menor privilégio (sem DDL em runtime).

## 10. Tratamento global de erros

- `ProblemDetailsFilter` é registrado como `APP_FILTER` e captura tudo.
- `HttpException` preserva o status. `ThrottlerException` vira 429 com `Retry-After`.
- Qualquer outra coisa, inclusive valores que não são `Error`, vira 500 genérico.
  O log de um 5xx leva `requestId`, status, nome do erro e os frames da stack. A
  mensagem do erro fica de fora de propósito, porque pode ecoar a entrada (o
  `JSON.parse` do Node, por exemplo, cita um trecho do corpo). Um 4xx gera um `warn`
  com `requestId` e status. Nada disso vai para o cliente.
- Se os cabeçalhos já tiverem sido enviados, o filtro não tenta escrever a resposta.
- Rota inexistente responde 404 problem+json, e método não suportado responde 404
  (comportamento do Nest), também em problem+json.

## 11. Observabilidade

- Logs JSON estruturados com o `ConsoleLogger` nativo (`json: true`, confirmado nos
  tipos do v12 na Onda 3) em todo `NODE_ENV` exceto `development`, que mantém a saída
  legível para humanos.
- Falha no bootstrap (por exemplo, porta em uso) sai como log `fatal` com contexto
  `Bootstrap` e exit code 1.
- O nível vem de `LOG_LEVEL`.
- `requestId` aparece em todo log de erro.
- Sem PII e sem segredos nos logs. Cabeçalhos de requisição não são logados.
- `app.enableShutdownHooks()` garante encerramento limpo em `SIGTERM`/`SIGINT`.

## 12. Testes

- **Vitest 5** + **unplugin-swc**, porque o esbuild/oxc não emite decorator metadata
  da forma que a DI do Nest exige. Há dois projetos: `unit` (`src/**/*.spec.ts`) e
  `e2e` (`test/**/*.e2e-spec.ts`).
- **Smoke de DI (Onda 1):** um teste com injeção por construtor, sem `@Inject`
  explícito, prova que o metadata é emitido.
- **Unitários:** schema de env (válido, inválido, defaults, sem vazar valores),
  filtro de erros (HttpException, 429, erro desconhecido, não-Error, headersSent),
  middleware de request-id (aceita, rejeita e gera) e controller de health.
- **E2E** (supertest em processo, sem rede externa):
  `GET /health` (status, corpo, `Cache-Control`), cabeçalhos de segurança e ausência
  de `X-Powered-By`, ausência de CORS, request-id (eco, geração, rejeição de
  `\r\n` e de > 64 caracteres), 404 problem+json sem stack, 500 problem+json via
  controller **definido só no teste**, 429 com limite baixo, `/docs` 200 em
  development e 404 nos demais ambientes.
- **Contrato:** o documento Swagger gerado em runtime e `contracts/openapi.v1.yaml`
  precisam ter os mesmos pares (path, método) e os mesmos status de resposta. A
  resposta real de `/health` precisa satisfazer o schema do contrato.
- **Cobertura** (v8, `src/**`, exceto `main.ts`): linhas ≥ 80%. É uma métrica de
  saúde, não uma meta.
- Os testes são determinísticos: sem `sleep`, sem rede e sem depender do `.env`.

## 13. Scripts

| Raiz (`package.json`)          | O que faz                                                                         |
| ------------------------------ | --------------------------------------------------------------------------------- |
| `pnpm dev`                     | `turbo run dev` (API em watch)                                                    |
| `pnpm build`                   | `turbo run build`                                                                 |
| `pnpm lint`                    | `turbo run lint` (`--max-warnings=0`)                                             |
| `pnpm typecheck`               | `turbo run typecheck` (`tsc --noEmit`)                                            |
| `pnpm test`                    | `turbo run test` (unit + e2e + contrato)                                          |
| `pnpm test:cov`                | `turbo run test:cov`                                                              |
| `pnpm format` / `format:check` | Prettier em todo o repo                                                           |
| `pnpm check`                   | `format:check` → `lint` → `typecheck` → `test` → `build`                          |
| `pnpm audit:deps`              | `pnpm audit --prod --audit-level high` (precisa de rede; fora do `check` offline) |
| `pnpm validate:agents`         | `node scripts/validate-agent-config.mjs`                                          |

`apps/api` declara `dev` (`nest start --watch`), `build` (`nest build`), `start`
(`node dist/main.js`), `lint`, `typecheck`, `test`, `test:watch` e `test:cov`.

`turbo.json`: `build` tem `outputs: ["dist/**"]`; `dev` é `persistent` com
`cache: false`; o modo de env estrito do Turbo exige declarar em `passThroughEnv`
as variáveis do §8 para o `dev`.

## 14. Tooling de agentes e documentação

- **`AGENTS.md`**: instruções para qualquer agente, inclusive os workers Codex.
  Cobre stack, comandos, estrutura, regras de segurança e testes, limites de escopo
  e fluxo de ondas.
- **`CLAUDE.md`**: importa `@AGENTS.md` e acrescenta o que é específico do Claude
  Code (papel de gerente, workers, hooks, skills e agents do projeto).
- **`NOTES.md`**: status atual, tabela de roadmap espelhando o plano de ondas,
  decisões e pendências.
- **`.claude/agents/`**: `contract-guardian` (contrato × implementação) e
  `owasp-reviewer` (checklist OWASP 2025 específico de NestJS/Express). Os dois são
  só leitura. Não duplicam os agents genéricos do plugin AISAC.
- **`.claude/skills/`**: `new-endpoint` (fluxo contract-first deste repo) e `gates`
  (sequência exata dos gates e como interpretar falhas).
- **`.claude/hooks/`**, escritos em Node, sem dependências e multiplataforma:
  - `guard-secrets.mjs` (PreToolUse): bloqueia leitura e escrita de `.env*`, exceto
    `.env.example`, e conteúdo com padrão de segredo.
  - `guard-commands.mjs` (PreToolUse/Bash): bloqueia `npm`/`yarn` (o projeto usa
    pnpm), edição manual de `pnpm-lock.yaml`, `git push --force` e push direto para `main`.
  - `format-on-write.mjs` (PostToolUse): roda o Prettier no arquivo editado, se
    estiver instalado. Não bloqueia.
  - `session-context.mjs` (SessionStart): injeta a seção "Status atual" do
    `NOTES.md`, tratada como dado.
- **`.claude/settings.json`**: `$schema`, permissões (allow para os scripts pnpm,
  deny para leitura de `.env*`, ask para `git push`) e registro dos hooks via
  `$CLAUDE_PROJECT_DIR`.
- **`.claude/settings.local.json`**: pessoal e ignorado pelo git. Só `$schema` e
  listas vazias.
- **`.mcp.json`**: `{"mcpServers": {}}`, salvo decisão contrária do usuário (§18).
- **ADRs**: 0001 monorepo pnpm + Turborepo · 0002 TypeScript 6 + ESM · 0003 monólito
  modular + vertical slices · 0004 baseline de segurança, RFC 9457 e adiamento de
  Turnstile/SQLi.
- **`README.md`**: quickstart (requisitos, `pnpm install`, copiar `.env.example` e `pnpm dev`).

## 15. Edge cases

| Caso                                                 | Comportamento esperado                                                               |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `PORT=abc`, `PORT=0`, `PORT=70000`                   | Boot falha, exit ≠ 0, mensagem cita `PORT` sem ecoar o valor                         |
| `NODE_ENV=staging`                                   | Boot falha (enum)                                                                    |
| Sem `.env`                                           | Sobe com defaults: `production`, `127.0.0.1:3000`, sem Swagger                       |
| Porta em uso                                         | Erro logado e exit ≠ 0                                                               |
| `X-Request-Id` com `\r\n`, espaço ou > 64 caracteres | Ignorado; servidor gera UUID                                                         |
| `POST /health`                                       | 404 problem+json                                                                     |
| `HEAD /health`                                       | 200 sem corpo                                                                        |
| Exceção lançada como string/objeto                   | 500 problem+json genérico                                                            |
| Erro depois de cabeçalhos enviados                   | Filtro não escreve de novo; erro é logado                                            |
| Rate limit estourado                                 | 429 + `Retry-After`, problem+json                                                    |
| `/docs` em produção                                  | 404 problem+json                                                                     |
| `SIGTERM`                                            | Servidor fecha conexões e o processo termina com 0                                   |
| Clone no Windows                                     | `.gitattributes` (`eol=lf`) + Prettier `endOfLine: lf`; scripts sem sintaxe de shell |

## 16. Critérios de aceite (verificáveis)

| #    | Critério                | Como verificar                                                                                                                                                                                                                           |
| ---- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC1  | Instalação reproduzível | `pnpm install --frozen-lockfile` exit 0 em Node 24.22.3                                                                                                                                                                                  |
| AC2  | Build                   | `pnpm build` exit 0 e `apps/api/dist/main.js` existe                                                                                                                                                                                     |
| AC3  | Lint sem avisos         | `pnpm lint` exit 0 (`--max-warnings=0`)                                                                                                                                                                                                  |
| AC4  | Tipos estritos          | `pnpm typecheck` exit 0 com as flags de §5.3 no `tsconfig.base.json`                                                                                                                                                                     |
| AC5  | Testes                  | `pnpm test` exit 0; `pnpm test:cov` com linhas ≥ 80%                                                                                                                                                                                     |
| AC6  | Formatação              | `pnpm format:check` exit 0                                                                                                                                                                                                               |
| AC7  | Gate único              | `pnpm check` exit 0                                                                                                                                                                                                                      |
| AC8  | Health em produção      | Com o build rodando e `NODE_ENV=production`, `curl -si 127.0.0.1:3000/health` devolve 200, corpo conforme contrato, `Cache-Control: no-store`, `X-Request-Id`, os 7 cabeçalhos de §7.3 com os valores da tabela, e nenhum `X-Powered-By` |
| AC9  | Swagger só em dev       | `/docs-json` devolve 200 e contém `/health` em development; 404 em production                                                                                                                                                            |
| AC10 | Env fail-fast           | `PORT=abc node dist/main.js` sai com código ≠ 0 e a saída cita `PORT`                                                                                                                                                                    |
| AC11 | Erros padronizados      | `curl -si .../nao-existe` devolve 404 `application/problem+json` com `requestId` e sem `stack`                                                                                                                                           |
| AC12 | Contrato                | O teste de contrato passa (Swagger gerado ≡ `openapi.v1.yaml` em paths, métodos e status)                                                                                                                                                |
| AC13 | Supply chain            | `pnpm audit:deps` sem vulnerabilidades high/critical (precisa de rede)                                                                                                                                                                   |
| AC14 | Tooling de agentes      | `pnpm validate:agents` exit 0: JSONs válidos, hooks registrados apontando para arquivos existentes, smoke de cada hook                                                                                                                   |
| AC15 | Escopo respeitado       | Nenhum arquivo ou pasta de banco, auth, reuniões, filas, frontend ou cloud; `src/modules/` só tem `health`                                                                                                                               |

## 17. Riscos e mitigações

| Risco                                                            | Mitigação                                                                                                                  |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Turbo 2.11 não ler o lockfile do pnpm 12 (suporte não declarado) | Smoke test na Onda 1 (`turbo run build` com cache hit na 2ª execução); se falhar, a decisão volta ao usuário com evidência |
| unplugin-swc 2 incompatível com Vitest 5 / Vite 8                | Smoke de DI na Onda 1; alternativa investigada só se falhar                                                                |
| `ConsoleLogger` JSON ausente no v12                              | Conferir nos tipos instalados (Onda 3); alternativa `nestjs-pino`                                                          |
| helmet 8 × Express 5 sem declaração oficial                      | Testes e2e de cabeçalhos (Onda 3)                                                                                          |
| ESM + `emitDecoratorMetadata` com import circular (TDZ)          | Grafo de módulos acíclico; revisão                                                                                         |
| Guardrail de segredos recusar a escrita de `.env.example`        | O usuário cria o arquivo com o conteúdo fornecido; nada de contornar                                                       |
| Três workers no **mesmo diretório**                              | Posse de caminhos por onda; só a Onda 5 roda em paralelo (caminhos disjuntos)                                              |
| `minimumReleaseAge` barrar uma versão muito recente              | Usar o patch anterior; nunca desligar a regra                                                                              |

## 18. Decisões do usuário (2026-12-04)

| #   | Tema                        | Decisão                                                                                                                        | Base                                                                                                         |
| --- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| 1   | Turnstile/Cloudflare e SQLi | Registrar agora (§9.3, §9.4, ADR-0004) e implementar na etapa em que surgir a superfície (banco / primeiro formulário público) | Método AISAC: ameaças modeladas no design, mitigação junto da superfície; restrição "não antecipe"           |
| 2   | `.mcp.json`                 | `{"mcpServers": {}}`                                                                                                           | Método AISAC: só servers revisados/oficiais com versão pinada, least agency; nenhum é necessário nesta etapa |
| 3   | `.env.example`              | `apps/api/.env.example`                                                                                                        | É onde a API lê o `.env`                                                                                     |
| 4   | Git                         | Branch `feat/api-foundation`, um commit por onda, push da branch e PR pelo gerente. Merge fica com o usuário                   | Autonomia concedida pelo usuário                                                                             |
| 5   | `minimumReleaseAge`         | 4320 min (3 dias)                                                                                                              | Recomendado                                                                                                  |
