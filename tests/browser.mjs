import assert from 'node:assert/strict';
import test, { before, after } from 'node:test';
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import { listen } from '../scripts/serve.mjs';
let browser, server, url;
before(async () => {
  server = await listen(0);
  url = 'http://127.0.0.1:' + server.address().port + '/';
  browser = await chromium.launch({
    channel: process.env.CHANNEL || undefined,
    args: ['--enable-unsafe-swiftshader'],
  });
});
after(async () => {
  await browser?.close();
  server?.close();
});
async function open(t, width = 1280, height = 800, lang = 'en', mobile = width < 960, prepare) {
  const page = await browser.newPage({
    viewport: { width, height },
    isMobile: mobile,
    hasTouch: mobile,
    locale: lang === 'sk' ? 'sk-SK' : 'en-US',
  });
  const faults = [];
  page.on('pageerror', (err) => faults.push(err.message));
  page.on('request', (req) => {
    if (
      !req.url().startsWith(url) &&
      !req.url().startsWith('data:') &&
      !req.url().startsWith('blob:')
    )
      faults.push(req.url());
  });
  t.after(async () => {
    await page.close();
    assert.deepEqual(faults, []);
  });
  page.setDefaultTimeout(7500);
  if (prepare) await prepare(page);
  await page.goto(url + '?lang=' + lang);
  await page.waitForSelector('body[data-ready=true]');
  await page.evaluate(() => document.fonts.ready);
  await fits(page);
  return page;
}
async function fits(page) {
  const overflow = await page.evaluate(() =>
    [...document.querySelectorAll('button,select,input,h1')]
      .filter((e) => e.offsetWidth && e.getBoundingClientRect().right > innerWidth + 1)
      .map((e) => e.id || e.textContent)
  );
  assert.deepEqual(overflow, []);
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    page.viewportSize().width
  );
}
async function save(page, selector, extension) {
  const [event] = await Promise.all([page.waitForEvent('download'), page.click(selector)]);
  assert.ok(event.suggestedFilename().endsWith(extension));
  const buffer = await readFile(await event.path());
  assert.ok(buffer.length > 0);
  return buffer;
}
async function setRange(page, selector, value) {
  await page.locator(selector).evaluate((el, n) => {
    el.value = n;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
}

import { system, advance } from '../src/physics.ts';
import { plan, comparisonCSV } from '../src/planner.ts';
const fresh = system(0),
  opts = { subject: 1, target: 2, along: 1.25, left: 0, burn: 36 };
const current = (p) => p.evaluate(() => JSON.parse(localStorage['ib.orbits.1']));
function match(world, expected) {
  assert.equal(world.bodies.length, expected.bodies.length);
  assert.ok(Math.abs(world.time - expected.time) < 1e-10);
  world.bodies.forEach((b, i) =>
    Object.entries(b).forEach(([k, value]) =>
      assert.ok(Math.abs(expected.bodies[i][k] - value) < 1e-8, 'Mismatch ' + i + ' ' + k)
    )
  );
}
function parseRows(file) {
  return file
    .toString()
    .trim()
    .split('\r\n')
    .map((l) => l.split(','));
}
async function burnPoint(page) {
  const b = await page.locator('#space').boundingBox(),
    scale = Math.min(b.width / 8.35, b.height / 7.3);
  const [x, y] = plan(fresh, opts).paths.proposed[opts.burn].position;
  return [b.x + b.width / 2 + x * scale, b.y + b.height / 2 - y * scale];
}
test('Preview compares the same two bodies at matching times. Apply, run, undo and exports match the integrator', async (t) => {
  const p = await open(t),
    expected = plan(fresh, opts);
  await p.click('#navigator');
  assert.equal(await p.inputValue('#target'), '2');
  assert.equal(await p.textContent('#closest'), '0.321 u');
  assert.equal(await p.textContent('#baselineMin'), '0.479 u');
  await p.click('#baselineMin');
  assert.equal(+(await p.inputValue('#seek')), expected.referenceMin);
  await p.click('#closest');
  assert.equal(+(await p.inputValue('#seek')), expected.proposedMin);
  assert.equal(await p.textContent('#when'), '+0.750 t');
  const report = await save(p, '#report', '.csv');
  const rows = parseRows(report);
  assert.equal(rows.length, 194);
  assert.equal(rows[37][3], '1');
  const independent = comparisonCSV(expected)
    .trim()
    .split('\r\n')
    .map((l) => l.split(','));
  for (let i = 1; i < rows.length; i++)
    for (let j = 0; j < 16; j++) assert.ok(Math.abs(+rows[i][j] - +independent[i][j]) < 1e-6);
  match(await current(p), fresh);
  await p.click('#commit');
  match(await current(p), expected.checkpoint);
  await p.click('#run');
  await p.waitForFunction(
    () => parseFloat(document.querySelector('#time').innerText.slice(1)) > 0.4
  );
  await p.click('#run');
  await p.click('#rollback');
  match(await current(p), fresh);
  match(JSON.parse(await save(p, '#save', '.json')), fresh);
  assert.equal(parseRows(await save(p, '#csv', '.csv')).length, 385 * fresh.bodies.length + 1);
  assert.ok((await save(p, '#png', '.png')).readUInt32BE(16) > 500);
});
test('Drag the burn vector, reset with Escape and apply a zero-change preview safely', async (t) => {
  const p = await open(t, 1200, 820, 'sk');
  await p.focus('#space');
  await p.keyboard.press('m');
  const [x, y] = await burnPoint(p);
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + 42, y - 45, { steps: 5 });
  assert.notEqual(await p.inputValue('#along'), '1.25');
  await p.keyboard.press('Escape');
  await p.mouse.up();
  assert.equal(await p.inputValue('#along'), '1.25');
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + 27, y + 37, { steps: 3 });
  await p.mouse.up();
  const along = +(await p.inputValue('#along')),
    left = +(await p.inputValue('#left'));
  assert.notEqual(left, 0);
  assert.notEqual(along, 1.25);
  await p.click('#commit');
  match(await current(p), plan(fresh, { ...opts, along, left }).checkpoint);
  await p.click('#rollback');
  await p.click('#navigator');
  await p.click('#neutral');
  assert.ok(await p.isDisabled('#commit'));
  assert.equal(await p.textContent('#old'), await p.textContent('#proposed'));
});
test('Selecting, launching and editing bodies preserves untouched fields. Keyboard playback and reverse undo a step', async (t) => {
  const p = await open(t, 1000, 760);
  await p.focus('#space');
  await p.keyboard.press('ArrowRight');
  assert.equal(await p.inputValue('#object'), '2');
  await p.keyboard.press('Period');
  await p.click('#reverse');
  await p.click('#step');
  match(await current(p), fresh);
  await p.click('#reverse');
  const b = await p.locator('#space').boundingBox();
  await p.mouse.move(b.x + 80, b.y + 140);
  await p.mouse.down();
  await p.mouse.move(b.x + 180, b.y + 200, { steps: 5 });
  await p.mouse.up();
  assert.equal((await current(p)).bodies.length, 6);
  await p.fill('#x', '2.1');
  await p.fill('#mass', '0.25');
  await p.click('#apply');
  const edited = (await current(p)).bodies.at(-1);
  assert.equal(edited.mass, 0.25);
  assert.equal(edited.x, 2.1);
  await p.click('#drop');
  match(await current(p), fresh);
  await p.fill('#mass', '-1');
  await p.click('#apply');
  match(await current(p), fresh);
  await p.waitForSelector('.notice-toast');
  await p.click('#frame');
  await p.check('#track');
  await p.click('#home');
  assert.equal(await p.isChecked('#track'), false);
});
test('At 320 px a touch user changes target, schedules a burn, exports and rolls back', async (t) => {
  const p = await open(t, 320, 640, 'sk');
  await p.tap('#navigator');
  await fits(p);
  await p.selectOption('#target', '0');
  await setRange(p, '#burn', 18);
  await setRange(p, '#left', -0.55);
  await p.tap('#seek');
  await fits(p);
  const report = parseRows(await save(p, '#report', '.csv'));
  assert.equal(report[19][2], '1');
  assert.equal(report[19][3], '1');
  await p.tap('#commit');
  match(await current(p), plan(fresh, { ...opts, burn: 18, target: 0, left: -0.55 }).checkpoint);
  await fits(p);
  await p.tap('#rollback');
  match(await current(p), fresh);
  await p.tap('#add');
  assert.equal((await current(p)).bodies.length, 6);
  await p.tap('#drop');
});
test('Real touch movement can adjust the burn. Landscape supports all presets, invalid imports, one and fourteen bodies', async (t) => {
  const p = await open(t, 390, 840, 'en');
  await p.tap('#navigator');
  const [x, y] = await burnPoint(p),
    session = await p.context().newCDPSession(p);
  const touch = (type, points) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  await touch('touchStart', [{ x, y }]);
  await touch('touchMove', [{ x: x - 30, y: y - 30 }]);
  await touch('touchEnd', []);
  assert.notEqual(+(await p.inputValue('#left')), 0);
  await p.setViewportSize({ width: 825, height: 390 });
  for (const v of ['1', '2', '3', '0']) {
    await p.selectOption('#preset', v);
    await p.tap('#navigator');
    await fits(p);
  }
  const load = (world) =>
    p.setInputFiles('#file', {
      name: 'input.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(world)),
    });
  await load({ time: 0, bodies: [] });
  await p.waitForSelector('.notice-toast');
  match(await current(p), fresh);
  const one = { time: 0, bodies: [fresh.bodies[0]] };
  await load(one);
  await p.waitForSelector('#navigator:disabled');
  await p.tap('#step');
  advance(one, 6);
  match(await current(p), one);
  const bodies = Array.from({ length: 14 }, (_, i) => ({
    id: i + 1,
    mass: 0.15,
    x: i - 6,
    y: 1,
    vx: 0.5,
    vy: 1,
  }));
  await load({ time: 0, bodies });
  await p.waitForSelector('#add:disabled');
  await p.tap('#navigator');
  await fits(p);
  assert.equal(parseRows(await save(p, '#report', '.csv')).length, 194);
});
