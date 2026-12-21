import { federation } from '@module-federation/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// One remote = one container. To create a new component, copy this app and change
// `name`, `exposes` and the port — see docs/adding-a-component.md.
export default defineConfig({
  plugins: [
    react(),
    federation({
      name: 'generative_ui_remote',
      filename: 'remoteEntry.js',
      // Types are declared by hand in the host (apps/host/src/remotes.d.ts);
      // automatic .d.ts generation failed in testing (#TYPE-001).
      dts: false,
      exposes: {
        './GenerativeUi': './src/GenerativeUi',
      },
      // Only React is shared, and it must match the host exactly. See ADR 0001 for why
      // UI libraries and state libraries are not shared.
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
  // VITE_* vars come from the repo-root .env (see .env.example).
  envDir: '../..',
  build: {
    // required by the federation runtime (top-level await)
    target: 'chrome89',
    modulePreload: false,
    cssCodeSplit: false,
  },
  // `cors` lets the host (another origin) fetch remoteEntry.js and its chunks.
  server: { port: 5178, strictPort: true, cors: true },
  preview: { port: 5178, strictPort: true, cors: true },
});
