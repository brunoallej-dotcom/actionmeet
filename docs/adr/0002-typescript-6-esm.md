# ADR-0002 — TypeScript 6.0 em modo estrito, com módulos ESM

- **Status:** accepted
- **Data:** 2026-12-04
- **Spec:** [0001 — Fundação da API](../specs/0001-api-foundation.md) §5.2, §5.3

## Context

- A `latest` do npm é `typescript@7.0.2`, o compilador nativo. O anúncio oficial do
  TypeScript 7.0 diz que ele **não publica API programática**, prevista para a 7.1, e
  recomenda continuar no 6.x para ferramentas que dependem dela.
- Verificado no registry em 2026-12-04:
  - `typescript-eslint@8.74.0` → peer `typescript >=4.8.4 <6.1.0`;
  - `@nestjs/swagger@12.1.3` → peer `typescript ^5.5.0 || ^6.0.0`;
  - `@nestjs/cli@12.0.15` → dependência `typescript ~6.0.2`.
- A injeção de dependência do NestJS depende de `experimentalDecorators` +
  `emitDecoratorMetadata`. Não há declaração oficial de suporte completo do TS 7.0 a
  essas flags.
- Todos os pacotes do NestJS 12 são publicados como ESM (`"type": "module"`), e
  projetos novos nascem ESM.

## Decision

- **TypeScript 6.0.3**, com versão exata.
- **ESM:** `"type": "module"`, `module`/`moduleResolution` `NodeNext`, imports
  relativos com extensão `.js`, sem `__dirname`/`__filename`.
- **Modo estrito ampliado:** `strict`, `noUncheckedIndexedAccess`,
  `exactOptionalPropertyTypes`, `noImplicitOverride`, `noImplicitReturns`,
  `noFallthroughCasesInSwitch`, `noPropertyAccessFromIndexSignature`,
  `forceConsistentCasingInFileNames`.
- **Decorators legados** (`experimentalDecorators` + `emitDecoratorMetadata`),
  exigidos pelo Nest. `isolatedModules: true` dá paridade com o SWC.
  `verbatimModuleSyntax: false`, porque transformaria em `import type` imports que o
  metadata precisa em runtime.
- **Build** com o builder `tsc` do Nest CLI. **Testes** com SWC (`unplugin-swc`), que
  emite decorator metadata, ao contrário do transform padrão do Vite.
- `any` só com comentário justificando.

## Consequences

- **+** Lint com tipos (`strictTypeChecked`) e Swagger funcionam dentro dos ranges
  suportados.
- **+** ESM alinhado ao Nest 12 e ao Vitest.
- **−** Fica sem o ganho de velocidade do compilador nativo. **Gatilho para rever:**
  quando `typescript-eslint` e `@nestjs/swagger` declararem peer com `7.x`.
- **−** Com ESM e decorator metadata, um import circular entre classes decoradas
  quebra em runtime (TDZ). O grafo de módulos precisa continuar acíclico.
- **−** Uma flag estrita só pode ser removida se conflitar com tipos do framework, e a
  remoção exige adendo nesta ADR.
