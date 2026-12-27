import { fireEvent, render, screen, within } from '@testing-library/react';

import GenerativeUi from './GenerativeUi';
import { createHttpGenerator, createMockGenerator, type Generator } from './generator';

describe('GenerativeUi', () => {
  it('shows the empty state first', () => {
    render(<GenerativeUi generator={createMockGenerator(0)} />);

    expect(screen.getByRole('heading', { name: 'Generative UI' })).toBeInTheDocument();
    expect(screen.getByText(/nothing generated yet/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Generate' })).toBeDisabled();
  });

  it('follows the host palette mode through CSS vars', () => {
    const { rerender } = render(<GenerativeUi theme={{ palette: { mode: 'light' } }} />);
    expect(screen.getByLabelText('generative-ui').style.getPropertyValue('--gui-bg')).toBe(
      '#ffffff',
    );

    rerender(<GenerativeUi theme={{ palette: { mode: 'dark' } }} />);
    expect(screen.getByLabelText('generative-ui').style.getPropertyValue('--gui-bg')).toBe(
      '#121212',
    );
  });

  it('streams the mock answer into the renderer', async () => {
    render(<GenerativeUi generator={createMockGenerator(0)} />);

    fireEvent.change(screen.getByLabelText('Prompt'), { target: { value: 'sales dashboard' } });
    fireEvent.click(screen.getByRole('button', { name: 'Generate' }));

    expect(await screen.findByText('Sales by region')).toBeInTheDocument();
    expect(await screen.findByRole('table')).toBeInTheDocument();
  });

  it('shows the error when generation fails', async () => {
    // eslint-disable-next-line require-yield
    const failing: Generator = async function* () {
      throw new Error('You do not have permission to generate screens.');
    };
    render(<GenerativeUi generator={failing} />);

    fireEvent.change(screen.getByLabelText('Prompt'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Generate' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/permission/);
  });

  it('keeps what was rendered when the stream breaks and offers a retry', async () => {
    let calls = 0;
    const flaky: Generator = async function* () {
      calls += 1;
      if (calls === 1) {
        yield 'root = Stack([t])\nt = TextContent("partial kept")\n';
        throw new Error('network lost');
      }
      yield 'root = Stack([t])\nt = TextContent("second try")';
    };
    render(<GenerativeUi generator={flaky} />);

    fireEvent.change(screen.getByLabelText('Prompt'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Generate' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('network lost');
    expect(screen.getByText('partial kept')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('second try')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('names the generated output region', async () => {
    render(<GenerativeUi generator={createMockGenerator(0)} />);
    expect(screen.queryByRole('region', { name: 'Generated screen' })).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Prompt'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Generate' }));

    const region = await screen.findByRole('region', { name: 'Generated screen' });
    expect(await within(region).findByText('Sales by region')).toBeInTheDocument();
    expect(region).not.toHaveAttribute('aria-live');
  });

  it('marks the region busy while streaming and announces the end', async () => {
    let release = () => {};
    const held = new Promise<void>((r) => (release = r));
    const gated: Generator = async function* () {
      yield 'root = Stack([t])\nt = TextContent("first part")\n';
      await held;
    };
    render(<GenerativeUi generator={gated} />);

    fireEvent.change(screen.getByLabelText('Prompt'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Generate' }));

    const region = await screen.findByRole('region', { name: 'Generated screen' });
    expect(region).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText('Screen generated.')).not.toBeInTheDocument();

    release();

    expect(await screen.findByText('Screen generated.')).toHaveAttribute('role', 'status');
    expect(region).toHaveAttribute('aria-busy', 'false');
    expect(region).not.toContainElement(screen.getByText('Screen generated.'));
    expect(document.activeElement).not.toBe(region);
  });

  it.each([
    ['blank', '  \n'],
    ['prose instead of a program', 'Sorry, I cannot do that.'],
  ])('says so when the model returns nothing: %s', async (_name, body) => {
    const empty: Generator = async function* () {
      yield body;
    };
    render(<GenerativeUi generator={empty} />);

    fireEvent.change(screen.getByLabelText('Prompt'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Generate' }));

    expect(await screen.findByText(/model returned nothing/i)).toHaveAttribute('role', 'status');
    expect(screen.queryByText('Screen generated.')).not.toBeInTheDocument();
  });

  it('pairs the accent with a readable text color, from the host or by mode', () => {
    const { rerender } = render(<GenerativeUi theme={{ palette: { mode: 'light' } }} />);
    const root = screen.getByLabelText('generative-ui');
    const pair = () =>
      ['--gui-accent', '--gui-on-accent'].map((v) => root.style.getPropertyValue(v));
    expect(pair()).toEqual(['#5d5294', '#fff']);

    rerender(<GenerativeUi theme={{ palette: { mode: 'dark' } }} />);
    expect(pair()).toEqual(['#b5abfc', '#111']);

    rerender(
      <GenerativeUi theme={{ palette: { primary: { main: 'red', contrastText: 'blue' } } }} />,
    );
    expect(pair()).toEqual(['red', 'blue']);
  });

  it('shows the timeout with a retry and keeps the partial output', async () => {
    const stalled = (async (_url: unknown, init?: RequestInit) => {
      const body = new ReadableStream<Uint8Array>({
        start(c) {
          c.enqueue(
            new TextEncoder().encode('root = Stack([t])\nt = TextContent("partial kept")\n'),
          );
          init?.signal?.addEventListener('abort', () =>
            c.error(new DOMException('', 'AbortError')),
          );
        },
      });
      return new Response(body);
    }) as unknown as typeof fetch;
    render(<GenerativeUi generator={createHttpGenerator('https://ai.test', stalled, 50)} />);

    fireEvent.change(screen.getByLabelText('Prompt'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Generate' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/took too long/i);
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.getByText('partial kept')).toBeInTheDocument();
  });
});
