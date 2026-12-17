import { test, expect } from '@playwright/test';

test('registry, path normals, shared starts, zoom, walk and aerial movement', async ({page}) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/?start=academic-core');
  await page.waitForSelector('#loading.hidden');
  await expect(page.locator('#title-spawn')).toHaveValue('academic-core');
  const result = await page.evaluate(() => {
    const d = window.__SNU_DEV__!;
    const map = d.map!;
    const missing = map.directory.filter(row => row.geometry_ref && !map.places.some(p => p.id === row.geometry_ref));
    const faces = ['roads-asphalt','paths-brick-paving'].map(name => {
      const geo = (d.scene.getObjectByName(name) as import('three').Mesh).geometry;
      const normal = geo.getAttribute('normal');
      for (let i = 0; i < normal.count; i++) if (normal.getY(i) < .99) return false;
      return true;
    });
    d.startExplore('library-forecourt');
    return {missing,faces,count:map.directory.length};
  });
  expect(result).toEqual({missing:[],faces:[true,true],count:64});
  await page.keyboard.press('r');
  await page.waitForFunction(() => window.__SNU_DEV__!.player!.rope.visible, null, {timeout:3000});
  await page.keyboard.press('r');
  await page.keyboard.press('g');
  await page.keyboard.down('Space');
  await page.waitForFunction(() => window.__SNU_DEV__!.player!.y > 8);
  await page.keyboard.up('Space');
  await page.keyboard.press('g');
  await page.waitForFunction(() => window.__SNU_DEV__!.player!.grounded);
  await page.keyboard.press('m');
  await page.fill('#map-search','Tower 6');
  await expect(page.locator('#map-results')).toContainText('Location unconfirmed');
  await page.fill('#map-search','Inner Gate');
  await expect(page.locator('#map-results')).toContainText('Estimated');
  await page.fill('#map-search','Sunderbans');
  await expect(page.locator('#map-results')).toContainText('Estimated');
  await page.click('[data-zoom="1.4"]');
  await expect(page.locator('#fullmap')).toHaveCSS('transform', /matrix\(1.4/);
  await page.click('#tour');
  await expect(page.locator('#map-overlay')).toBeHidden();
  expect(await page.evaluate(() => window.__SNU_DEV__!.ui!.getDestination())).toBeTruthy();
  await page.keyboard.press('m');
  await page.fill('#map-search','Central Library');
  await page.locator('.result-row.destination').first().click();
  await expect(page.locator('#guide-info')).toContainText('canopy');
  await page.click('#visit');
  expect(await page.evaluate(() => {
    const d = window.__SNU_DEV__!;
    const p = d.playerState()!;
    return d.collisionWorld!.isFree(p.x,p.z,.36);
  })).toBeTruthy();
  expect(errors).toEqual([]);
});

test('High fixed library spawn at DPR 2', async ({ browser }) => {
  const page = await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:2});
  await page.goto('/?dev=1');
  await page.waitForSelector('#loading.hidden');
  const metrics = await page.evaluate(async () => {
    const d = window.__SNU_DEV__!;
    d.setQuality('high');
    d.startExplore('library-forecourt');
    await d.bench(10);
    const times: number[] = [];
    let prev = performance.now();
    for (let i=0;i<91;i++) {
      const now = await new Promise<number>(resolve => requestAnimationFrame(resolve));
      if (i) times.push(now-prev);
      prev=now;
    }
    times.sort((a,b)=>a-b);
    const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    return {bench:await d.bench(60),p50:times[45],p95:times[85],fps:90000/times.reduce((a,b)=>a+b),
      pixels:document.querySelector('canvas')!.width,heap:(performance as any).memory?.usedJSHeapSize,
      loadedAt: resources.find(r=>r.name.includes('campus.geojson'))?.responseEnd};
  });
  console.log('SPAWN',JSON.stringify(metrics));
  expect(metrics.bench.glError).toBe(0);
  await page.screenshot({path:'research/screenshots/spawn-high.jpg',quality:87});
  await page.close();
});
