import { test } from '@playwright/test';

interface View {
  name: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

const VIEWS: View[] = [
  // Central Library: matches the elevated three-quarter reference photograph from the forecourt side.
  { name: 'library-photo-match', position: [-82, 19, -96], target: [-5, 6, 1], fov: 44 },
  { name: 'library-front', position: [-30, 2.0, -72], target: [-28, 7, -18], fov: 55 },
  // Hostel cluster 1 courtyard: eye-level view across the lawn toward the enclosing wings.
  { name: 'hostel-courtyard-a', position: [-110, 1.8, 60], target: [-178, 10, 64], fov: 66 },
  { name: 'hostel-facade', position: [-92, 1.7, -8], target: [-131, 9, 24], fov: 60 },
  { name: 'academic-d-front', position: [63, 2, -49], target: [87, 9, -49], fov: 51 },
  { name: 'academic-court', position: [70, 2, -104], target: [123, 8, -80], fov: 65 },
  // Research Annexe (R Block): photo-estimated cream block with central teal curtain wall.
  { name: 'research-block-front', position: [428, 8.5, -140], target: [422, 9, -262], fov: 50 },
  // Other archetypes.
  { name: 'academic-core', position: [70, 26, 30], target: [215, 8, -120], fov: 46 },
  { name: 'isc', position: [-260, 14, 330], target: [-336, 7, 410], fov: 52 },
  { name: 'dining-hostel2', position: [-200, 16, 150], target: [-118, 6, 226], fov: 52 },
];

test('captures landmark reference views and metrics', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?dev=1');
  await page.waitForSelector('#loading.hidden', { timeout: 40_000 });
  const metrics = await page.evaluate(async () => {
    const dev = window.__SNU_DEV__!;
    const info = await dev.bench(40);
    return { stats: dev.stats, bench: info };
  });
  console.log(`LANDMARK_METRICS ${JSON.stringify(metrics)}`);
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('.dev-panel')?.style.setProperty('display', 'none');
    document.querySelector<HTMLElement>('.env-panel')?.style.setProperty('display', 'none');
    window.__SNU_DEV__!.setTimeOfDay(15.5);
  });
  for (const view of VIEWS) {
    await page.evaluate((v) => {
      window.__SNU_DEV__!.setView(v.position, v.target, v.fov);
    }, view);
    await page.waitForTimeout(150);
    await page.screenshot({ path: `research/screenshots/${view.name}.png` });
  }
  if (errors.length > 0) console.log(`CONSOLE_ERRORS ${JSON.stringify(errors)}`);
});
