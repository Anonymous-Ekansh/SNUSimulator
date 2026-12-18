import { test, expect } from '@playwright/test';

test('clear approaches, walk-in and map entry', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' || /WebGL.*(INVALID|ERROR)/i.test(m.text())) errors.push(m.text());
  });
  await page.goto('/');
  await page.waitForSelector('#loading.hidden');
  const audit = await page.evaluate(() => {
    const d = window.__SNU_DEV__!;
    d.setQuality('high');
    d.setTimeOfDay(12);
    d.startExplore('library-forecourt');
    const world = d.collisionWorld!;
    const buildings = d.interiorBuildings();
    const failed: string[] = [];
    let approaches = 0;
    for (const b of buildings) {
      if (!b.approaches?.length) failed.push(b.id);
      for (const { x, z, yaw } of b.approaches ?? []) {
        approaches++;
        const dx = 3 * Math.sin(yaw),
          dz = 3 * Math.cos(yaw);
        const step = world.moveCircle(x + dx, z + dz, -dx, -dz, 0.36);
        if (step.hit || world.blockReasonStrict(x, z, 0.55)) failed.push(b.id);
      }
    }
    const { x, z, yaw } = buildings.find((b) => b.id === 'block-d')!.entrance;
    d.player!.teleport(x + 3 * Math.sin(yaw), z + 3 * Math.cos(yaw), yaw);
    return { buildings: buildings.length, approaches, failed };
  });
  console.log(audit);
  await expect(page.locator('#interact-label')).toHaveText('Enter D Block');
  await page.waitForTimeout(750); // Let the startup overlay fade before capture.
  await page.screenshot({ path: 'research/screenshots/entry-d.jpg', quality: 86 });
  const sample = await page.evaluate(() => window.__SNU_DEV__!.bench(12));
  console.log(sample);
  expect(sample.glError).toBe(0);
  await page.keyboard.down('w');
  await page.waitForFunction(() => window.__SNU_DEV__!.interiorState()?.inside, null, { timeout: 4000 });
  await page.keyboard.up('w');
  await expect(page.locator('#indoor-building')).toHaveText('D Block');
  await page.evaluate(() => {
    const d = window.__SNU_DEV__!;
    d.exitInterior();
    d.openMap();
    d.ui!.setDestination(d.map!.places.find((p) => p.name === 'Block A')!);
  });
  await page.locator('#visit').click();
  await expect(page.locator('#interact-label')).toHaveText('Enter A Block');
  await page.keyboard.press('e');
  await expect(page.locator('#indoor-building')).toHaveText('A Block');
  // A player blocked at a different part of the same facade can tap
  // the interaction prompt without crossing the wall or finding the gate.
  await page.evaluate(() => {
    const d = window.__SNU_DEV__!;
    d.exitInterior();
    const { x, z, yaw } = d.interiorBuildings().find((b) => b.id === 'block-d')!.entrance;
    const ox = Math.sin(yaw),
      oz = Math.cos(yaw);
    for (const side of [8, -8, 9, -9]) {
      const u = x + side * oz,
        v = z - side * ox;
      if (!d.collisionWorld!.isFree(u, v, 0.55)) continue;
      const move = d.collisionWorld!.moveCircle(u, v, -ox * 4, -oz * 4, 0.36);
      if (move.hit !== 'building') continue;
      d.player!.teleport(u, v, yaw);
      return;
    }
    throw Error('Missing wall collision');
  });
  await expect(page.locator('#interact-label')).toHaveText('Enter D Block');
  await page.locator('#interact-prompt').click();
  await expect(page.locator('#indoor-building')).toHaveText('D Block');
  expect(audit.failed).toEqual([]);
  expect(errors).toEqual([]);
});
