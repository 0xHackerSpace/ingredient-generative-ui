# ADR 0001: Usar Module Federation com Vite no template de componentes

**Status:** aceito · **Contexto:** [issue #1](https://github.com/0xHackerSpace/ingredient/issues/1)

Componentes são desenvolvidos e publicados de forma independente (remotes) e carregados em tempo de execução por uma aplicação host, usando Module Federation sobre Vite. O template em `apps/component-template` é o remote de exemplo e `apps/host` é o host de exemplo.

## Motivação

A issue #1 pede um template para criar componentes expostos e consumidos por outras aplicações sem acoplamento de build. As escolhas abaixo foram validadas antes em um protótipo (`IanOliv/wrapper`, PR #7), onde o mesmo padrão rodou em dev, em build de produção e publicado na Vercel. Os erros citados abaixo foram observados nesse protótipo, no navegador, e não são suposições.

## Implementação

| Tema | Decisão |
|---|---|
| Framework | React 18 + TypeScript |
| Bundler | Vite 6 |
| Plugin | `@module-federation/vite` |
| Repositório | npm workspaces: `apps/host` e `apps/component-template` |
| Compartilhamento | apenas `react` e `react-dom`, como singleton, com o mesmo `requiredVersion` no host e no remote |
| Dados host → remote | por props; sem Context ou store compartilhado |
| Nome do container | `<nome>_remote` (underscore: precisa ser um identificador JS válido) |
| Exposição | `./Nome`, importado como `<nome>_remote/Nome` |
| Declaração no host | `remotes` com `type: 'module'` |
| Tipos | `dts: false`, com `remotes.d.ts` escrito à mão no host |
| URL do remote | variável `<NOME>_REMOTE_URL`, lida no `vite.config.ts` e embutida no build (padrão `http://localhost:5174`) |
| Node | `^20.19.0 \|\| >=22.12.0` (exigência do plugin) |
| `@vitejs/plugin-react` | fixado em `^4`: a 6.x exige Vite 8, que não foi testado |

Detalhes que não são óbvios e já estão resolvidos na configuração:

- `type: 'module'` é obrigatório. A forma `'nome@url'` assume um remote estilo Webpack e falha com `Cannot use import statement outside a module`.
- Os `package.json` dos apps usam `"type": "module"`, porque o plugin é só ESM.
- `build.target: 'chrome89'` é exigido pelo runtime (top-level await).
- Em dev, `optimizeDeps.force: true` evita uma duplicação intermitente do React com cache de dependências quente (`Cannot set properties of undefined (setting 'usingClientEntryPoint')`); observado ao rodar o e2e duas vezes seguidas, e resolvido só com isso.
- Cada app tem um `main.tsx` que apenas faz `import('./bootstrap')`, a fronteira assíncrona padrão do Module Federation.
- O remote precisa de CORS (`cors: true` em dev/preview e `Access-Control-Allow-Origin: *` no deploy).
- O host isola falhas do remote com um error boundary: remote fora do ar ou em deploy não derruba o host.

## Trade-offs

**Plugin.** O `@originjs/vite-plugin-federation` foi descartado: última publicação em abr/2025, muitas issues abertas e proposta de deprecação apontando para o plugin oficial. O `@module-federation/vite` declara suporte a Vite 5 a 8 e tem releases frequentes.

**O que não compartilhar.** Compartilhar como singleton só o que precisa ser único (React) e passar o resto por props. Testado no protótipo:

- `@mui/material` e `@emotion/*` como singleton: erro `Cannot access '...' before initialization` no build. Mesmo sem o erro, imports profundos (`@mui/material/Typography`) escapam do escopo compartilhado e o remote usa a própria cópia, então o tema do host não chega.
- `recoil` como singleton: o remote falha com `This component must be used inside a <RecoilRoot>` mesmo com o host provendo um, porque resolve o próprio módulo e o próprio Context.
- `recoil` declarado em `shared` sem nenhum consumidor quebra o remote em modo standalone (`unstable_batchedUpdates of undefined`).

Por isso a regra do template é: tudo o que o host fornece ao componente entra em `ExampleProps` (dados e, se necessário, um objeto de tema). Quem usa MUI passa o tema como prop e o componente exposto o aplica com o próprio `ThemeProvider`.

**Consequências aceitas.**

- Não há versionamento entre host e remote: o host carrega sempre o último deploy do remote.
- A URL do remote é fixada no build do host; trocá-la exige novo build.
- Os tipos do host (`remotes.d.ts`) são escritos à mão e podem divergir das props reais do remote.

## Próximos Passos

- [ ] Decidir se e como versionar remotes (ex.: URL por versão ou manifest).
- [ ] Reavaliar Vite 8 e `@vitejs/plugin-react` 6.x quando houver validação.
- [ ] Avaliar geração automática de tipos (`dts`) quando o erro `#TYPE-001` deixar de ocorrer.
