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
    await fit('.hud-btn,.touch-btn,.minimap-canvas-btn,.joystick,.place-banner');
    await page.tap('#hud-map');
    await page.waitForTimeout(100);
    await fit('.map-shell,.map-head,.map-side,#fullmap');
    await page.tap('#map-close');
    await page.tap('#hud-pause');
    await fit('.pause-card');
    await page.tap('#btn-resume');
  }
  await page.setViewportSize({ width: 844, height: 390 });
  await page.tap('#touch-swing');
  await expect(page.locator('#touch-swing')).toHaveText('Release');
  await page.tap('#touch-swing');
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
