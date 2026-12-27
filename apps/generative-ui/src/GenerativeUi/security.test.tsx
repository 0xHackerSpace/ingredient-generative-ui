import { fireEvent, render, screen } from '@testing-library/react';

import GenerativeUi from './GenerativeUi';
import type { Generator } from './generator';

const sources = import.meta.glob('./*.{ts,tsx}', { query: '?raw', import: 'default', eager: true });

describe('security', () => {
  it('never uses dangerouslySetInnerHTML', () => {
    const banned = ['dangerously', 'SetInnerHTML'].join(''); // split so this file does not match itself
    const offenders = Object.entries(sources)
      .filter(([, code]) => (code as string).includes(banned))
      .map(([file]) => file);

    expect(Object.keys(sources).length).toBeGreaterThan(5);
    expect(offenders).toEqual([]);
  });

  it('keeps the token out of the rendered catalog components', async () => {
    const gen: Generator = async function* () {
      yield 'root = Stack([t, b])\nt = TextContent("hello")\nb = Button("Go", @ToAssistant("x"))';
    };
    const { container } = render(<GenerativeUi token="SECRET-TOKEN" generator={gen} />);

    fireEvent.change(screen.getByLabelText('Prompt'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Generate' }));
    await screen.findByText('hello');

    expect(container.innerHTML).not.toContain('SECRET-TOKEN');

    fireEvent.click(await screen.findByRole('button', { name: 'Reopen' }));
    await screen.findByText('hello');

    expect(container.innerHTML).not.toContain('SECRET-TOKEN');
    expect({ ...localStorage, ...sessionStorage }).toEqual({});
  });
});
