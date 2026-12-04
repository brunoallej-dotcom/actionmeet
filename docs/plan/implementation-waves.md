# Implementation waves — Fundação da API (ActionMeet AI)

> Spec de origem: [`docs/specs/0001-api-foundation.md`](../specs/0001-api-foundation.md).
> Este arquivo é a fonte da verdade do roadmap de ondas. A tabela do `NOTES.md`
> espelha a coluna Status (sincronizada na Onda 0).

**Status do plano:** aprovado em 2026-12-04.

| Onda | Entrega                                                                                              | Responsável                         | Depende de | Paralela com | Status |
| ---- | ---------------------------------------------------------------------------------------------------- | ----------------------------------- | ---------- | ------------ | ------ |
| 0    | Contrato OpenAPI, ADRs, `AGENTS.md`/`CLAUDE.md`/`NOTES.md`/`README.md`                               | Claude (gerente)                    | —          | 1            | ✅     |
| 1    | Monorepo + scaffold NestJS (TS estrito, lint, Prettier, Vitest, Turbo, todas as dependências)        | **wk1**                             | — ¹        | 0, 5         | ✅     |
| 2    | Configuração: validação de env com Zod + `.env.example`                                              | **wk2**                             | 1          | 5            | ✅     |
| 3    | Plataforma HTTP: erros RFC 9457, baseline OWASP (helmet, throttler, CORS off), request-id, logs JSON | **wk1**                             | 2          | 5            | ✅     |
| 4    | Slice `health` + Swagger só em dev + teste de contrato                                               | **wk2**                             | 3          | 5            | ✅     |
| 5    | Tooling de agentes: `.claude/` (agents, skills, hooks, settings), `.mcp.json`, validador             | Claude + **wk3** (validador)        | 0          | 1, 2, 3, 4   | ✅     |
| 6    | Verificação final: gates, smoke em runtime, security scan, revisão, ajustes                          | Claude + **wk3** (ajustes pontuais) | 1–5        | —            | ✅     |

¹ Na versão inicial, a Onda 1 dependia da 0 por causa das convenções do `AGENTS.md`.
Na aprovação, as convenções de que a Onda 1 precisa foram copiadas para a própria
mensagem de tarefa do wk1, e os caminhos das duas ondas são disjuntos. Por isso elas
rodam em paralelo.

```
Onda 0 ──────────────► Onda 5 (em paralelo com 1–4) ──┐
Onda 1 ──► Onda 2 ──► Onda 3 ──► Onda 4 ───────────────┴──► Onda 6
```

**Por que 1→2→3→4 é sequencial.** As quatro ondas mexem em `apps/api/src/main.ts` e
`apps/api/src/app.module.ts`, e os workers compartilham **um único diretório de
trabalho**. Duas edições simultâneas no mesmo arquivo seriam corrida, não paralelismo
(critérios (b) e (c) da skill `waves`).

**Por que a Onda 5 é paralela.** Ela toca só `.claude/**`, `.mcp.json` e
`scripts/validate-agent-config.mjs`. Nenhuma outra onda escreve nesses caminhos, e eles
não compartilham contrato, config de build nem lockfile.

**Posse de `package.json` e `pnpm-lock.yaml`:** só a Onda 1 escreve neles. Ela instala o
conjunto **completo** de dependências da spec (§5.1), para que as ondas 2–4 não toquem
no lockfile.

---

## Onda 0 — Fundação documental e contrato

- **Objetivo**: fixar o contrato HTTP, as decisões arquiteturais e as instruções dos
  agentes antes de qualquer código.
- **Responsável**: Claude (gerente). É trabalho de desenho que define o que os workers
  vão seguir.
- **Escopo (caminhos que pertencem à onda)**: `contracts/openapi.v1.yaml`,
  `docs/adr/0001-monorepo-pnpm-turborepo.md`, `docs/adr/0002-typescript-6-esm.md`,
  `docs/adr/0003-modular-monolith-vertical-slices.md`,
  `docs/adr/0004-security-baseline-error-format.md`, `AGENTS.md`, `CLAUDE.md`,
  `NOTES.md`, `README.md`.
- **Depende de / paralela com**: nada. As demais ondas leem `AGENTS.md` e o contrato.
- **Critérios de aceite**:
  - `contracts/openapi.v1.yaml` declara `openapi: 3.1.0`, `GET /health` com respostas
    `200`, `429` e `500`, `security: []` justificado, e os schemas `HealthResponse` e
    `Problem` conforme spec §7. O parse formal acontece no teste de contrato (Onda 4).
  - As 4 ADRs estão no formato Nygard (Context / Decision / Consequences) com status
    `accepted`.
  - `CLAUDE.md` começa importando `@AGENTS.md`.
  - A tabela do `NOTES.md` é idêntica à tabela deste arquivo.
- **Goal command**: `/goal os arquivos contracts/openapi.v1.yaml, docs/adr/000{1,2,3,4}-*.md, AGENTS.md, CLAUDE.md, NOTES.md e README.md existem; "grep -c '/health' contracts/openapi.v1.yaml" ≥ 1; "grep -c '^## Decision' docs/adr/*.md" = 4; "head -1 CLAUDE.md" contém "@AGENTS.md"; stop after 3 tries`

## Onda 1 — Monorepo + scaffold NestJS

- **Objetivo**: ter um monorepo pnpm + Turborepo em que uma app NestJS 12 vazia builda,
  passa no lint, no typecheck e nos testes, com o metadata de decorators comprovado nos
  testes.
- **Responsável**: **wk1**. A tarefa cruza muitas configs interdependentes (TS × ESLint ×
  Vitest/SWC × Nest CLI × Turbo × pnpm).
- **Escopo (caminhos que pertencem à onda)**: `package.json`, `pnpm-workspace.yaml`
  (`packages`, `allowBuilds`, `minimumReleaseAge`), `pnpm-lock.yaml`, `turbo.json`,
  `tsconfig.base.json`, `eslint.config.mjs`, `.prettierrc.json`, `.prettierignore`,
  `.editorconfig`, `.gitattributes`, `.nvmrc`, `.gitignore` (acrescenta `dist`,
  `coverage`, `.turbo`, `*.tsbuildinfo` e `!.env.example`, mantendo as linhas
  existentes), `apps/api/package.json`, `apps/api/nest-cli.json`,
  `apps/api/tsconfig.json`, `apps/api/tsconfig.build.json`,
  `apps/api/vitest.config.ts`, `apps/api/src/main.ts` (mínimo),
  `apps/api/src/app.module.ts` (vazio) e `apps/api/src/app.module.spec.ts` (smoke de DI).
- **Depende de / paralela com**: nenhuma dependência, porque as convenções vão na
  mensagem da tarefa (nota ¹). Paralela com a 0 e a 5, porque os caminhos são disjuntos.
- **Critérios de aceite**:
  - Versões exatamente como na spec §5.1. Se `minimumReleaseAge` barrar uma versão, usar
    o patch anterior e registrar.
  - `pnpm install --frozen-lockfile` exit 0. `allowBuilds` lista só o que precisa
    compilar (ex.: `@swc/core`), sem curinga.
  - `pnpm build`, `pnpm lint` (`--max-warnings=0`), `pnpm typecheck` e `pnpm test`
    terminam com exit 0.
  - O teste "DI metadata smoke" (injeção por construtor **sem** `@Inject`) passa.
  - `pnpm format:check` exit 0, ignorando falhas restritas a caminhos da Onda 5.
  - A 2ª execução seguida de `pnpm turbo run build` mostra cache hit, o que comprova que
    o Turbo lê o workspace pnpm 12.
  - `tsconfig.base.json` contém todas as flags da spec §5.3.
- **Goal command**: `/goal "pnpm install --frozen-lockfile && pnpm build && pnpm lint && pnpm typecheck && pnpm test" termina com exit 0, a saída do vitest lista "DI metadata smoke" como passed e a segunda execução de "pnpm turbo run build" reporta cache hit; stop after 5 tries`

## Onda 2 — Configuração e validação de env

- **Objetivo**: a API valida as variáveis de ambiente no boot com Zod e falha
  imediatamente, sem vazar valores.
- **Responsável**: **wk2**. A tarefa chega mastigada: schema e regras estão na spec §8.
- **Escopo (caminhos que pertencem à onda)**: `apps/api/src/platform/config/env.schema.ts`,
  `apps/api/src/platform/config/env.schema.spec.ts`, `apps/api/src/app.module.ts`
  (registra `ConfigModule`), `apps/api/src/main.ts` (lê `HOST`/`PORT` do config),
  `apps/api/.env.example`.
- **Depende de / paralela com**: depende da 1 (dependências instaladas). Paralela só com a 5.
- **Critérios de aceite**:
  - Testes unitários cobrem: defaults aplicados; cada variável inválida rejeitada; a
    mensagem de erro cita a chave e **não** contém o valor recebido; `NODE_ENV=test`
    ignora o arquivo `.env`.
  - Após `pnpm build`, `PORT=abc node apps/api/dist/main.js` sai com código ≠ 0 e a
    saída contém `PORT`.
  - `apps/api/.env.example` só tem as 6 chaves da spec §8, sem segredos. Se o guardrail
    de segredos recusar a escrita, a onda reporta o bloqueio e **não** contorna; o
    usuário cria o arquivo.
  - Gates `pnpm lint typecheck test build` verdes.
- **Goal command**: `/goal "pnpm build && pnpm lint && pnpm typecheck && pnpm test" exit 0, os testes de env.schema.spec.ts passam, e "PORT=abc node apps/api/dist/main.js" termina com código diferente de 0 imprimindo "PORT"; stop after 4 tries`

## Onda 3 — Plataforma HTTP: erros, segurança e observabilidade

- **Objetivo**: toda resposta sai com cabeçalhos de segurança, rate limit e request-id, e
  todo erro sai em problem+json sem internals.
- **Responsável**: **wk1**. A tarefa é transversal: filtro, guard, middleware, bootstrap e
  logger.
- **Escopo (caminhos que pertencem à onda)**: `apps/api/src/platform/http/**` (filtro,
  middleware, `security.ts`, specs), `apps/api/src/app.module.ts` (`APP_FILTER`,
  `ThrottlerModule`, `APP_GUARD`, middleware), `apps/api/src/main.ts` (helmet,
  `x-powered-by` off, body limit de 100 kb, logger JSON, `enableShutdownHooks`) e
  `apps/api/test/platform.e2e-spec.ts`.
- **Depende de / paralela com**: depende da 2 (o throttler e o logger leem o config).
  Paralela só com a 5.
- **Critérios de aceite**:
  - A existência do logger JSON nativo no Nest 12 foi conferida nos tipos instalados. Se
    a opção não existir, a onda **para e reporta** antes de adotar `nestjs-pino`, porque
    isso muda dependências, que pertencem à Onda 1.
  - Unitários: filtro (HttpException, 429 com `Retry-After`, erro desconhecido, valor
    que não é `Error`, `headersSent`) e middleware (aceita id válido; rejeita `\r\n`,
    espaço e > 64 caracteres; gera UUID).
  - E2E: os 7 cabeçalhos da spec §7.3 com os valores exatos da tabela, inclusive em
    respostas de erro; nenhum `x-powered-by`; nenhum
    `access-control-allow-origin` com `Origin` arbitrário; 404 problem+json com
    `requestId` e sem `stack`; 500 problem+json via controller definido **só no
    teste**; 429 com `THROTTLE_LIMIT` baixo.
  - Gates verdes.
- **Goal command**: `/goal "pnpm lint && pnpm typecheck && pnpm test && pnpm build" exit 0 com platform.e2e-spec.ts e os specs de platform/http passando, e nenhum arquivo de src/ contém "console.log"; stop after 5 tries`

## Onda 4 — Slice `health`, Swagger em dev e teste de contrato

- **Objetivo**: `GET /health` responde exatamente como o contrato, o Swagger só existe em
  development e um teste impede divergência entre código e contrato.
- **Responsável**: **wk2**. Contrato, formato e casos já estão definidos na spec §7 e no
  `openapi.v1.yaml`.
- **Escopo (caminhos que pertencem à onda)**: `apps/api/src/modules/health/**`,
  `apps/api/src/platform/openapi/swagger.ts`, `apps/api/src/app.module.ts` (importa
  `HealthModule`), `apps/api/src/main.ts` (chama o setup do Swagger),
  `apps/api/test/health.e2e-spec.ts`, `apps/api/test/swagger.e2e-spec.ts` e
  `apps/api/test/contract.e2e-spec.ts`.
- **Depende de / paralela com**: depende da 3 (problem+json, cabeçalhos e CSP relaxado só
  em `/docs` em dev). Paralela só com a 5.
- **Critérios de aceite**:
  - E2E health: 200, corpo `{status:"ok", timestamp:<ISO 8601>}`,
    `Cache-Control: no-store`, `HEAD` 200, `POST` 404 problem+json.
  - E2E swagger: `/docs` e `/docs-json` respondem 200 em `development` e 404 em
    `production` e `test`.
  - Teste de contrato: os pares (path, método) e os status são iguais entre o Swagger
    gerado e `contracts/openapi.v1.yaml`; a resposta real satisfaz o schema
    `HealthResponse`.
  - `pnpm test:cov` com linhas ≥ 80% em `src/**` (exceto `main.ts`).
  - Smoke em runtime: build rodando com `NODE_ENV=production` → `curl -si
127.0.0.1:3000/health` atende ao AC8 da spec e `/docs-json` devolve 404.
- **Goal command**: `/goal "pnpm lint && pnpm typecheck && pnpm test:cov && pnpm build" exit 0 com cobertura de linhas ≥ 80%, contract.e2e-spec.ts passando, e "curl -s -o /dev/null -w '%{http_code}' 127.0.0.1:3000/health" = 200 com o build em NODE_ENV=production; stop after 5 tries`

## Onda 5 — Tooling de agentes (`.claude/`, `.mcp.json`)

- **Objetivo**: agents, skills e hooks do projeto funcionando, registrados e validados por
  script.
- **Responsável**: Claude escreve os agents, as skills, os hooks e os settings (os hooks
  são de segurança e guardam a sessão do próprio gerente). **wk3** escreve o validador,
  que é uma tarefa pequena e isolada.
- **Escopo (caminhos que pertencem à onda)**: `.claude/agents/contract-guardian.md`,
  `.claude/agents/owasp-reviewer.md`, `.claude/skills/new-endpoint/SKILL.md`,
  `.claude/skills/gates/SKILL.md`, `.claude/hooks/guard-secrets.mjs`,
  `.claude/hooks/guard-commands.mjs`, `.claude/hooks/format-on-write.mjs`,
  `.claude/hooks/session-context.mjs`, `.claude/settings.json`,
  `.claude/settings.local.json`, `.mcp.json` e `scripts/validate-agent-config.mjs`.
- **Depende de / paralela com**: depende da 0 (hooks e skills citam `AGENTS.md` e
  `NOTES.md`). Paralela com 1–4, porque os caminhos são disjuntos. O script raiz
  `validate:agents` é declarado pela Onda 1, dona do `package.json`.
- **Critérios de aceite**:
  - `node scripts/validate-agent-config.mjs` exit 0. O script confere que todo JSON faz
    parse; que todo hook em `settings.json` aponta para arquivo existente; que todo
    arquivo em `.claude/hooks/` está registrado; e que agents e skills têm frontmatter
    com `name` e `description`.
  - Smoke dos hooks com payload de exemplo no stdin:
    - `guard-secrets` nega `Read` de `.env` e de `apps/api/.env`, e permite
      `.env.example`;
    - `guard-commands` nega `npm install x`, `yarn add x`, `git push --force` e edição de
      `pnpm-lock.yaml`, e permite `pnpm test`;
    - `format-on-write` sai com 0 mesmo sem o Prettier instalado;
    - `session-context` imprime a seção "Status atual" do `NOTES.md`.
  - Nenhum hook depende de bash ou de pacote npm (só Node built-ins).
- **Goal command**: `/goal "node scripts/validate-agent-config.mjs" exit 0 e os 4 smoke tests de hooks descritos na Onda 5 produzem as decisões esperadas (deny/allow); stop after 4 tries`

## Onda 6 — Verificação final e fechamento

- **Objetivo**: provar todos os critérios de aceite da spec (§16) com execução real e
  fechar a etapa.
- **Responsável**: Claude, que verifica, revisa e decide. **wk3** cuida de ajustes
  pontuais apontados na revisão (formatação, um teste, um nome), nunca de uma feature.
- **Escopo**: leitura do repo todo. As escritas se limitam às correções apontadas e ao
  `NOTES.md`.
- **Depende de / paralela com**: depende de 1–5. Não roda em paralelo com nada.
- **Critérios de aceite**:
  - AC1–AC15 da spec conferidos, cada um com o comando e a saída registrados no
    relatório.
  - `pnpm check` e `pnpm validate:agents` exit 0; `pnpm audit:deps` sem high/critical.
  - Skill `security-scan` sem achado high/critical aberto.
  - Revisão pelos agents `owasp-reviewer` e `contract-guardian` e pelo `code-reviewer`
    do plugin, com achados resolvidos ou registrados.
  - AC15: `find apps -type d` não mostra pastas de banco, auth, reuniões, filas, frontend
    ou cloud; `apps/api/src/modules` contém só `health`.
  - `NOTES.md` e esta tabela com 0–6 marcados ✅.
- **Goal command**: `/goal "pnpm check && pnpm validate:agents" exit 0, "pnpm audit:deps" sem high/critical, e "ls apps/api/src/modules" retorna exatamente "health"; stop after 3 tries`

---

## Notas de execução

- **Um diretório, três workers.** Todos trabalham em `/home/bruno/projects/actionmeet`.
  Cada tarefa enviada lista os caminhos que pertencem à onda e proíbe escrever fora deles.
  `pnpm install` só roda na Onda 1.
- **Branch e commits.** Branch `feat/api-foundation`, com um Conventional Commit por
  onda que builda sozinho. O gerente commita depois de verificar, com `git add` só dos
  caminhos da onda. Os workers não commitam. O gerente faz o push da branch e abre o PR
  (autonomia concedida pelo usuário, spec §18). O merge fica com o usuário.
- **Aprovações.** Os workers rodam em sandbox somente leitura, com aprovações delegadas
  ao gerente até 22:27 UTC. Cada escrita vira um pedido que o gerente julga contra a
  tarefa. O limite é de 30 pedidos por worker por hora, então as tarefas pedem patches
  agrupados e comandos combinados. Arquivos de segredo, push para `main`, deploy e afins
  ficam na reserva e esperam o usuário no terminal do worker.
- **Fechamento de onda.** O gerente confere a resposta do worker contra o git e uma
  execução real dos gates antes de marcar ✅ aqui **e** no `NOTES.md`. Uma resposta
  `failed`, `interrupted` ou `expired` não conta como pronto.
- **Goal loops.** Os Goal commands acima servem para as ondas que rodam na sessão do
  gerente (0, 5, 6). Para os workers, os mesmos critérios vão como "critério de pronto"
  da mensagem.

### Estimativa de delegação (orçamento: 8 h)

| Onda               | Worker | Estimativa                                          |
| ------------------ | ------ | --------------------------------------------------- |
| 1                  | wk1    | ~75 min                                             |
| 2                  | wk2    | ~30 min                                             |
| 3                  | wk1    | ~60 min                                             |
| 4                  | wk2    | ~45 min                                             |
| 5 (validador)      | wk3    | ~15 min                                             |
| 6 (ajustes)        | wk3    | ~20 min                                             |
| **Total delegado** |        | **~4 h 05 min** (sobra ~3 h 55 min para retrabalho) |

As ondas 0, 5 (exceto o validador) e 6 rodam na sessão do gerente, fora desse orçamento.

---

# Etapa 0002 — Pipeline de CI e varreduras de segurança

> Spec de origem: [`docs/specs/0002-ci-pipeline.md`](../specs/0002-ci-pipeline.md).
> Branch: `feat/ci-pipeline`. A tabela do `NOTES.md` espelha a coluna Status.

**Status do plano:** aprovado em 2026-12-04, com decisões delegadas ao método AISAC.

| Onda | Entrega                                                                                | Responsável      | Depende de | Paralela com | Status |
| ---- | -------------------------------------------------------------------------------------- | ---------------- | ---------- | ------------ | ------ |
| 0    | Spec 0002, ADR-0005, plano, `NOTES.md` e `AGENTS.md`                                   | Claude (gerente) | —          | —            | ✅     |
| 1    | `.github/workflows/ci.yml` (quality, audit, secrets, dependency-review) e `codeql.yml` | **wk1**          | 0          | 2            | ✅     |
| 2    | `.github/dependabot.yml` (só actions) e `testTimeout` do projeto e2e                   | **wk3**          | 0          | 1            | ✅     |
| 3    | Verificação: gates locais, revisão OWASP, PR aberto e CI verde no GitHub               | Claude (gerente) | 1, 2       | —            | ✅     |

As ondas 1 e 2 são paralelas porque os caminhos são disjuntos (`.github/workflows/`
contra `.github/dependabot.yml` e `apps/api/vitest.config.ts`) e nenhuma altera uma
interface pública.

## Onda 1 — Workflows

- **Objetivo:** todo PR para `main` e todo push em `main` rodam qualidade, SCA, segredos e
  SAST.
- **Escopo:** `.github/workflows/ci.yml` e `.github/workflows/codeql.yml`.
- **Critérios de aceite:**
  - os dois YAML fazem parse;
  - todo `uses:` está fixado por SHA, com a tag em comentário;
  - não há `pull_request_target` nem `secrets.`;
  - Prettier passa e `pnpm check` dá exit 0.
- **Goal command:** `/goal os dois workflows fazem parse, grep de uses: só mostra SHAs de 40 caracteres, grep de pull_request_target|secrets. não acha nada e pnpm check sai 0, stop after 3 tries`

## Onda 2 — Dependabot e timeout do e2e

- **Objetivo:** manter os SHAs das actions atualizados com cooldown de 3 dias, e deixar os
  e2e estáveis sob carga.
- **Escopo:** `.github/dependabot.yml` e `apps/api/vitest.config.ts` (projeto e2e).
- **Critérios de aceite:** Prettier passa; `pnpm lint && pnpm typecheck && pnpm test` dão
  exit 0 com 56 testes.
- **Goal command:** `/goal prettier --check nos dois arquivos e pnpm test saem 0 com 56 testes, stop after 3 tries`

## Onda 3 — Verificação e PR

- **Objetivo:** provar os AC1–AC7 da spec 0002.
- **Critérios de aceite:**
  - `pnpm check` e `pnpm validate:agents` dão exit 0;
  - revisão OWASP aprovada;
  - no PR, os jobs `quality`, `audit`, `secrets`, `dependency-review` e `analyze` terminam
    com sucesso.
- **Goal command:** `/goal gh pr checks do PR da etapa 0002 mostra todos os checks com sucesso, stop after 5 tries`

---

# Validação da Etapa 01 — Fundação do backend

> Spec de origem: [`docs/specs/0003-stage-01-validation.md`](../specs/0003-stage-01-validation.md).
> Branch: `chore/stage-01-validation`. A tabela do `NOTES.md` espelha a coluna Status.

**Status do plano:** aprovado pelo usuário em 2026-12-04.

| Onda | Entrega                                                                                          | Responsável                                               | Depende de | Paralela com | Status |
| ---- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------- | ---------- | ------------ | ------ |
| 0    | Spec 0003 e este plano, aprovados pelo usuário                                                   | Claude (gerente)                                          | —          | —            | ✅     |
| 1    | Gates sem cache: install, format, lint, typecheck, testes com cobertura, build, check, validador | Claude (gerente)                                          | 0          | 2            | ✅     |
| 2    | Inspeção estática: estrutura, configurações, dependências, escopo, revisões só de leitura        | Claude + `owasp-reviewer` e `contract-guardian` (leitura) | 0          | 1            | ✅     |
| 3    | Verificação em runtime: Swagger, matriz de erros, boot, logs e cabeçalhos em produção            | Claude (gerente)                                          | 1          | —            | ✅     |
| 4    | Correções da Etapa 01 (só se houver reprovação) e nova rodada das verificações afetadas          | Claude, ou **wk3** para ajuste pequeno e isolado          | 1, 2, 3    | —            | ✅     |
| 5    | `NOTES.md`, relatório final, commit, PR e CI verde                                               | Claude (gerente)                                          | 4          | —            | ⬜     |

- **Paralelismo:** as ondas 1 e 2 podem rodar juntas porque a 2 só lê arquivos, e os
  revisores não têm permissão de escrita.
- **Por que a 3 depende da 1:** a verificação em produção usa o build gerado na Onda 1.
- **Workers:** os workers não rodam a verificação. O sandbox deles não abre portas locais,
  e os testes e2e e as instâncias de runtime precisam disso. Além disso, o `CLAUDE.md`
  exige que o gerente confira tudo com execução real. O wk3 só entra se aparecer uma
  correção pequena e isolada.

## Onda 0 — Spec e plano

- **Objetivo:** o usuário aprova o que vai ser verificado e como.
- **Critério de aceite:** aprovação explícita do usuário.

## Onda 1 — Gates sem cache

- **Objetivo:** provar AC1–AC7 e AC14 da spec 0001 sem reaproveitar cache.
- **Critérios de aceite:**
  - `pnpm install --frozen-lockfile`, `pnpm format:check` e `pnpm check` dão exit 0;
  - `pnpm turbo run lint typecheck test build --force` dá exit 0, com `0 cached`;
  - `pnpm test:cov` mostra linhas ≥ 80%;
  - `pnpm validate:agents` dá exit 0.
- **Goal command:** `/goal turbo lint typecheck test build com --force saem 0 com 0 cached, test:cov mostra linhas >= 80%, check e validate:agents saem 0, stop after 2 tries`

## Onda 2 — Inspeção estática

- **Objetivo:** provar V1, V9 e a parte estática de V8.
- **Critérios de aceite:**
  - todo arquivo versionado pertence a uma spec aprovada;
  - `src/modules/` só tem `health`;
  - toda dependência tem uso comprovado;
  - o schema de env tem só as seis variáveis de §8;
  - o `owasp-reviewer` não deixa achado CRÍTICO ou ALTO aberto;
  - o `contract-guardian` dá CONTRATO OK;
  - `pnpm audit --audit-level high` dá exit 0.
- **Goal command:** `/goal inventário sem arquivo fora de spec, nenhuma dependência sem uso, owasp-reviewer sem CRÍTICO/ALTO, contract-guardian OK e pnpm audit sai 0, stop after 2 tries`

## Onda 3 — Runtime

- **Objetivo:** provar V6, V7 (E1–E9), AC8, AC9, AC10 e AC11 num processo real.
- **Critérios de aceite:**
  - cada linha da matriz E1–E9 tem o status, o `Content-Type` e os campos esperados;
  - em produção, `/docs` e `/docs-json` respondem 404;
  - a configuração inválida sai com código diferente de 0 sem ecoar o valor;
  - porta em uso sai com 1 e `SIGTERM` sai com 0.
- **Goal command:** `/goal todas as sondas E1–E9, Swagger dev/prod e boot (PORT inválido, porta em uso, SIGTERM) batem com a spec 0003 §4, stop after 2 tries`

## Onda 4 — Correções (condicional)

- **Objetivo:** corrigir só defeitos da Etapa 01, conforme a política da spec 0003 §5.
- **Critérios de aceite:** cada correção tem teste (quando é comportamento) e as
  verificações afetadas voltam a passar. Sem reprovação, esta onda é marcada como "não
  necessária".
- **Goal command:** `/goal toda verificação reprovada nas ondas 1–3 passa após a correção, sem dependência nova e sem arquivo fora da Etapa 01, stop after 3 tries`

## Onda 5 — Registro e PR

- **Objetivo:** `NOTES.md` atualizado, relatório entregue e PR verde.
- **Critérios de aceite:** "Status atual" do `NOTES.md` com os resultados; PR aberto com os
  6 checks verdes. O merge espera autorização do usuário.
- **Goal command:** `/goal gh pr checks do PR da validação mostra os 6 checks com sucesso, stop after 3 tries`
