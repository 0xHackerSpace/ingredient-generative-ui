import { render, screen } from '@testing-library/react';

import GenerativeUi from './GenerativeUi';

describe('GenerativeUi', () => {
  it('renders the placeholder heading', () => {
    render(<GenerativeUi />);

    expect(screen.getByRole('heading', { name: 'Generative UI' })).toBeInTheDocument();
  });

  it('follows the host palette mode', () => {
    const { rerender } = render(<GenerativeUi theme={{ palette: { mode: 'light' } }} />);
    expect(screen.getByLabelText('generative-ui')).toHaveStyle({ background: '#ffffff' });

    rerender(<GenerativeUi theme={{ palette: { mode: 'dark' } }} />);
    expect(screen.getByLabelText('generative-ui')).toHaveStyle({ background: '#121212' });
  });
});
