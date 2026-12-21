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

describe('selectGenerator', () => {
  it('uses the mock when VITE_AI_API_URL is empty', async () => {
    const chunks = await collect(selectGenerator('')('x'));

    expect(chunks.join('')).toBe(MOCK_PROGRAM);
  });
});
