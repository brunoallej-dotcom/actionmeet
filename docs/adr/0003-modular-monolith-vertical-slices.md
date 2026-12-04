# ADR-0003 — Monólito modular com vertical slices, preparado para DDD

- **Status:** accepted
- **Data:** 2026-12-04
- **Spec:** [0001 — Fundação da API](../specs/0001-api-foundation.md) §6

## Context

Os domínios previstos para o produto (reuniões, gravações, transcrições,
inteligência, pagamentos) **ainda não existem** e estão fora do escopo desta etapa. O
usuário proibiu módulos vazios para etapas futuras e abstrações desnecessárias. O
método de engenharia adotado (AISAC) define como padrão: monólito modular, Vertical
Slice Architecture, DDD onde há regra de negócio, e dependências apontando para dentro.

## Decision

**Duas raízes em `apps/api/src`:**

- `platform/`: infraestrutura técnica transversal (config, HTTP, OpenAPI). Não é
  domínio e **nunca** importa de `modules/`.
- `modules/<contexto>/`: um bounded context por pasta, exposto **só** pelo que o
  `<contexto>.module.ts` exporta. Nesta etapa existe apenas `modules/health/`.

**Formato de um bounded context com regra de negócio** (a ser seguido a partir do
primeiro domínio real; nada disso é criado agora):

```
modules/<contexto>/
├── <contexto>.module.ts
├── domain/                     # agregados, value objects, interfaces de repositório
│                               # (sem Nest, sem infraestrutura, sem I/O)
├── features/<caso-de-uso>/     # uma vertical slice por caso de uso
│   ├── <caso-de-uso>.controller.ts   # presentation: recebe → delega → responde
│   ├── <caso-de-uso>.handler.ts      # application: orquestra o domínio
│   ├── <caso-de-uso>.schema.ts       # Zod: entrada e saída
│   └── <caso-de-uso>.spec.ts
└── infrastructure/             # adaptadores que implementam interfaces do domain
```

**Slice sem domínio fica plano.** O `health` não tem regra de negócio, então é só
`health.module.ts`, `health.controller.ts` e `health.response.ts`. Criar
`domain/`/`application/` para ele seria cerimônia sem função.

**Regras:**

1. `presentation` → `application` → `domain`. `infrastructure` implementa interfaces
   do `domain`. O `domain` não importa nada de fora.
2. Nenhum módulo importa internals de outro. A comunicação entre contextos é por
   provider exportado, evento ou contrato.
3. Controllers não contêm lógica de negócio.
4. Extrair para um serviço separado só com justificativa concreta (escala, time ou
   domínio) e ADR própria.

## Consequences

- **+** Cerimônia mínima agora, com um caminho já definido para o primeiro domínio.
- **+** Cada caso de uso fica numa pasta, o que facilita revisão, teste e uma futura
  extração.
- **−** As regras de import são garantidas por revisão (agents `owasp-reviewer` e
  `code-reviewer`), não por lint. Quando surgir o segundo bounded context, avaliar um
  plugin ESLint de boundaries.
