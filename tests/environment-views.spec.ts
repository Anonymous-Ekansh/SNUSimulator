import { test } from '@playwright/test';

interface View {
  name: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  hour: number;
  quality?: 'low' | 'medium' | 'high';
}

const LIBRARY_POS: [number, number, number] = [-82, 19, -96];
const LIBRARY_TARGET: [number, number, number] = [-5, 6, 1];

const VIEWS: View[] = [
  { name: 'env-library-day', position: LIBRARY_POS, target: LIBRARY_TARGET, fov: 44, hour: 15.5, quality: 'high' },
  { name: 'env-library-golden', position: LIBRARY_POS, target: LIBRARY_TARGET, fov: 44, hour: 16.9, quality: 'high' },
  { name: 'env-library-night', position: LIBRARY_POS, target: LIBRARY_TARGET, fov: 44, hour: 21.0, quality: 'high' },
  { name: 'env-hostel-courtyard', position: [-110, 1.8, 60], target: [-178, 10, 64], fov: 66, hour: 9.5, quality: 'high' },
  { name: 'env-hostel-facade', position: [-92, 1.7, -8], target: [-131, 9, 24], fov: 60, hour: 10.5, quality: 'high' },
  { name: 'env-central-vista', position: [-16, 2.4, -58], target: [22, 7, -190], fov: 62, hour: 11.0, quality: 'high' },
  { name: 'env-central-vista-golden', position: [-16, 2.4, -58], target: [22, 7, -190], fov: 62, hour: 16.9, quality: 'high' },
  { name: 'env-lake', position: [262, 13, -58], target: [350, 0, -12], fov: 58, hour: 15.5, quality: 'high' },
  { name: 'env-lake-shore', position: [282, 2.2, -36], target: [330, 0.8, -8], fov: 62, hour: 15.5, quality: 'high' },
  { name: 'env-courts', position: [-200, 24, 10], target: [-285, 1, 85], fov: 55, hour: 15.0, quality: 'high' },
  { name: 'env-sports', position: [-195, 16, 250], target: [-285, 2, 292], fov: 55, hour: 15.0, quality: 'high' },
  { name: 'env-aerial-day', position: [700, 980, 960], target: [20, 0, -80], fov: 42, hour: 15.0, quality: 'high' },
  { name: 'env-aerial-golden', position: [700, 980, 960], target: [20, 0, -80], fov: 42, hour: 16.9, quality: 'high' },
  { name: 'env-aerial-night', position: [700, 980, 960], target: [20, 0, -80], fov: 42, hour: 21.0, quality: 'high' },
  { name: 'env-quality-low', position: [-110, 1.8, 60], target: [-178, 10, 64], fov: 66, hour: 10.5, quality: 'low' },
  { name: 'env-quality-medium', position: [-110, 1.8, 60], target: [-178, 10, 64], fov: 66, hour: 10.5, quality: 'medium' },
  { name: 'env-quality-high', position: [-110, 1.8, 60], target: [-178, 10, 64], fov: 66, hour: 10.5, quality: 'high' },
];

test('captures environment views, time of day and quality metrics', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?dev=1');
  await page.waitForSelector('#loading.hidden', { timeout: 40_000 });

  // Time-of-day slider, quick buttons and quality buttons drive the live systems.
  await page.locator('#env-time').fill('21');
  const sliderHour = await page.evaluate(() => window.__SNU_DEV__!.lightingState()?.hour);
  const sliderNight = await page.evaluate(() => window.__SNU_DEV__!.lightingState()?.night);
  await page.locator('[data-hour="16.75"]').click();
  const goldenHour = await page.evaluate(() => ({
    hour: window.__SNU_DEV__!.lightingState()?.hour,
    label: document.querySelector('#env-time-out')?.textContent,
  }));
  await page.locator('[data-quality="low"]').click();
  const lowActive = await page.evaluate(() => ({
    quality: window.__SNU_DEV__!.getQuality(),
    trees: document.querySelectorAll('#environment-trees').length,
  }));
  await page.locator('[data-quality="high"]').click();
  console.log(`UI_CHECK ${JSON.stringify({ sliderHour, sliderNight, goldenHour, lowActive })}`);

  await page.evaluate(() => {
    for (const selector of ['.dev-panel', '.env-panel']) {
      document.querySelector<HTMLElement>(selector)?.style.setProperty('display', 'none');
    }
  });
  const metrics = await page.evaluate(async () => {
    const dev = window.__SNU_DEV__!;
    const bench = await dev.bench(40);
    return {
      stats: dev.stats,
      environment: { ...dev.environment.stats },
      lighting: dev.lightingState(),
      bench,
    };
  });
  console.log(`ENV_METRICS ${JSON.stringify(metrics)}`);

  for (const view of VIEWS) {
    await page.evaluate((v) => {
      const dev = window.__SNU_DEV__!;
      dev.setQuality(v.quality ?? 'high');
      dev.setTimeOfDay(v.hour);
      dev.setView(v.position, v.target, v.fov);
    }, view);
    await page.waitForTimeout(220);
    await page.screenshot({ path: `research/screenshots/${view.name}.png` });
  }

  const quality = await page.evaluate(async () => {
    const dev = window.__SNU_DEV__!;
    const out: Record<string, unknown> = {};
    for (const level of ['low', 'medium', 'high'] as const) {
      dev.setTimeOfDay(15.5);
      dev.setView([-82, 19, -96], [-5, 6, 1], 44);
      dev.setQuality(level);
      const bench = await dev.bench(40);
      out[level] = {
        quality: dev.getQuality(),
        bench,
        treesVisible: (() => {
          let total = 0;
          dev.environment.trees.group.traverse((o) => {
            const m = o as { isInstancedMesh?: boolean; count?: number; visible?: boolean };
            if (m.isInstancedMesh && m.visible) total += m.count ?? 0;
          });
          return total;
        })(),
        grassTufts: dev.environment.stats.grassTufts,
        shadowMap: dev.lightingState(),
      };
    }
    return out;
  });
  console.log(`QUALITY_METRICS ${JSON.stringify(quality)}`);
  if (errors.length > 0) console.log(`CONSOLE_ERRORS ${JSON.stringify(errors)}`);
});
