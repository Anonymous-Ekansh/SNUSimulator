import { test, expect } from '@playwright/test';

test.use({ deviceScaleFactor: 2 });

test('campus materials, avatar and indoor lighting', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' || /WebGL.*(INVALID|ERROR)/i.test(m.text())) errors.push(m.text());
  });
  await page.goto('/');
  await page.waitForSelector('#loading.hidden');
  const spawn = await page.evaluate(async () => {
    const d = window.__SNU_DEV__!;
    d.setQuality('high');
    await d.bench(8);
    const canvas = document.querySelector('canvas')!;
    return { size: [canvas.width,canvas.height], ...(await d.bench(30)) };
  });
  console.log('spawn', spawn);
  expect(spawn.glError).toBe(0);
  for (const view of [
    { name: 'library', pos: [-82, 19, -96], target: [-5, 6, 1], hour: 15.5, fov: 44 },
    { name: 'vista', pos: [-16, 2.4, -58], target: [22, 7, -190], hour: 16.8, fov: 62 },
    { name: 'lake', pos: [282, 2.2, -36], target: [330, 0.8, -8], hour: 15.5, fov: 62 },
    { name: 'night', pos: [57, 2.2, -46], target: [40, 1.8, -35], hour: 20, fov: 64 },
  ]) {
    const stats = await page.evaluate(async (v) => {
      const d = window.__SNU_DEV__!;
      d.setQuality('high');
      d.setTimeOfDay(v.hour);
      d.setView(v.pos as [number, number, number], v.target as [number, number, number], v.fov);
      await d.bench(8);
      return d.bench(v.name === 'library' ? 30 : 4);
    }, view);
    console.log(view.name, stats);
    expect(errors).toEqual([]);
    expect(stats.glError).toBe(0);
    await page.screenshot({ scale: 'css', path: 'research/screenshots/design-' + view.name + '.jpg', quality: 86 });
  }
  await page.evaluate(() => {
    const d = window.__SNU_DEV__!;
    d.setQuality('high');
    d.setTimeOfDay(12);
    d.startExplore('library-forecourt');
  });
  await page.keyboard.press('c');
  await page.waitForTimeout(900);
  await page.screenshot({ scale: 'css', path: 'research/screenshots/design-avatar.jpg', quality: 86 });
  await page.keyboard.press('c');
  await page.evaluate(() => {
    window.__SNU_DEV__!.player!.setFirstPerson(true);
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
        const tip = document.querySelector('.gameplay-tip')!.getBoundingClientRect();
        const indoor = document.querySelector('#indoor-bar')!.getBoundingClientRect();
        return {
          code,
          hudClearance: indoor.top - tip.bottom,
          ...(await d.bench(code === 'G100' ? 20 : 3)),
        };
      },
      { id, code },
    );
    console.log(result);
    expect(result.glError).toBe(0);
    expect(result.hudClearance).toBeGreaterThanOrEqual(0);
    await page.screenshot({ scale: 'css', path: 'research/screenshots/design-' + code + '.jpg', quality: 84 });
    await page.evaluate(() => window.__SNU_DEV__!.exitInterior());
  }
  expect(errors).toEqual([]);
});
