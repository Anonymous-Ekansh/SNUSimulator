import { expect, test } from '@playwright/test';
import { courts } from '../src/data/foodCourts';

test.use({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
test('walk-through academic cafés', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/?dev=1');
  await page.waitForSelector('#loading.hidden');
  await page.addStyleTag({ content: '.dev-panel,.env-panel{display:none!important}' });
  const spawn = await page.evaluate(async () => {
    const d = window.__SNU_DEV__!;
    d.setQuality('high');
    d.startExplore('library-forecourt');
    d.setTimeOfDay(15.5);
    await d.bench(10);
    return d.bench(60);
  });
  console.log({ spawn });
  expect(spawn.glError).toBe(0);
  await page.waitForFunction(() => !!window.__HUNT__);
  for (const [id, court] of courts) {
    await page.evaluate(
      (seed) => {
        window.__SNU_DEV__!.startExplore('library-forecourt');
        window.__HUNT__.start(seed);
        window.__HUNT__.dismiss();
      },
      court.name === 'AnB' ? 10 : 7,
    );
    await page.waitForTimeout(350);
    const result = await page.evaluate(
      ({ id, name }) => {
        const d = window.__SNU_DEV__!,
          c = d.collisionWorld!;
        const p = d.environment.index.buildings.find((b) => b.id === id)!.rings[0];
        const n = Math.ceil((p.length - 1) / 2);
        const dx = p[n][0] + p.at(-2)![0] - p[0][0] - p[n - 1][0],
          dz = p[n][1] + p.at(-2)![1] - p[0][1] - p[n - 1][1];
        const yaw = Math.atan2(dx, dz);
        const { x, z } = d.map!.places.find((a) => a.id === id)!;
        const point = (u: number, v: number) => [
          x + u * Math.cos(yaw) + v * Math.sin(yaw),
          z - u * Math.sin(yaw) + v * Math.cos(yaw),
        ];
        const [a, b] = point(0, 6),
          [e, f] = point(0, -6);
        const walk = c.moveCircle(a, b, e - a, f - b, 0.36);
        const mesh = d.scene.getObjectByName(name + '-cafes') as import('three').Mesh;
        const seats = d.environment.seats.filter((s) => Math.hypot(x - s.x, z - s.z) < 5);
        d.player!.teleport(x, z, yaw);
        return {
          x,
          z,
          yaw,
          clear: c.isFree(x, z, 0.36),
          miss: Math.hypot(e - walk.x, f - walk.z),
          seats: seats.length,
          triangles: mesh.geometry.attributes.position.count / 3,
          blocked: seats.every((s) => !c.isFree(s.x, s.z, 0.3)),
        };
      },
      { id, name: court.name },
    );
    console.log(court.name, result);
    await page.waitForFunction(() => window.__HUNT__.run.phase === 'arrived', null, { timeout: 4000 });
    const seated = await page.evaluate(async ({ x, z, yaw }) => {
      const d = window.__SNU_DEV__!;
      d.player!.teleport(
        x + 2.25 * Math.cos(yaw) + 1.45 * Math.sin(yaw),
        z - 2.25 * Math.sin(yaw) + 1.45 * Math.cos(yaw),
        yaw,
      );
      await new Promise((resolve) => setTimeout(resolve, 320));
      d.interact();
      const ok = d.player!.seated && !d.interiorState()?.inside;
      if (ok) d.interact();
      return ok;
    }, result);
    expect.soft(seated).toBe(true);
    for (const [label, side, dist] of [
      ['court', 0, 17],
      ['left', -1, 0],
      ['right', 1, 0],
    ] as const) {
      await page.evaluate(
        ({ x, z, yaw, side, dist }) => {
          const d = window.__SNU_DEV__!;
          const point = (u: number, v: number, h: number): [number, number, number] => [
            x + u * Math.cos(yaw) + v * Math.sin(yaw),
            h,
            z - u * Math.sin(yaw) + v * Math.cos(yaw),
          ];
          d.setView(point(0, dist, 1.7), point(side * 10, side ? -1 : 0, 1.6), 65);
        },
        { ...result, side, dist },
      );
      await page.waitForTimeout(260);
      await page.screenshot({
        path: 'research/screenshots/' + court.name + '-' + label + '.jpg',
        quality: 82,
      });
    }
    expect.soft(result.miss).toBeLessThan(0.1);
    expect.soft(result.clear).toBe(true);
    expect.soft(result.seats).toBeGreaterThanOrEqual(8);
    expect.soft(result.blocked).toBe(true);
    expect.soft(result.triangles).toBeLessThan(20000);
  }
  expect(errors).toEqual([]);
});
