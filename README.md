# cron-doe (auto-search-doe PWA)

Aplicativo web (PWA) que acompanha citações de nomes no **Diário Oficial do Estado de São Paulo (DOE-SP)**. Roda no navegador/Edge instalado como app e também como aplicativo desktop via Tauri.

- **Repositório:** https://github.com/gabirusky/cron.doe
- **App publicado:** https://gabirusky.github.io/cron.doe/
- **Documentação para a TI:** [docs/APRESENTACAO-TI.md](docs/APRESENTACAO-TI.md)
- **Instalação e uso:** [docs/INSTALACAO-E-USO.md](docs/INSTALACAO-E-USO.md)
- **Validação:** [VALIDACAO.md](VALIDACAO.md)

## O que mudou nesta versão

- **Correspondência por sequência**: um resultado só é aceito quando o nome aparece
  inteiro, na mesma ordem e de forma contígua no texto. Conectivos (`DE`, `DA`, `DO`,
  `DOS`, ...) podem aparecer entre as palavras. Nunca mais o sobrenome de uma pessoa
  casa com o nome de outra.
- **Variantes de busca na ordem original**: a consulta à API usa o nome completo na
  ordem digitada (com e sem acento), sem inverter palavras.
- **Destaque correto**: no trecho da publicação só é destacada a sequência que casou.
- **PWA pronta para GitHub Pages**: `base: "./"`, service worker com cache versionado,
  `.nojekyll` e workflow de deploy.

## Estrutura

```
src/
  components/        Componentes de UI (CardCitacao, diálogos, sidebar...)
  hooks/             Hooks de estado (consultas, atualizações, novidades...)
  lib/
    doe/
      doeClient.ts     Cliente da API pública do DOE
      normalizar.ts    Normalização de texto e sequência de nomes
      correspondencia.ts  Classificação de uma publicação
      variantes.ts     Variantes de consulta (acentos, ordem preservada)
      cpf.ts           Validação/máscara de CPF
    db/               Persistência (SQLite no Tauri, memória+localStorage no navegador)
  pages/             Telas do app
public/              manifest.webmanifest, sw.js, ícones e .nojekyll
.github/workflows/pages.yml   Deploy automático no GitHub Pages
```

## Regra de correspondência

Dado um nome como `Gabriel Pereira Gonçalves dos Santos`:

1. O texto (título + trecho) é normalizado: sem acento, maiúsculas, pontuação removida.
2. Os tokens significativos são `GABRIEL PEREIRA GONCALVES SANTOS` (conectivos fora).
3. Eles precisam aparecer **nesta ordem e adjacentes**, permitindo apenas conectivos
   de nome (`DE`, `DA`, `DO`, `DAS`, `DOS`) e iniciais entre eles. Exemplos:
   - `... GABRIEL PEREIRA GONCALVES DOS SANTOS ...` → corresponde.
   - `... GONCALVES ... GABRIEL PEREIRA ...` → **não** corresponde.
   - `SILVA E SANTOS` **não** corresponde a `Silva Santos` (o `E` não une pessoas).
   - `JOSÉ M SILVA` corresponde a `José M. Silva`.
4. Um CPF válido presente no texto confirma independentemente do nome.

## Desenvolvimento

```bash
npm install
npm run dev        # servidor de desenvolvimento (Vite)
npm test           # testes unitários (Vitest)
npm run build      # typecheck + build de produção em dist/
npm run preview    # serve o dist localmente (porta 4173)
```

Requisitos: Node 22+.

## API do DOE

`GET https://do-api-web-search.doe.sp.gov.br/v2/advanced-search/publications`

Parâmetros usados: `FromDate`, `ToDate`, `Page`, `PageSize`, `Terms`.
Observações validadas:

- Responde com CORS `Access-Control-Allow-Origin: *` (funciona no navegador/Pages).
- Os termos funcionam como **E** (todos precisam aparecer) e a **ordem influencia**
  o resultado, por isso as variantes mantêm a ordem do nome.
- É sensível a acentos, por isso são geradas variantes com e sem acento.

## Publicação no GitHub Pages

O deploy é feito pelo workflow `.github/workflows/pages.yml` a cada push na `main`.

1. No GitHub: **Settings → Pages → Source: GitHub Actions**.
2. Faça push na `main`; o workflow roda `npm ci`, `npm test`, `npm run build` e publica `dist/`.
3. O app fica em `https://gabirusky.github.io/cron.doe/`.

### PWA / cache

- `public/sw.js` usa o cache `cron-doe-v2`. Ao publicar mudanças relevantes, incremente a
  versão (`v2` → `v3`) para forçar a atualização nos navegadores.
- Para instalar no Edge: abra a URL publicada → menu `...` → **Apps → Instalar este site**.
- Os dados ficam no navegador (`localStorage`). Faça backup pelo export do próprio app.

## Desktop (Tauri)

O código também suporta o modo desktop (`src-tauri/` no projeto original). No navegador,
o banco cai automaticamente para memória + `localStorage`, sem precisar de SQLite.
