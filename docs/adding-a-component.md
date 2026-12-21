# Criar e expor um novo componente

Cada componente exposto é um **remote** próprio: uma cópia de `apps/component-template`. Exemplo abaixo com um componente `Button`, remote `button_remote`, porta `5175`.

## 1. Copiar o template

```bash
cp -r apps/component-template apps/button
```

Em `apps/button/package.json`, troque `"name"` e `"description"` (ex.: `"name": "button"`).

## 2. Renomear o componente

Renomeie a pasta `src/Example` e os arquivos dentro dela (`Example.tsx`, `Example.test.tsx`, `types.ts`, `index.ts`) para o nome do novo componente, e ajuste `src/App.tsx` (a página standalone) para renderizá-lo.

As props que o host precisa fornecer ficam em `types.ts` (`ButtonProps`). Todo dado vindo do host entra por aqui.

## 3. Configurar o remote

Em `apps/button/vite.config.ts`:

```ts
federation({
  name: 'button_remote',            // <nome>_remote, um identificador JS válido
  filename: 'remoteEntry.js',
  dts: false,
  exposes: { './Button': './src/Button' },
  shared: { /* não mexa: react e react-dom, iguais ao host */ },
}),
// ...
server: { port: 5175, strictPort: true, cors: true },
preview: { port: 5175, strictPort: true, cors: true },
```

Use uma porta livre e única por remote (o template usa `5174`). Ajuste também o `<title>` de `index.html`.

## 4. Registrar no host

Em `apps/host/vite.config.ts`, leia a URL e declare o remote:

```ts
const { EXAMPLE_REMOTE_URL = 'http://localhost:5174', BUTTON_REMOTE_URL = 'http://localhost:5175' } =
  loadEnv(mode, process.cwd(), '');
// ...
remotes: {
  example_remote: { /* já existe */ },
  button_remote: {
    type: 'module',                 // obrigatório
    name: 'button_remote',
    entry: remoteEntry(BUTTON_REMOTE_URL),
  },
},
```

Em `apps/host/src/remotes.d.ts`, declare o módulo com as props do componente:

```ts
declare module 'button_remote/Button' {
  import type { ComponentType } from 'react';
  type ButtonProps = { label: string };
  const Button: ComponentType<ButtonProps>;
  export default Button;
}
```

Use no host, sempre dentro de `RemoteBoundary`:

```tsx
const Button = lazy(() => import('button_remote/Button'));

<RemoteBoundary name="Button">
  <Button label="Save" />
</RemoteBoundary>;
```

Documente a variável nova em `apps/host/.env.example`.

## 5. Scripts na raiz

Em `package.json` da raiz, adicione o novo app aos scripts `dev`, `build` (o remote antes do host) e `preview`, seguindo o padrão do `example`.

## 6. Testar

```bash
npm install         # registra o novo workspace
npm run typecheck
npm test            # o teste do componente roda junto
npm run dev
```

Abra o remote sozinho em `http://localhost:5175` e o host em `http://localhost:5173`. Para cobrir o novo componente no fluxo de integração, adicione um caso em `e2e/federation.spec.ts` (e o servidor do remote em `playwright.config.ts`).

## 7. Publicar

Crie um projeto Vercel com Root Directory `apps/button` (o `vercel.json` copiado já traz o CORS), desative a Deployment Protection e defina `BUTTON_REMOTE_URL` no projeto do host.

## Checklist

- [ ] `name` do container é `<nome>_remote` e a porta é única
- [ ] `exposes` aponta para o componente e o host importa `<nome>_remote/<Nome>`
- [ ] Props tipadas em `types.ts` e espelhadas em `remotes.d.ts`
- [ ] `remotes` do host com `type: 'module'`
- [ ] `<NOME>_REMOTE_URL` documentada em `.env.example`
- [ ] Nada além de `react` e `react-dom` em `shared`
- [ ] Teste unitário do componente e caso no e2e
