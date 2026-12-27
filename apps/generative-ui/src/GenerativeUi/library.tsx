// React renderers for the catalog. Schemas come from `catalog.ts`, so the prompt and the
// renderer can't drift. Nothing here fetches, mutates or injects HTML: text is always a
// React text node.
import {
  createLibrary,
  useFormName,
  useGetFieldValue,
  useIsStreaming,
  useSetFieldValue,
  useTriggerAction,
  type ComponentRenderer,
} from '@openuidev/react-lang';
import type { CSSProperties } from 'react';

import { catalog } from './catalog';

const GAP = { small: 8, medium: 16, large: 24 } as const;
const TEXT_SIZE = { small: 12, default: 14, large: 18, heading: 24 } as const;

const box: CSSProperties = {
  background: 'var(--gui-paper)',
  border: '1px solid var(--gui-line)',
  borderRadius: 'var(--gui-radius)',
  padding: 16,
};

// Props arrive partially while streaming: every field may still be undefined. `any`: each
// renderer reads its own schema, which the generic record can't express.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const renderers: Record<keyof typeof catalog, ComponentRenderer<any>> = {
  Stack: ({ props, renderNode }) => (
    <div
      style={{
        display: 'flex',
        flexDirection: props.direction ?? 'column',
        // wrapping a column sizes its children by max-content, past the screen
        flexWrap: props.direction === 'row' ? 'wrap' : 'nowrap',
        minWidth: 0,
        gap: GAP[props.gap as keyof typeof GAP] ?? GAP.medium,
      }}
    >
      {renderNode(props.children)}
    </div>
  ),

  Card: ({ props, renderNode }) => (
    <section
      style={{
        ...box,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        flex: '1 1 240px',
        minWidth: 0,
      }}
    >
      <h3 style={{ margin: 0, fontSize: 16 }}>{props.title}</h3>
      {renderNode(props.children)}
    </section>
  ),

  TextContent: ({ props }) => (
    <p
      style={{
        margin: 0,
        fontSize: TEXT_SIZE[props.size as keyof typeof TEXT_SIZE] ?? TEXT_SIZE.default,
        fontWeight: props.size === 'heading' ? 600 : 400,
        color: props.size === 'small' ? 'var(--gui-muted)' : undefined,
      }}
    >
      {props.text}
    </p>
  ),

  Button: function Button({ props }) {
    const trigger = useTriggerAction();
    const formName = useFormName();
    const streaming = useIsStreaming();
    const primary = props.variant !== 'secondary';

    return (
      <button
        type="button"
        disabled={streaming}
        onClick={() => trigger(props.label, formName, props.action)}
        style={{
          alignSelf: 'flex-start',
          cursor: streaming ? 'default' : 'pointer',
          font: 'inherit',
          padding: '8px 16px',
          borderRadius: 'var(--gui-radius)',
          border: '1px solid var(--gui-accent)',
          background: primary ? 'var(--gui-accent)' : 'transparent',
          color: primary ? 'var(--gui-on-accent)' : 'var(--gui-accent)',
        }}
      >
        {props.label}
      </button>
    );
  },

  Table: ({ props }) => (
    // cells keep whole words: the table scrolls instead of squeezing to one letter per line
    <div style={{ overflowX: 'auto', overflowWrap: 'normal' }}>
      <table style={{ borderCollapse: 'collapse', width: '100%', fontSize: 14 }}>
        <thead>
          <tr>
            {(props.columns ?? []).map((c: string, i: number) => (
              <th key={i} style={cell(true)}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {(props.rows ?? []).map((row: unknown[], i: number) => (
            <tr key={i}>
              {(row ?? []).map((v, j) => (
                <td key={j} style={cell(false)}>
                  {String(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ),

  BarChart: ({ props }) => {
    const labels: string[] = props.labels ?? [];
    const values: number[] = props.values ?? [];
    const max = Math.max(1, ...values.map((v) => (Number.isFinite(v) ? v : 0)));

    return (
      <figure style={{ margin: 0 }}>
        {props.title && (
          <figcaption style={{ fontSize: 12, color: 'var(--gui-muted)' }}>{props.title}</figcaption>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
          {labels.map((label, i) => {
            const v = Math.max(0, Number(values[i]) || 0);
            return (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <span style={{ width: 80, flexShrink: 0 }}>{label}</span>
                <div
                  role="img"
                  aria-label={`${label}: ${v}`}
                  style={{
                    height: 12,
                    width: `${(v / max) * 100}%`,
                    minWidth: 2,
                    background: 'var(--gui-accent)',
                    borderRadius: 4,
                  }}
                />
                <span style={{ color: 'var(--gui-muted)' }}>{v}</span>
              </div>
            );
          })}
        </div>
      </figure>
    );
  },

  Form: function Form({ props, renderNode }) {
    return (
      <form
        onSubmit={(e) => e.preventDefault()}
        style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
      >
        {renderNode(props.children)}
      </form>
    );
  },

  Input: function Input({ props }) {
    const formName = useFormName();
    const getValue = useGetFieldValue();
    const setValue = useSetFieldValue();
    const streaming = useIsStreaming();
    const id = `gui-${formName ?? 'f'}-${props.name}`;

    return (
      <label
        htmlFor={id}
        style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}
      >
        {props.label}
        <input
          id={id}
          name={props.name}
          type={props.type ?? 'text'}
          placeholder={props.placeholder}
          disabled={streaming}
          value={getValue(formName, props.name) ?? ''}
          onChange={(e) => setValue(formName, 'Input', props.name, e.target.value)}
          style={{
            font: 'inherit',
            padding: '8px 12px',
            color: 'var(--gui-text)',
            background: 'var(--gui-bg)',
            border: '1px solid var(--gui-line)',
            borderRadius: 'var(--gui-radius)',
          }}
        />
      </label>
    );
  },
};

function cell(head: boolean): CSSProperties {
  return {
    textAlign: 'left',
    padding: '8px 12px',
    borderBottom: '1px solid var(--gui-line)',
    fontWeight: head ? 600 : 400,
  };
}

const library = createLibrary({
  root: 'Stack',
  components: Object.values(catalog).map((c) => ({
    ...c,
    component: renderers[c.name as keyof typeof catalog],
  })),
});

export { library };
