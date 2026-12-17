import { expect, test, type Page } from '@playwright/test';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

/** Scroll inside the sheet, then click with the real mouse at the button centre. */
async function realClick(page: Page, selector: string): Promise<void> {
  await page.locator(selector).evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const box = await page.locator(selector).boundingBox();
  if (!box) throw new Error('Missing control: ' + selector);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

test('resolved directory places, deep links and themed guided tours', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?place=Central%20Library');
  await page.waitForSelector('#loading.hidden', { timeout: 40_000 });
  await page.click('#btn-explore');
  await page.waitForFunction(() => window.__SNU_DEV__!.mode === 'explore');
  expect(await page.evaluate(() => window.__SNU_DEV__!.ui!.getDestination()?.name)).toBe('Central Library');
  expect(await page.evaluate(() => window.__SNU_DEV__!.map!.directory.filter((r: { status: string }) => r.status === 'unresolved').length)).toBe(2);

  await page.keyboard.press('KeyM');
  await expect(page.locator('#map-overlay')).toBeVisible();
  // Category chips filter the destination list.
  await page.click('#map-chips [data-chip="hostel"]');
  const hostelRows = await page.locator('.result-row.destination').allTextContents();
  expect(hostelRows.length).toBeGreaterThan(8);
  expect(hostelRows.every((text) => /Hostel|Sunderbans|Chilika|Kaziranga|Hemis|Periyar|Gir|Dibang|Kanha|Manas|Marine|Mudumalai|Betla|Bandhavgarh|Bandipur|Sariksa|Satpura|Eagle Nest/.test(text))).toBe(true);
  await page.click('#map-chips [data-chip="academic"]');
  await expect(page.locator('.result-row.destination', { hasText: 'Central Library' })).toHaveCount(1);
  await page.click('#map-chips [data-chip="all"]');
  // Renamed and newly placed places from the user report; Fruits Shop is removed.
  await page.fill('#map-search', 'Shivaji');
  await expect(page.locator('#map-results')).toContainText('No places match');
  await page.fill('#map-search', 'Management');
  await expect(page.locator('#map-results')).toContainText('No places match');
  await page.fill('#map-search', 'Fruits');
  await expect(page.locator('#map-results')).toContainText('No places match');
  await page.fill('#map-search', 'G Block');
  await expect(page.locator('.result-row.destination', { hasText: 'G Block' })).toHaveCount(1);
  await page.fill('#map-search', 'Main Arena');
  await page.locator('.result-row.destination', { hasText: 'Main Arena' }).first().click();
  await expect(page.locator('#guide-info')).toContainText('green ground');
  await page.fill('#map-search', 'F Block');
  await page.locator('.result-row.destination', { hasText: 'F Block' }).first().click();
  await expect(page.locator('#guide-info')).toContainText('white building');
  await page.fill('#map-search', 'Parking 3');
  await page.locator('.result-row.destination', { hasText: 'Parking 3' }).first().click();
  await expect(page.locator('#guide-info')).toContainText('in front of G Block');
  await page.fill('#map-search', 'Box Cricket');
  await page.locator('.result-row.destination', { hasText: 'Box Cricket' }).first().click();
  await expect(page.locator('#guide-info')).toContainText('directly in front of G Block');
  await page.fill('#map-search', 'Inner Gate');
  await page.locator('.result-row.destination', { hasText: 'Inner Gate' }).first().click();
  await expect(page.locator('#guide-info')).toContainText('green gate');
  await page.fill('#map-search', 'Shopping Arcade');
  await page.locator('.result-row.destination', { hasText: 'Shopping Arcade' }).first().click();
  await expect(page.locator('#guide-info')).toContainText('health centre');
  await expect(page.locator('#share-place')).toBeVisible();
  await page.fill('#map-search', 'CnD');
  await page.locator('.result-row.destination', { hasText: 'CnD' }).first().click();
  await expect(page.locator('#guide-info')).toContainText('C and D blocks');
  await page.fill('#map-search', 'AnB');
  await page.locator('.result-row.destination', { hasText: 'AnB' }).first().click();
  await expect(page.locator('#guide-info')).toContainText('A and B blocks');

  // Themed tour selection and ending a tour.
  await page.selectOption('#tour-select', 'sports');
  await page.click('#tour');
  await expect(page.locator('#map-overlay')).toBeHidden();
  expect(await page.evaluate(() => window.__SNU_DEV__!.ui!.getDestination()?.name)).toBe('Sports Courts');
  await page.keyboard.press('KeyM');
  await expect(page.locator('#tour')).toHaveText('End tour');
  await page.click('#tour');
  expect(await page.evaluate(() => window.__SNU_DEV__!.ui!.getDestination())).toBeNull();
  expect(errors).toEqual([]);
});

test('character style options update the avatar and persist', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?dev=1');
  await page.waitForSelector('#loading.hidden', { timeout: 40_000 });
  await page.evaluate(() => window.__SNU_DEV__!.openSheet('character'));
  await page.click('.style-option[data-style-key="outfit"][data-style-value="hoodie"]');
  expect(await page.evaluate(() => window.__SNU_DEV__!.player!.character.getStyle().outfit)).toBe('hoodie');
  await page.click('.style-option[data-style-key="hairStyle"][data-style-value="cap"]');
  expect(await page.evaluate(() => window.__SNU_DEV__!.player!.character.getStyle().hairStyle)).toBe('cap');
  await page.click('.style-option[data-style-key="backpack"]');
  expect(await page.evaluate(() => window.__SNU_DEV__!.player!.character.getStyle().backpack)).toBe(false);
  expect(await page.evaluate(() => localStorage.getItem('snu-simulator-style-v1'))).toContain('hoodie');
  await expect(page.locator('.style-option[data-style-key="outfit"][data-style-value="hoodie"]')).toHaveClass(/active/);
  await page.evaluate(() => {
    const dev = window.__SNU_DEV__!;
    dev.startExplore('library-forecourt');
    dev.setView([49, 3.4, -54], [57.28, 1.4, -46.09], 40);
  });
  // Free camera hides the avatar; check the style through the saved state instead.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('snu-simulator-style-v1') || '{}'))).toMatchObject({
    hairStyle: 'cap', outfit: 'hoodie', backpack: false,
  });
  expect(errors).toEqual([]);
});

test('public library interior: prompt, entry, movement and exit', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?dev=1');
  await page.waitForSelector('#loading.hidden', { timeout: 40_000 });
  await page.evaluate(() => window.__SNU_DEV__!.startExplore('library-forecourt'));
  await page.waitForFunction(() => window.__SNU_DEV__!.mode === 'explore');
  const entrance = await page.evaluate(() => {
    const dev = window.__SNU_DEV__!;
    const spot = dev.libraryEntrance!;
    dev.player!.teleport(spot.x, spot.z, spot.yaw);
    return spot;
  });
  expect(entrance).not.toBeNull();
  await expect(page.locator('#interact-prompt')).toBeVisible({ timeout: 4000 });
  await expect(page.locator('#interact-label')).toContainText('Enter Central Library');
  await page.screenshot({ path: 'research/screenshots/features-library-entrance.png' });

  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__SNU_DEV__!.interiorState()?.inside === true);
  expect(await page.evaluate(() => window.__SNU_DEV__!.scene.getObjectByName('snu-campus')?.visible)).toBe(false);
  const insideStart = await page.evaluate(() => window.__SNU_DEV__!.playerState()!);
  expect(insideStart.x).toBeGreaterThan(11_000);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(700);
  await page.keyboard.up('KeyW');
  const insideMoved = await page.evaluate(() => {
    const dev = window.__SNU_DEV__!;
    const state = dev.playerState()!;
    return { state, inside: dev.interiorState()?.inside ?? false };
  });
  expect(insideMoved.state.z).toBeLessThan(insideStart.z - 1.0);
  expect(insideMoved.inside).toBe(true);
  await page.waitForTimeout(350);
  await page.screenshot({ path: 'research/screenshots/features-library-interior.png' });

  // The reading chairs share the same interaction as the outdoor benches.
  await expect(page.locator('#interact-label')).toContainText('Sit down');
  await page.keyboard.press('KeyE');
  await expect(page.locator('#interact-label')).toContainText('Stand up');
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => !window.__SNU_DEV__!.playerState()!.seated);

  // Walk back toward the doors until the exit prompt appears, then leave.
  await page.keyboard.down('KeyS');
  await page.waitForFunction(() => {
    const label = document.querySelector('#interact-label')?.textContent ?? '';
    return label.includes('Exit Central Library');
  }, null, { timeout: 6000 });
  await page.keyboard.up('KeyS');
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__SNU_DEV__!.interiorState()?.inside === false);
  expect(await page.evaluate(() => window.__SNU_DEV__!.scene.getObjectByName('snu-campus')?.visible)).toBe(true);
  const outside = await page.evaluate(() => window.__SNU_DEV__!.playerState()!);
  expect(outside.x).toBeLessThan(1000);
  expect(errors).toEqual([]);
});

test('invite-only multiplayer connects two peers and syncs the avatar', async ({ browser }) => {
  test.setTimeout(180_000);
  const context = await browser.newContext({ viewport: { width: 1100, height: 760 } });
  const host = await context.newPage();
  const guest = await context.newPage();
  const hostErrors = collectErrors(host);
  const guestErrors = collectErrors(guest);

  await host.goto('/?dev=1');
  await host.waitForSelector('#loading.hidden', { timeout: 40_000 });
  await guest.goto('/?dev=1');
  await guest.waitForSelector('#loading.hidden', { timeout: 40_000 });
  await host.evaluate(() => window.__SNU_DEV__!.setQuality('low'));
  await guest.evaluate(() => window.__SNU_DEV__!.setQuality('low'));
  await host.evaluate(() => window.__SNU_DEV__!.startExplore('library-forecourt'));
  await guest.evaluate(() => window.__SNU_DEV__!.startExplore('library-forecourt'));
  await host.waitForFunction(() => window.__SNU_DEV__!.mode === 'explore');
  await guest.waitForFunction(() => window.__SNU_DEV__!.mode === 'explore');

  // Host creates the invite through the visible UI.
  await host.bringToFront();
  await host.evaluate(() => window.__SNU_DEV__!.openSheet('multiplayer'));
  await host.fill('#mp-name', 'Asha');
  await host.click('#mp-host');
  await host.waitForFunction(() => {
    const box = document.querySelector<HTMLTextAreaElement>('#mp-offer');
    return Boolean(box && box.value.length > 40);
  }, null, { timeout: 12_000 });
  const invite = await host.locator('#mp-offer').inputValue();

  // Guest pastes the invite and creates the reply code.
  await guest.bringToFront();
  await guest.evaluate(() => window.__SNU_DEV__!.openSheet('multiplayer'));
  await guest.fill('#mp-name', 'Bilal');
  await guest.fill('#mp-join', invite);
  await realClick(guest, '#mp-reply');
  await guest.waitForFunction(() => {
    const box = document.querySelector<HTMLTextAreaElement>('#mp-reply-out');
    return Boolean(box && box.value.length > 40);
  }, null, { timeout: 12_000 });
  const reply = await guest.locator('#mp-reply-out').inputValue();

  // Host accepts the reply; both connect over the direct data channel.
  await host.bringToFront();
  await host.fill('#mp-answer', reply);
  await realClick(host, '#mp-accept');
  await host.waitForFunction(() => window.__SNU_DEV__!.multiplayer?.connected === true, null, { timeout: 20_000 });
  await guest.waitForFunction(() => window.__SNU_DEV__!.multiplayer?.connected === true, null, { timeout: 20_000 });
  await expect(host.locator('#mp-status')).toContainText('Connected to Bilal');

  // Host walks; the guest sees the remote avatar move.
  await host.keyboard.down('KeyW');
  await host.waitForTimeout(900);
  await host.keyboard.up('KeyW');
  await guest.waitForFunction(() => window.__SNU_DEV__!.multiplayer?.remote() !== null, null, { timeout: 6000 });
  const synced = await guest.evaluate(() => {
    const dev = window.__SNU_DEV__!;
    const remote = dev.multiplayer!.remote()!;
    return { remote, avatar: Boolean(dev.scene.getObjectByName('remote-player')) };
  });
  expect(synced.avatar).toBe(true);
  expect(synced.remote.name).toBe('Asha');
  expect(Math.abs(synced.remote.targetZ - (-46.09))).toBeGreaterThan(0.5);
  await guest.waitForTimeout(700);
  const settled = await guest.evaluate(() => window.__SNU_DEV__!.multiplayer!.remote()!);
  expect(Math.hypot(settled.x - settled.targetX, settled.z - settled.targetZ)).toBeLessThan(3);
  await guest.screenshot({ path: 'research/screenshots/features-multiplayer.png' });

  // Host leaves; the guest gets a clear disconnected state.
  await host.bringToFront();
  await realClick(host, '#mp-leave');
  await guest.waitForFunction(() => {
    const dev = window.__SNU_DEV__!;
    return dev.multiplayer?.connected === false && dev.multiplayer.remote() === null;
  }, null, { timeout: 8000 });
  await expect(guest.locator('#mp-status')).toContainText(/left|disconnected|Not connected/i);
  expect(hostErrors).toEqual([]);
  expect(guestErrors).toEqual([]);
  await context.close();
});
