import { test, expect, type Page } from '@playwright/test';
import { HuntEngine, routeFor, rewards, dateKey } from '../src/hunt/engine';
import book from '../data/hunt/riddles.json' with { type: 'json' };
import { completion } from '../src/hunt/code';
import { verifyHuntCode } from '../tools/verify_hunt_code.mjs';
declare global {
  interface Window {
    __HUNT__: HuntEngine;
  }
}
test.use({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
test('seed, spacing, mix, stars, daily stamp and offline code', () => {
  expect(routeFor(41)).toEqual(routeFor(41));
  for (let seed = 0; seed < 200; seed++) {
    const r = routeFor(seed);
    expect(new Set(r.map((s) => s.place.mapId)).size).toBe(7);
    const first = r.slice(0, 6);
    expect(first.map((s) => s.place.theme)).toEqual(
      expect.arrayContaining(['stem', 'food', 'sports', 'curtain', 'hostel']),
    );
    expect(first.map((s) => s.clue.difficulty)).toEqual(['easy', 'easy', 'medium', 'medium', 'hard', 'hard']);
    for (const k of ['indoor', 'outdoor'])
      expect(first.filter((s) => s.place.kind === k).length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < 7; i++)
      expect(
        Math.hypot(r[i].place.x - r[i - 1].place.x, r[i].place.z - r[i - 1].place.z),
      ).toBeGreaterThanOrEqual(40);
  }
  const hints = new HuntEngine(41);
  hints.start(41);
  hints.hint();
  expect(hints.run.hints).toBe(0);
  for (const seconds of [60, 90, 120]) {
    hints.run.ready = 0;
    hints.hint();
    expect(hints.wait).toBe(seconds);
    hints.hint();
  }
  expect(hints.run.cost).toBe(3);
  for (const cost of [2, 1, 0]) {
    const e = new HuntEngine(41);
    e.start(41, dateKey());
    e.run.cost = cost;
    for (let i = 0; i < 6; i++) {
      e.arrive();
      e.pickup();
    }
    e.finish();
    expect(e.stars).toBe(3 - cost);
    expect(e.passport.days).toContain(dateKey());
    expect(e.passport.unlock.includes('gold')).toBe(cost === 0);
    expect(e.passport.unlock.includes('sweatband')).toBe(cost <= 1);
    expect(e.passport.unlock).toContain('first-cap');
    expect(completion(41, e.run.route, rewards.realWorld)).toBe('');
    const code = completion(41, e.run.route, { ...rewards.realWorld, enabled: true, prizeText: 'Test' });
    expect(verifyHuntCode(code)).toBe(true);
    expect(verifyHuntCode(code + 'A')).toBe(false);
  }
});
async function start(page: Page) {
  await page.goto('/?dev=1&hunt=41');
  await page.waitForSelector('#loading.hidden');
  await page.addStyleTag({ content: '.dev-panel,.env-panel{display:none!important}' });
  await page.evaluate(() => {
    const d = window.__SNU_DEV__!;
    d.setQuality('high');
    d.startExplore('library-forecourt');
    d.setTimeOfDay(15.5);
  });
  await page.waitForSelector('#hunt-hud');
}
const shot = (page: Page, name: string) =>
  page.screenshot({ path: 'research/screenshots/hunt-' + name + '.jpg', quality: 84 });
test('walk, collect, resume, enter auditorium, finish and share', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' || /WebGL.*ERROR/.test(m.text())) errors.push(m.text());
  });
  await start(page);
  const hud = page.locator('#hunt-hud');
  await expect(hud).toContainText('Your first clue');
  const spawn = await page.evaluate(async () => {
    const d = window.__SNU_DEV__!;
    await d.bench(10);
    return d.bench(60);
  });
  console.log({ spawn });
  expect(spawn.glError).toBe(0);
  const pos = () => page.evaluate(() => window.__SNU_DEV__!.playerState()!);
  const before = await pos();
  await page.keyboard.down('w');
  await page.waitForTimeout(460);
  await page.keyboard.up('w');
  const after = await pos();
  expect(Math.hypot(before.x - after.x, before.z - after.z)).toBeGreaterThan(0.1);
  await page.keyboard.press('l');
  await expect(hud.locator('[data-hunt=hint]')).toBeDisabled();
  await page.waitForTimeout(350);
  await shot(page, 'letter');
  await page.evaluate(() => (window.__HUNT__.run.ready = 0));
  await page.keyboard.press('h');
  await expect(hud.locator('.hunt-hint')).toHaveCount(1);
  expect(await page.evaluate(() => window.__HUNT__.stars)).toBe(2);
  await page.evaluate(() => {
    window.__HUNT__.start(41);
  });
  const available = await page.evaluate(() =>
    window.__SNU_DEV__!.interiorBuildings().map((b: any) => b.footprintId),
  );
  expect(
    book.places.filter((p) => p.kind === 'indoor' && !available.includes(p.mapId)).map((p) => p.id),
  ).toEqual([]);
  for (let i = 0; i < 6; i++) {
    const stop = await page.evaluate(() => {
      const d = window.__SNU_DEV__!,
        s = window.__HUNT__.current,
        p = s.place;
      if (d.interiorState()?.inside) d.exitInterior();
      if (s.timed) d.setTimeOfDay(12);
      if (p.kind === 'indoor') {
        const b = d.interiorBuildings().find((b: any) => b.footprintId === p.mapId);
        if (!b || !d.enterInterior(b.id)) throw Error(p.id);
      } else d.player!.teleport(p.x, p.z, 0);
      return s;
    });
    if (stop.place.roomCode) {
      await page.waitForTimeout(400);
      expect(await page.evaluate(() => window.__HUNT__.run.phase)).toBe('active');
      await page.evaluate(() => {
        const d = window.__SNU_DEV__!;
        d.travelToRoom('G100');
        const info = d.interiorState()!.current!;
        const room = info.rooms.find((r: any) => r.code === 'G100');
        const a = info.angle + (room.doorLocal.z > 0 ? Math.PI : 0),
          radius = Math.abs(room.localRect.z1 - room.localRect.z0) / 2 - 1.18;
        d.player!.teleport(room.x + Math.sin(a) * radius, room.z + Math.cos(a) * radius, a);
      });
    }
    if (stop.timed) await hud.locator('[data-hunt=skip]').click();
    await expect(hud.locator('.hunt-found')).toContainText(stop.clue.reveal, { timeout: 5000 });
    if (i === 0) {
      await page.waitForTimeout(350);
      await shot(page, 'found');
    }
    await page.keyboard.press('l');
    if (i === 0) {
      await start(page);
      expect(
        await page.evaluate(() => [
          window.__HUNT__.run.index,
          Object.keys(window.__HUNT__.passport.cards).length,
        ]),
      ).toEqual([1, 1]);
    }
  }
  await expect(hud).toContainText('Pathfinder');
  await page.waitForTimeout(1150);
  await shot(page, 'finish');
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (s: string) => (document.title = s) },
    }),
  );
  await hud.locator('[data-hunt=share]').click();
  expect(await page.title()).toMatch(/^The SNU Hunt · \d+:\d+ · ★★★ · 7\/7 stamps\s+http.*\?hunt=41$/);
  await page.keyboard.press('j');
  await expect(page.locator('#hunt-journal')).toBeVisible();
  await page.waitForTimeout(350);
  await shot(page, 'map');
  await expect(page.locator('#hunt-journal')).toContainText('Golden bicycle');
  await expect(page.locator('body')).not.toContainText('SNUH-');
  expect(errors).toEqual([]);
});
test('touch letter with blocked storage', async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 375, height: 740 },
    hasTouch: true,
    isMobile: true,
  });
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw Error('blocked');
      },
    }),
  );
  await start(page);
  await page.getByRole('button', { name: 'Later' }).tap();
  await expect(page.locator('#hunt-hud')).not.toContainText('Your first clue');
  await page.getByRole('button', { name: 'Open hunt letter' }).tap();
  await page.waitForTimeout(350);
  await shot(page, 'phone');
  for (const [width, height] of [
    [375, 740],
    [320, 568],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    expect(
      await page.evaluate(() => {
        const a = document.querySelector('#hunt-hud')!.getBoundingClientRect();
        return Array.from(document.querySelectorAll('.touch-btn,.joystick,.minimap-canvas-btn,.hud-btn'))
          .filter((n) => {
            const b = n.getBoundingClientRect();
            return b.width && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
          })
          .map((n) => n.className);
      }),
    ).toEqual([]);
  }
  await page.setViewportSize({ width: 375, height: 740 });
  await page.locator('#hunt-hud [data-hunt=passport]').tap();
  await page.locator('#hunt-journal [data-hunt=area]').tap();
  await expect(page.locator('#fullmap')).toBeVisible();
  expect(await page.evaluate(() => window.__HUNT__.stars)).toBe(1);
  await page.locator('#hunt-tab').tap();
  await page.locator('#hunt-journal [data-hunt=daily]').tap();
  await expect(page.locator('#hunt-hud')).toBeVisible();
  expect(await page.evaluate(() => window.__HUNT__.run.daily)).toBe(dateKey());
  await page.close();
});
