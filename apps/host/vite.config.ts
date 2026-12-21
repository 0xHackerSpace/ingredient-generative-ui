import { federation } from '@module-federation/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Each remote's origin comes from <NAME>_REMOTE_URL (.env files or the build
  // environment, e.g. Vercel). It is baked in at build time.
  const { GENERATIVE_UI_REMOTE_URL = 'http://localhost:5178' } = loadEnv(mode, process.cwd(), '');
  const remoteEntry = (origin: string) => `${origin.replace(/\/$/, '')}/remoteEntry.js`;

  return {
    plugins: [
      react(),
      federation({
        name: 'host',
        // Types are declared by hand in src/remotes.d.ts; automatic .d.ts
        // generation failed in testing (#TYPE-001).
        dts: false,
        remotes: {
          generative_ui_remote: {
            // `type: 'module'` is required: the bare 'name@url' string form assumes a
            // Webpack-style remote and fails on a Vite-built (ESM) remoteEntry.js with
            // "Cannot use import statement outside a module".
            type: 'module',
            name: 'generative_ui_remote',
            entry: remoteEntry(GENERATIVE_UI_REMOTE_URL),
          },
        },
        // Must match the remote exactly. See docs/decisions/0001 for why nothing else is shared.
        shared: {
          react: { singleton: true, requiredVersion: '^18.3.1' },
          'react-dom': { singleton: true, requiredVersion: '^18.3.1' },
        },
      }),
    ],
    // Dev only. With a warm dependency cache the federation dev runtime intermittently ends up
    // with two React copies ("Cannot set properties of undefined (setting 'usingClientEntryPoint')").
    // Re-optimizing on every start avoids it; the dependency set is small, so it costs ~1s.
    optimizeDeps: { force: true },
    build: {
      // required by the federation runtime (top-level await)
      target: 'chrome89',
    },
    server: { port: 5173, strictPort: true },
    preview: { port: 4173, strictPort: true },
  };
});
