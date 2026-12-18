import { expect, test } from '@playwright/test';
import type { Mesh } from 'three';

test.use({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
test('DH1 amphitheatre travel, stair access and seating', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/?dev=1&place=Amphitheatre');
  await page.waitForSelector('#loading.hidden');
  await page.addStyleTag({ content: '.dev-panel,.env-panel {display:none !important;}' });
  const result = await page.evaluate(() => {
    const d = window.__SNU_DEV__!;
    d.setQuality('high');
    d.startExplore();
    d.setTimeOfDay(15.5);
    const plan = d.environment.amphitheatre!;
    const [x, z] = plan.centre;
    const p = d.playerState()!,
      c = d.collisionWorld!;
    const end = c.moveCircle(p.x, p.z, x - p.x, z - p.z, 0.36);
    const steps = Array.from({ length: 14 }, (_, i) => {
      const [sx, sz] = plan.point(0, plan.first + ((i + 0.5) * plan.tread) / 2);
      return c.groundHeight(sx, sz, 0);
    });
    const entries = plan.sectors.slice(1).map(([from], i) => {
      const angle = (from + plan.sectors[i][1]) / 2;
      const [a, b] = plan.point(angle, plan.outer + 0.5);
      const [u, v] = plan.point(angle, plan.first - 0.5);
      const walk = c.moveCircle(a, b, u - a, v - b, 0.36);
      return Math.hypot(walk.x - u, walk.z - v);
    });
    const mesh = d.scene.getObjectByName('dh1-amphitheatre') as Mesh;
    return {
      entries,
      radius: plan.outer,
      offset: Math.hypot(p.x - plan.approach.x, p.z - plan.approach.z),
      miss: Math.hypot(end.x - x, end.z - z),
      steps,
      stage: c.groundHeight(x, z, 0),
      triangles: mesh.geometry.attributes.position.count / 3,
    };
  });
  console.log(result);
  expect(result.entries).toHaveLength(2);
  expect(Math.max(...result.entries)).toBeLessThan(0.1);
  expect(result.radius).toBeGreaterThan(18);
  expect(result.offset).toBeLessThan(0.1);
  expect(result.miss).toBeLessThan(0.1);
  expect(result.stage).toBeGreaterThan(0.3);
  expect(result.steps.every((y, i) => !i || y > result.steps[i - 1])).toBe(true);
  expect(result.triangles).toBeLessThan(20000);
  await page.evaluate(() => {
    const d = window.__SNU_DEV__!,
      plan = d.environment.amphitheatre!;
    const [x, z] = plan.point(-0.65, plan.first + 3 * plan.tread + 0.18);
    const seat = d.environment.seats.find((s) => Math.hypot(s.x - x, s.z - z) < 0.8)!;
    d.player!.teleport(
      seat.x + Math.sin(seat.yaw) * 0.7,
      seat.z + Math.cos(seat.yaw) * 0.7,
      seat.yaw + Math.PI,
    );
  });
  await expect(page.locator('#interact-label')).toHaveText('Sit down');
  await page.keyboard.press('e');
  await expect(page.locator('#interact-label')).toHaveText('Stand up');
  await page.waitForTimeout(550);
  await page.screenshot({ path: 'research/screenshots/amphitheatre-seat.jpg' });
  await page.keyboard.press('e');
  await expect(page.locator('#interact-label')).toHaveText('Sit down');
  const metrics = await page.evaluate(async () => {
    const d = window.__SNU_DEV__!;
    const [x, z] = d.environment.amphitheatre!.centre;
    const r = d.environment.amphitheatre!.outer;
    d.setView([x - r, 2.1 * r, z + r], [x, 1, z], 52);
    await d.bench(10);
    return d.bench(30);
  });
  await page.screenshot({ path: 'research/screenshots/amphitheatre.jpg' });
  await page.evaluate(() => {
    const d = window.__SNU_DEV__!;
    const [x, z] = d.environment.amphitheatre!.centre;
    d.setView([x + 3, 4.8, z + 12], [x - 1, 1.9, z - 1], 40);
  });
  await page.screenshot({ path: 'research/screenshots/amphitheatre-front.jpg' });
  const spawn = await page.evaluate(async () => {
    const d = window.__SNU_DEV__!;
    d.startExplore('library-forecourt');
    await d.bench(10);
    return d.bench(60);
  });
  console.log({ metrics, spawn });
  expect(metrics.glError).toBe(0);
  expect(spawn.glError).toBe(0);
  expect(errors).toEqual([]);
});
