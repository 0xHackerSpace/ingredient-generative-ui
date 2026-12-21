import { fireEvent, render, screen } from '@testing-library/react';

import GenerativeUi from './GenerativeUi';
import { createMockGenerator, type Generator } from './generator';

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
});
