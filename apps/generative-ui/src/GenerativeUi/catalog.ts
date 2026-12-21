// The component catalog: names, descriptions and prop schemas only. No React in here, so a
// backend (Worker) can import it with just `@openuidev/lang-core` + `zod` to build the system
// prompt. The renderers live in `library.tsx`. Arg order of each z.object = positional args
// in OpenUI Lang.
import { action, defineComponent } from '@openuidev/lang-core';
import { z } from 'zod/v4';

const TextContent = defineComponent({
  name: 'TextContent',
  description: 'A paragraph or heading of plain text. Never HTML or markdown.',
  props: z.object({
    text: z.string(),
    size: z.enum(['small', 'default', 'large', 'heading']).optional(),
  }),
  component: null,
});

const Button = defineComponent({
  name: 'Button',
  description:
    'A button. `action` is optional: @OpenUrl("https://...") opens an https link, @ToAssistant("text") proposes a follow-up request.',
  props: z.object({
    label: z.string(),
    action: action().optional(),
    variant: z.enum(['primary', 'secondary']).optional(),
  }),
  component: null,
});

const Table = defineComponent({
  name: 'Table',
  description: 'A table. Each row has one cell per column.',
  props: z.object({
    columns: z.array(z.string()),
    rows: z.array(z.array(z.union([z.string(), z.number()]))),
  }),
  component: null,
});

const BarChart = defineComponent({
  name: 'BarChart',
  description: 'A simple bar chart: one non-negative value per label.',
  props: z.object({
    labels: z.array(z.string()),
    values: z.array(z.number()),
    title: z.string().optional(),
  }),
  component: null,
});

const Input = defineComponent({
  name: 'Input',
  description: 'A single-line text field. Use inside a Form; `name` is the field key.',
  props: z.object({
    name: z.string(),
    label: z.string(),
    placeholder: z.string().optional(),
    type: z.enum(['text', 'number', 'email']).optional(),
  }),
  component: null,
});

const Form = defineComponent({
  name: 'Form',
  description: 'Groups Inputs and Buttons. Field values are only sent through a Button action.',
  props: z.object({
    name: z.string(),
    children: z.array(z.union([Input.ref, Button.ref])),
  }),
  component: null,
});

const Card = defineComponent({
  name: 'Card',
  description: 'A titled panel that groups content.',
  props: z.object({
    title: z.string(),
    children: z.array(z.union([TextContent.ref, Button.ref, Table.ref, BarChart.ref, Form.ref])),
  }),
  component: null,
});

const Stack = defineComponent({
  name: 'Stack',
  description: 'Root layout. Lays its children out in a column or a row.',
  props: z.object({
    children: z.array(
      z.union([TextContent.ref, Button.ref, Table.ref, BarChart.ref, Form.ref, Card.ref]),
    ),
    direction: z.enum(['column', 'row']).optional(),
    gap: z.enum(['small', 'medium', 'large']).optional(),
  }),
  component: null,
});

const catalog = { Stack, Card, TextContent, Button, Table, BarChart, Form, Input };

export { catalog };
