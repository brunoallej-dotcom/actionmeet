# NOTES — ActionMeet AI

Memória de trabalho do projeto. A fonte da verdade do roadmap é
[`docs/plan/implementation-waves.md`](docs/plan/implementation-waves.md), e a tabela
abaixo espelha a coluna Status de lá.

## Status atual

- **Data:** 2026-12-04
- **Trabalho atual:** validação completa da Etapa 01, a fundação do backend
  ([spec 0003](docs/specs/0003-stage-01-validation.md)), pedida e aprovada pelo usuário.
  Não é uma etapa nova: não há funcionalidade nova, banco de dados nem avanço para a
  próxima etapa.
  - **Branch:** `chore/stage-01-validation`, no
    [PR #3](https://github.com/brunoallej-dotcom/actionmeet/pull/3).
  - **Concluídas:** ondas 0 a 5. Commits: `827b2ab` (Onda 0), `3bb61e0` (Onda 4) e o
    registro.
  - **Resultado:** a Etapa 01 foi **aprovada depois de 3 correções** (detalhes abaixo).
    O CI do PR #3 passou nos 6 checks: 58/58 testes, 98,8% de linhas e nenhum alerta
    do CodeQL.
  - **Próximo passo:** merge do PR #3, que precisa de autorização do usuário. A próxima
    etapa só começa com pedido explícito.
- **Workers:** desde 2026-12-04 rodam com sandbox `workspace-write` e aprovação
  `on-request`, com a delegação ao gerente renovada. Não rodaram a validação, porque o
  sandbox deles não abre portas locais.

### Validação da Etapa 01 — resultados (2026-12-04)

- **Validação manual:** o usuário abriu o `GET /health` no navegador e recebeu
  `status: "ok"`.
- **Gates sem cache** (Node 24.22.3, pnpm 12.21.0), rodados antes e depois das correções:

  | Comando                                            | Resultado                                                    |
  | -------------------------------------------------- | ------------------------------------------------------------ |
  | `pnpm install --frozen-lockfile`                   | exit 0; lockfile passa nas políticas de supply chain         |
  | `pnpm format:check`                                | exit 0                                                       |
  | `pnpm turbo run lint typecheck test build --force` | exit 0; 4/4 tarefas, 0 em cache; lint com `--max-warnings=0` |
  | Testes                                             | antes 56/56 em 10 arquivos; depois **58/58 em 11 arquivos**  |
  | `pnpm test:cov`                                    | 98,8% de linhas (limite 80%)                                 |
  | `pnpm check`                                       | exit 0                                                       |
  | `pnpm validate:agents`                             | 50 passed, 0 failed                                          |
  | `pnpm audit --audit-level high`                    | No known vulnerabilities found                               |

- **Runtime** (processo real com `curl`; produção na porta 3001, desenvolvimento na 3000):
  - Health em produção: 200 com o corpo do contrato, `Cache-Control: no-store`,
    `X-Request-Id`, os 7 cabeçalhos de segurança com os valores da spec, sem
    `X-Powered-By` e sem CORS. Escuta só em `127.0.0.1`.
  - Swagger: em desenvolvimento, `/docs` responde 200 e `/docs-json` tem `/health`, com o
    CSP relaxado só em `/docs*`. Em produção, os dois respondem 404 problem+json.
  - Erros, todos em `application/problem+json` com `requestId` e sem stack:
    - rota inexistente e `POST /health` → 404;
    - JSON malformado → 400, sem texto do parser;
    - corpo de 150 kb → 413;
    - corpo em GET é ignorado (200), e HEAD responde 200 sem corpo;
    - rajada de requisições → 429 com `Retry-After: 60`;
    - `X-Request-Id` válido é devolvido, e com espaço ou 65 caracteres vira UUID;
    - os 7 cabeçalhos de segurança aparecem também no 404.
  - Boot:
    - `PORT=abc`, `PORT=0`, `PORT=70000` e `NODE_ENV=staging` saem com exit 1, citando a
      chave e sem ecoar o valor;
    - porta em uso gera log `fatal` com contexto `Bootstrap` e exit 1;
    - `SIGTERM` encerra com exit 0.
  - Logs em produção: todas as linhas em JSON, sem cabeçalhos de requisição (um marcador
    enviado em cabeçalho não apareceu no log) e com `requestId` nos avisos de 4xx.
- **Estrutura e escopo:**
  - `src/modules/` só tem `health`;
  - todas as flags estritas do §5.3 estão ativas;
  - o schema de env tem exatamente as 6 variáveis do §8;
  - todo arquivo versionado pertence às specs 0001, 0002 ou 0003, ou à documentação;
  - toda dependência tem uso comprovado. `reflect-metadata` e `rxjs` são peers
    obrigatórios do Nest, `vite` e `@vitest/coverage-v8` são peers do Vitest, e
    `@swc/core` é peer do `unplugin-swc`;
  - nenhum pacote de banco, auth, fila, IA ou pagamento.
- **Revisões independentes:**
  - `owasp-reviewer`: APROVADO na base e nas correções, sem CRÍTICO nem ALTO;
  - `contract-guardian`: CONTRATO OK depois da correção do Swagger.
- **Correções**, cada uma com teste quando é comportamento, e as verificações afetadas
  rodadas de novo:
  1. **`.gitignore`:** só ignorava `.env` e `.env.local*`. Variantes por ambiente e
     `*.local`, que o `AGENTS.md` trata como segredo, podiam ser commitadas. Agora ignora
     `.env.*` e mantém o exemplo versionado.
  2. **Swagger × contrato:** o documento gerado não tinha `security: []`, os cabeçalhos
     de resposta do contrato (`Cache-Control`, `X-Request-Id`, `Retry-After`) nem as
     descrições. Os decorators agora espelham o YAML, e o teste de contrato passou a
     comparar `security`, media types, nomes e schemas dos cabeçalhos. O teste falhou
     antes da correção, e um teste de mutação confirmou que ele pega regressão.
  3. **Falha de boot fora do formato:** com env inválido, o Nest logava em texto com stack
     e chamava `process.exit(1)` sem passar pelo `main.ts`, contrariando o §11. Agora o
     erro chega ao `main.ts` e sai em JSON (`error` do `ExceptionHandler` e `fatal` do
     `Bootstrap`), com exit 1. Em desenvolvimento a saída continua legível. Há um teste
     novo, que falhou antes da correção.
  4. **Limpeza:** remoção de duas pastas vazias e não versionadas em
     `.claude/agent-memory/`, que sobraram da configuração antiga dos revisores.
- **Registro deste arquivo:** o guardrail de segredos do AISAC recusou o primeiro
  comando de atualização porque o texto citava nomes de arquivo de env. Era falso
  positivo, e a atualização foi aplicada pelo Edit, com base na autorização permanente
  do usuário para esse tipo de falso positivo.

### Etapa 0002 — CI (concluída)

- [Spec 0002](docs/specs/0002-ci-pipeline.md) e
  [ADR-0005](docs/adr/0005-ci-github-actions-security.md).
  [PR #2](https://github.com/brunoallej-dotcom/actionmeet/pull/2) mergeado em `main`
  (`dfa589d`) com autorização do usuário.
- Depois do merge, CI, CodeQL e Dependabot ficaram verdes em `main`. O Dependabot leu a
  configuração sem erro, o que cumpre o AC6.
- `main` tem um ruleset: exige PR, os 5 checks do CI vindos do GitHub Actions, a branch
  atualizada e nenhum alerta do CodeQL de severidade alta ou maior. Bloqueia apagar a
  branch e force push, e ninguém pode pular as regras.

### Etapa 0001 — Fundação da API (concluída)

- **Spec:** [0001](docs/specs/0001-api-foundation.md). **Branch:** `feat/api-foundation`,
  já mergeada.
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
- **Bloqueios:** nenhum.

## Roadmap (espelho de `docs/plan/implementation-waves.md`)

### Validação da Etapa 01

| Onda | Entrega                                                       | Responsável      | Status |
| ---- | ------------------------------------------------------------- | ---------------- | ------ |
| 0    | Spec 0003 e plano, aprovados pelo usuário                     | Claude (gerente) | ✅     |
| 1    | Gates sem cache                                               | Claude (gerente) | ✅     |
| 2    | Inspeção estática e revisões só de leitura                    | Claude + agents  | ✅     |
| 3    | Runtime: Swagger, erros, boot e produção                      | Claude (gerente) | ✅     |
| 4    | Correções da Etapa 01 e nova rodada das verificações afetadas | Claude (gerente) | ✅     |
| 5    | `NOTES.md`, relatório, PR e CI verde                          | Claude (gerente) | ✅     |

### Etapa 0002 — CI

| Onda | Entrega                                              | Responsável      | Status |
| ---- | ---------------------------------------------------- | ---------------- | ------ |
| 0    | Spec 0002, ADR-0005, plano, `NOTES.md` e `AGENTS.md` | Claude (gerente) | ✅     |
| 1    | `.github/workflows/ci.yml` e `codeql.yml`            | **wk1**          | ✅     |
| 2    | `.github/dependabot.yml` e `testTimeout` do e2e      | **wk3**          | ✅     |
| 3    | Verificação, revisão OWASP, PR e CI verde no GitHub  | Claude (gerente) | ✅     |

### Etapa 0001 — Fundação da API (concluída)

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
| 2026-12-04 | Validação da Etapa 01 aprovada após 3 correções (`.gitignore`, Swagger × contrato, falha de boot em JSON); endurecimentos não exigidos pela spec 0001 ficaram como pendência                                                   | [Spec 0003](docs/specs/0003-stage-01-validation.md), PR #3                      |

## Riscos resolvidos nesta etapa

- Turbo 2.11 × pnpm 12: cache hit comprovado (Onda 1).
- unplugin-swc 2 × Vitest 5: smoke de DI verde (Onda 1).
- `ConsoleLogger` JSON no Nest 12: existe e está em uso (Onda 3).
- helmet 8 × Express 5: cabeçalhos conferidos em e2e e em runtime (Onda 3).

## Pendências

Endurecimentos e lacunas que a spec 0001 não exige, encontrados na validação da Etapa 01
e não corrigidos, conforme a política da spec 0003 §5:

- `Cache-Control: no-store` só sai no 200 de `/health`. As respostas de erro não trazem
  o cabeçalho.
- **Throttler e 404:** o guard global não roda em rotas inexistentes, então uma rajada
  de 404 não é limitada. O lugar certo é a borda (proxy ou WAF), quando houver
  infraestrutura. O storage do throttler é em memória.
- **Bootstrap:** se o `listen` falha, o `app` já criado não recebe `close()`. Hoje o
  processo sai com 1 na hora (testado com porta em uso). Com banco ou fila, fechar o app
  no `catch` evita processo preso.
- **`instance` do problem+json:** ecoa o caminho da requisição, como prevê o exemplo da
  spec §7.2. O valor é escapado em JSON. Remover ou trocar pela rota mudaria o contrato.
- **Hooks de guarda** (`.claude/hooks`), robustez de defesa em profundidade:
  - `guard-secrets`: Grep e Glob num diretório podem alcançar conteúdo de arquivo de
    env sem citar o nome, e há ofuscações no Bash que o regex não pega;
  - `guard-commands`: `bash -c "..."`, `git -c k=v push` e `$(...)` escapam do parser
    por segmento.
    O guardrail global do AISAC continua como segunda barreira.
- **Swagger:** o `@nestjs/swagger` gera OpenAPI 3.0 (o contrato é 3.1), por isso `const`
  aparece como `enum` de um valor. O documento gerado não traz os `example` do contrato.
- **Lacunas de teste:** schema `Problem` não comparado campo a campo no teste de
  contrato; sem teste de corpo `urlencoded` em GET; sem teste de paridade de cabeçalhos
  entre HEAD e GET.
- **Limitações da validação:**
  - o conteúdo do exemplo de env versionado não foi lido, porque o guardrail recusou a
    leitura ao revisor e, pela regra, não houve nova tentativa. O usuário pode conferir;
  - o boot sem arquivo de env local (defaults puros) foi provado pelos testes do schema,
    não por um boot real, para não tocar o arquivo do desenvolvedor;
  - o `venv/` local, que já existia antes da Etapa 01 e está fora do git, não foi
    tocado, como manda a spec 0001 §4.
- **Hospedagem (VPS × plataforma gerenciada):** decidir com spec e ADR na etapa que
  criar o primeiro ambiente. Os critérios estão na conversa de 2026-12-04: manutenção do
  servidor, deploy sem chave fixa no CI, LGPD, armazenamento de objetos para gravações e
  transcrição.

## Fora do escopo desta etapa (não criar)

Banco · autenticação · usuários · reuniões · gravações · transcrições · IA · filas ·
pagamentos · frontend · desktop/mobile · cloud · serviços pagos.
