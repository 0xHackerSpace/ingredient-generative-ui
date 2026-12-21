import type { CSSProperties } from 'react';

import type { HostTheme } from './types';

const FALLBACK = {
  dark: { bg: '#121212', paper: '#1e1e1e', text: '#f5f5f5', muted: '#a8a8a8', line: '#ffffff1f' },
  light: { bg: '#ffffff', paper: '#f6f6f6', text: '#1a1a1a', muted: '#5f5f5f', line: '#0000001f' },
};

/** Maps the host's MUI theme to `--gui-*` CSS vars; every component reads only these. */
function themeVars(theme?: HostTheme): CSSProperties {
  const mode = theme?.palette?.mode === 'light' ? 'light' : 'dark';
  const f = FALLBACK[mode];
  const p = theme?.palette;

  return {
    '--gui-bg': p?.background?.default ?? f.bg,
    '--gui-paper': p?.background?.paper ?? f.paper,
    '--gui-text': p?.text?.primary ?? f.text,
    '--gui-muted': p?.text?.secondary ?? f.muted,
    '--gui-line': p?.divider ?? f.line,
    '--gui-accent': p?.primary?.main ?? '#b5abfc',
    '--gui-radius': `${theme?.shape?.borderRadius ?? 8}px`,
    '--gui-font': theme?.typography?.fontFamily ?? 'system-ui, sans-serif',
  } as CSSProperties;
}

export { themeVars };
