# ADR-0005 — CI no GitHub Actions com varreduras de segurança

- **Status:** accepted
- **Data:** 2026-12-04
- **Spec:** [0002 — Pipeline de CI](../specs/0002-ci-pipeline.md)

## Context

- O método AISAC pede SAST, SCA e secret scanning no CI desde o dia 1, actions
  fixadas por SHA de commit e `GITHUB_TOKEN` com permissões mínimas.
- A etapa 0001 terminou sem CI. Os gates (`pnpm check`, `pnpm validate:agents`,
  `pnpm audit`) só rodavam na máquina de quem desenvolve.
- O repositório é público no GitHub. Nesse caso, CodeQL, dependency review, secret
  scanning e push protection são gratuitos.
- A etapa não pode contratar serviço pago nem criar infraestrutura em nuvem.

## Decision

- **Plataforma:** GitHub Actions, em runners hospedados pelo GitHub.
- **Qualidade:** um job roda format, lint, typecheck, build, testes com limite de
  cobertura e o validador de `.claude/`, com os mesmos scripts usados localmente.
- **SAST:** CodeQL (`javascript-typescript`, `build-mode: none`, `security-extended`),
  com execução semanal além dos PRs.
- **SCA:** `pnpm audit --audit-level high` em todo run e `dependency-review-action` em
  todo PR.
- **Segredos:** gitleaks sobre o histórico completo, como binário de release com SHA-256
  conferido. Ele complementa o secret scanning e a push protection do GitHub, que já
  estão ligados.
- **Supply chain:**
  - actions fixadas por SHA, com cooldown de 3 dias (o mesmo do `minimumReleaseAge`);
  - Dependabot só para `github-actions`;
  - `permissions: {}` no topo e o mínimo por job;
  - sem `pull_request_target`, sem secrets e sem credencial persistida no checkout.
- **Cache:** só o do `setup-node` (store do pnpm). Sem cache remoto do Turbo, que exigiria
  um serviço externo.

## Consequences

- PRs passam a ter um sinal objetivo de qualidade e segurança antes do merge. Para que
  ele bloqueie merges, o usuário precisa criar um ruleset em `main` exigindo os checks.
- Os gates rodam duas vezes, localmente e no CI. É o custo de não confiar na máquina de
  quem desenvolve.
- Se o repositório virar privado, CodeQL e dependency review passam a exigir GitHub
  Advanced Security, que é pago. A alternativa gratuita registrada é Semgrep OSS com
  `--metrics=off` e regras explícitas, mais `pnpm audit`.
- Atualizar uma action é um PR do Dependabot com o SHA novo, revisado como qualquer
  mudança de dependência.
