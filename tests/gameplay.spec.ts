import { expect, test, type Page } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

const BASE = 'http://127.0.0.1:4173';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

test('title screen, options, exploration start and pause menu', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await page.waitForSelector('#loading.hidden', { timeout: 40_000 });

  await expect(page.locator('#title-screen')).toBeVisible();
  await expect(page.locator('#title-screen h1')).toHaveText('SNU SIMULATOR');
  const fonts = await page.locator('#game-name span').evaluateAll(parts =>
    parts.map(el => [getComputedStyle(el).fontFamily, getComputedStyle(el).fontWeight]));
  expect(fonts[0]).toEqual([expect.stringContaining('Instrument Serif'), '400']);
  expect(fonts[1]).toEqual([expect.stringContaining('DM Sans'), '600']);
  await expect(page.locator('.dev-panel')).toHaveCount(0);
  await expect(page.locator('.env-panel')).toHaveCount(0);
  await expect(page.locator('#hud')).toBeHidden();
  await expect(page.locator('#touch-controls')).toBeHidden();
  expect(await page.locator('#title-spawn option').count()).toBe(8);
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'research/screenshots/game-title.png' });

  // Day and night selection directly on the title screen.
  await page.click('[data-title-hour="21"]');
  expect(await page.evaluate(() => window.__SNU_DEV__!.lightingState()!.night)).toBeGreaterThan(0.8);
  await page.click('[data-title-hour="12.5"]');
  expect(await page.evaluate(() => window.__SNU_DEV__!.lightingState()!.hour)).toBeCloseTo(12.5, 2);
  await expect(page.locator('#title-time-label')).toContainText('Midday');

  // Graphics settings sheet: quality, slider and quick presets.
  await page.click('#title-screen [data-open-sheet="settings"]');
  await expect(page.locator('[data-sheet="settings"]')).toBeVisible();
  await page.click('#set-quality [data-q="low"]');
  expect(await page.evaluate(() => window.__SNU_DEV__!.getQuality())).toBe('low');
  await page.locator('#set-time').fill('9.5');
  expect(await page.evaluate(() => window.__SNU_DEV__!.lightingState()!.hour)).toBeCloseTo(9.5, 2);
  await page.click('[data-set-hour="16.75"]');
  expect(await page.evaluate(() => window.__SNU_DEV__!.lightingState()!.hour)).toBeCloseTo(16.75, 2);
  await page.screenshot({ path: 'research/screenshots/game-settings.png' });
  await page.click('#set-quality [data-q="high"]');
  await page.click('[data-set-hour="12.5"]');
  await page.click('[data-sheet="settings"] [data-close-sheet]');
  await expect(page.locator('[data-sheet="settings"]')).toBeHidden();
  expect(await page.evaluate(() => window.__SNU_DEV__!.getQuality())).toBe('high');

  // Character customisation applies live and is saved.
  await page.click('#title-screen [data-open-sheet="character"]');
  await expect(page.locator('[data-sheet="character"]')).toBeVisible();
  const coral = String(0xbc5a48);
  await page.click(`.swatch[data-key="shirt"][data-hex="${coral}"]`);
  expect(await page.evaluate(() => window.__SNU_DEV__!.player!.character.getColors().shirt)).toBe(0xbc5a48);
  expect(await page.evaluate(() => localStorage.getItem('snu-simulator-character-v1'))).toContain(String(0xbc5a48));
  await page.screenshot({ path: 'research/screenshots/game-character.png' });
  // Back to the default teal shirt for the remaining views.
  await page.click(`.swatch[data-key="shirt"][data-hex="${String(0x2f6570)}"]`);
  expect(await page.evaluate(() => window.__SNU_DEV__!.player!.character.getColors().shirt)).toBe(0x2f6570);
  await page.click('[data-sheet="character"] [data-close-sheet]');

  // Controls sheet closes with Escape.
  await page.click('#title-screen [data-open-sheet="controls"]');
  await expect(page.locator('[data-sheet="controls"]')).toContainText('Keyboard & mouse');
  await expect(page.locator('[data-sheet="controls"]')).toContainText('Touch');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-sheet="controls"]')).toBeHidden();

  // Fullscreen is present and either works or reports a clear message.
  await page.click('#title-fullscreen');
  await page.waitForTimeout(250);
  const fullscreen = await page.evaluate(() => ({
    active: document.fullscreenElement !== null,
    label: document.querySelector('#title-fullscreen')?.textContent?.trim(),
    toast: document.querySelector('#toast')?.textContent ?? '',
  }));
  if (fullscreen.active) {
    expect(fullscreen.label).toContain('Exit fullscreen');
    await page.evaluate(() => document.exitFullscreen());
    await page.waitForTimeout(250);
  } else {
    expect(fullscreen.toast.length + (fullscreen.label?.length ?? 0)).toBeGreaterThan(0);
  }
  // Let any fullscreen message fade before taking exploration screenshots.
  await page.waitForTimeout(2600);

  // Start exploring at a selected spawn.
  await page.selectOption('#title-spawn', 'lake-shore');
  await page.click('#btn-explore');
  await expect(page.locator('#title-screen')).toBeHidden();
  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('#minimap')).toBeVisible();
  await expect(page.locator('#touch-controls')).toBeHidden();
  await page.waitForFunction(() => window.__SNU_DEV__!.mode === 'explore');
  const lakeStart = await page.evaluate(() => window.__SNU_DEV__!.playerState()!);
  expect(Math.hypot(lakeStart.x - 283, lakeStart.z + 46)).toBeLessThan(2);
  await page.waitForFunction(() => document.querySelector('#place-name')?.textContent === 'Lake SNU');
  const minimapInk = await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('#minimap')!;
    const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
    let bright = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] + data[i + 1] + data[i + 2] > 90) bright += 1;
    return bright;
  });
  expect(minimapInk).toBeGreaterThan(500);
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'research/screenshots/game-explore-lake.png' });

  // Pause with the HUD button, change spawn in the pause menu and resume.
  await page.click('#hud-pause');
  await expect(page.locator('#pause-menu')).toBeVisible();
  expect(await page.evaluate(() => window.__SNU_DEV__!.mode)).toBe('paused');
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'research/screenshots/game-pause.png' });
  await page.selectOption('#pause-spawn', 'library-forecourt');
  await page.click('#btn-pause-go');
  await expect(page.locator('#pause-menu')).toBeHidden();
  await page.waitForFunction(() => window.__SNU_DEV__!.mode === 'explore');
  const libraryStart = await page.evaluate(() => window.__SNU_DEV__!.playerState()!);
  expect(Math.hypot(libraryStart.x - 57.28, libraryStart.z + 46.09)).toBeLessThan(2);
  await page.waitForFunction(() => document.querySelector('#place-name')?.textContent === 'Central Library');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'research/screenshots/game-explore-library.png' });

  // Escape opens the pause menu; return to title; Enter on title starts again.
  await page.keyboard.press('Escape');
  await expect(page.locator('#pause-menu')).toBeVisible();
  await page.click('#btn-title');
  await expect(page.locator('#title-screen')).toBeVisible();
  expect(await page.evaluate(() => window.__SNU_DEV__!.mode)).toBe('title');
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__SNU_DEV__!.mode === 'explore');
  await expect(page.locator('#title-screen')).toBeHidden();

  // Pause with P and resume with P.
  await page.keyboard.press('KeyP');
  await expect(page.locator('#pause-menu')).toBeVisible();
  await page.keyboard.press('KeyP');
  await expect(page.locator('#pause-menu')).toBeHidden();
  await page.waitForFunction(() => window.__SNU_DEV__!.mode === 'explore');

  expect(errors).toEqual([]);
});

test('walking, sprinting, jumping, camera look, first-person and bicycle', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?dev=1');
  await page.waitForSelector('#loading.hidden', { timeout: 40_000 });
  await page.evaluate(() => window.__SNU_DEV__!.startExplore('cricket-ground'));
  await page.waitForFunction(() => window.__SNU_DEV__!.mode === 'explore');

  const start = await page.evaluate(() => window.__SNU_DEV__!.playerState()!);
  // Walk north with W.
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(900);
  const walking = await page.evaluate(() => window.__SNU_DEV__!.playerState()!);
  expect(walking.speed).toBeGreaterThan(2.4);
  expect(walking.speed).toBeLessThan(4.2);
  expect(walking.z).toBeLessThan(start.z - 1.8);
  expect(Math.abs(walking.x - start.x)).toBeLessThan(0.4);
  await page.screenshot({ path: 'research/screenshots/game-walk.png' });
  await page.keyboard.up('KeyW');
  // Deceleration is quick and smooth.
  await page.waitForTimeout(450);
  const stopped = await page.evaluate(() => window.__SNU_DEV__!.playerState()!);
  expect(stopped.speed).toBeLessThan(0.15);
  expect(stopped.vx).toBe(0);
  expect(stopped.vz).toBe(0);

  // Sprint is clearly faster.
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(950);
  const sprinting = await page.evaluate(() => window.__SNU_DEV__!.playerState()!);
  await page.keyboard.up('KeyW');
  await page.keyboard.up('ShiftLeft');
  expect(sprinting.sprinting).toBe(true);
  expect(sprinting.speed).toBeGreaterThan(5.2);
  await page.waitForTimeout(450);

  // Strafe left (A) moves west while the camera faces north.
  const beforeStrafe = await page.evaluate(() => window.__SNU_DEV__!.playerState()!);
  await page.keyboard.down('KeyA');
  await page.waitForTimeout(550);
  await page.keyboard.up('KeyA');
  const afterStrafe = await page.evaluate(() => window.__SNU_DEV__!.playerState()!);
  expect(afterStrafe.x).toBeLessThan(beforeStrafe.x - 0.7);
  await page.waitForTimeout(350);

  // Jump leaves the ground and lands back on the terrain sampler height.
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__SNU_DEV__!.playerState()!.y > 0.35, null, { timeout: 1500 });
  const airborne = await page.evaluate(() => window.__SNU_DEV__!.playerState()!);
  expect(airborne.grounded).toBe(false);
  await page.waitForFunction(() => {
    const s = window.__SNU_DEV__!.playerState()!;
    return s.grounded && s.y === 0;
  }, null, { timeout: 2500 });

  // Mouse look: drag right turns the camera right (yaw decreases).
  const yawBefore = (await page.evaluate(() => window.__SNU_DEV__!.playerState()!)).camYaw;
  await page.mouse.move(720, 500);
  await page.mouse.down();
  await page.mouse.move(880, 520, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(200);
  const yawAfter = (await page.evaluate(() => window.__SNU_DEV__!.playerState()!)).camYaw;
  expect(yawBefore - yawAfter).toBeGreaterThan(0.2);

  // First-person mode places the camera at eye height and hides the character.
  await page.keyboard.press('KeyV');
  await page.waitForTimeout(250);
  const fp = await page.evaluate(() => ({
    state: window.__SNU_DEV__!.playerState()!,
    human: window.__SNU_DEV__!.player!.character.human.visible,
    cam: window.__SNU_DEV__!.camera.position.toArray(),
  }));
  expect(fp.state.firstPerson).toBe(true);
  expect(fp.human).toBe(false);
  expect(Math.hypot(fp.cam[0] - fp.state.x, fp.cam[2] - fp.state.z)).toBeLessThan(0.05);
  expect(fp.cam[1]).toBeCloseTo(1.64, 1);
  await page.screenshot({ path: 'research/screenshots/game-first-person.png' });
  await page.keyboard.press('KeyV');
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => window.__SNU_DEV__!.player!.character.human.visible)).toBe(true);

  // Bicycle mode: model appears, speed rises and jumping is disabled.
  await page.keyboard.press('KeyB');
  await page.waitForTimeout(250);
  const bikeOn = await page.evaluate(() => ({
    state: window.__SNU_DEV__!.playerState()!,
    bike: window.__SNU_DEV__!.player!.character.bike.visible,
  }));
  expect(bikeOn.state.bike).toBe(true);
  expect(bikeOn.bike).toBe(true);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(1000);
  const riding = await page.evaluate(() => window.__SNU_DEV__!.playerState()!);
  expect(riding.speed).toBeGreaterThan(6.5);
  await page.screenshot({ path: 'research/screenshots/game-bicycle.png' });
  await page.keyboard.up('KeyW');
  await page.keyboard.press('Space');
  await page.waitForTimeout(180);
  const bikeJump = await page.evaluate(() => window.__SNU_DEV__!.playerState()!);
  expect(bikeJump.y).toBe(0);
  expect(bikeJump.grounded).toBe(true);
  await page.keyboard.press('KeyB');
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => window.__SNU_DEV__!.playerState()!.bike)).toBe(false);
  expect(await page.evaluate(() => window.__SNU_DEV__!.player!.character.bike.visible)).toBe(false);

  expect(errors).toEqual([]);
});

test('collision, camera obstruction, spawns and traversal', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  await page.goto('/?dev=1');
  await page.waitForSelector('#loading.hidden', { timeout: 40_000 });

  // Every predefined spawn is a free, walkable spot with a landmark name.
  const spawns = await page.evaluate(() => {
    const dev = window.__SNU_DEV__!;
    return dev.spawns.map((spawn) => {
      dev.startExplore(spawn.id);
      const state = dev.playerState()!;
      return {
        id: spawn.id,
        free: dev.collisionWorld!.blockReason(state.x, state.z, 0.36) === null,
        grounded: state.grounded,
        y: state.y,
        place: dev.placeAt(state.x, state.z)?.name ?? null,
      };
    });
  });
  expect(spawns.length).toBe(8);
  for (const spawn of spawns) {
    expect(spawn.free, spawn.id).toBe(true);
    expect(spawn.grounded, spawn.id).toBe(true);
    expect(spawn.y, spawn.id).toBe(0);
    expect(spawn.place, spawn.id).not.toBeNull();
  }

  // Walk into the north library wall. The controller must stay outside.
  await page.evaluate(() => {
    const dev = window.__SNU_DEV__!;
    dev.startExplore('library-forecourt');
    dev.player!.teleport(-4, -28, Math.PI);
  });
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(2400);
  const wall = await page.evaluate(() => {
    const dev = window.__SNU_DEV__!;
    const state = dev.playerState()!;
    return {
      state,
      free: dev.collisionWorld!.blockReason(state.x, state.z, 0.36) === null,
      insideBuilding: dev.collisionWorld!.buildingHeightAt(state.x, state.z) > 0,
    };
  });
  await page.keyboard.up('KeyW');
  expect(wall.free).toBe(true);
  expect(wall.insideBuilding).toBe(false);
  expect(wall.state.blocked).toBe('building');
  expect(wall.state.z).toBeLessThan(-22.9);
  await page.waitForTimeout(300);

  // Water: walk from the lake shore into the lake; the lake centre is walkable too.
  await page.evaluate(() => window.__SNU_DEV__!.startExplore('lake-shore'));
  const beforeLake = await page.evaluate(() => window.__SNU_DEV__!.playerState()!);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(4000);
  const water = await page.evaluate((before) => {
    const dev = window.__SNU_DEV__!;
    const state = dev.playerState()!;
    const lake = dev.map!.places.find(p => p.name === 'Lake SNU')!;
    return {
      state,
      free: dev.collisionWorld!.blockReason(state.x, state.z, 0.36) === null,
      lakeFree: dev.collisionWorld!.blockReason(lake.x, lake.z, 0.36) === null,
      lakeInWater: dev.environment.index.pointInAny(dev.environment.index.water, lake.x, lake.z),
      moved: Math.hypot(state.x - before.x, state.z - before.z),
    };
  }, beforeLake);
  await page.keyboard.up('KeyW');
  expect(water.free).toBe(true);
  expect(water.state.blocked).toBeNull();
  expect(water.lakeInWater).toBe(true);
  expect(water.lakeFree).toBe(true);
  expect(water.moved).toBeGreaterThan(8);
  await page.waitForTimeout(300);

  // Campus boundary: walk outward from just inside the edge; stay inside.
  const boundary = await page.evaluate(() => {
    const dev = window.__SNU_DEV__!;
    const ring = dev.environment.index.boundary;
    for (const [vx, vz] of ring) {
      const dx = 19 - vx;
      const dz = -137 - vz;
      const len = Math.hypot(dx, dz);
      if (len < 60) continue;
      const ix = vx + (dx / len) * 3;
      const iz = vz + (dz / len) * 3;
      if (!dev.collisionWorld!.isFree(ix, iz, 0.36)) continue;
      if (dev.collisionWorld!.insideBoundary(vx - (dx / len) * 5, vz - (dz / len) * 5)) continue;
      const yaw = Math.atan2(-(vx - ix), -(vz - iz));
      dev.player!.teleport(ix, iz, yaw);
      return { ok: true };
    }
    return { ok: false };
  });
  expect(boundary.ok).toBe(true);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(1800);
  const edge = await page.evaluate(() => {
    const dev = window.__SNU_DEV__!;
    const state = dev.playerState()!;
    return {
      state,
      inside: dev.collisionWorld!.insideBoundary(state.x, state.z),
      free: dev.collisionWorld!.blockReason(state.x, state.z, 0.36) === null,
    };
  });
  await page.keyboard.up('KeyW');
  expect(edge.inside).toBe(false);
  expect(edge.free).toBe(true);
  expect(edge.state.blocked).toBeNull();
  expect(edge.state.y).toBeLessThan(-0.5);
  await page.waitForTimeout(300);

  // Prop and tree colliders stop the player.
  const obstacle = await page.evaluate(() => {
    const dev = window.__SNU_DEV__!;
    for (const item of dev.environment.obstacles) {
      for (let k = 0; k < 8; k += 1) {
        const a = (k * Math.PI) / 4;
        const px = item.x + Math.cos(a) * (item.r + 2.2);
        const pz = item.z + Math.sin(a) * (item.r + 2.2);
        if (dev.collisionWorld!.blockReasonStrict(px, pz, 0.36) !== null) continue;
        if (dev.collisionWorld!.blockReasonStrict((px + item.x) / 2, (pz + item.z) / 2, 0.36) !== null) continue;
        const yaw = Math.atan2(-(item.x - px), -(item.z - pz));
        dev.player!.teleport(px, pz, yaw);
        return { ok: true, x: item.x, z: item.z, r: item.r };
      }
    }
    return { ok: false, x: 0, z: 0, r: 0 };
  });
  expect(obstacle.ok).toBe(true);
  const beforeObstacle = await page.evaluate(() => window.__SNU_DEV__!.playerState()!);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(1500);
  const atObstacle = await page.evaluate((before) => {
    const dev = window.__SNU_DEV__!;
    const state = dev.playerState()!;
    return {
      state,
      free: dev.collisionWorld!.blockReason(state.x, state.z, 0.36) === null,
      moved: Math.hypot(state.x - before.x, state.z - before.z),
    };
  }, beforeObstacle);
  await page.keyboard.up('KeyW');
  expect(atObstacle.free).toBe(true);
  expect(atObstacle.state.blocked).toBe('obstacle');
  expect(atObstacle.moved).toBeLessThan(2.2);
  await page.waitForTimeout(300);

  // Pull the camera forward when a building is behind the player.
  await page.evaluate(() => window.__SNU_DEV__!.player!.teleport(-4, -26, 0));
  await page.waitForTimeout(600);
  const nearWallCam = await page.evaluate(() => {
    const dev = window.__SNU_DEV__!;
    const state = dev.playerState()!;
    const cam = dev.camera.position;
    return { state, cam };
  });
  expect(nearWallCam.state.cameraObstructed).toBe(true);
  expect(nearWallCam.state.cameraDistance).toBeLessThan(4.4);
  expect(nearWallCam.cam.y).toBeGreaterThan(0.4);

  await page.evaluate(() => window.__SNU_DEV__!.player!.teleport(-130, -128, 0));
  await page.waitForTimeout(900);
  const openCam = await page.evaluate(() => window.__SNU_DEV__!.playerState()!);
  expect(openCam.cameraObstructed).toBe(false);
  expect(openCam.cameraDistance).toBeGreaterThan(4.4);

  // Teleporting into a building resolves to the nearest free spot (no trapping).
  const pushedOut = await page.evaluate(() => {
    const dev = window.__SNU_DEV__!;
    const spot = dev.player!.teleport(0, 0, 0);
    const state = dev.playerState()!;
    return { moved: spot.moved, free: dev.collisionWorld!.blockReason(state.x, state.z, 0.36) === null };
  });
  expect(pushedOut.moved).toBe(true);
  expect(pushedOut.free).toBe(true);

  // Walk from scattered free points across the campus; always end on free ground.
  const points = await page.evaluate(() => {
    const dev = window.__SNU_DEV__!;
    const bounds = dev.environment.index.bounds;
    const out: { x: number; z: number; yaw: number }[] = [];
    let seed = 20261217;
    const rnd = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 600 && out.length < 16; i += 1) {
      const x = bounds[0] + rnd() * (bounds[2] - bounds[0]);
      const z = bounds[1] + rnd() * (bounds[3] - bounds[1]);
      if (dev.collisionWorld!.blockReasonStrict(x, z, 0.36) !== null) continue;
      out.push({ x, z, yaw: rnd() * Math.PI * 2 });
    }
    return out;
  });
  expect(points.length).toBe(16);
  for (const point of points) {
    await page.evaluate((p) => window.__SNU_DEV__!.player!.teleport(p.x, p.z, p.yaw), point);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(420);
    await page.keyboard.up('KeyW');
    const check = await page.evaluate(() => {
      const dev = window.__SNU_DEV__!;
      const state = dev.playerState()!;
      const cam = dev.camera.position;
      return {
        free: dev.collisionWorld!.blockReason(state.x, state.z, 0.36) === null,
        blocked: state.blocked,
        grounded: state.grounded,
        y: state.y,
        camAboveGround: cam.y > -0.2,
      };
    });
    expect(check.free).toBe(true);
    expect([null, 'building', 'obstacle']).toContain(check.blocked);
    expect(check.grounded).toBe(true);
    expect(check.y).toBeLessThanOrEqual(0.01);
    expect(check.y).toBeGreaterThanOrEqual(-0.63);
    expect(check.camAboveGround).toBe(true);
  }
  await page.keyboard.up('KeyW');

  expect(errors).toEqual([]);
});

test('campus map, search, destinations and spawn travel', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?dev=1');
  await page.waitForSelector('#loading.hidden', { timeout: 40_000 });
  await page.evaluate(() => window.__SNU_DEV__!.startExplore('library-forecourt'));
  await page.waitForFunction(() => window.__SNU_DEV__!.mode === 'explore');

  await page.keyboard.press('KeyM');
  await expect(page.locator('#map-overlay')).toBeVisible();
  expect(await page.evaluate(() => window.__SNU_DEV__!.mode)).toBe('map');
  await page.waitForTimeout(400);

  // Full map canvas is drawn from the dataset, not a blank or single-colour image.
  const canvasInfo = await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('#fullmap')!;
    const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
    const colours = new Set<string>();
    for (let i = 0; i < data.length; i += 4 * 97) {
      colours.add(`${data[i] >> 4},${data[i + 1] >> 4},${data[i + 2] >> 4}`);
    }
    return { width: canvas.width, height: canvas.height, colours: colours.size };
  });
  expect(canvasInfo.width).toBeGreaterThan(200);
  expect(canvasInfo.height).toBeGreaterThan(200);
  expect(canvasInfo.colours).toBeGreaterThan(8);
  await page.screenshot({ path: 'research/screenshots/game-map.png' });

  // Search destinations and set a waypoint.
  await page.fill('#map-search', 'lake');
  const lakeResult = page.locator('#map-results .result-row.destination', { hasText: 'Lake SNU' });
  await expect(lakeResult).toHaveCount(1);
  await lakeResult.click();
  expect(await page.evaluate(() => window.__SNU_DEV__!.ui!.getDestination()?.name)).toBe('Lake SNU');
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'research/screenshots/game-map-destination.png' });

  // Close the map with Escape; the waypoint shows on the minimap with a live distance.
  await page.keyboard.press('Escape');
  await expect(page.locator('#map-overlay')).toBeHidden();
  await page.waitForFunction(() => window.__SNU_DEV__!.mode === 'explore');
  await page.waitForFunction(() => document.querySelector('#minimap-dest')?.textContent?.includes('Lake SNU'));
  const start = await page.evaluate(() => window.__SNU_DEV__!.playerState()!);
  const startDistance = Math.hypot(332 - start.x, -25 - start.z);
  await page.evaluate(() => {
    const dev = window.__SNU_DEV__!;
    const state = dev.playerState()!;
    const dest = dev.ui!.getDestination()!;
    dev.player!.camYaw = Math.atan2(-(dest.x - state.x), -(dest.z - state.z));
  });
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(900);
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(250);
  const chip = (await page.locator('#minimap-dest').textContent()) ?? '';
  expect(chip).toMatch(/Lake SNU · \d+ m/);
  const distance = Number(chip.match(/(\d+) m/)![1]);
  expect(distance).toBeLessThan(startDistance - 1);

  // Clear the destination.
  await page.click('#dest-clear');
  await expect(page.locator('#minimap-dest')).toHaveText('Explore the campus');

  // Search for a spawn point and travel there from the map.
  await page.keyboard.press('KeyM');
  await expect(page.locator('#map-overlay')).toBeVisible();
  await page.fill('#map-search', 'hostel');
  const goHostel = page
    .locator('#map-results .result-row.spawn', { hasText: 'Hostel 1 Courtyard' })
    .locator('.result-go');
  await goHostel.click();
  await expect(page.locator('#map-overlay')).toBeHidden();
  await page.waitForFunction(() => window.__SNU_DEV__!.mode === 'explore');
  const atHostel = await page.evaluate(() => window.__SNU_DEV__!.playerState()!);
  expect(Math.hypot(atHostel.x + 147.3, atHostel.z - 60)).toBeLessThan(3);
  await page.waitForFunction(() => document.querySelector('#place-name')?.textContent === 'Hostel 1 Courtyard');

  // Clicking the map sets the destination at the clicked landmark.
  await page.keyboard.press('KeyM');
  await page.waitForTimeout(400);
  const libraryPoint = await page.evaluate(() => {
    const dev = window.__SNU_DEV__!;
    const map = dev.map!;
    const canvas = document.querySelector<HTMLCanvasElement>('#fullmap')!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: rect.left + ((0 - map.minX) / map.spanX) * rect.width,
      y: rect.top + ((0 - map.minZ) / map.spanZ) * rect.height,
    };
  });
  await page.mouse.click(libraryPoint.x, libraryPoint.y);
  expect(await page.evaluate(() => window.__SNU_DEV__!.ui!.getDestination()?.name)).toBe('Central Library');
  await page.keyboard.press('Escape');
  await expect(page.locator('#map-overlay')).toBeHidden();

  expect(errors).toEqual([]);
});

test('mobile touch controls move, look, jump, sprint, bicycle and map', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  const errors = collectErrors(page);
  await page.goto(`${BASE}/`);
  await page.waitForSelector('#loading.hidden', { timeout: 45_000 });

  await expect(page.locator('#title-screen')).toBeVisible();
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'research/screenshots/game-mobile-title.png' });
  await page.tap('#btn-explore');
  await expect(page.locator('#title-screen')).toBeHidden();
  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('#touch-controls')).toBeVisible();
  await expect(page.locator('#joystick')).toBeVisible();
  await page.waitForFunction(() => window.__SNU_DEV__!.mode === 'explore');

  const start = await page.evaluate(() => window.__SNU_DEV__!.playerState()!);
  // Push the virtual stick forward.
  await page.evaluate(() => {
    const stick = document.querySelector('#joystick')!;
    const rect = stick.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const init = (x: number, y: number) => ({
      pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, clientX: x, clientY: y,
    });
    stick.dispatchEvent(new PointerEvent('pointerdown', init(cx, cy)));
    stick.dispatchEvent(new PointerEvent('pointermove', init(cx, cy - 40)));
  });
  await page.waitForTimeout(850);
  const moving = await page.evaluate(() => window.__SNU_DEV__!.playerState()!);
  await page.evaluate(() => {
    document.querySelector('#joystick')!.dispatchEvent(
      new PointerEvent('pointerup', { pointerId: 7, pointerType: 'touch', bubbles: true }),
    );
  });
  expect(moving.speed).toBeGreaterThan(1.6);
  expect(Math.hypot(moving.x - start.x, moving.z - start.z)).toBeGreaterThan(1.0);
  await page.waitForTimeout(350);

  // Drag on the view to look around.
  const yawBefore = moving.camYaw;
  await page.evaluate(() => {
    const canvas = document.querySelector('#app canvas')!;
    canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 9, pointerType: 'touch', bubbles: true, clientX: 250, clientY: 420 }));
    canvas.dispatchEvent(new PointerEvent('pointermove', { pointerId: 9, pointerType: 'touch', bubbles: true, clientX: 330, clientY: 430 }));
    canvas.dispatchEvent(new PointerEvent('pointerup', { pointerId: 9, pointerType: 'touch', bubbles: true }));
  });
  await page.waitForTimeout(200);
  const looked = await page.evaluate(() => window.__SNU_DEV__!.playerState()!);
  expect(Math.abs(looked.camYaw - yawBefore)).toBeGreaterThan(0.05);

  // Jump button.
  await page.tap('#touch-jump');
  await page.waitForFunction(() => window.__SNU_DEV__!.playerState()!.y > 0.3, null, { timeout: 1500 });
  await page.waitForFunction(() => {
    const state = window.__SNU_DEV__!.playerState()!;
    return state.grounded && state.y === 0;
  }, null, { timeout: 2500 });

  // Sprint toggle and bicycle button.
  await page.tap('#touch-sprint');
  await expect(page.locator('#touch-sprint')).toHaveClass(/active/);
  await page.tap('#touch-bike');
  await page.waitForFunction(() => window.__SNU_DEV__!.playerState()!.bike === true);
  await page.waitForTimeout(350);
  await page.screenshot({ path: 'research/screenshots/game-mobile-explore.png' });

  // View button switches to first person.
  await page.tap('#touch-view');
  await page.waitForFunction(() => window.__SNU_DEV__!.playerState()!.firstPerson === true);

  // Map opens, searches and closes by touch.
  await page.tap('#hud-map');
  await expect(page.locator('#map-overlay')).toBeVisible();
  await page.fill('#map-search', 'cricket');
  await expect(page.locator('#map-results')).toContainText('Cricket Ground');
  await page.waitForTimeout(350);
  await page.screenshot({ path: 'research/screenshots/game-mobile-map.png' });
  await page.tap('#map-close');
  await expect(page.locator('#map-overlay')).toBeHidden();
  await page.waitForFunction(() => window.__SNU_DEV__!.mode === 'explore');

  // Pause button works with touch.
  await page.tap('#hud-pause');
  await expect(page.locator('#pause-menu')).toBeVisible();
  await page.tap('#btn-resume');
  await expect(page.locator('#pause-menu')).toBeHidden();

  expect(errors).toEqual([]);
  await context.close();
});

test('handles unsupported WebGL, data load failure and context loss gracefully', async ({ browser }) => {
  // 1. WebGL 2 unavailable: friendly message and a reload button, no crash.
  const noGlContext = await browser.newContext({ viewport: { width: 1000, height: 700 } });
  const noGlPage = await noGlContext.newPage();
  await noGlPage.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type: string, ...args: unknown[]) {
      if (type === 'webgl2' || type === 'webgl' || type === 'experimental-webgl') return null;
      return (original as (...a: unknown[]) => unknown).call(this, type, ...args);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await noGlPage.goto(`${BASE}/`);
  await expect(noGlPage.locator('#error')).toBeVisible({ timeout: 15_000 });
  await expect(noGlPage.locator('#error')).toContainText('WebGL 2');
  await expect(noGlPage.locator('#retry-button')).toBeVisible();
  await noGlPage.screenshot({ path: 'research/screenshots/game-webgl-error.png' });
  await noGlContext.close();

  // 2. Dataset connection failure, then recovery with Reload.
  const offlineContext = await browser.newContext({ viewport: { width: 1000, height: 700 } });
  const offlinePage = await offlineContext.newPage();
  await offlinePage.route('**/data/campus.geojson', (route) => route.abort());
  await offlinePage.goto(`${BASE}/`);
  await expect(offlinePage.locator('#error')).toBeVisible({ timeout: 15_000 });
  await expect(offlinePage.locator('#error')).toContainText(/failed|fetch|load/i);
  await offlinePage.unroute('**/data/campus.geojson');
  await offlinePage.click('#retry-button');
  await offlinePage.waitForSelector('#loading.hidden', { timeout: 45_000 });
  await expect(offlinePage.locator('#title-screen')).toBeVisible();
  await offlineContext.close();

  // 3. WebGL context loss during play is reported with a reload button.
  const lostContext = await browser.newContext({ viewport: { width: 1000, height: 700 } });
  const lostPage = await lostContext.newPage();
  await lostPage.goto(`${BASE}/?dev=1`);
  await lostPage.waitForSelector('#loading.hidden', { timeout: 45_000 });
  const lost = await lostPage.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('#app canvas')!;
    const gl = canvas.getContext('webgl2');
    const extension = gl?.getExtension('WEBGL_lose_context');
    if (!extension) return false;
    extension.loseContext();
    return true;
  });
  expect(lost).toBe(true);
  await expect(lostPage.locator('#error')).toBeVisible({ timeout: 10_000 });
  await expect(lostPage.locator('#error')).toContainText(/context was lost/i);
  await expect(lostPage.locator('#retry-button')).toBeVisible();
  await lostContext.close();
});
