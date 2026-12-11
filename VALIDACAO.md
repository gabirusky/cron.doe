# Validação executada

Data: 11/12/2026 · Node 24 · Windows

## Testes automatizados

```bash
npm test
```

```
Test Files  9 passed (9)
     Tests  79 passed (79)
```

Casos cobertos para a correção principal:

- nome em sequência contígua → `confirmado`;
- tokens fora de ordem → `null`;
- tokens espalhados → `null`;
- sobrenome de uma pessoa + nome de outra → `null`;
- conectivos entre as palavras (`José Silva` casa com `José da Silva`);
- `E` não une nomes de pessoas diferentes (`Silva e Santos` ≠ `Silva Santos`);
- iniciais no meio do nome (`José M. Silva`);
- limites de palavra (`PLINIOARRUDA` ≠ `Plínio Arruda`);
- variantes de consulta mantêm a ordem original (`Gabriel` antes de `Pereira` antes de `Gonçalves`).

## Build de produção

```bash
npm run build
```

```
✓ 2341 modules transformed.
dist/index.html                    0.79 kB
dist/assets/index-CYNWJmkg.css    24.28 kB
dist/assets/index-DOYWj13B.js    511.36 kB
✓ built in 2.72s
```

Avisos (não bloqueantes): chunk JS acima de 500 kB e import dinâmico do plugin SQL
também presente no bundle estático.

## Servidor local (`npm run preview`, porta 4173)

| Recurso | Resultado |
| --- | --- |
| `/` | 200 |
| `/manifest.webmanifest` | 200 · `application/manifest+json` |
| `/sw.js` | 200 |
| `/assets/index-*.js` | 200 |

## API do DOE

Endpoint: `https://do-api-web-search.doe.sp.gov.br/v2/advanced-search/publications`

- Resposta `200` e CORS `Access-Control-Allow-Origin: *` (funciona no GitHub Pages).
- Termos são combinados com **E** e a **ordem influencia**:
  - `GABRIEL SANTOS` → 50 resultados
  - `SANTOS GABRIEL` → 13 resultados
- Nome completo `GABRIEL PEREIRA GONCALVES DOS SANTOS` (últimos 30 dias) → 0 resultados,
  enquanto combinações de 2 palavras retornavam centenas de publicações irrelevantes.

## Integração real (teste temporário, não commitado)

Consulta real com o nome `Gabriel Santos`:

```
[api] publicacoes retornadas: 50
[api] aceitos pela regra antiga (tokens em qualquer lugar): 50
[api] aceitos pela regra nova (sequencia contigua): 50
```

Todos os 50 resultados retornados pela API continham a sequência contígua, reforçando
que a API já favorece a ordem e que a regra local agora não aceita mais tokens soltos.
O teste temporário foi removido após a execução.

## PWA

- Service worker: cache `cron-doe-v2`, navegação com fallback offline para `index.html`,
  estáticos em cache-first com atualização em segundo plano.
- `event.waitUntil` chamado de forma síncrona; só grava no cache respostas `ok`;
  sem rede e sem cache, devolve `Response.error()` em vez de `undefined`.
- `base: "./"` no Vite → funciona em `https://<usuario>.github.io/cron-doe/`.
- `.nojekyll` incluído no `dist` para o GitHub Pages não processar o artefato com Jekyll.

## Revisão independente

Uma revisão separada apontou, entre outros itens, o falso negativo com iniciais, o risco
do conectivo `E` unir pessoas diferentes, a falta de teste direto da sequência e falhas
de robustez no service worker. Todos esses pontos foram corrigidos nesta versão.

Ficaram documentados como limitações conhecidas:

- o status `"revisar"` não é mais produzido (a seção da UI só exibe dados antigos);
- o CPF bruto não é persistido no navegador (só hash/máscara), então a confirmação por
  CPF não é usada no fluxo automático;
- o bundle JS passa de 500 kB (aviso do Vite, não bloqueia o build).
