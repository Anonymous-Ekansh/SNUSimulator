import { test, expect } from '@playwright/test';

test('representative interiors, room travel and floor plan', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' || /WebGL.*(INVALID|ERROR)/i.test(m.text())) errors.push(m.text());
  });
  await page.goto('/');
  await page.waitForSelector('#loading.hidden');
  await page.evaluate(() => {
    const d = window.__SNU_DEV__!;
    d.setQuality('high');
    d.setTimeOfDay(12);
    d.startExplore('library-forecourt');
    d.player!.setFirstPerson(true);
  });
  for (const [id, code] of [
    ['block-g', 'G100'],
    ['block-d', 'D001'],
    ['research-block', 'R001'],
    ['central-library', 'library-open'],
    ['hostel-', '002'],
    ['dining-hall-1', 'hall'],
  ]) {
    const result = await page.evaluate(
      async ({ id, code }) => {
        const d = window.__SNU_DEV__!;
        const building = d.interiorBuildings().find((b: { id: string }) => b.id.startsWith(id));
        if (!building || !d.enterInterior(building.id)) throw Error(id);
        const p = d.player!;
        if (code === 'library-open') {
          if (!d.travelToFloor(1) || d.interiorState()?.current?.rooms.length !== 0) throw Error(code);
        } else if (code !== 'hall') {
          const target = d.travelToRoom(code);
          const info = d.interiorState()?.current;
          if (!target || !info || info.level !== target.level) throw Error('Floor ' + code);
          const room = info.rooms.find((r: { code: string }) => r.code === code);
          if (!room) throw Error('Room ' + code);
          const z = room.doorLocal.z;
          const a = info.angle + (z > 0 ? Math.PI : 0);
          if (Math.hypot(p.x - room.doorX, p.z - room.doorZ) > 2.1) throw Error('Door ' + code);
          const radius = Math.abs(room.localRect.z1 - room.localRect.z0) / 2 - 1.18;
          p.teleport(room.x + Math.sin(a) * radius, room.z + Math.cos(a) * radius, a);
          p.camPitch = 0.08;
        }
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        await new Promise((resolve) => setTimeout(resolve, 125));
        return { code, ...(await d.bench(code === 'G100' ? 20 : 3)) };
      },
      { id, code },
    );
    console.log(result);
    expect(result.glError).toBe(0);
    await page.screenshot({ path: 'research/screenshots/indoor-' + code + '.jpg', quality: 84 });
    if (code === 'G100') {
      await page.evaluate(() => window.__SNU_DEV__!.openMap());
      await page.locator('#fullmap').waitFor();
      await page.screenshot({ path: 'research/screenshots/indoor-plan.jpg', quality: 84 });
      await page.evaluate(() => window.__SNU_DEV__!.closeMap());
    }
    await page.evaluate(() => window.__SNU_DEV__!.exitInterior());
  }
  expect(errors).toEqual([]);
});
