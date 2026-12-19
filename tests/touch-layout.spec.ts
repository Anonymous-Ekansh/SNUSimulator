import { expect, test } from '@playwright/test';

test('touch layouts, gestures, swing, flight and seating', async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 320, height: 568 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/');
  await page.waitForSelector('#loading.hidden');
  await page.evaluate(() => document.fonts.ready);
  const fit = async (selectors: string) => {
    const issues = await page.evaluate((selectors) => {
      const nodes = Array.from(document.querySelectorAll<HTMLElement>(selectors)).filter(
        (n) => n.offsetWidth,
      );
      return nodes.flatMap((n, i) => {
        const a = n.getBoundingClientRect(),
          id = n.id || n.className;
        const issues = [];
        if (
          a.left < -0.5 ||
          a.right > innerWidth + 0.5 ||
          a.top < -0.5 ||
          a.bottom > innerHeight + 0.5 ||
          n.scrollWidth > n.clientWidth + 2
        )
          issues.push([id, a.toJSON(), n.scrollWidth]);
        for (const other of nodes.slice(i + 1)) {
          if (n.contains(other)) continue;
          const b = other.getBoundingClientRect();
          if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top)
            issues.push([id, other.id || other.className]);
        }
        return issues;
      });
    }, selectors);
    expect.soft(issues, selectors).toEqual([]);
  };
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [568, 320],
    [667, 375],
    [1024, 768],
    [844, 390],
    [768, 1024],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.__SNU_DEV__!.returnToTitle());
    await fit('.title-corners,.title-menu,.title-bottom');
    if (width === 320)
      for (const sheet of [
        'walks',
        'character',
        'settings',
        'multiplayer',
        'controls',
        'starts',
        'fieldguide',
        'stats',
        'credits',
      ] as const) {
        await page.evaluate((name) => window.__SNU_DEV__!.openSheet(name), sheet);
        await fit('.sheet');
        await page.locator('.sheet:visible [data-close-sheet]').first().tap();
      }
    await page.evaluate(() => window.__SNU_DEV__!.startExplore('library-forecourt'));
    await expect(page.locator('.gameplay-tip')).toBeVisible();
    await expect(page.locator('.tip-touch')).toBeVisible();
    await expect(page.locator('.tip-touch')).toContainText('on-screen buttons');
    await fit('.hud-btn,.touch-btn,.minimap-canvas-btn,.joystick,.place-banner,.gameplay-tip');
    await page.tap('#hud-map');
    await page.waitForTimeout(100);
    await fit('.map-shell,.map-head,.map-side,#fullmap');
    await page.tap('#map-close');
    await page.tap('#hud-pause');
    await fit('.pause-card');
    await page.tap('#btn-resume');
  }
  await page.setViewportSize({ width: 844, height: 390 });
  await page.tap('#touch-web');
  await expect(page.locator('#touch-swing')).toHaveText('Hold Web');
  const web = (await page.locator('#touch-swing').boundingBox())!;
  await page.mouse.move(web.x + 12, web.y + 12);
  await page.mouse.down();
  await expect(page.locator('#touch-swing')).toHaveAttribute('aria-pressed','true');
  await page.mouse.up();
  await expect(page.locator('#touch-swing')).toHaveAttribute('aria-pressed','false');
  await page.tap('#touch-fly');
  await expect(page.locator('#touch-fly')).toHaveText('Land');
  await fit('.hud-btn,.touch-btn,.minimap-canvas-btn,.joystick,.place-banner');
  await page.screenshot({ path: 'research/screenshots/touch-flight.jpg' });
  const up = await page.locator('#touch-jump').boundingBox();
  await page.mouse.move(up!.x + 12, up!.y + 12);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  expect(await page.evaluate(() => window.__SNU_DEV__!.playerState()!.y)).toBeGreaterThan(5);
  await page.tap('#touch-fly');
  await expect(page.locator('#touch-fly')).toHaveText('Fly');
  await page.setViewportSize({ width: 320, height: 568 });
  await page.evaluate(() => {
    const d = window.__SNU_DEV__!;
    const s = d.environment.seats.find((s) => s.height === 0.563)!;
    d.player!.teleport(s.x + Math.sin(s.yaw), s.z + Math.cos(s.yaw), s.yaw);
  });
  await expect(page.locator('#interact-label')).toHaveText('Sit down');
  await fit('.touch-btn,.joystick,.minimap-canvas-btn,#interact-prompt');
  await page.tap('#interact-prompt');
  await expect(page.locator('#interact-label')).toHaveText('Stand up');
  expect(errors).toEqual([]);
  await page.close();
});

test('two thumbs strafe both ways and look independently', async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  await page.goto('/');
  await page.waitForSelector('#loading.hidden');
  await page.tap('#btn-explore');
  const state = () => page.evaluate(() => window.__SNU_DEV__!.playerState()!);
  const session = await page.context().newCDPSession(page);
  const send = (
    type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel',
    ...touchPoints: { x: number; y: number; id: number }[]
  ) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
  for (const [width, height] of [
    [390, 844],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(150);
    for (const sign of [-1, 1]) {
      await page.evaluate(() => window.__SNU_DEV__!.startExplore('library-forecourt'));
      const before = await state();
      const bounds = (await page.locator('#joystick').boundingBox())!;
      const stick = { x: bounds.x + 45, y: bounds.y + 45, id: 1 };
      await send('touchStart', stick);
      stick.x += sign * 38;
      await send('touchMove', stick);
      await page.waitForTimeout(480);
      const after = await state();
      const dx = after.x - before.x,
        dz = after.z - before.z;
      const lateral = dx * Math.cos(before.camYaw) - dz * Math.sin(before.camYaw);
      const forward = -dx * Math.sin(before.camYaw) - dz * Math.cos(before.camYaw);
      expect(lateral * sign).toBeGreaterThan(0.55);
      expect(Math.abs(forward)).toBeLessThan(0.08);
      // A second thumb can toggle Run without releasing movement.
      const run = (await page.locator('#touch-sprint').boundingBox())!;
      await send('touchStart', stick, { x: run.x + 20, y: run.y + 20, id: 2 });
      await expect(page.locator('#touch-sprint')).toHaveAttribute('aria-pressed', 'true');
      await send('touchEnd', { x: run.x + 20, y: run.y + 20, id: 2 });
      const look = { x: width * 0.72, y: height * 0.42, id: 2 };
      await send('touchStart', stick, look);
      look.x += 46;
      await send('touchMove', stick, look);
      await page.waitForTimeout(160);
      const turned = await state();
      expect(Math.abs(turned.camYaw - before.camYaw)).toBeGreaterThan(0.05);
      expect(turned.speed).toBeGreaterThan(1);
      await send('touchCancel');
      await page.tap('#touch-sprint');
      await page.waitForTimeout(330);
      expect((await state()).speed).toBeLessThan(0.05);
    }
  }
  await page.close();
});

test('mobile canopy at ground level and in flight', async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 3,
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/');
  await page.waitForSelector('#loading.hidden');
  const stats = await page.evaluate(async () => {
    const d = window.__SNU_DEV__!;
    d.setQuality('medium');
    d.setTimeOfDay(15.5);
    d.startExplore('library-forecourt');
    await d.bench(10);
    return d.bench(45);
  });
  console.log('Mobile medium', stats);
  expect(stats.glError).toBe(0);
  await page.evaluate(() => window.__SNU_DEV__!.setView([57, 2.2, -46], [40, 1.8, -35], 64));
  await page.screenshot({ path: 'research/screenshots/canopy-ground.jpg' });
  await page.evaluate(() => window.__SNU_DEV__!.setView([72, 24, -78], [47, 2, -37], 54));
  await page.screenshot({ path: 'research/screenshots/canopy-aerial.jpg' });
  expect(errors).toEqual([]);
  await page.close();
});
