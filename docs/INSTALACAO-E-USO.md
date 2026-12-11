# Instalação e uso

## Navegador / PWA (recomendado)

Endereço: https://gabirusky.github.io/cron.doe/

### Instalar no Edge

1. Abra o endereço acima.
2. Menu `...` → **Apps** → **Instalar este site como um aplicativo**.
3. Na janela, marque **Auto-start on device login** se quiser que abra ao
   entrar no Windows.
4. Confirme. O app aparece no Menu Iniciar e abre em janela própria.
5. Depois, para mudar o auto-start: `edge://apps` → menu do app →
   **Auto-start on device login**.

Funciona offline depois da primeira visita (o service worker guarda o app).

### Primeiros passos

1. Clique em **Adicionar nomes**.
2. Digite um nome por linha ou separado por vírgula. Para incluir CPF use
   `Nome | CPF`.
3. Clique em **Atualizar agora** (ou aguarde a busca automática).
4. Em **Resultados**, revise as citações encontradas e abra a publicação
   original quando necessário.
5. Em **Configurações**, ajuste janela de dias, intervalo, notificações,
   exportação/importação de backup.

### Backup

- **Exportar**: gera um arquivo JSON com consultas, resultados e configurações.
- **Importar**: restaura o arquivo JSON.
- Guarde o backup em local seguro: os dados ficam só no navegador.

## Desktop (opcional, Tauri)

O projeto também compila como aplicativo desktop (SQLite local, auto-start do
Windows e notificações nativas). Requer Rust/Tauri instalado:

```bash
npm install
npm run tauri dev      # desenvolvimento
npm run tauri build    # executável
```

> Na versão PWA instalada pelo Edge, o “Iniciar com o Windows” interno só
> funciona no desktop; use o auto-start do Edge.

## Desenvolvimento

```bash
npm install
npm run dev        # servidor local
npm test           # testes
npm run build      # build de produção em dist/
npm run preview    # serve o dist localmente
```

## Problemas comuns

| Sintoma | Solução |
| --- | --- |
| Não abre depois de uma atualização | Feche todas as abas do app e abra de novo; o service worker atualiza em segundo plano |
| Lista de nomes vazia | Você abriu outra porta/endereço: os dados são por origem (endereço + porta) |
| Erro de rede na busca | Verifique conexão e se `do-api-web-search.doe.sp.gov.br` está acessível |
| Instalação bloqueada | A TI pode ter desativado instalação de PWA/auto-start |
| Dados perdidos | Restaure o backup JSON exportado anteriormente |
