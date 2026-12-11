# Primeiro acesso, Flip da sidebar e busca sem acentos

Documentação da implementação feita em dezembro de 2026.

## 1. Busca insensível a acentos

### Problema
A API pública do DOE é sensível a acentos. A geração de variantes em
`src/lib/doe/variantes.ts` só cobria o caminho "nome acentuado → nome sem acento".
Um nome digitado sem acento (`ROSARIO`) não consultava a grafia acentuada
(`ROSÁRIO`), e o limite de 6 variantes podia descartar justamente a grafia mais
ampla.

### Solução
- `gerarVariantesConsulta()` agora prioriza, nesta ordem:
  1. nome completo **sem acento**;
  2. nome completo original (quando diferente);
  3. combinações por token.
- O corte em `MAX_VARIANTES = 6` nunca remove a variante sem acento do nome completo.
- A ordem das palavras é preservada (nunca se busca sobrenome antes do nome).
- `buscarPorVariantes()` em `src/lib/doe/doeClient.ts` faz um fallback por
  **prefixos progressivos** quando a união de todas as variantes vem vazia:
  - do prefixo mais longo (nome sem o último token) até "primeiro segundo";
  - exemplo: `Alexandre Guedes do Rosario Nogueira` consulta
    `ALEXANDRE GUEDES ROSARIO`, depois `ALEXANDRE GUEDES`;
  - o primeiro prefixo que retorna resultados encerra o fallback;
  - termos já consultados por uma variante são descartados;
  - o filtro fino continua sendo feito localmente por `classificarPublicacao()`,
    que já ignora acentos;
  - falha de um prefixo é tolerada (best-effort), mas `AbortSignal` continua
    interrompendo a operação;
  - se todas as variantes falharem com erro, o `ErroDoe` original é mantido.

### Limitação conhecida
O código não inventa grafias acentuadas a partir de um token sem acento (por
exemplo, `Rosario` não gera `Rosário`). A cobertura vem da prioridade dada à
grafia sem acento e do fallback por prefixos, que descarta tokens do fim do nome.
Nomes de um único token sem acento dependem da tolerância a acentos da própria
API do DOE.

### Arquivos
- `src/lib/doe/variantes.ts`
- `src/lib/doe/variantes.test.ts`
- `src/lib/doe/doeClient.ts`
- `src/lib/doe/doeClient.test.ts`

### Cobertura
Testes de prioridade da variante sem acento, limite de 6, deduplicação, ordem das
palavras, fallback com termo `JOSE SILVA` e ausência de fallback quando já há
resultados.

---

## 2. Onboarding de primeiro acesso

### Comportamento
- Aparece somente quando:
  - o status persistido é `pending`;
  - não há nenhum nome cadastrado;
  - o banco e a lista já terminaram de carregar.
- Usuários que já possuem nomes **nunca** veem o onboarding; o status é marcado
  como `completed` automaticamente.
- O card contém apenas: marca, título "Vamos começar?", explicação, campo
  "Nome completo", CTA "Pesquisar e adicionar" e um **X** para fechar.
- O X grava `dismissed` e não volta a aparecer.
- Falha de API ao adicionar mantém o card aberto com a mensagem de erro e **não**
  conclui o onboarding.
- Nome salvo com sucesso, mesmo sem publicações encontradas, conclui a experiência.

### Persistência
Chave `onboarding.status` na tabela `config`:
- `pending` (padrão)
- `completed`
- `dismissed`

Usa `obterConfig`/`salvarConfig`, portanto funciona no navegador/PWA
(`BancoMemoria` + `localStorage`) e no Tauri (SQLite).

Arquivo: `src/hooks/usePrimeiroAcesso.ts` (com o parser puro
`interpretarStatusPrimeiroAcesso`).

### Transição GSAP Flip
1. Ao confirmar o nome, captura-se `Flip.getState()` do card central **antes** da
   atualização do React.
2. Após o cadastro bem-sucedido, o card central é desmontado e o card compacto
   aparece na sidebar, ambos com `data-flip-id="first-name-search"`.
3. `Flip.from()` anima a geometria entre as duas posições.
4. O backdrop permanece visível durante o Flip e só então sofre fade-out.
5. Ao final, o status é gravado como `completed`.

O Flip só começa depois de o nome ser efetivamente salvo. Se a adição falhar, o
estado capturado é descartado e o card continua no centro.

### Sidebar
O card compacto fica **inline permanente** no cabeçalho da sidebar e é o único
ponto de cadastro de nomes. Ele contém o campo "Nome completo" e o botão
"Adicionar nome"; o antigo botão azul separado e o diálogo em lote/CPF foram
retirados da tela. Cada pesquisa da lista tem um **X** visível para excluir um
nome cadastrado errado; a exclusão continua pedindo confirmação (com "Cancelar").

### Mobile
A transição acontece com a sidebar visível (vista "lista"), portanto funciona
sem depender de uma sidebar desktop inexistente. Depois do Flip, a navegação
mobile segue o fluxo normal.

### Acessibilidade
- Overlay com `role="dialog"`, `aria-modal="true"` e `aria-labelledby`.
- Foco automático no campo de nome.
- `Esc` fecha o card (mesmo efeito do X).
- X com `aria-label`.
- Botão desabilitado enquanto o campo está vazio ou a requisição está em curso.
- Em `prefers-reduced-motion`, nenhuma animação é executada; o estado final é
  aplicado diretamente.

### Arquivos
- `src/hooks/usePrimeiroAcesso.ts` (novo)
- `src/lib/validacaoNome.ts` (novo; também reutilizado pelo diálogo de cadastro)
- `src/components/CardPesquisaNome.tsx` (novo)
- `src/components/PrimeiroAcesso.tsx` (novo)
- `src/pages/MinhasPesquisas.tsx` (orquestração do Flip e da persistência)
- `src/components/Sidebar.tsx` (slot `pesquisaRapida`)
- `src/components/DialogoAdicionarNomes.tsx` (passa a usar a validação compartilhada)

---

## 3. Polimento GSAP

| Animação | Onde | Detalhes |
| --- | --- | --- |
| Entrada do onboarding | `MinhasPesquisas.tsx` | backdrop 0,25 s; card `y: 18 → 0`, `scale: .97 → 1`, 0,45 s, `power3.out` |
| Flip central → sidebar | `MinhasPesquisas.tsx` | 0,8 s, `power3.inOut`, `absolute`, `nested`, `scale` |
| Fade do backdrop | `MinhasPesquisas.tsx` | 0,3 s, `power1.out`, iniciado 0,15 s antes do fim do Flip |
| Stagger dos resultados | `Resultados.tsx` | `opacity`/`y`, 0,35 s, stagger 0,06 s, limitado aos 8 primeiros cards |
| Entrada dos toasts | `App.tsx` | `opacity 0 → 1`, `x: 24 → 0`, 0,25 s, `power2.out`, somente toasts novos |

Todas as animações usam `gsap.matchMedia()` com
`(prefers-reduced-motion: no-preference)` e `gsap.context()`/`useGSAP` com
cleanup. Não foi usado `ScrollTrigger`.

---

## 4. Validação

```text
npm test
Test Files  11 passed (11)
Tests       89 passed (89)

npm run build
tsc --noEmit && vite build
✓ 2345 modules transformed
✓ built in 3.16s
```

O build mantém dois avisos já esperados do projeto: chunk principal acima de
500 kB e import dinâmico ineficaz de `bancoSql.ts`.

## 5. Correções aplicadas após revisão independente

- O Flip agora declara `targets: '[data-flip-id="first-name-search"]'`, animando
  o card já montado na sidebar em vez do nó antigo desanexado.
- A atualização de preferências após salvar um nome é best-effort: uma falha
  nela não mantém o onboarding aberto nem induz cadastro duplicado.
- O onboarding não abre quando a lista de consultas falhou ao carregar.
- O overlay ganhou focus trap, restauração de foco, `aria-describedby` no erro e
  `role="alert"`; `aria-modal`/`aria-labelledby` só existem enquanto o card está
  visível.
- O fallback de busca não repete um termo já consultado por uma variante.
- O estado do onboarding usa um flag local no efeito de leitura, mais seguro sob
  o StrictMode do React 19.
- O Flip roda uma única vez por transição e não é revertido pelo cleanup do
  StrictMode, evitando o card preso na geometria antiga sobre os resultados.
- O stagger dos resultados anima no máximo os 8 primeiros cards.

## 6. Checklist manual sugerido

- [ ] Primeiro acesso com banco vazio mostra o card central.
- [ ] X fecha e não reaparece após recarregar.
- [ ] Nome válido faz o card encaixar na sidebar e revela o app.
- [ ] Nome sem publicações ainda conclui o onboarding.
- [ ] Erro de API mantém o card e não grava `completed`.
- [ ] Usuário com nomes já cadastrados não vê o onboarding.
- [ ] Sidebar permite adicionar outro nome pelo card inline.
- [ ] Busca com e sem acentos retorna os mesmos resultados.
- [ ] Mobile, `Esc`, foco e `prefers-reduced-motion`.
