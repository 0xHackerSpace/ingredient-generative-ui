import type { ActionEvent } from '@openuidev/react-lang';

type ActionResult = 'opened' | 'prefilled' | 'blocked' | 'ignored';

type ActionDeps = {
  /** Opens a URL in a new tab. Defaults to `window.open`. */
  open?: (url: string, target: string, features: string) => unknown;
  /** Receives text proposed by the model; it is only ever shown to the user as a draft. */
  onPrefill?: (text: string) => void;
};

/**
 * The only place model output turns into a side effect. Whitelist: https links
 * (new tab, no opener) and a follow-up text that is *prefilled*, never sent. Anything
 * else is dropped.
 */
function handleAction(event: ActionEvent, deps: ActionDeps = {}): ActionResult {
  const open = deps.open ?? ((u, t, f) => window.open(u, t, f));

  if (event.type === 'open_url') {
    const raw = event.params?.url;
    let url: URL;
    try {
      url = new URL(String(raw));
    } catch {
      return 'blocked';
    }
    if (url.protocol !== 'https:') return 'blocked';
    open(url.href, '_blank', 'noopener,noreferrer');
    return 'opened';
  }

  if (event.type === 'continue_conversation') {
    // untrusted model text: a draft in the prompt field, the user decides to send it
    const text = event.humanFriendlyMessage;
    if (!text || !deps.onPrefill) return 'ignored';
    deps.onPrefill(text);
    return 'prefilled';
  }

  return 'ignored';
}

export { handleAction };
export type { ActionResult };
