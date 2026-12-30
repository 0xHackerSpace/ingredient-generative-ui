import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react';

import { handleAction } from './actions';
import { selectGenerator, type Generator } from './generator';
import { themeVars } from './theme';
import type { GenerativeUiProps } from './types';

const OutputView = lazy(() => import('./OutputView'));

type Status = 'idle' | 'loading' | 'streaming' | 'done' | 'error';

// `content.narrow` from the design spec: form and messages
const NARROW = 960;
// gutter 16 below 600px, 24 from there up; inline styles can't hold a media query
const GUTTER = 'clamp(16px, calc((100vw - 599px) * 24), 24px)';

type Props = GenerativeUiProps & {
  /** Overrides the env-selected generator (tests, other hosts). */
  generator?: Generator;
};

function GenerativeUi({ theme, token, generator }: Props) {
  const [prompt, setPrompt] = useState('');
  const [response, setResponse] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');
  // null until the renderer has checked the finished answer
  const [discarded, setDiscarded] = useState<number | null>(null);
  const [hasContent, setHasContent] = useState(false);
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
    setDiscarded(null);
    setHasContent(false);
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

  // one message per generation, all through the same live region
  let announcement = '';
  if (status === 'loading') announcement = 'Generating…';
  else if (status === 'done' && (!response.trim() || discarded !== null)) {
    // prose instead of a program renders nothing, the same to the user as an empty answer
    if (!hasContent) announcement = 'The model returned nothing. Try rephrasing.';
    else if (discarded) announcement = 'Some parts of the answer were invalid and were left out.';
    else announcement = 'Screen generated.';
  }

  return (
    <section
      aria-label="generative-ui"
      style={{
        ...themeVars(theme),
        padding: GUTTER,
        minHeight: '100%',
        boxSizing: 'border-box',
        color: 'var(--gui-text)',
        background: 'var(--gui-bg)',
        fontFamily: 'var(--gui-font)',
      }}
    >
      <h2 style={{ marginTop: 0 }}>Generative UI</h2>

      <form
        onSubmit={submit}
        style={{ display: 'flex', gap: 8, marginBottom: 24, maxWidth: NARROW }}
      >
        <input
          aria-label="Prompt"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe the screen you want"
          style={{
            flex: 1,
            minWidth: 0,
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
            color: 'var(--gui-on-accent)',
            background: 'var(--gui-accent)',
            border: 0,
            borderRadius: 'var(--gui-radius)',
          }}
        >
          Generate
        </button>
      </form>

      {status === 'idle' && (
        <p style={{ color: 'var(--gui-muted)', maxWidth: NARROW }}>
          Nothing generated yet. Describe a dashboard, table or form above.
        </p>
      )}
      {status === 'error' && (
        <p role="alert" style={{ maxWidth: NARROW }}>
          {error}{' '}
          <button type="button" onClick={() => void run(prompt.trim())}>
            Try again
          </button>
        </p>
      )}
      {response && (
        // no aria-live: the output streams in and a screen reader would reread all of it
        <section
          aria-label="Generated screen"
          aria-busy={busy}
          tabIndex={-1}
          style={{ width: '100%', maxWidth: 1600, minWidth: 0, overflowWrap: 'anywhere' }}
        >
          <Suspense fallback={<p>Loading…</p>}>
            <OutputView
              response={response}
              isStreaming={busy}
              onAction={(event) => handleAction(event, { onPrefill: setPrompt })}
              onError={(errors) => setDiscarded(errors.length)}
              onParseResult={(result) => setHasContent(!!result?.root)}
            />
          </Suspense>
        </section>
      )}
      {/* always mounted: a live region inserted with its text already in it may not be read */}
      <p
        role="status"
        style={{ marginTop: 16, color: 'var(--gui-muted)', fontSize: 12, maxWidth: NARROW }}
      >
        {announcement}
      </p>
    </section>
  );
}

export default GenerativeUi;
