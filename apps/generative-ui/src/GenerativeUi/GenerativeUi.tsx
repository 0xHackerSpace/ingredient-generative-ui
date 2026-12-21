import type { GenerativeUiProps } from './types';

// Placeholder: follows the host's palette mode until the Generative UI stories land.
function GenerativeUi({ theme }: GenerativeUiProps) {
  const dark = theme?.palette?.mode !== 'light';

  return (
    <section
      aria-label="generative-ui"
      style={{
        padding: 24,
        color: dark ? '#f5f5f5' : '#1a1a1a',
        background: dark ? '#121212' : '#ffffff',
      }}
    >
      <h2>Generative UI</h2>
    </section>
  );
}

export default GenerativeUi;
