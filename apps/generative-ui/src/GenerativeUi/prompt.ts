// System prompt for the model, generated from the catalog. Depends only on
// `@openuidev/lang-core` + `zod` (no React): a backend can import `buildSystemPrompt`.
import { createLibrary } from '@openuidev/lang-core';

import { catalog } from './catalog';

const library = createLibrary({ components: Object.values(catalog), root: 'Stack' });

const PREAMBLE =
  'You generate small, read-only dashboards and forms as OpenUI Lang, using only the components below. Answer with OpenUI Lang code only.';

const EXAMPLE = `root = Stack([title, chart, table], "column", "medium")
title = TextContent("Sales by region", "heading")
chart = BarChart(["North", "South", "East"], [120, 90, 150], "Units")
table = Table(["Region", "Units"], [["North", 120], ["South", 90], ["East", 150]])`;

function buildSystemPrompt(): string {
  return library.prompt({
    preamble: PREAMBLE,
    additionalRules: [
      'Never output HTML, scripts or markdown. Only the listed components.',
      'Only use https URLs in @OpenUrl.',
    ],
    examples: [EXAMPLE],
  });
}

export { buildSystemPrompt, EXAMPLE, library as promptLibrary };
