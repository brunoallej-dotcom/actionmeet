# ADR-0004 — Baseline de segurança, formato de erro RFC 9457 e mitigações adiadas

- **Status:** accepted
- **Data:** 2026-12-04
- **Spec:** [0001 — Fundação da API](../specs/0001-api-foundation.md) §7, §9, §10

## Context

- O usuário pediu proteção contra SQL Injection, as demais medidas do OWASP Top 10
  e Cloudflare Turnstile contra bots e DDoS.
- A referência é o OWASP Top 10:2025 (https://top10.owasp.org/2025).
- Nesta etapa a superfície é mínima: `GET /health`, mais `/docs` em desenvolvimento.
  Não há banco, autenticação, frontend nem deploy.
- O método AISAC pede ameaças modeladas no desenho, mitigação aplicada junto da
  superfície e um baseline de cabeçalhos em todas as respostas.

## Decision

### Aplicado agora

1. **Cabeçalhos em todas as respostas, inclusive erros:**
   - `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`
   - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
   - `X-Content-Type-Options: nosniff`
   - `X-Frame-Options: DENY`
   - `Referrer-Policy: no-referrer`
   - `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`
   - `Cross-Origin-Resource-Policy: same-origin`

   Os cabeçalhos vêm do helmet, mais um middleware próprio para `Permissions-Policy`.
   A resposta nunca traz `X-Powered-By`. O CSP é relaxado **só** em `/docs*` e **só**
   em `development`.

2. **Erros em RFC 9457** (`application/problem+json`, `type: about:blank`, `title`,
   `status`, `instance`, `requestId`). Um filtro global captura tudo. Stack, mensagens
   de biblioteca e entrada do usuário nunca chegam ao cliente. Em 5xx não há `detail`.
3. **Rate limit global por IP** (`@nestjs/throttler`, 429 com `Retry-After`), inclusive
   em `/health`.
4. **Deny by default:** CORS desligado, body limit de 100 kb e Swagger só em
   `development`.
5. **Configuração com fail-fast** (Zod) e defaults seguros: `NODE_ENV=production`,
   `HOST=127.0.0.1`. Mensagens de erro citam a chave, nunca o valor.
6. **`X-Request-Id` validado** (`^[A-Za-z0-9_-]{1,64}$`). Um valor inválido é
   descartado, para evitar log injection.
7. **Logs** JSON estruturados, sem PII e sem cabeçalhos de requisição.
8. **Cadeia de suprimentos:** ver ADR-0001.

### Adiado, com desenho registrado

**SQL Injection** (entra com o primeiro banco):

- Acesso a dados só via ORM ou query builder com parâmetros vinculados. É proibido
  concatenar ou interpolar entrada em SQL, inclusive em métodos `raw`.
- Entrada validada com Zod na fronteira, antes de qualquer repositório.
- O usuário do banco segue menor privilégio, sem DDL em runtime. RLS quando o banco
  suportar.

**Cloudflare Turnstile** (entra com o primeiro formulário público, provavelmente
login e cadastro na etapa de autenticação):

- `TurnstileGuard` aplicado por decorator só em rotas de ação pública. Nunca em
  `/health`.
- Validação server-side em
  `POST https://challenges.cloudflare.com/turnstile/v0/siteverify` com `secret` e
  `response`, e opcionalmente `remoteip` e `idempotency_key` (só em retry). Timeout
  curto. Rejeitar `success=false` e conferir `hostname` e `action`.
- O token tem até 2048 caracteres, validade de 300 s e é de uso único.
- `TURNSTILE_SECRET_KEY` entra no schema de env nessa etapa. Os testes usam as chaves
  dummy oficiais.
- Complementa, sem substituir, o rate limit agressivo com atraso progressivo em login,
  cadastro e reset.
- O plano Free não tem custo.

**Proteção de borda Cloudflare** (entra com o deploy):

- DDoS L3/L4/L7 é responsabilidade do proxy da Cloudflare (infraestrutura).
- `CF-Connecting-IP` só é confiável se a origem aceitar exclusivamente tráfego da
  Cloudflare (Tunnel ou Authenticated Origin Pulls). Até lá, `trust proxy` fica
  desligado.

## Consequences

- **+** O baseline é verificável: cada item tem teste e2e (spec §12).
- **+** As mitigações adiadas já têm desenho, então a etapa seguinte não começa do zero.
- **−** O rate limit fica em memória, por processo. Com mais de uma instância, vai
  precisar de storage compartilhado, decidido em ADR na etapa de deploy.
- **−** Atrás de proxy sem `trust proxy`, o throttler enxerga o IP do proxy. Isso é
  aceitável até existir deploy.
