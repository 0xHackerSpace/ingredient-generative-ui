# ingredient-generative-ui

Micro componente **GenerativeUi** exposto via **Module Federation** com **Vite**, criado a partir do template `ingredient` (branch `feat/module-federation-component-template`). O modelo gera telas em **OpenUI Lang** usando só os componentes do nosso catálogo; o remote as renderiza em stream.

- `apps/generative-ui`: o **remote** (`generative_ui_remote`, expõe `./GenerativeUi`). Roda sozinho em dev na porta 5178.
- `apps/host`: a aplicação **host** de exemplo. Carrega o componente do remote em tempo de execução.

As escolhas de framework, bundler e convenções estão registradas em [`docs/decisions/0001`](docs/decisions/0001-usar-module-federation-com-vite-no-template-de-componentes.md).

## Generative UI (OpenUI Lang)

O usuário descreve uma tela; o modelo responde em [OpenUI Lang](https://www.openui.com/docs/openui-lang) (texto, não HTML) e o `<Renderer />` da `@openuidev/react-lang` desenha, em stream, **só** componentes do catálogo. Componente inventado ou prop inválida é descartado pelo parser.

Arquivos em `apps/generative-ui/src/GenerativeUi/`:

| Arquivo          | O que é                                                                                                    |
| ---------------- | ---------------------------------------------------------------------------------------------------------- |
| `catalog.ts`     | Catálogo (Stack, Card, TextContent, Button, Table, BarChart, Form, Input): nomes, descrições e schemas zod |
| `prompt.ts`      | `buildSystemPrompt()`: prompt de sistema gerado do catálogo                                                |
| `library.tsx`    | Renderers React do catálogo, coloridos por CSS vars `--gui-*` (vêm do tema MUI do host)                    |
| `actions.ts`     | Único ponto em que saída do modelo vira efeito: só links `https` e rascunho de texto no campo de prompt    |
| `generator.ts`   | Camada de geração: `Generator = (prompt, { token, signal }) => AsyncGenerator<string>`                     |
| `OutputView.tsx` | `<Renderer />`, carregado sob demanda (lazy) para o OpenUI e o zod não entrarem no carregamento inicial    |

### Histórico da sessão

Cada geração (inclusive a que falhou) entra numa lista com **Reopen** (desenha o texto salvo, sem chamar o modelo) e **Regenerate** (novo item com o mesmo prompt). Guarda as 20 mais recentes, **só em memória**: some ao recarregar, ao sair da rota do remote e no logout. Nada vai para `localStorage` ou `sessionStorage`.

### Mock x endpoint real

A escolha é por `VITE_AI_API_URL` (lida de um `.env` na **raiz do repo**; veja `.env.example`):

- **vazia** (padrão): mock local, que faz stream de um exemplo fixo. Não chama modelo nenhum.
- **preenchida** (ex.: `http://localhost:8787`): `POST {VITE_AI_API_URL}/v1/generative-ui`. O valor é fixado no build.

Trocar o backend sem mexer no componente: passe `generator` por prop ou edite `selectGenerator` em `generator.ts`.

### Contrato do endpoint `POST /v1/generative-ui`

O endpoint ainda **não existe** no `wrapper-api` (worker `dev-ai`); este é o contrato que o cliente espera.

- **Auth:** `Authorization: Bearer <token>`, o `token` que o host passa nas props. Permissão `ai:generate` (só Admin).
- **Request:** `Content-Type: application/json`, corpo `{ "prompt": string }`.
- **Response `200`:** corpo em stream, `Content-Type: text/plain; charset=utf-8`, contendo **só OpenUI Lang** (sem cerca de markdown, sem JSON). O cliente acumula os chunks e reparseia a cada um, então a ordem recomendada é `root = ...` primeiro.
- **Erros:** `401` (token inválido ou expirado), `403` (sem `ai:generate`), `429` (limite), demais `4xx/5xx` com `{ "error": "mensagem" }` opcional. O cliente mostra uma mensagem legível para cada um.
- **Prompt de sistema:** o worker importa `buildSystemPrompt()` de `prompt.ts` (depende só de `@openuidev/lang-core` e `zod`, sem React) e o envia ao modelo junto do `prompt` do usuário. `catalog.ts` também é sem React. Copie `catalog.ts` + `prompt.ts` para o worker (ou publique-os) para o catálogo ter uma única fonte.

### Segurança

- Nada de `dangerouslySetInnerHTML`: todo texto do modelo vira nó de texto do React.
- Os componentes não fazem `fetch` nem mutação; não há `toolProvider`, então `Query`/`Mutation` do OpenUI não funcionam.
- `@OpenUrl` só abre `https:` (nova aba, `noopener,noreferrer`); `javascript:`, `data:` e `http:` são bloqueados. `@ToAssistant` (e botão sem ação) só **preenche** o campo de prompt: o texto é do modelo, não é confiável e o usuário decide enviar.
- O `@openuidev/react-lang` monta as devtools sozinho quando `NODE_ENV === "development"`; no build de produção elas não entram.

## Requisitos

- Node `^20.19.0` ou `>=22.12.0` (o plugin de federation exige; o `.nvmrc` aponta para a 22)
- npm 10+

## Começando

```bash
nvm use            # opcional, usa o .nvmrc
npm install
npm run dev        # sobe o host e o remote juntos
```

| O quê                   | URL                   |
| ----------------------- | --------------------- |
| Host (consome o remote) | http://localhost:5188 |
| Remote rodando sozinho  | http://localhost:5178 |

Para desenvolver um componente sem o host, abra só o remote (`npm run dev:generative-ui`, porta 5178). Ele renderiza o componente numa página própria (`src/App.tsx`), que **não** faz parte do que é exposto.

## Scripts

| Comando                                          | O que faz                                                        |
| ------------------------------------------------ | ---------------------------------------------------------------- |
| `npm run dev`                                    | host + remote em modo dev                                        |
| `npm run dev:host` / `npm run dev:generative-ui` | só um dos dois                                                   |
| `npm run build`                                  | build do remote e depois do host                                 |
| `npm run preview`                                | serve os builds de produção (host em `:4188`, remote em `:5178`) |
| `npm run typecheck`                              | `tsc` em todos os apps                                           |
| `npm test`                                       | testes unitários (Vitest + Testing Library)                      |
| `npm run test:e2e`                               | teste de integração (Playwright) contra os servidores de dev     |
| `npm run test:e2e:preview`                       | o mesmo, contra o build de produção (rode `npm run build` antes) |
| `npm run lint` / `npm run format:check`          | ESLint / Prettier                                                |

Na primeira vez, o Playwright precisa do navegador: `npx playwright install chromium`.

O e2e intercepta a chamada ao endpoint, então o remote precisa de `VITE_AI_API_URL` preenchida: nos servidores de dev o Playwright já define; para o preview, rode `VITE_AI_API_URL=http://ai.test npm run build`. Um servidor já aberto na porta 5178 é reaproveitado com a configuração dele.

## Como funciona

O remote expõe módulos em `apps/generative-ui/vite.config.ts` (`exposes`) e gera um `remoteEntry.js`. O host declara o remote em `apps/host/vite.config.ts` (`remotes`) e importa o componente sob demanda:

```tsx
const GenerativeUi = lazy(() => import('generative_ui_remote/GenerativeUi'));
```

Cada app tem um `src/main.tsx` de uma linha (`import('./bootstrap')`): é a fronteira assíncrona que o Module Federation exige para negociar os módulos compartilhados antes de o código da aplicação rodar. Mantenha o render em `src/bootstrap.tsx` e não importe `react` em `main.tsx`.

O host embrulha o componente em `RemoteBoundary` (Suspense + error boundary), então um remote fora do ar mostra uma mensagem em vez de derrubar a aplicação.

### Dependências compartilhadas

Só `react` e `react-dom` são compartilhados, como singleton e com o **mesmo `requiredVersion` nos dois lados**. O resto (bibliotecas de UI, de estado, Context) **não** é compartilhado: cada lado usa a sua cópia.

Tudo o que o host precisa dar ao componente passa por **props**, tipadas em `src/GenerativeUi/types.ts`. Não use Context nem store compartilhado entre host e remote: testado, não funciona de forma confiável. O motivo e a evidência estão no ADR 0001.

### URL do remote

O host lê a URL de cada remote de `<NOME>_REMOTE_URL` (`GENERATIVE_UI_REMOTE_URL` no exemplo), de um `.env` ou do ambiente de build. Sem a variável usa `http://localhost:5178`. O valor é fixado no build. Veja `apps/host/.env.generative-ui`.

## Criar um novo componente

Veja [`docs/adding-a-component.md`](docs/adding-a-component.md).

## Publicar (Vercel)

Um projeto Vercel por remote e um para o host.

- **Remote:** Root Directory `apps/<remote>`. O `vercel.json` do template já define os headers de CORS e o `Cache-Control` do `remoteEntry.js`. Se o projeto tiver Deployment Protection (SSO), desative-a no remote, senão o host recebe 401 ao buscar o `remoteEntry.js`.
- **Host:** Root Directory `apps/host` e a variável `GENERATIVE_UI_REMOTE_URL` apontando para o deploy do remote (Production e Preview). Um novo build do host é necessário se a URL mudar.

## Limitações conhecidas

- Em dev, o runtime de federation às vezes duplica o React quando o cache de dependências do Vite está "quente" (erro `Cannot set properties of undefined (setting 'usingClientEntryPoint')`). Os `vite.config.ts` usam `optimizeDeps.force` para evitar isso; se remover, espere falhas intermitentes. Em build de produção não ocorre.
- Não há versionamento entre host e remote: o host sempre carrega o último deploy do remote.
- Os tipos do host (`apps/host/src/remotes.d.ts`) são escritos à mão e podem divergir das props reais do remote.
