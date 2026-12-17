import { expect, test } from '@playwright/test';

test('pergola seating, solid props and D Block approach', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/?dev=1');
  await page.waitForSelector('#loading.hidden');
  const check = await page.evaluate(() => {
    const dev = window.__SNU_DEV__!;
    dev.startExplore('central-vista');
    const seats = dev.environment.seats.filter((s) => s.height === 0.563);
    const seat = seats[0];
    const x = seat.x + Math.sin(seat.yaw),
      z = seat.z + Math.cos(seat.yaw);
    dev.player!.teleport(x, z, seat.yaw);
    const collision = dev.collisionWorld!;
    const wall = collision.moveCircle(0, -35, 0, 70, 0.36);
    const blocked = seats.every((s) => collision.blockReason(s.x, s.z, 0.36) === 'obstacle');
    const clear = seats.every((s) => collision.isFree(s.x + Math.sin(s.yaw), s.z + Math.cos(s.yaw), 0.36));
    return { x, z, count: seats.length, blocked, clear, wall, entrance: dev.libraryEntrance };
  });
  expect(check.count).toBe(12);
  expect(check.blocked).toBe(true);
  expect(check.clear).toBe(true);
  expect(check.wall.z).toBeLessThan(-22);
  expect(check.entrance!.x).toBeGreaterThan(30);
  await expect(page.locator('#interact-label')).toHaveText('Sit down');
  await page.keyboard.press('e');
  await expect(page.locator('#interact-label')).toHaveText('Stand up');
  await page.waitForTimeout(450);
  await page.screenshot({ path: 'research/screenshots/pergola-seating.jpg' });
  await page.locator('#interact-prompt').click();
  await expect(page.locator('#interact-label')).toHaveText('Sit down');
  const back = await page.evaluate(() => window.__SNU_DEV__!.playerState()!);
  expect(back.seated).toBe(false);
  expect(back.x).toBeCloseTo(check.x);
  expect(back.z).toBeCloseTo(check.z);
  await page.keyboard.press('e');
  await expect(page.locator('#interact-label')).toHaveText('Stand up');
  await page.keyboard.down('w');
  await page.waitForFunction(() => !window.__SNU_DEV__!.playerState()!.seated);
  await page.keyboard.up('w');
  await page.addStyleTag({ content: '.dev-panel,.env-panel { display: none !important; }' });
  await page.evaluate(() => {
    const d = window.__SNU_DEV__!;
    d.setView([56, 5, -45], [36, 5, -12], 50);
  });
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'research/screenshots/library-d-block.jpg' });
  await page.evaluate(() => window.__SNU_DEV__!.setView([28, 35, -207], [-7, 4, -303], 52));
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'research/screenshots/g-turf.jpg' });
  expect(await page.evaluate(async () => (await window.__SNU_DEV__!.bench(12)).glError)).toBe(0);
  expect(errors).toEqual([]);
});
