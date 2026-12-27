import { expect, test, type Page } from '@playwright/test';

const EMPTY = 'The model returned nothing. Try rephrasing.';

// Wide on purpose: a row of cards, a many-column table and one unbroken word.
const WIDE = `root = Stack([word, row], "column")
word = TextContent("${'x'.repeat(200)}")
row = Stack([card, chart], "row")
card = Card("Wide", [table])
table = Table([${Array.from({ length: 12 }, (_, i) => `"Column ${i}"`)}], [[${Array.from({ length: 12 }, (_, i) => `"value ${i}"`)}]])
chart = BarChart(["A very long label for a bar"], [1000000], "Units")
`;

type Stream = { push: (text: string) => void; end: () => void };

// `route.fulfill` can't stream, so the test holds the response body open itself.
async function generate(page: Page) {
  await page.addInitScript(() => {
    const realFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      if (!String(input).endsWith('/v1/generative-ui')) return realFetch(input, init);
      const body = new ReadableStream<Uint8Array>({
        start(c) {
          (window as unknown as { stream: Stream }).stream = {
            push: (text) => c.enqueue(new TextEncoder().encode(text)),
            end: () => c.close(),
          };
        },
      });
      return new Response(body);
    };
  });
  await page.goto('/');
  await page.getByLabel('Prompt').fill('make a screen');
  await page.getByRole('button', { name: 'Generate' }).click();
  await page.waitForFunction(() => 'stream' in window);
}

const push = (page: Page, text: string) =>
  page.evaluate((t) => (window as unknown as { stream: Stream }).stream.push(t), text);
const end = (page: Page) =>
  page.evaluate(() => (window as unknown as { stream: Stream }).stream.end());

test.describe('generated screen area', () => {
  test('is busy during the stream, announces the end and fits 360px', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await generate(page);
    const region = page.getByRole('region', { name: 'Generated screen' });
    const done = page.getByRole('status').filter({ hasText: 'Screen generated.' });

    await push(page, WIDE);
    await expect(region).toHaveAttribute('aria-busy', 'true');
    await expect(done).toHaveCount(0);

    await end(page);
    await expect(done).toBeVisible();
    await expect(region).toHaveAttribute('aria-busy', 'false');
    await expect(region).not.toBeFocused();
    await expect(region.getByRole('table')).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBe(0);
  });

  test('says so when the answer is empty', async ({ page }) => {
    await generate(page);
    await end(page);

    await expect(page.getByRole('status').filter({ hasText: EMPTY })).toBeVisible();
  });
});
