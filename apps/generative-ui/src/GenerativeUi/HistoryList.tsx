import type { CSSProperties } from 'react';

// Lives in memory only (component state): nothing to leak to another user of the browser.
type HistoryItem = {
  id: number;
  prompt: string;
  /** Full OpenUI Lang text, partial when the generation failed. */
  response: string;
  /** Set when the generation failed. */
  error?: string;
  at: Date;
};

type HistoryListProps = {
  items: HistoryItem[];
  disabled: boolean;
  onReopen: (item: HistoryItem) => void;
  onRegenerate: (item: HistoryItem) => void;
};

const BUTTON: CSSProperties = {
  font: 'inherit',
  padding: '4px 12px',
  color: 'var(--gui-text)',
  background: 'var(--gui-paper)',
  border: '1px solid var(--gui-line)',
  borderRadius: 'var(--gui-radius)',
};

function HistoryList({ items, disabled, onReopen, onRegenerate }: HistoryListProps) {
  return (
    <section aria-labelledby="gui-history" style={{ marginTop: 24, maxWidth: 960 }}>
      <h3 id="gui-history">History</h3>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {items.map((item) => (
          <li
            key={item.id}
            style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, padding: 4 }}
          >
            <span
              id={`gui-history-${item.id}`}
              title={item.prompt}
              style={{
                flex: '1 1 160px',
                minWidth: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {item.prompt}
            </span>
            <span style={{ color: 'var(--gui-muted)', fontSize: 12 }}>
              <time dateTime={item.at.toISOString()}>{item.at.toLocaleTimeString()}</time>
              {' · '}
              {item.error ? 'Failed' : 'Done'}
            </span>
            <button
              type="button"
              disabled={disabled}
              aria-describedby={`gui-history-${item.id}`}
              onClick={() => onReopen(item)}
              style={BUTTON}
            >
              Reopen
            </button>
            <button
              type="button"
              disabled={disabled}
              aria-describedby={`gui-history-${item.id}`}
              onClick={() => onRegenerate(item)}
              style={BUTTON}
            >
              Regenerate
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default HistoryList;
export type { HistoryItem };
