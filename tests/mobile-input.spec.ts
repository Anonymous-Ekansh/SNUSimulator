import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
test('mobile interruptions, crossing thumbs, map pinch, pan and travel', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text());
  });
  await page.goto('/');
  await page.waitForSelector('#loading.hidden');
  await page.tap('#btn-explore');
  const state = () => page.evaluate(() => window.__SNU_DEV__!.playerState()!);
  const cdp = await page.context().newCDPSession(page);
  const send = (
    type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel',
    ...touchPoints: { x: number; y: number; id: number }[]
  ) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const left = { id: 1, x: 4, y: 220 },
    right = { id: 2, x: 330, y: 420 };
  await send('touchStart', left, right);
  const start = await state();
  left.x = 245;
  right.x = 148;
  await send('touchMove', left, right);
  await expect.poll(async () => Math.abs((await state()).camYaw - start.camYaw)).toBeGreaterThan(0.15);
  await expect.poll(async () => (await state()).speed).toBeGreaterThan(1);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.locator('#joystick')).not.toHaveClass(/active/);
  await expect.poll(async () => (await state()).speed).toBeLessThan(0.05);
  const stopped = await state();
  left.x = 300;
  right.x = 180;
  await send('touchMove', left, right);
  await send('touchCancel');
  expect((await state()).camYaw).toBeCloseTo(stopped.camYaw);
  await page.tap('#touch-walk');
  await page.evaluate(() => window.__SNU_DEV__!.startExplore('library-forecourt'));
  await page.tap('#touch-web');
  const web = (await page.locator('#touch-swing').boundingBox())!;
  const hand = { id: 1, x: web.x + 15, y: web.y + 20 };
  await send('touchStart', hand);
  await expect(page.locator('#touch-swing')).toHaveAttribute('aria-pressed', 'true');
  await send('touchCancel');
  await expect(page.locator('#touch-swing')).toHaveAttribute('aria-pressed', 'false');
  await page.tap('#touch-walk');
  await page.tap('#motion-toggle');
  await page.tap('#hud-front');
  await expect(page.locator('#hud-front')).toHaveAttribute('aria-pressed', 'true');
  await page.tap('#motion-settings');
  await expect(page.locator('#pace')).toBeInViewport();
  await page.locator('.sheet:visible [data-close-sheet]').first().tap();
  await page.tap('#btn-resume');
  await page.tap('#hud-map');
  const map = page.locator('#fullmap');
  await expect(map).toBeVisible();
  await page.waitForFunction(() => document.getElementById('fullmap')!.clientWidth > 100);
  const initial = (await map.boundingBox())!;
  const cx = initial.x + initial.width / 2,
    cy = initial.y + initial.height / 2;
  const a = { id: 1, x: cx - 24, y: cy },
    b = { id: 2, x: cx + 24, y: cy };
  await send('touchStart', a, b);
  a.x -= 32;
  b.x += 32;
  await send('touchMove', a, b);
  await send('touchEnd');
  const zoomed = (await map.boundingBox())!;
  expect(zoomed.width).toBeGreaterThan(initial.width * 1.8);
  await send('touchStart', { id: 1, x: cx, y: cy });
  await send('touchMove', { id: 1, x: cx + 33, y: cy + 12 });
  await send('touchEnd');
  await expect(map).toBeVisible();
  expect((await map.boundingBox())!.x - zoomed.x).toBeGreaterThan(20);
  await page.screenshot({ path: 'research/screenshots/mobile-pinch.jpg', quality: 88 });
  await page.tap('[data-zoom="0"]');
  const point = await page.evaluate(() => {
    const m = window.__SNU_DEV__!.map!;
    const p = m.places.find((p) => p.name === 'Central Library')!;
    const r = document.getElementById('fullmap')!.getBoundingClientRect();
    return {
      x: r.left + ((p.x - m.minX) * r.width) / m.spanX,
      y: r.top + ((p.z - m.minZ) * r.height) / m.spanZ,
    };
  });
  await page.touchscreen.tap(point.x, point.y);
  await expect(map).toBeHidden();
  expect(await page.evaluate(() => window.__SNU_DEV__!.mode)).toBe('explore');
  expect(
    await page.evaluate(() => {
      const d = window.__SNU_DEV__!,
        player = d.playerState()!,
        door = d.libraryEntrance!;
      return (
        Math.hypot(player.x - door.x, player.z - door.z) < 10 &&
        d.collisionWorld!.isFree(player.x, player.z, 0.36)
      );
    }),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test('mobile GPU bounds and WebGL restoration', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text());
  });
  await page.goto('/');
  await page.waitForSelector('#loading.hidden');
  await page.tap('#btn-explore');
  const gpu = await page.evaluate(async () => {
    const d = window.__SNU_DEV__!;
    d.setQuality('medium');
    const canvas = document.querySelector<HTMLCanvasElement>('#app canvas')!;
    const gl = canvas.getContext('webgl2')!;
    const light = d.scene.children.find(
      (c) => c.type === 'DirectionalLight' && c.castShadow,
    ) as import('three').DirectionalLight;
    const lamps = d.environment.props.group.getObjectByName(
      'environment-lamps',
    ) as import('three').InstancedMesh;
    const times: number[] = [];
    for (let i = 0; i < 61; i++)
      times.push(await new Promise<number>((resolve) => requestAnimationFrame(resolve)));
    return {
      shadow: light.shadow.mapSize.x,
      msaa: gl.getContextAttributes()?.antialias,
      ratio: canvas.width / innerWidth,
      lamps: lamps.count,
      total: d.environment.stats.lamps,
      fps: 60000 / (times[60] - times[0]),
      bench: await d.bench(45),
    };
  });
  console.log('Touch GPU', JSON.stringify(gpu));
  expect(gpu.shadow).toBeLessThanOrEqual(1024);
  expect(gpu.ratio).toBeLessThanOrEqual(1.5);
  expect(gpu.msaa).toBe(false);
  expect(gpu.lamps).toBeGreaterThan(0);
  expect(gpu.lamps).toBeLessThan(gpu.total);
  expect(gpu.bench.glError).toBe(0);
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const canvas = document.querySelector<HTMLCanvasElement>('#app canvas')!;
        const ext = canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context');
        if (!ext) return reject(Error('WebGL context loss simulation unavailable'));
        canvas.addEventListener('webglcontextlost', () => setTimeout(() => ext.restoreContext(), 150), {
          once: true,
        });
        canvas.addEventListener('webglcontextrestored', () => resolve(), { once: true });
        ext.loseContext();
      }),
  );
  await page.waitForSelector('#loading.hidden');
  await page.tap('#touch-sprint');
  await expect(page.locator('#touch-sprint')).toHaveAttribute('aria-pressed', 'true');
  expect((await page.evaluate(() => window.__SNU_DEV__!.bench(5))).glError).toBe(0);
  expect(errors).toEqual([]);
});
