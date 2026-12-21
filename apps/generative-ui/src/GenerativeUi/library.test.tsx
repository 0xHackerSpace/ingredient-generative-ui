import { Renderer } from '@openuidev/react-lang';
import { render, screen } from '@testing-library/react';

import { library } from './library';
import { MOCK_PROGRAM } from './generator';

describe('library', () => {
  it('renders a valid program', () => {
    render(<Renderer library={library} response={MOCK_PROGRAM} isStreaming={false} />);

    expect(screen.getByText('Sales by region')).toBeInTheDocument();
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'North: 120' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'OpenUI Lang docs' })).toBeInTheDocument();
    expect(screen.getByLabelText('Region')).toBeInTheDocument();
  });

  it('renders a partial program while streaming', () => {
    const partial = MOCK_PROGRAM.slice(0, MOCK_PROGRAM.indexOf('chart ='));
    render(<Renderer library={library} response={partial} isStreaming />);

    expect(screen.getByText('Sales by region')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('drops a component that is not in the catalog', () => {
    const onError = vi.fn();
    const program = `root = Stack([ok, evil])
ok = TextContent("kept")
evil = ScriptRunner("alert(1)")`;
    render(<Renderer library={library} response={program} isStreaming={false} onError={onError} />);

    expect(screen.getByText('kept')).toBeInTheDocument();
    expect(screen.queryByText(/alert/)).not.toBeInTheDocument();
    expect(onError).toHaveBeenCalled();
  });

  it('renders text as text, not HTML', () => {
    const program = `root = Stack([t])
t = TextContent("<img src=x onerror=alert(1)>")`;
    const { container } = render(
      <Renderer library={library} response={program} isStreaming={false} />,
    );

    expect(container.querySelector('img[src="x"]')).toBeNull();
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
  });

  it('routes button actions to onAction as events', async () => {
    const onAction = vi.fn();
    const program = `root = Stack([b])
b = Button("Go", @OpenUrl("javascript:alert(1)"))`;
    render(
      <Renderer library={library} response={program} isStreaming={false} onAction={onAction} />,
    );

    screen.getByRole('button', { name: 'Go' }).click();

    expect(onAction).toHaveBeenCalledWith(expect.objectContaining({ type: 'open_url' }));
  });
});

describe('model deviations from the catalog', () => {
  // seen in real model output: Input type "url" and a 3rd Form argument
  const program = `root = Stack([f])
f = Form("contact", [site, go], "extra")
site = Input("site", "Website", "https://", "url")
go = Button("Send", @ToAssistant("hi"))`;

  it('keeps the whole form and reports what was dropped', () => {
    const onError = vi.fn();
    render(<Renderer library={library} response={program} isStreaming={false} onError={onError} />);

    expect(screen.getByLabelText('Website')).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Send' })).toBeInTheDocument();
    const codes = onError.mock.calls[0][0].map((e: { code: string }) => e.code);
    expect(codes).toEqual(expect.arrayContaining(['type-mismatch', 'excess-args']));
  });
});
