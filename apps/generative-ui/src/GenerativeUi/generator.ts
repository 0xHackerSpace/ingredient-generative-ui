// The generation layer. A generator takes the user's prompt and yields OpenUI Lang text
// chunks (deltas). The component doesn't care whether they come from the real endpoint or
// the local mock.
type GenerateOptions = { token?: string; signal?: AbortSignal };
type Generator = (prompt: string, options?: GenerateOptions) => AsyncGenerator<string>;

const MOCK_PROGRAM = `root = Stack([title, summary, chart, details, ask], "column", "medium")
title = TextContent("Sales by region", "heading")
summary = TextContent("Mock data generated locally; no model was called.", "small")
chart = BarChart(["North", "South", "East", "West"], [120, 90, 150, 70], "Units sold")
details = Card("Details", [table, docs])
table = Table(["Region", "Units", "Share"], [["North", 120, "28%"], ["South", 90, "21%"], ["East", 150, "35%"], ["West", 70, "16%"]])
docs = Button("OpenUI Lang docs", @OpenUrl("https://www.openui.com/docs/openui-lang"), "secondary")
ask = Form("filter", [region, go])
region = Input("region", "Region", "e.g. North")
go = Button("Filter", @ToAssistant("Show only the selected region"))`;

/** Streams a canned program in small chunks. `delayMs` is 0 in tests. */
function createMockGenerator(delayMs = 20): Generator {
  return async function* mock(_prompt, { signal } = {}) {
    for (let i = 0; i < MOCK_PROGRAM.length; i += 16) {
      signal?.throwIfAborted();
      if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
      yield MOCK_PROGRAM.slice(i, i + 16);
    }
  };
}

const IDLE_TIMEOUT_MS = 60_000;
const TIMED_OUT = 'The generation service took too long to respond. Try again.';

/**
 * POST {baseUrl}/v1/generative-ui, response body = OpenUI Lang text, streamed.
 * Gives up after `idleMs` without a response or a chunk; the timer restarts on every chunk so a
 * slow but live stream is not cut. The timeout aborts its own controller, never the caller's:
 * the component ignores errors once its controller is aborted.
 */
function createHttpGenerator(
  baseUrl: string,
  fetchImpl: typeof fetch = fetch,
  idleMs = IDLE_TIMEOUT_MS,
): Generator {
  return async function* http(prompt, { token, signal } = {}) {
    signal?.throwIfAborted();
    const request = new AbortController();
    let timedOut = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        timedOut = true;
        request.abort();
      }, idleMs);
    };
    const onAbort = () => request.abort(signal?.reason);
    signal?.addEventListener('abort', onAbort);

    try {
      arm();
      const res = await fetchImpl(`${baseUrl.replace(/\/+$/, '')}/v1/generative-ui`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ prompt }),
        signal: request.signal,
      });
      if (!res.ok) throw new Error(await errorMessage(res));
      if (!res.body) throw new Error('Empty response from the generation service.');

      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      for (;;) {
        arm();
        const { done, value } = await reader.read();
        clearTimeout(timer); // not counting the time the consumer takes with the chunk
        if (done) return;
        if (value) yield value;
      }
    } catch (err) {
      if (timedOut && !signal?.aborted) throw new Error(TIMED_OUT, { cause: err });
      throw err;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      request.abort(); // also cancels the request when the consumer stops early
    }
  };
}

const RATE_LIMITED = 'Rate limit reached. Try again in a few moments.';

async function errorMessage(res: Response): Promise<string> {
  if (res.status === 401) return 'Session expired. Sign in again.';
  if (res.status === 403) return 'You do not have permission to generate screens.';
  if (res.status === 429) return RATE_LIMITED;
  const body = await res.json().catch(() => null);
  // the worker sends { error: { message, type } }; accept a plain string too
  const raw = typeof body?.error === 'string' ? body.error : body?.error?.message;
  if (typeof raw !== 'string' || !raw) return `Generation failed (HTTP ${res.status}).`;
  // the free model's 429 is wrapped by the worker as HTTP 500 with the status in the text
  return /\b429\b|rate.?limit/i.test(raw) ? RATE_LIMITED : raw;
}

/** Real endpoint when `VITE_AI_API_URL` is set, otherwise the mock. */
function selectGenerator(url: string | undefined = import.meta.env.VITE_AI_API_URL): Generator {
  return url ? createHttpGenerator(url) : createMockGenerator();
}

export { createHttpGenerator, createMockGenerator, MOCK_PROGRAM, selectGenerator };
export type { GenerateOptions, Generator };
