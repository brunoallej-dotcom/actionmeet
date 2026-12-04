---
name: new-endpoint
description: >
  Cria ou altera um endpoint HTTP da API do ActionMeet AI com o fluxo contract-first do
  repo: spec → contracts/openapi.v1.yaml → slice NestJS → testes (unit, e2e, contrato) →
  gates. Use quando o usuário pedir "novo endpoint", "nova rota", "expor X na API",
  "mudar a resposta de Y" ou "adicionar um status code".
---

# Novo endpoint (contract-first)

Siga a ordem. Pular uma etapa quebra o API-first.

## 0. Pré-checagem de escopo

- O endpoint pertence à etapa atual (`NOTES.md` › Status atual e
  `docs/plan/implementation-waves.md`)? Se não, pare e pergunte.
- Ele cria um bounded context novo? Então vale o formato da ADR-0003, e uma ADR nova se
  houver decisão estrutural.

## 1. Spec

Atualize ou crie a spec em `docs/specs/`. Ela precisa ter objetivo, contrato, edge
cases, critérios de aceite verificáveis e um STRIDE rápido da nova superfície.

## 2. Contrato (antes do código)

Edite `contracts/openapi.v1.yaml`:

- operação com `operationId`, `tags` e `security`. Uma rota pública exige `security: []`
  **e** justificativa na `description`;
- respostas de sucesso com schema fechado (`additionalProperties: false`);
- erros apontando para `#/components/responses/*` ou para o schema `Problem` em
  `application/problem+json`. Toda rota pública declara `429`; toda rota declara `500`;
- mudança incompatível exige bump de `info.version` e nota de compatibilidade.

## 3. Slice NestJS

- Local: `apps/api/src/modules/<contexto>/`. Uma slice com regra de negócio segue a
  ADR-0003 (`domain/`, `features/<caso-de-uso>/`, `infrastructure/`); uma sem domínio
  fica plana.
- **Entrada:** schema Zod na fronteira, validado antes de qualquer lógica. Nunca confie
  em parâmetro do cliente para identidade ou tenant.
- **Controller fino:** recebe → chama o handler/caso de uso → responde. Decorators
  Swagger escritos à mão (`@ApiOperation`, `@Api*Response`), espelhando o contrato.
- **Erros:** lance `HttpException`s. O filtro global já converte em problem+json, então
  nunca monte a resposta de erro no controller.
- **Imports ESM** com `.js`; nada de `import type` para classes injetadas.
- **Dados** (quando existir banco): só parâmetros vinculados, nunca SQL concatenado.

## 4. Testes

- Unitário do handler/domínio (`*.spec.ts` ao lado do código).
- E2E em `apps/api/test/` cobrindo sucesso, validação (400), rate limit (429 quando
  público) e cabeçalhos de segurança.
- O teste de contrato (`test/contract.e2e-spec.ts`) precisa continuar verde. Se ele não
  enxergar a nova operação, estenda-o.

## 5. Fechamento

1. Skill `gates` (`pnpm check`, `pnpm test:cov`).
2. Agent `contract-guardian`, e depois o agent `owasp-reviewer`.
3. Marque o progresso no `NOTES.md`.
