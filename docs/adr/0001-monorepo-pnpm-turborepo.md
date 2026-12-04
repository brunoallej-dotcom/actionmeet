# ADR-0001 — Monorepo com pnpm Workspaces e Turborepo

- **Status:** accepted
- **Data:** 2026-12-04
- **Spec:** [0001 — Fundação da API](../specs/0001-api-foundation.md)

## Context

O ActionMeet AI terá várias aplicações ao longo do tempo (API, desktop Windows e
outras). Nesta etapa existe apenas a API. A stack foi definida pelo usuário (pnpm
Workspaces e Turborepo). O produto vai lidar com áudio e transcrições de reuniões, o
que torna a cadeia de suprimentos de dependências uma superfície de ataque relevante
(OWASP A03:2025).

O suporte do Turborepo 2.11 ao pnpm 12 não está declarado na documentação oficial
(ela cita "pnpm 8+"). Isso precisa ser provado por um smoke test, e não presumido.

## Decision

- **pnpm Workspaces** com `packages: ["apps/*"]`. `packages/*` só entra quando
  existir um segundo consumidor real de código compartilhado.
- **Turborepo** orquestra `build`, `dev`, `lint`, `typecheck`, `test` e `test:cov`.
  O modo de env estrito (padrão) fica ligado. Variáveis lidas por tarefas são
  declaradas.
- **Configs compartilhadas na raiz** (`tsconfig.base.json`, `eslint.config.mjs`,
  `.prettierrc.json`). Viram pacotes quando houver o segundo consumidor.
- **Cadeia de suprimentos:**
  - versões exatas, sem `^` ou `~`;
  - lockfile congelado em CI (`--frozen-lockfile`);
  - `packageManager: "pnpm@12.21.0"`;
  - `engineStrict: true`;
  - `minimumReleaseAge: 4320`: nenhuma versão com menos de 3 dias de publicação;
  - `allowBuilds` com lista explícita dos pacotes autorizados a rodar build script,
    sem curinga;
  - `pnpm audit --prod --audit-level high` como gate (`pnpm audit:deps`).
- **Multiplataforma:** scripts sem sintaxe de shell específica, `.gitattributes` com
  `eol=lf` e `.nvmrc` com a linha 24 do Node.

## Consequences

- **+** Um único lockfile, cache de tarefas e um ponto de entrada (`pnpm check`).
- **+** Uma versão recém-publicada e comprometida não entra sem quarentena de 3 dias.
- **−** O `minimumReleaseAge` pode atrasar correções urgentes de segurança. Nesse
  caso, a exceção é pontual e registrada em ADR. A regra nunca é desligada.
- **−** O suporte Turbo × pnpm 12 depende do smoke test da Onda 1. Se ele falhar, esta
  ADR é revista.
- **−** As configs na raiz precisarão ser extraídas para `packages/` quando o desktop
  chegar.
