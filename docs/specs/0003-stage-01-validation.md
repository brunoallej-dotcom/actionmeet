# Spec 0003 — Validação da Etapa 01 (fundação do backend)

| Campo  | Valor                                                                                                 |
| ------ | ----------------------------------------------------------------------------------------------------- |
| Status | **Aprovada — 2026-12-04** (pelo usuário: "Pode seguir")                                               |
| Data   | 2026-12-04                                                                                            |
| Autor  | Claude (gerente)                                                                                      |
| Alvo   | [Spec 0001 — Fundação da API](0001-api-foundation.md) (a "Etapa 01")                                  |
| Plano  | [`docs/plan/implementation-waves.md`](../plan/implementation-waves.md), seção "Validação da Etapa 01" |
| Branch | `chore/stage-01-validation`                                                                           |

---

## 1. Contexto

- A Etapa 01 é a fundação do backend descrita na spec 0001. Ela foi entregue no PR #1 e
  está em `main`.
- O pipeline de CI (spec 0002, PR #2) também está em `main` e roda os gates a cada PR.
- Em 2026-12-04 o usuário validou o `GET /health` manualmente no navegador, e a resposta
  veio com `status: "ok"`.
- O usuário pediu uma verificação completa da fundação, com evidência real, antes de
  seguir para a próxima etapa.

## 2. Objetivo

Provar, com a saída real de cada comando, que a fundação cumpre os critérios de aceite
AC1–AC15 e os edge cases da spec 0001. A validação corrige só defeitos da Etapa 01 e
registra o resultado no `NOTES.md`.

## 3. Escopo

### 3.1 Dentro

| #   | Verificação                       | Base na spec 0001  |
| --- | --------------------------------- | ------------------ |
| V1  | Estrutura e configurações         | §6, §5.3, §8, AC15 |
| V2  | Testes automatizados e cobertura  | §12, AC5           |
| V3  | Lint                              | AC3                |
| V4  | Typecheck                         | §5.3, AC4          |
| V5  | Build e instalação reproduzível   | AC1, AC2, AC6, AC7 |
| V6  | Documentação Swagger              | §7.4, AC9, AC12    |
| V7  | Tratamento de erros HTTP          | §7.2, §10, AC11    |
| V8  | Segurança das configurações       | §7.3, §8, §9, §11  |
| V9  | Dependências e arquivos de escopo | §3.2, AC13, AC15   |
| V10 | Registro no `NOTES.md`            | §14                |

### 3.2 Fora

- Nenhuma funcionalidade nova, endpoint novo, banco de dados ou autenticação.
- Nenhum avanço para a próxima etapa.
- Nenhuma dependência nova, inclusive ferramentas de análise como `knip` ou `depcheck`.
  A busca por dependências sem uso é feita com `grep` sobre o código e as configurações.
- Os arquivos do CI (spec 0002) não mudam. Um problema neles vira pendência.
- Uma rota criada só para provocar um erro 500 seria funcionalidade nova. O 500 é
  verificado pelos testes do filtro de erros que já existem.

## 4. Como cada verificação é feita

Todos os gates rodam **sem cache** (`--force` no Turbo), para que nenhum resultado venha
de uma execução anterior. Cada comando é reportado com exit code e trecho real da saída.

### V1 — Estrutura e configurações

- Inventário de `git ls-files`, comparado com a árvore da spec 0001 §6.
- `tsconfig.base.json` com todas as flags estritas de §5.3.
- ESLint (`--max-warnings=0`), Prettier (`endOfLine: lf`), `.gitattributes`, Vitest
  (projetos unit e e2e, limite de cobertura), Turbo, `nest-cli.json`.
- `package.json`: `packageManager` fixado, `engines`, scripts de §13. `.nvmrc` com Node 24.
- `pnpm-workspace.yaml`: `minimumReleaseAge` e regras de scripts de instalação.
- O schema de env tem exatamente as seis variáveis de §8, sem nenhuma "para depois".

### V2 a V5 — Gates

| Comando                                         | Esperado                                      |
| ----------------------------------------------- | --------------------------------------------- |
| `pnpm install --frozen-lockfile`                | exit 0 (AC1)                                  |
| `pnpm format:check`                             | exit 0 (AC6)                                  |
| `pnpm turbo run lint --force`                   | exit 0, zero avisos (AC3)                     |
| `pnpm turbo run typecheck --force`              | exit 0 (AC4)                                  |
| `pnpm turbo run test --force` e `pnpm test:cov` | exit 0, linhas ≥ 80% (AC5)                    |
| `pnpm turbo run build --force`                  | exit 0 e `apps/api/dist/main.js` existe (AC2) |
| `pnpm check`                                    | exit 0 (AC7)                                  |
| `pnpm validate:agents`                          | exit 0 (AC14)                                 |

### V6 — Swagger

- **Desenvolvimento** (servidor local já em `127.0.0.1:3000`):
  - `/docs` responde 200 em HTML;
  - `/docs-json` responde 200 e contém `/health`;
  - paths, métodos e status do `/docs-json` batem com `contracts/openapi.v1.yaml`, pelo
    teste de contrato e por uma comparação direta;
  - o CSP relaxado vale só em `/docs*`, e o `/health` mantém `default-src 'none'`.
- **Produção** (build rodando com `NODE_ENV=production` na porta 3001): `/docs` e
  `/docs-json` respondem 404 `application/problem+json`.

### V7 — Erros HTTP (processo real, com `curl`)

| #   | Requisição                                                     | Esperado                                                                             |
| --- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| E1  | `GET /nao-existe`                                              | 404 problem+json: `type`, `title`, `status`, `instance`, `requestId`; sem `stack`    |
| E2  | `POST /health` sem corpo                                       | 404 problem+json                                                                     |
| E3  | `POST /health` com JSON malformado                             | 400 problem+json, sem trecho do corpo e sem mensagem do parser                       |
| E4  | `POST /health` com corpo acima de 100 kb                       | 413 problem+json                                                                     |
| E5  | `GET /health` com corpo malformado e com corpo acima de 100 kb | 200 (corpo ignorado)                                                                 |
| E6  | `HEAD /health`                                                 | 200 sem corpo                                                                        |
| E7  | Rajada acima do limite (instância com `THROTTLE_LIMIT=3`)      | 429 problem+json com `Retry-After`                                                   |
| E8  | `X-Request-Id` válido; com espaço; com 65 caracteres           | O válido é devolvido igual; os outros dois são trocados por um UUID gerado           |
| E9  | Cabeçalhos em respostas de erro                                | Os 7 cabeçalhos de segurança de §7.3 também no 404, e nenhum `X-Powered-By` nem CORS |
| E10 | Exceção genérica (500)                                         | Coberta pelos testes do `ProblemDetailsFilter`: 500 genérico, sem `detail`           |

O teste de 429 usa uma instância separada, para não bloquear o servidor de
desenvolvimento do usuário por 60 segundos. O limite padrão de 100 é conferido pelo
cabeçalho `X-RateLimit-Limit`.

### V8 — Segurança das configurações

- **Boot e configuração** (build em `dist/`):
  - `PORT=abc`, `PORT=0`, `PORT=70000` e `NODE_ENV=staging` saem com código diferente de
    0, e a mensagem cita a chave sem ecoar o valor (AC10);
  - porta em uso gera log `fatal` com contexto `Bootstrap` e exit 1;
  - `SIGTERM` encerra com exit 0.
- **Health em produção (AC8):** corpo do contrato, `Cache-Control: no-store`,
  `X-Request-Id`, os 7 cabeçalhos com os valores da tabela e nenhum `X-Powered-By`.
- **Logs em produção:** JSON estruturado, com `requestId` nos erros, sem cabeçalhos de
  requisição e sem PII.
- **Exposição:** o servidor escuta só em `127.0.0.1`.
- **Segredos:** nenhum arquivo de segredo versionado e `.gitignore` cobrindo os arquivos
  locais de env. O exemplo versionado só tem placeholders. Se um guardrail recusar a
  leitura do exemplo, o item fica como limitação e o usuário confere.
- **Revisão independente:** o agent `owasp-reviewer` revisa `apps/api/src` e as
  configurações contra o OWASP Top 10:2025 e a ADR-0004, só lendo.
- **Supply chain:** `pnpm audit --audit-level high` (AC13).

### V9 — Dependências e escopo

- Cada dependência de `package.json` (raiz e `apps/api`) precisa ter uso comprovado: um
  import no código ou nos testes, uma configuração ou um script.
- Nenhum pacote de banco, ORM, autenticação, fila, IA ou pagamento.
- `apps/api/src/modules/` contém só `health`. Nenhuma pasta vazia nem módulo
  "para depois".
- Todo arquivo versionado pertence a uma spec aprovada (0001, 0002 ou esta) ou à
  documentação do projeto.

### V10 — `NOTES.md`

- O "Status atual" registra a validação, os resultados e as pendências.
- Também corrige a linha desatualizada que ainda manda fazer o merge do PR #2.

## 5. Política de correção

- Só se corrige um defeito que viola a spec 0001, o contrato ou as regras do
  `AGENTS.md`, em arquivo da Etapa 01.
- Um bug de comportamento começa com um teste que o reproduz.
- Depois de cada correção, as verificações afetadas rodam de novo.
- Remover uma dependência sem uso comprovado é uma correção permitida, sempre com
  `pnpm remove`, nunca editando o lockfile.
- Adicionar dependência, criar funcionalidade, mexer em banco ou no CI não é permitido.
  Esses achados viram pendência.
- Melhorias que a spec 0001 não exige também viram pendência. Um exemplo é
  `Cache-Control: no-store` nas respostas de erro.

## 6. Critérios de aceite

| #   | Critério               | Como verificar                                                                             |
| --- | ---------------------- | ------------------------------------------------------------------------------------------ |
| VA1 | Gates verdes sem cache | Todos os comandos de V2 a V5 com exit 0, saída real no relatório                           |
| VA2 | Swagger conforme §7.4  | V6 completo, em desenvolvimento e em produção                                              |
| VA3 | Erros conforme §7.2    | E1 a E10 com o resultado esperado                                                          |
| VA4 | Segurança              | V8 completo e `owasp-reviewer` sem achado CRÍTICO ou ALTO aberto                           |
| VA5 | Escopo                 | V9 sem dependência sem uso e sem arquivo fora de spec, ou cada achado corrigido            |
| VA6 | Registro               | `NOTES.md` atualizado; relatório com aprovadas, reprovadas, correções, saídas e pendências |
| VA7 | CI                     | O PR desta validação fica verde nos 6 checks                                               |

## 7. Relatório final

1. Verificações aprovadas.
2. Verificações reprovadas.
3. Correções realizadas.
4. Resultados reais dos comandos.
5. Pendências e limitações.

## 8. Riscos

| Risco                                                                   | Mitigação                                                                             |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Um env local do desenvolvedor altera o comportamento das instâncias     | As variáveis do teste são passadas no comando e têm precedência. O arquivo não é lido |
| Os defaults sem arquivo de env não podem ser provados sem ler o arquivo | Ficam provados pelos testes unitários do schema; o boot sem arquivo vira limitação    |
| e2e lentos com o servidor de desenvolvimento ligado                     | O `testTimeout` de 15 s do projeto e2e absorve a disputa de CPU                       |
| Um guardrail recusa um comando que cita nomes de arquivo de env         | O item não é contornado: vira limitação no relatório e o usuário confere              |
