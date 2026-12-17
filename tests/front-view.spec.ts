import { expect, test } from '@playwright/test';
import { BOX_CRICKET, PARKING3 } from '../src/data/estimatedPlaces';

test('front camera, hairstyles and rotated cricket net', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/?dev=1');
  await page.waitForSelector('#loading.hidden');
  const [u, v] = BOX_CRICKET.dir;
  expect(u * PARKING3.dir[0] + v * PARKING3.dir[1]).toBeCloseTo(0);
  const pad = await page.evaluate(({ center: [x, z], dir: [u, v], halfWidth, halfDepth }) => {
    const dev = window.__SNU_DEV__!;
    dev.startExplore('library-forecourt');
    const collision = dev.collisionWorld!;
    return {
      net: collision.blockReason(x + halfWidth * u, z + halfWidth * v, 0.36),
      landing: collision.isFree(x - (halfDepth + 1.5) * v, z + (halfDepth + 1.5) * u, 0.55),
    };
  }, BOX_CRICKET);
  expect(pad).toEqual({ net: 'obstacle', landing: true });
  await page.keyboard.press('c');
  await expect(page.locator('#hud-front')).toHaveAttribute('aria-pressed', 'true');
  for (const hair of ['short', 'long', 'bun', 'cap'] as const) {
    await page.evaluate((hairStyle) => {
      const ch = window.__SNU_DEV__!.player!.character;
      ch.setStyle({ ...ch.getStyle(), hairStyle });
    }, hair);
    await page.waitForTimeout(350);
    const centre = await page.evaluate(() => {
      const { player, camera } = window.__SNU_DEV__!;
      const face = player!.character.faceTarget(camera.position.clone()).project(camera);
      return Math.hypot(face.x, face.y);
    });
    expect(centre).toBeLessThan(0.05);
    await page.screenshot({
      path: hair === 'short' ? 'research/screenshots/front-camera.jpg' : 'test-results/face-' + hair + '.jpg',
    });
  }
  await page.locator('#hud-front').click();
  await expect(page.locator('#hud-front')).toHaveAttribute('aria-pressed', 'false');
  await page.addStyleTag({ content: '.dev-panel,.env-panel { display: none !important; }' });
  await page.evaluate(() => window.__SNU_DEV__!.setView([28, 35, -207], [-7, 4, -303], 52));
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'research/screenshots/g-turf.jpg' });
  expect(await page.evaluate(async () => (await window.__SNU_DEV__!.bench(12)).glError)).toBe(0);
  expect(errors).toEqual([]);
});
