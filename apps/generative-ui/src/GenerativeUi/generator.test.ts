import {
  createHttpGenerator,
  createMockGenerator,
  MOCK_PROGRAM,
  selectGenerator,
} from './generator';

async function collect(gen: AsyncGenerator<string>) {
  const chunks: string[] = [];
  for await (const c of gen) chunks.push(c);
  return chunks;
}

const failure = (p: Promise<unknown>) =>
  p.then(
    () => undefined,
    (e: unknown) => e,
  );

function streamOf(...parts: string[]) {
  const enc = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(c) {
      parts.forEach((p) => c.enqueue(enc.encode(p)));
      c.close();
    },
  });
}

describe('mock generator', () => {
  it('streams the program in several chunks', async () => {
    const chunks = await collect(createMockGenerator(0)('anything'));

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.join('')).toBe(MOCK_PROGRAM);
  });

  it('stops when aborted', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      collect(createMockGenerator(0)('x', { signal: controller.signal })),
    ).rejects.toThrow();
  });
});

describe('http generator', () => {
  it('posts the prompt with the bearer token and yields the body text', async () => {
    const fetchMock = vi.fn(async () => new Response(streamOf('root = Stack(', '[])')));
    const gen = createHttpGenerator('https://ai.test/', fetchMock as unknown as typeof fetch);

    const chunks = await collect(gen('make a table', { token: 'tok' }));

    expect(chunks.join('')).toBe('root = Stack([])');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://ai.test/v1/generative-ui');
    expect(init.method).toBe('POST');
    expect(init.body).toBe(JSON.stringify({ prompt: 'make a table' }));
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer tok');
  });

  it.each([
    [401, /sign in/i],
    [403, /permission/i],
    [429, /rate limit/i],
  ])('maps HTTP %i to a readable error', async (status, message) => {
    const fetchMock = vi.fn(async () => new Response('{}', { status }));
    const gen = createHttpGenerator('https://ai.test', fetchMock as unknown as typeof fetch);

    await expect(collect(gen('x'))).rejects.toThrow(message);
  });
});

describe('http generator error bodies', () => {
  const fail = (status: number, body: unknown) => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
    return collect(
      createHttpGenerator('https://ai.test', fetchMock as unknown as typeof fetch)('x'),
    );
  };

  it('reads error.message from the worker format', async () => {
    await expect(fail(502, { error: { message: 'boom', type: 'upstream' } })).rejects.toThrow(
      'boom',
    );
  });

  it('still accepts a plain string error', async () => {
    await expect(fail(500, { error: 'plain' })).rejects.toThrow('plain');
  });

  it('shows a friendly message for a 429 wrapped in HTTP 500', async () => {
    await expect(
      fail(500, { error: { message: 'Upstream 429: model is rate-limited', type: 'x' } }),
    ).rejects.toThrow(/try again in a few moments/i);
  });

  it('falls back to the status when there is no message', async () => {
    await expect(fail(500, {})).rejects.toThrow('HTTP 500');
  });
});

describe('http generator idle timeout', () => {
  const TOO_LONG = /took too long/i;
  const enc = new TextEncoder();

  // fetch whose body is driven by the test and errors when the request is aborted
  function controlledFetch() {
    let body!: ReadableStreamDefaultController<Uint8Array>;
    let aborted = false;
    const fetchMock = vi.fn((_url: unknown, init?: RequestInit) => {
      init?.signal?.addEventListener('abort', () => {
        aborted = true;
        body?.error(new DOMException('aborted', 'AbortError'));
      });
      return Promise.resolve(
        new Response(new ReadableStream<Uint8Array>({ start: (c) => void (body = c) })),
      );
    });
    return {
      fetchImpl: fetchMock as unknown as typeof fetch,
      send: (text: string) => body.enqueue(enc.encode(text)),
      end: () => body.close(),
      wasAborted: () => aborted,
    };
  }

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('fails when no response arrives', async () => {
    const fetchImpl = vi.fn(
      (_url: unknown, init?: RequestInit) =>
        new Promise<Response>((_, reject) =>
          init?.signal?.addEventListener('abort', () => reject(new DOMException('', 'AbortError'))),
        ),
    ) as unknown as typeof fetch;
    const result = failure(collect(createHttpGenerator('https://ai.test', fetchImpl)('x')));

    await vi.advanceTimersByTimeAsync(60_000);

    expect(await result).toEqual(
      expect.objectContaining({ message: expect.stringMatching(TOO_LONG) }),
    );
  });

  it('fails when the stream stalls and cancels the request', async () => {
    const http = controlledFetch();
    const seen: string[] = [];
    const run = (async () => {
      for await (const c of createHttpGenerator('https://ai.test', http.fetchImpl)('x'))
        seen.push(c);
    })();
    const result = failure(run);

    await vi.advanceTimersByTimeAsync(0);
    http.send('root = ');
    await vi.advanceTimersByTimeAsync(59_999);
    expect(http.wasAborted()).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect(await result).toEqual(
      expect.objectContaining({ message: expect.stringMatching(TOO_LONG) }),
    );
    expect(seen).toEqual(['root = ']);
    expect(http.wasAborted()).toBe(true);
  });

  it('keeps a slow but live stream going past 60 s in total', async () => {
    const http = controlledFetch();
    const run = collect(createHttpGenerator('https://ai.test', http.fetchImpl)('x'));

    for (let i = 0; i < 4; i++) {
      await vi.advanceTimersByTimeAsync(40_000);
      http.send(`${i}`);
    }
    await vi.advanceTimersByTimeAsync(0);
    expect(http.wasAborted()).toBe(false);
    http.end();

    expect((await run).join('')).toBe('0123');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('does not report a caller abort as a timeout, even when already aborted', async () => {
    const http = controlledFetch();
    const controller = new AbortController();
    const run = collect(
      createHttpGenerator('https://ai.test', http.fetchImpl)('x', { signal: controller.signal }),
    );
    const result = failure(run);
    await vi.advanceTimersByTimeAsync(0);

    controller.abort();

    expect(String(await result)).not.toMatch(TOO_LONG);
    expect(http.wasAborted()).toBe(true);
    expect(vi.getTimerCount()).toBe(0);

    await expect(
      collect(
        createHttpGenerator('https://ai.test', http.fetchImpl)('x', { signal: controller.signal }),
      ),
    ).rejects.not.toThrow(TOO_LONG);
  });

  it('clears the timer and cancels the request when the consumer stops early', async () => {
    const http = controlledFetch();
    const gen = createHttpGenerator('https://ai.test', http.fetchImpl)('x');
    const first = gen.next();
    await vi.advanceTimersByTimeAsync(0);
    http.send('a');
    await first;

    await gen.return(undefined);

    expect(http.wasAborted()).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('selectGenerator', () => {
  it('uses the mock when VITE_AI_API_URL is empty', async () => {
    const chunks = await collect(selectGenerator('')('x'));

    expect(chunks.join('')).toBe(MOCK_PROGRAM);
  });
});
