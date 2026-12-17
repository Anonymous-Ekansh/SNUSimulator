import { expect, test } from '@playwright/test';

test('boots the verified base world without browser errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?dev=1');
  await expect(page.locator('#loading')).toHaveClass(/hidden/, { timeout: 30_000 });
  const result = await page.evaluate(async () => {
    const dev = window.__SNU_DEV__;
    if (!dev) throw new Error('Development diagnostics were not installed.');
    return { stats: dev.stats, bench: await dev.bench(30) };
  });
  expect(result.stats.buildings).toBeGreaterThanOrEqual(51);
  expect(result.stats.chunkSizeMetres).toBe(225);
  expect(result.bench.glError).toBe(0);
  expect(result.bench.calls).toBeLessThan(150);
  expect(errors).toEqual([]);
  await page.screenshot({ path: 'research/screenshots/base-world-playwright.png', fullPage: true });
  console.log(`BASE_WORLD_METRICS ${JSON.stringify(result)}`);
});
