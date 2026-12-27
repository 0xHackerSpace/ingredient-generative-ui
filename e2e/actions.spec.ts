import { expect, test } from '@playwright/test';

// Model output is untrusted: these programs stand in for what the endpoint streams back.
const FORBIDDEN_URLS = [
  'javascript:window.__pwned=true',
  'data:text/html,<h1>pwned</h1>',
  'http://example.com/',
];

const PROGRAM = `root = Stack([bad0, bad1, bad2, good, ask])
${FORBIDDEN_URLS.map((url, i) => `bad${i} = Button("Forbidden ${i}", @OpenUrl("${url}"))`).join('\n')}
good = Button("Allowed", @OpenUrl("https://example.com/docs"))
ask = Button("Refine", @ToAssistant("Show only the North region"))`;

test.describe('actions triggered by model output', () => {
  let requests: string[];

  test.beforeEach(async ({ context, page }) => {
    requests = [];
    await context.route('**/v1/generative-ui', async (route) => {
      requests.push(route.request().postDataJSON().prompt);
      await route.fulfill({
        contentType: 'text/plain',
        headers: { 'Access-Control-Allow-Origin': '*' },
        body: PROGRAM,
      });
    });
    await context.route('https://example.com/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<h1>docs</h1>' }),
    );

    await page.goto('/');
    await page.getByLabel('Prompt').fill('make a screen');
    await page.getByRole('button', { name: 'Generate' }).click();
    await expect(page.getByRole('button', { name: 'Refine' })).toBeEnabled();
  });

  test('@OpenUrl opens https in a new tab without opener and drops other schemes', async ({
    context,
    page,
  }) => {
    const hostUrl = page.url();
    const opened: string[] = [];
    context.on('page', (p) => opened.push(p.url()));

    for (const i of FORBIDDEN_URLS.keys()) {
      await page.getByRole('button', { name: `Forbidden ${i}` }).click();
    }
    // Clicked last: once its tab shows up, any tab from the clicks above would have too.
    const [popup] = await Promise.all([
      context.waitForEvent('page'),
      page.getByRole('button', { name: 'Allowed' }).click(),
    ]);

    await expect(popup).toHaveURL('https://example.com/docs');
    expect(await popup.evaluate(() => window.opener)).toBeNull();
    expect(opened).toHaveLength(1);
    expect(page.url()).toBe(hostUrl);
    expect(await page.evaluate(() => '__pwned' in window)).toBe(false);
  });

  test('@ToAssistant only prefills the prompt; the user decides to send it', async ({ page }) => {
    await page.getByRole('button', { name: 'Refine' }).click();

    await expect(page.getByLabel('Prompt')).toHaveValue('Show only the North region');
    expect(requests).toEqual(['make a screen']);

    await page.getByRole('button', { name: 'Generate', exact: true }).click();
    await expect.poll(() => requests).toEqual(['make a screen', 'Show only the North region']);
  });
});
