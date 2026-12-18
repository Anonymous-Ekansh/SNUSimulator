import { test, expect } from '@playwright/test';
import type { InstancedMesh } from 'three';

test('landscape detail, dusk and quality changes', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/');
  await page.waitForSelector('#loading.hidden');
  const check = await page.evaluate(async () => {
    const d = window.__SNU_DEV__!;
    d.setQuality('high');
    d.setTimeOfDay(15.5);
    d.setView([57, 2.2, -46], [40, 1.8, -35], 64);
    await d.bench(5);
    const trees = d.environment.trees;
    const counts = () =>
      ['broadleaf', 'tall'].map((type) => {
        const trunk = trees.group.getObjectByName('trees-' + type + '-detail') as InstancedMesh;
        const crown = trees.group.getObjectByName('canopy-' + type) as InstancedMesh;
        return (
          trunk.count === crown.count &&
          trunk.castShadow &&
          trunk.receiveShadow &&
          crown.castShadow &&
          crown.receiveShadow
        );
      });
    const high = counts();
    const total = trees.trees.length;
    const highGrass = d.environment.stats.grassTufts;
    const metrics = await d.bench(30);
    d.setQuality('low');
    d.frame();
    const low = counts();
    const lowGrass = d.environment.stats.grassTufts;
    d.setQuality('high');
    d.frame();
    return { total, highGrass, metrics, high, low, lowGrass };
  });
  console.log('Planting', check);
  expect(check.metrics.glError).toBe(0);
  expect(check.high).toEqual([true, true]);
  expect(check.low).toEqual([true, true]);
  expect(check.highGrass).toBeGreaterThan(0);
  expect(check.lowGrass).toBe(0);
  for (const [name, hour] of [
    ['day', 15.5],
    ['dusk', 17.6],
  ] as const) {
    await page.evaluate((h) => window.__SNU_DEV__!.setTimeOfDay(h), hour);
    await page.screenshot({ path: 'research/screenshots/planting-' + name + '.jpg', quality: 90 });
  }
  await page.evaluate(() => {
    const d = window.__SNU_DEV__!;
    d.setTimeOfDay(11);
    d.setView([-16, 2.4, -58], [22, 2, -190], 62);
  });
  await page.screenshot({ path: 'research/screenshots/planting-vista.jpg', quality: 90 });
  await page.evaluate(() => window.__SNU_DEV__!.setView([282, 2.2, -36], [330, 0.8, -8], 62));
  await page.screenshot({ path: 'research/screenshots/planting-shore.jpg', quality: 90 });
  expect(errors).toEqual([]);
});
