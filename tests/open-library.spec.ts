import { test, expect } from '@playwright/test';

test('open library floors and temporary wall camera', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' || /WebGL.*(INVALID|ERROR)/i.test(m.text())) errors.push(m.text());
  });
  await page.goto('/');
  await page.waitForSelector('#loading.hidden');
  await page.evaluate(() => {
    const d = window.__SNU_DEV__!;
    d.setQuality('high');
    d.startExplore('library-forecourt');
    d.player!.setFirstPerson(false);
    if (!d.enterInterior('central-library')) throw Error('Entry');
  });
  await page.waitForTimeout(800);
  for (const level of [0, 1]) {
    const view = await page.evaluate(async level => {
      const d = window.__SNU_DEV__!;
      if (level && !d.travelToFloor(level)) throw Error('Floor');
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      const info = d.interiorState()!.current!;
      return { level: info.level, floors: info.floors.length, rooms: info.rooms.length,
        ...await d.bench(15) };
    }, level);
    console.log(view);
    expect(view).toMatchObject({ level, floors: 2, rooms: 0, glError: 0 });
    await page.screenshot({path: 'research/screenshots/open-library-' + level + '.jpg', quality: 86});
  }
  const close = await page.evaluate(() => {
    const d = window.__SNU_DEV__!;
    if (d.travelToFloor(2) || d.travelToRoom('L104')) throw Error('Removed destination');
    const p = d.player!;
    const { origin, angle, plan } = d.interiorState()!.current!;
    const x = plan.walk[0].x0 + .65;
    p.teleport(origin.x + x * Math.cos(angle), origin.z - x * Math.sin(angle), angle - Math.PI / 2);
    return [p.firstPerson, p.character.human.visible, p.getState().cameraDistance];
  });
  expect(close).toEqual([false, false, 0]);
  await page.screenshot({path:'research/screenshots/indoor-wall-camera.jpg',quality:86});
  await page.keyboard.down('w');
  await page.waitForFunction(() => {
    const p = window.__SNU_DEV__!.player!;
    return p.character.human.visible && p.getState().cameraDistance > 1.3;
  }, null, {timeout: 4000});
  await page.keyboard.up('w');
  expect(errors).toEqual([]);
});
