import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react';

import { handleAction } from './actions';
import { selectGenerator, type Generator } from './generator';
import HistoryList, { type HistoryItem } from './HistoryList';
import { themeVars } from './theme';
import type { GenerativeUiProps } from './types';

const OutputView = lazy(() => import('./OutputView'));

type Status = 'idle' | 'loading' | 'streaming' | 'done' | 'error';

// shortcut: newest 20 kept, make it configurable or virtualize if someone needs more
const HISTORY_LIMIT = 20;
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
  const [history, setHistory] = useState<HistoryItem[]>([]);
  // a new value per generation or reopen remounts the renderer, so it reports on it again
  const [view, setView] = useState(0);
  const lastId = useRef(0);

  useEffect(() => () => abort.current?.abort(), []);

  // logout: the host normally unmounts the remote, this covers one that only drops the token
  useEffect(() => {
    if (token) return;
    abort.current?.abort();
    setHistory([]);
    setPrompt('');
    setResponse('');
    setError('');
    setStatus('idle');
  }, [token]);

  function submit(e: FormEvent) {
    e.preventDefault();
    void run(prompt.trim());
  }

  /** Puts an answer (or nothing yet) on screen. */
  function show(text: string, message: string, next: Status) {
    setView((v) => v + 1);
    setResponse(text);
    setError(message);
    setDiscarded(null);
    setHasContent(false);
    setStatus(next);
  }

  function reopen(item: HistoryItem) {
    setPrompt(item.prompt);
    show(item.response, item.error ?? '', item.error ? 'error' : 'done');
  }

  function regenerate(item: HistoryItem) {
    setPrompt(item.prompt);
    void run(item.prompt);
  }

  async function run(text: string) {
    if (!text) return;

    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    show('', '', 'loading');

    let acc = '';
    const record = (message?: string) => {
      const item = {
        id: ++lastId.current,
        prompt: text,
        response: acc,
        error: message,
        at: new Date(),
      };
      setHistory((items) => [item, ...items].slice(0, HISTORY_LIMIT));
    };

    try {
      for await (const chunk of generate.current(text, { token, signal: controller.signal })) {
        if (controller.signal.aborted) return; // a generator may ignore the signal
        acc += chunk;
        setResponse(acc);
        setStatus('streaming');
      }
      if (controller.signal.aborted) return;
      setStatus('done');
      record();
    } catch (err) {
      if (controller.signal.aborted) return;
      const message = err instanceof Error ? err.message : 'Generation failed.';
      setError(message);
      setStatus('error');
      record(message);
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

      {status === 'idle' && history.length === 0 && (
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
              key={view}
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
      {history.length > 0 && (
        <HistoryList items={history} disabled={busy} onReopen={reopen} onRegenerate={regenerate} />
      )}
    </section>
  );
}

export default GenerativeUi;
