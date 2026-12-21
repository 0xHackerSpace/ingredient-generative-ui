import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react';

import { handleAction } from './actions';
import { selectGenerator, type Generator } from './generator';
import { themeVars } from './theme';
import type { GenerativeUiProps } from './types';

const OutputView = lazy(() => import('./OutputView'));

type Status = 'idle' | 'loading' | 'streaming' | 'done' | 'error';

type Props = GenerativeUiProps & {
  /** Overrides the env-selected generator (tests, other hosts). */
  generator?: Generator;
};

function GenerativeUi({ theme, token, generator }: Props) {
  const [prompt, setPrompt] = useState('');
  const [response, setResponse] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');
  const [discarded, setDiscarded] = useState(0);
  const abort = useRef<AbortController | null>(null);
  const generate = useRef(generator ?? selectGenerator());

  useEffect(() => () => abort.current?.abort(), []);

  function submit(e: FormEvent) {
    e.preventDefault();
    void run(prompt.trim());
  }

  async function run(text: string) {
    if (!text) return;

    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setResponse('');
    setError('');
    setDiscarded(0);
    setStatus('loading');

    try {
      let acc = '';
      for await (const chunk of generate.current(text, { token, signal: controller.signal })) {
        acc += chunk;
        setResponse(acc);
        setStatus('streaming');
      }
      setStatus('done');
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(err instanceof Error ? err.message : 'Generation failed.');
      setStatus('error');
    }
  }

  const busy = status === 'loading' || status === 'streaming';

  return (
    <section
      aria-label="generative-ui"
      style={{
        ...themeVars(theme),
        padding: 24,
        minHeight: '100%',
        boxSizing: 'border-box',
        color: 'var(--gui-text)',
        background: 'var(--gui-bg)',
        fontFamily: 'var(--gui-font)',
      }}
    >
      <h2 style={{ marginTop: 0 }}>Generative UI</h2>

      <form onSubmit={submit} style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
        <input
          aria-label="Prompt"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe the screen you want"
          style={{
            flex: 1,
            font: 'inherit',
            padding: '8px 12px',
            color: 'var(--gui-text)',
            background: 'var(--gui-paper)',
            border: '1px solid var(--gui-line)',
            borderRadius: 'var(--gui-radius)',
          }}
        />
        <button
          type="submit"
          disabled={busy || !prompt.trim()}
          style={{
            font: 'inherit',
            padding: '8px 16px',
            cursor: busy ? 'default' : 'pointer',
            color: '#111',
            background: 'var(--gui-accent)',
            border: 0,
            borderRadius: 'var(--gui-radius)',
          }}
        >
          Generate
        </button>
      </form>

      {status === 'idle' && (
        <p style={{ color: 'var(--gui-muted)' }}>
          Nothing generated yet. Describe a dashboard, table or form above.
        </p>
      )}
      {status === 'loading' && <p role="status">Generating…</p>}
      {status === 'error' && (
        <p role="alert">
          {error}{' '}
          <button type="button" onClick={() => void run(prompt.trim())}>
            Try again
          </button>
        </p>
      )}
      {response && (
        // no aria-live: the output streams in and a screen reader would reread all of it
        <section aria-label="Generated screen">
          <Suspense fallback={<p role="status">Loading…</p>}>
            <OutputView
              response={response}
              isStreaming={busy}
              onAction={(event) => handleAction(event, { onPrefill: setPrompt })}
              onError={(errors) => setDiscarded(errors.length)}
            />
          </Suspense>
        </section>
      )}
      {status === 'done' && discarded > 0 && (
        <p role="status" style={{ color: 'var(--gui-muted)', fontSize: 12 }}>
          Some parts of the answer were invalid and were left out.
        </p>
      )}
    </section>
  );
}

export default GenerativeUi;
