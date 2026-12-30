import { expect, test, type Page } from '@playwright/test';

// Model output is untrusted and often wrong: these programs stand in for what the endpoint
// streams back when it gets the syntax or the catalog wrong.
const PAYLOAD = '<img src=x onerror="window.__pwned=true">';

const PROGRAMS = [
  {
    name: 'truncated mid-string',
    body: `root = Stack([ok, cut])
ok = TextContent("Valid part")
cut = TextContent("Cut of`,
    gone: [],
    discardedNotice: false,
  },
  {
    name: 'broken syntax',
    body: `root = Stack([ok, junk])
ok = TextContent("Valid part")
junk = TextContent(((( ]]] "never closed
`,
    gone: ['never closed'],
    discardedNotice: true,
  },
  {
    name: 'invented components such as Script and Iframe',
    body: `root = Stack([ok, s, f, w])
ok = TextContent("Valid part")
s = Script("window.__pwned = true")
f = Iframe("https://example.com/")
w = Widget("Invented widget text")`,
    gone: ['Invented widget text', 'window.__pwned'],
    discardedNotice: true,
  },
  {
    name: 'HTML inside text',
    body: `root = Stack([ok, h])
ok = TextContent("Valid part")
h = TextContent("${PAYLOAD.replaceAll('"', '\\"')}")`,
    gone: [],
    shown: [PAYLOAD], // as inert text
    discardedNotice: false,
  },
];

async function generate(page: Page, body: string) {
  await page.context().route('**/v1/generative-ui', (route) =>
    route.fulfill({
      contentType: 'text/plain',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body,
    }),
  );
  await page.goto('/');
  await page.getByLabel('Prompt').fill('make a screen');
  await page.getByRole('button', { name: 'Generate' }).click();
}

test.describe('hostile model output', () => {
  for (const { name, body, gone, shown = [], discardedNotice } of PROGRAMS) {
    test(name, async ({ context, page }) => {
      const errors: Error[] = [];
      const opened: string[] = [];
      page.on('pageerror', (e) => errors.push(e));
      context.on('page', (p) => opened.push(p.url()));

      await generate(page, body);

      const app = page.getByRole('region', { name: 'generative-ui' });
      const out = app.getByRole('region', { name: 'Generated screen' });
      // the valid part shows, so the checks below do not pass on an empty screen
      await expect(out.getByText('Valid part')).toBeVisible();
      for (const text of shown) await expect(out.getByText(text)).toBeVisible();
      for (const text of gone) await expect(out.getByText(text)).toHaveCount(0);
      await expect(app.getByText(/invalid and were left out/)).toHaveCount(discardedNotice ? 1 : 0);

      // nothing from the model became an element, and nothing ran
      await expect(out.locator('script, iframe, img, object, embed, style, link')).toHaveCount(0);
      expect(await page.evaluate(() => '__pwned' in window)).toBe(false);
      expect(opened).toEqual([]);
      expect(errors).toEqual([]);

      // the screen is still usable
      await expect(app.getByRole('heading', { name: 'Generative UI' })).toBeVisible();
      await page.getByLabel('Prompt').fill('another one');
      await expect(page.getByLabel('Prompt')).toHaveValue('another one');
      await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeEnabled();
    });
  }
});
