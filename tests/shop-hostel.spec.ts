import { test, expect } from '@playwright/test';

test('retail identification and hostel arrival', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/');
  await page.waitForSelector('#loading.hidden');
  for (const id of ['auctus-supermarket', 'shopping-arcade']) {
    const sample = await page.evaluate(async (id) => {
      const d = window.__SNU_DEV__!;
      d.setQuality('high');
      d.setTimeOfDay(12);
      const { x, z, yaw } = d.interiorBuildings().find((b) => b.id === id)!.entrance;
      d.setView([x + Math.sin(yaw) * 10, 2.1, z + Math.cos(yaw) * 10], [x, 3.5, z], 55);
      await d.bench(5);
      return d.bench(12);
    }, id);
    await page.waitForTimeout(750);
    console.log(id, sample);
    expect(sample.glError).toBe(0);
    await page.screenshot({ path: 'research/screenshots/' + id + '.jpg' });
  }
  await page.evaluate(() => {
    const d = window.__SNU_DEV__!;
    d.startExplore('library-forecourt');
    d.enterInterior(d.interiorBuildings().find((b) => b.id.startsWith('hostel-'))!.id);
  });
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'research/screenshots/hostel-reception.jpg' });
  for (const level of [0, 1]) {
    const rooms = await page.evaluate((level) => {
      const d = window.__SNU_DEV__!;
      if (level) d.travelToFloor(level);
      return d.interiorState()!.current!.rooms.map((r) => r.name);
    }, level);
    expect(rooms.filter((n) => n === 'Study lounge')).toHaveLength(1);
    expect(rooms.filter((n) => n === 'Common room')).toHaveLength(1);
  }
  expect(errors).toEqual([]);
});
