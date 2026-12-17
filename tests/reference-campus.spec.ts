import { test, expect } from '@playwright/test';

const views: [string, [number, number, number], [number, number, number], number][] = [
  ['vista', [-5, 2, -92], [-11.2, 1.6, -94.5], 51],
  ['vista-lawn', [-17.4, 1.7, -97], [-11.2, 1.6, -94.5], 51],
  ['vista-axis', [-15, 28, -58], [28, 0, -177], 46],
  ['dh1', [-45, 2, 123], [-62.5, 4, 131], 48],
  ['dh2', [-356, 2, 64], [-375, 4, 55], 51],
  ['dh3', [-415, 2, 202], [-435, 4, 194], 47],
  ['isc', [-291, 4, 299], [-323, 6, 378], 46],
  ['isc-dusk', [-301, 3, 324], [-323, 6, 378], 60],
  ['chess', [-214, 3.2, 110], [-218, 1, 120], 65],
  ['g-front', [29, 6, -221], [-13, 10, -311], 50],
  ['g-rear', [-51, 8, -467], [17, 10, -385], 51],
  ['g-court', [-1, 2, -304], [10, 8, -326], 68],
];

test.use({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
test('photo reference views and fixed High benchmark', async ({ page }) => {
  test.setTimeout(150000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' || /WebGL.*(ERROR|INVALID)/i.test(m.text())) errors.push(m.text());
  });
  await page.goto('/?dev=1');
  await page.waitForSelector('#loading.hidden', { timeout: 60000 });
  await page.evaluate(() => {
    document
      .querySelectorAll<HTMLElement>('.dev-panel,.env-panel')
      .forEach((el) => (el.style.display = 'none'));
    const dev = window.__SNU_DEV__!;
    dev.setQuality('high');
    dev.setTimeOfDay(15.5);
  });
  for (const [name, position, target, fov] of views) {
    await page.evaluate((hour) => window.__SNU_DEV__!.setTimeOfDay(hour), name === 'isc-dusk' ? 17.95 : 15.5);
    await page.evaluate(([position, target, fov]) => window.__SNU_DEV__!.setView(position, target, fov), [
      position,
      target,
      fov,
    ] as const);
    await page.waitForTimeout(220);
    await page.screenshot({ path: 'test-results/reference/' + name + '.png', scale: 'css' });
  }
  const result = await page.evaluate(async () => {
    const dev = window.__SNU_DEV__!;
    dev.setView([-4, 1.7, -62], [0, 1.7, 0], 65);
    return dev.bench(40);
  });
  console.log(result);
  expect(result.glError).toBe(0);
  expect(errors).toEqual([]);
});
