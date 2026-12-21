import { handleAction } from './actions';

const open = vi.fn();
const onPrefill = vi.fn();
const event = (type: string, params: Record<string, unknown> = {}, humanFriendlyMessage = '') => ({
  type,
  params,
  humanFriendlyMessage,
});

beforeEach(() => vi.clearAllMocks());

describe('handleAction', () => {
  it('opens https links in a new tab without opener', () => {
    expect(handleAction(event('open_url', { url: 'https://example.com/a' }), { open })).toBe(
      'opened',
    );
    expect(open).toHaveBeenCalledWith('https://example.com/a', '_blank', 'noopener,noreferrer');
  });

  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'http://example.com',
    '//example.com',
    'not a url',
    '',
  ])('blocks %j', (url) => {
    expect(handleAction(event('open_url', { url }), { open })).toBe('blocked');
    expect(open).not.toHaveBeenCalled();
  });

  it('only prefills text from the assistant, never sends it', () => {
    expect(
      handleAction(event('continue_conversation', {}, 'Show details'), { open, onPrefill }),
    ).toBe('prefilled');
    expect(onPrefill).toHaveBeenCalledWith('Show details');
  });

  it('ignores unknown action types', () => {
    expect(handleAction(event('custom', { code: 'alert(1)' }), { open, onPrefill })).toBe(
      'ignored',
    );
    expect(open).not.toHaveBeenCalled();
    expect(onPrefill).not.toHaveBeenCalled();
  });
});
