// One declaration per exposed module, mirroring `exposes` in the remote's vite.config.ts.
declare module 'generative_ui_remote/GenerativeUi' {
  import type { ComponentType } from 'react';

  type GenerativeUiProps = {
    theme?: { palette?: { mode?: 'light' | 'dark' } };
    token?: string;
  };

  const GenerativeUi: ComponentType<GenerativeUiProps>;
  export default GenerativeUi;
}
