# Apresentação para a TI

**Aplicativo:** cron-doe (Auto Search DOE)
**Repositório público:** https://github.com/gabirusky/cron.doe
**Aplicação publicada:** https://gabirusky.github.io/cron.doe/
**Mantenedor:** @gabirusky
**Tipo:** PWA (aplicativo web instalável) com suporte opcional a desktop (Tauri)

## 1. Objetivo

O cron-doe acompanha citações de nomes no **Diário Oficial do Estado de São
Paulo (DOE-SP)**. O usuário cadastra um ou mais nomes (opcionalmente com CPF) e o
aplicativo consulta a API pública do DOE, guarda os resultados localmente e
avisa quando aparece uma nova citação.

Casos de uso: acompanhar nomeações, exonerações, processos, publicações
envolvendo um servidor ou um cidadão.

## 2. Como funciona

1. O usuário cadastra um nome (ex.: `Gabriel Pereira Gonçalves dos Santos`).
2. O app gera variações de grafia (com e sem acento), **mantendo a ordem do nome**.
3. Consulta a API pública do DOE para a janela de dias configurada (padrão 30).
4. Cada publicação retornada é classificada: só é aceita quando o nome aparece
   inteiro, na mesma ordem e de forma contígua no texto (conectivos `DE`, `DA`,
   `DO`, `DAS`, `DOS` e iniciais são permitidos entre as palavras).
5. Resultados novos ficam salvos no navegador e podem gerar notificação.
6. O usuário revisa, abre a publicação original e pode exportar/importar os
   dados em JSON.

### Regra de correspondência (importante)

O app **não** aceita mais um sobrenome de uma pessoa combinado com o nome de
outra. Exemplo do problema antigo: o texto tinha `GONÇALVES` em um trecho e
`GABRIEL PEREIRA` em outro, de pessoas diferentes, e o app marcava como
encontrado. Agora:

- `... GABRIEL PEREIRA GONÇALVES DOS SANTOS ...` → corresponde.
- `... GONÇALVES ... GABRIEL PEREIRA ...` → **não** corresponde.
- `SILVA E SANTOS` não corresponde a `Silva Santos`.
- `JOSÉ M SILVA` corresponde a `José M. Silva`.

## 3. Arquitetura

```
Navegador / PWA
  React 19 + TypeScript + Vite
  ├─ UI (src/components, src/pages)
  ├─ Regras de negócio (src/lib/doe)
  ├─ Persistência local (src/lib/db)
  │    navegador: memória + localStorage
  │    desktop:  SQLite via Tauri
  └─ Service worker (public/sw.js) para uso offline
```

- **Sem servidor próprio e sem banco de dados central.**
- A única comunicação externa é com a API pública do DOE e com os links das
  publicações abertas pelo usuário.
- O desktop (Tauri) é opcional; a versão PWA roda só no navegador.

## 4. Dados tratados e privacidade

- **Onde ficam:** no próprio navegador/computador do usuário (`localStorage`,
  chave `auto-search-doe:banco`). Não há envio para servidores nossos.
- **CPF:** nunca é guardado em texto puro. O banco guarda apenas um **hash
  SHA-256** e uma **máscara** (`***.456.789-**`).
- **Nomes pesquisados:** ficam locais; não são publicados no repositório.
- **Backup:** o app oferece exportação/importação em JSON; o usuário é
  responsável por guardar esse arquivo com cuidado.
- **Limpeza:** desinstalar/limpar os dados do site apaga tudo; a exportação é o
  único backup.
- **Menores/dados sensíveis:** o uso deve seguir a política da instituição e a
  LGPD. Dados de terceiros consultados em fonte pública são de responsabilidade
  do usuário.

> Observação: no navegador, o CPF bruto não é persistido. Por isso a
> confirmação por CPF só funciona quando o CPF é informado na mesma sessão; a
> regra principal é a sequência do nome.

## 5. Segurança

- Todo o conteúdo é estático (HTML/JS/CSS); não há execução no servidor.
- O app é servido por **HTTPS** (GitHub Pages).
- Não há chaves, senhas, tokens ou dados pessoais no repositório.
- O texto das publicações é renderizado como texto pelo React (sem
  `innerHTML`), reduzindo risco de XSS.
- Dependências são fixadas pelo `package-lock.json`; o build roda `tsc` +
  testes antes do deploy.
- A API do DOE responde com `Access-Control-Allow-Origin: *`, permitindo a
  chamada direta do navegador.

### Domínios que precisam estar liberados

| Domínio | Uso |
| --- | --- |
| `gabirusky.github.io` | hospedagem do app (GitHub Pages) |
| `github.com` | repositório e atualizações |
| `do-api-web-search.doe.sp.gov.br` | API de busca do DOE |
| `doe.sp.gov.br` | abrir a publicação original |

Não há analytics, rastreadores, fontes externas ou telemetria.

### Recomendações para a TI

1. Permitir a instalação de PWA do Edge para o domínio `gabirusky.github.io`.
2. Avaliar o auto-start do app no login (recurso do Edge), se desejado.
3. Liberar os domínios da tabela acima no proxy/firewall.
4. Definir política de backup (exportação JSON) e retenção dos dados.
5. Revisar o repositório público antes da adoção (código e dependências).
6. Se exigido, apontar um domínio próprio da instituição para o Pages em vez do
   `github.io`.

## 6. Instalação e uso

Detalhes em [`INSTALACAO-E-USO.md`](./INSTALACAO-E-USO.md).

Resumo (Edge):

1. Abrir https://gabirusky.github.io/cron.doe/
2. Menu `...` → **Apps** → **Instalar este site como um aplicativo**.
3. Opcional: marcar “Auto-start on device login”.
4. Cadastrar nomes e clicar em “Atualizar agora”.

## 7. Publicação e atualização

- Deploy automático via GitHub Actions (`.github/workflows/pages.yml`) a cada
  push na branch `main`.
- Passos: `npm ci` → `npm test` → `npm run build` → publica `dist/`.
- Necessário ativar em **Settings → Pages → Source: GitHub Actions**.
- Ao publicar mudanças relevantes, incrementar a versão do cache em
  `public/sw.js` (`cron-doe-v2` → `cron-doe-v3`) para forçar atualização nos
  navegadores.

## 8. Endereço de acesso

O endereço padrão de um repositório de projeto é:

```
https://gabirusky.github.io/cron.doe/
```

O nome `cron.doe.gabirusky.github.io` **não é um endereço válido do GitHub
Pages** por padrão (subdomínios dentro de `github.io` não são configuráveis).
Para usar um nome nesse formato seria necessário um domínio próprio (ex.:
`cron.doe.minhaempresa.com`) configurado via CNAME/DNS.

## 9. Limitações conhecidas

- A busca automática só roda com o app aberto.
- O navegador limita o armazenamento local; backups são recomendados.
- A API do DOE pode mudar ou ficar indisponível; nesse caso o app mostra erro.
- O bundle JavaScript passa de 500 kB (aviso do Vite, não bloqueia).
- O status “revisar” não é mais gerado para novas citações (só exibe dados
  antigos, se existirem).

## 10. Evidências de qualidade

- 79 testes automatizados (`npm test`), incluindo falsos positivos do problema original.
- Build de produção validado (`npm run build`).
- Ver [`VALIDACAO.md`](../VALIDACAO.md) para os resultados completos.
