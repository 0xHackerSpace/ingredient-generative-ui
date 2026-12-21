# ingredient-generative-ui

Micro componente **GenerativeUi** exposto via **Module Federation** com **Vite**, criado a partir do template `ingredient` (branch `feat/module-federation-component-template`). Hoje é só o esqueleto.

- `apps/generative-ui`: o **remote** (`generative_ui_remote`, expõe `./GenerativeUi`). Roda sozinho em dev na porta 5178.
- `apps/host`: a aplicação **host** de exemplo. Carrega o componente do remote em tempo de execução.

As escolhas de framework, bundler e convenções estão registradas em [`docs/decisions/0001`](docs/decisions/0001-usar-module-federation-com-vite-no-template-de-componentes.md).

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
| Host (consome o remote) | http://localhost:5173 |
| Remote rodando sozinho  | http://localhost:5178 |

Para desenvolver um componente sem o host, abra só o remote (`npm run dev:generative-ui`, porta 5178). Ele renderiza o componente numa página própria (`src/App.tsx`), que **não** faz parte do que é exposto.

## Scripts

| Comando                                          | O que faz                                                        |
| ------------------------------------------------ | ---------------------------------------------------------------- |
| `npm run dev`                                    | host + remote em modo dev                                        |
| `npm run dev:host` / `npm run dev:generative-ui` | só um dos dois                                                   |
| `npm run build`                                  | build do remote e depois do host                                 |
| `npm run preview`                                | serve os builds de produção (host em `:4173`, remote em `:5178`) |
| `npm run typecheck`                              | `tsc` em todos os apps                                           |
| `npm test`                                       | testes unitários (Vitest + Testing Library)                      |
| `npm run test:e2e`                               | teste de integração (Playwright) contra os servidores de dev     |
| `npm run test:e2e:preview`                       | o mesmo, contra o build de produção (rode `npm run build` antes) |
| `npm run lint` / `npm run format:check`          | ESLint / Prettier                                                |

Na primeira vez, o Playwright precisa do navegador: `npx playwright install chromium`.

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
