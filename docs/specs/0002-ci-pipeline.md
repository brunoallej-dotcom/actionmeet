# Spec 0002 — Pipeline de CI e varreduras de segurança (ActionMeet AI)

| Campo  | Valor                                                                                      |
| ------ | ------------------------------------------------------------------------------------------ |
| Status | **Aprovada — 2026-12-04** (decisões pelo método AISAC, delegadas pelo usuário; ver §9)     |
| Data   | 2026-12-04                                                                                 |
| Autor  | Claude (gerente)                                                                           |
| Plano  | [`docs/plan/implementation-waves.md`](../plan/implementation-waves.md), seção "Etapa 0002" |
| ADR    | [ADR-0005 — CI no GitHub Actions e varreduras](../adr/0005-ci-github-actions-security.md)  |

---

## 1. Contexto

- O método AISAC pede **SAST, SCA e secret scanning no CI desde o dia 1**, além de lint,
  typecheck, testes e build automatizados. Também pede **actions fixadas por SHA de
  commit** e `GITHUB_TOKEN` com **permissões mínimas**.
- A etapa 0001 terminou sem CI; isso ficou como pendência no `NOTES.md`.
- O repositório está no GitHub, é **público**, tem Actions habilitado e já tem secret
  scanning e push protection ligados (conferido em 2026-12-04).
- Os scanners não estão instalados na máquina local (gitleaks, semgrep, osv-scanner,
  trivy). Rodá-los no runner do GitHub evita instalar ferramentas na máquina do usuário.

## 2. Objetivo

Todo pull request e todo push em `main` executam os gates de qualidade e as varreduras
de segurança. Um PR só fica verde se tudo passar.

## 3. Escopo

### 3.1 Dentro

- `.github/workflows/ci.yml`: jobs `quality`, `audit`, `secrets` e `dependency-review`.
- `.github/workflows/codeql.yml`: SAST com CodeQL.
- `.github/dependabot.yml`: atualização das actions fixadas por SHA.
- `testTimeout` próprio do projeto e2e do Vitest (pendência registrada na etapa 0001).
- ADR-0005, plano de ondas, `NOTES.md` e `AGENTS.md`.

### 3.2 Fora

- Deploy, CD, ambientes, infraestrutura em nuvem e qualquer serviço pago.
- Secrets no CI. Nenhum job precisa de credencial além do `GITHUB_TOKEN` padrão.
- Cache remoto do Turbo: dependeria de um serviço externo. O cache fica local ao runner.
- Semgrep, Snyk ou outro SAST de terceiros: o CodeQL é gratuito em repositório público.
- Dependabot para npm: o suporte ao lockfile do pnpm 12 não está confirmado, e o
  `minimumReleaseAge` já governa as atualizações manuais.
- Branch protection ou ruleset em `main`: é configuração do repositório. Fica como
  recomendação ao usuário (§8).

## 4. Desenho

### 4.1 Gatilhos

- `ci.yml`: `pull_request` (para `main`), `push` em `main` e `workflow_dispatch`.
- `codeql.yml`: os mesmos, mais um `schedule` semanal, para pegar consultas novas sem
  depender de commit.
- `pull_request_target` é **proibido**: ele roda código de fork com token de escrita.

### 4.2 Permissões e hardening

- `permissions: {}` no topo de cada workflow. Cada job declara só o que usa:
  `contents: read` em todos; `security-events: write` só no job do CodeQL.
- `actions/checkout` com `persist-credentials: false`.
- Toda action em `uses:` fixada por **SHA de 40 caracteres**, com a tag num comentário.
- Cooldown de 3 dias para versões de actions, igual ao `minimumReleaseAge` do pnpm.
- `timeout-minutes` em todo job e `concurrency` por workflow e ref, cancelando a
  execução antiga do mesmo PR.
- Instalação com `pnpm install --frozen-lockfile`. O Node vem da `.nvmrc` e o pnpm do
  campo `packageManager`.

### 4.3 Jobs

| Job                 | Quando           | O que roda                                                                                                                  |
| ------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `quality`           | sempre           | `pnpm format:check`, `pnpm turbo run lint typecheck build`, `pnpm test:cov` (limite de cobertura), `pnpm validate:agents`   |
| `audit` (SCA)       | sempre           | `pnpm audit --audit-level high`, dependências de produção e de desenvolvimento                                              |
| `secrets`           | sempre           | gitleaks v8.30.1 sobre o histórico completo (`fetch-depth: 0`), binário baixado com SHA-256 conferido, saída com `--redact` |
| `dependency-review` | só em PR         | `actions/dependency-review-action`, falha com severidade `high` ou maior                                                    |
| `analyze` (CodeQL)  | sempre + semanal | `javascript-typescript`, `build-mode: none`, suíte `security-extended`                                                      |

### 4.4 Versões fixadas (conferidas em 2026-12-04, todas com mais de 3 dias)

| Action / ferramenta                | Versão  | SHA do commit                                                              |
| ---------------------------------- | ------- | -------------------------------------------------------------------------- |
| `actions/checkout`                 | v7.0.1  | `3d3c42e5aac5ba805825da76410c181273ba90b1`                                 |
| `actions/setup-node`               | v7.1.0  | `949feb2413d6458794dcd2491c4babbbce0c15c1`                                 |
| `pnpm/action-setup`                | v6.1.1  | `73e46992e05b19abd31f2f3c20e0e7370d762115`                                 |
| `github/codeql-action`             | v4.39.5 | `915412ff23e8b7659517e607487dbeae018f2934`                                 |
| `actions/dependency-review-action` | v5.0.1  | `bbc44d14a204704ccc493733616cd1e93a0321ec`                                 |
| gitleaks (`linux_x64.tar.gz`)      | v8.30.1 | SHA-256 `551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb` |

- O `setup-node` v7.2.0 saiu em 2026-12-02, dentro da janela de cooldown, então ficou a
  v7.1.0.
- O README do `pnpm/action-setup` declara suporte ao pnpm 12.

### 4.5 Dependabot

- Ecossistema `github-actions`, semanal, com `cooldown` de 3 dias e todas as actions
  num PR só.
- Mantém os SHAs fixados atualizados sem trocar para tags móveis.

### 4.6 Timeout do e2e

- Com duas suítes rodando ao mesmo tempo, os e2e do Swagger levaram de 5 a 9 s e
  estouraram o limite padrão de 5 s. Sozinhos, levam menos de 2 s.
- O projeto `e2e` ganha `testTimeout: 15000`. O projeto `unit` mantém o padrão.

## 5. Segurança da pipeline (STRIDE)

| Ameaça                 | Vetor                                      | Mitigação                                                                                            |
| ---------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| Tampering              | Action ou binário comprometido             | SHA fixado, cooldown de 3 dias, checksum do gitleaks, Dependabot com revisão                         |
| Elevation of privilege | Token do workflow usado por código de fork | `permissions: {}` + mínimo por job, sem `pull_request_target`, sem credencial persistida no checkout |
| Information disclosure | Segredo em log                             | Nenhum secret no CI; gitleaks com `--redact`                                                         |
| Denial of service      | Job preso consumindo minutos               | `timeout-minutes` e `concurrency`                                                                    |
| Spoofing               | PR de fork se passando por branch interna  | Em repositório público, PR de fork recebe token somente leitura por padrão                           |

## 6. Critérios de aceite

| #   | Critério            | Como verificar                                                                                                 |
| --- | ------------------- | -------------------------------------------------------------------------------------------------------------- |
| AC1 | Actions fixadas     | Todo `uses:` dos workflows casa `@[0-9a-f]{40}` seguido de comentário com a tag                                |
| AC2 | Permissões mínimas  | `permissions: {}` no topo; nenhum job além do CodeQL pede escrita; nenhum `pull_request_target` nem `secrets.` |
| AC3 | Gates locais        | `pnpm check` e `pnpm validate:agents` com exit 0                                                               |
| AC4 | CI verde no PR      | `quality`, `audit`, `secrets`, `dependency-review` e `analyze` concluem com sucesso no PR desta etapa          |
| AC5 | gitleaks verificado | O job confere o SHA-256 antes de executar e falha se ele não bater                                             |
| AC6 | Dependabot válido   | O arquivo segue o schema v2; o GitHub não acusa erro de configuração depois do merge                           |
| AC7 | Escopo              | Nenhum deploy, secret, cache remoto ou serviço pago                                                            |

## 7. Riscos

| Risco                                        | Mitigação                                                                                                                |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| CodeQL sem suporte declarado ao TypeScript 6 | `build-mode: none` analisa o código-fonte; um aviso de versão não bloqueia                                               |
| pnpm 12 no runner                            | `pnpm/action-setup` v6 declara suporte; o primeiro run confirma                                                          |
| Grafo de dependências desligado              | O `dependency-review` falharia. Ligá-lo nas configurações do repositório é ação do usuário; o `audit` segue cobrindo SCA |
| Repositório virar privado                    | CodeQL e dependency-review exigiriam GitHub Advanced Security (pago); a ADR-0005 registra a alternativa                  |

## 8. Recomendação ao usuário (fora do código)

- Criar um ruleset em `main` exigindo os checks deste CI e PR para merge. Em
  repositório público, isso é gratuito.
- Ligar os alertas e as atualizações de segurança do Dependabot (configuração do
  repositório).

## 9. Decisões

| Decisão                                | Base                                                                              |
| -------------------------------------- | --------------------------------------------------------------------------------- |
| Criar o CI agora                       | Pedido do usuário em 2026-12-04 ("começar o CI"), seguindo a recomendação AISAC   |
| Escolhas abertas resolvidas pelo AISAC | O usuário delega decisões abertas ao método AISAC                                 |
| CodeQL em vez de Semgrep               | Gratuito em repositório público, sem serviço de terceiros e sem envio de métricas |
| gitleaks por binário, não por action   | Evita mais uma action de terceiros; checksum conferido                            |
