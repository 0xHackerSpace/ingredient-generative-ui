// The contract between this remote and any host. Everything the host needs to provide
// travels through these props — never through shared Context or a shared store.
// Only the slice of the host theme this remote reads is typed (MUI isn't shared).
type GenerativeUiProps = {
  theme?: { palette?: { mode?: 'light' | 'dark' } };
};

export type { GenerativeUiProps };
