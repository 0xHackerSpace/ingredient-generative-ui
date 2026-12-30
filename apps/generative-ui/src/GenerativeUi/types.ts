// The contract between this remote and any host. Everything the host needs to provide
// travels through these props — never through shared Context or a shared store.
// Only the slice of the host (MUI) theme this remote reads is typed; MUI isn't shared.
type HostTheme = {
  palette?: {
    mode?: 'light' | 'dark';
    primary?: { main?: string; contrastText?: string };
    text?: { primary?: string; secondary?: string };
    background?: { default?: string; paper?: string };
    divider?: string;
  };
  shape?: { borderRadius?: number };
  typography?: { fontFamily?: string };
};

type GenerativeUiProps = {
  theme?: HostTheme;
  /** Bearer token for the generation endpoint. */
  token?: string;
};

export type { GenerativeUiProps, HostTheme };
