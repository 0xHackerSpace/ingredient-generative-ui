import { expect, test } from '@playwright/test';

test.describe('host loading the generative-ui remote', () => {
  test('renders the federated component with the props the host passes', async ({ page }) => {
    await page.goto('/');

    const region = page.getByRole('region', { name: 'generative-ui' });
    await expect(region.getByRole('heading', { name: 'Generative UI' })).toBeVisible();
  });

  test('falls back instead of crashing the host when the remote is unreachable', async ({
    page,
  }) => {
    await page.route('**/remoteEntry.js', (route) => route.abort());
    await page.goto('/');

    await expect(page.getByRole('alert')).toContainText('Could not load "GenerativeUi"');
    await expect(page.getByRole('heading', { name: 'Host' })).toBeVisible();
  });
});

test.describe('remote running standalone', () => {
  test('renders on its own without the host', async ({ page }) => {
    await page.goto('http://localhost:5178/');

    await expect(page.getByRole('heading', { name: 'Generative UI' })).toBeVisible();
  });
});
