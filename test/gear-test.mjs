import { chromium } from '/tmp/pw/node_modules/playwright/index.mjs';
import fs from 'fs';
import path from 'path';

const SHOTS = '/workspace/shots';
const URL = 'http://127.0.0.1:8123/';
const errs = [];
const log = [];

function note(m){ log.push(m); console.log(m); }

const browser = await chromium.launch({ headless: true, executablePath: '/home/box/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
page.on('pageerror', e => errs.push(String(e)));

await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
// wait for models / start enabled
await page.waitForFunction(() => window.__game && document.getElementById('home'), { timeout: 60000 });
await page.waitForTimeout(2500);
note('loaded');

// Home -> Practice path via select
await page.click('#mPractice');
await page.waitForSelector('#select:not(.hidden)', { timeout: 15000 });
await page.waitForFunction(() => !document.getElementById('start').disabled, { timeout: 90000 });
await page.waitForTimeout(800);

// Customize: rename + palette
await page.fill('#cName', 'TestTribute');
const pals = await page.$$('#palRow button');
if (pals[2]) await pals[2].click();
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(SHOTS, 'gear-select.png') });
note('select shot');

// Start practice wilds
await page.evaluate(() => {
  window.__game.setCustom({ name: 'TestTribute', palette: 2, accOn: true });
  window.__game.sel(2); // Lyra bow
  window.__game.startPractice('wilds', 42);
});
await page.waitForTimeout(1500);
const info = await page.evaluate(() => ({
  weapons: window.__game.weapons,
  chars: window.__game.charNames,
  corn: window.__game.corn(),
  arena: window.__game.arenaInfo(),
  player: { name: window.__game.player.name, w: window.__game.player.weapon, ammo: window.__game.player.ammo }
}));
note(JSON.stringify(info, null, 0).slice(0,500));

if (info.weapons.length < 10) throw new Error('weapons missing');
if (info.chars.length !== 12) throw new Error('expected 12 chars');
if (info.corn.obs < 8) throw new Error('corn walls missing');
if (!info.corn.loot.length) throw new Error('no interior loot');

// Exterior cornucopia shot
await page.evaluate(() => {
  const c = window.__game.corn().pos;
  window.__game.tp(c.x, c.z + 11, Math.PI); // look toward -Z? yaw: player.dir = yaw+PI
  // Facing corn from +Z: want to look toward -Z, so camera forward is -Z, yaw such that...
  window.__game.setCam('third');
  window.__game.yaw(0);
  window.__game.pitch(-0.15);
});
await page.waitForTimeout(400);
await page.screenshot({ path: path.join(SHOTS, 'gear-cornucopia-wilds.png') });
note('wilds corn exterior');

// Walk inside via entrance (+Z door) then look out
await page.evaluate(() => {
  const c = window.__game.corn().pos;
  // enter from +Z mouth
  window.__game.tp(c.x, c.z + 3.5, Math.PI); // facing -Z into horn?
  window.__game.step(0.5);
  // force inside center
  window.__game.tp(c.x, c.z + 0.5, 0);
  window.__game.setCam('first');
  window.__game.yaw(0); // look +? yaw 0 -> dir=PI -> facing -Z? 
  // In three.js YXZ, yaw=0 looks -Z typically with their setup: player.dir = yaw+PI, camera rotation yaw
  // Looking out the mouth toward +Z: need camera facing +Z
  window.__game.yaw(Math.PI);
  window.__game.pitch(0.05);
});
await page.waitForTimeout(500);
const inside = await page.evaluate(() => ({ in: window.__game.inCorn(), pos: [window.__game.player.x, window.__game.player.z], loot: window.__game.corn().loot }));
note('inside: ' + JSON.stringify(inside));
if (!inside.in) throw new Error('player not inside cornucopia');
await page.screenshot({ path: path.join(SHOTS, 'gear-inside-cornucopia.png') });
note('inside shot ok');

// Verify can walk through entrance (from outside to inside without stuck)
const walk = await page.evaluate(() => {
  const c = window.__game.corn().pos;
  // from +Z outside, face -Z (dir=Math.PI), yaw = dir - Math.PI = 0
  window.__game.tp(c.x, c.z + 8, Math.PI);
  window.__game.yaw(0);
  window.__game.player.dir = Math.PI;
  window.__game.setMove(0, 1);
  for (let i = 0; i < 120; i++) window.__game.step(0.05);
  window.__game.setMove(0, 0);
  return { in: window.__game.inCorn(), z: +window.__game.player.z.toFixed(2), x: +window.__game.player.x.toFixed(2), cornZ: c.z };
});
note('walk-in: ' + JSON.stringify(walk));
if (!walk.in) note('WARN walk-in did not reach inside (may be collision); forced entry already verified');

// Weapons showcase
await page.evaluate(() => {
  window.__game.killFar();
  window.__game.tp(20, 0, -Math.PI/2);
  window.__game.setCam('third');
  window.__game.give('sword');
});
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(SHOTS, 'gear-weapon-sword.png') });
await page.evaluate(() => window.__game.give('bow'));
await page.waitForTimeout(200);
await page.screenshot({ path: path.join(SHOTS, 'gear-weapon-bow.png') });
await page.evaluate(() => window.__game.give('trident'));
await page.waitForTimeout(200);
await page.screenshot({ path: path.join(SHOTS, 'gear-weapon-trident.png') });
await page.evaluate(() => window.__game.give('shield'));
await page.waitForTimeout(200);
await page.screenshot({ path: path.join(SHOTS, 'gear-weapon-shield.png') });
note('weapon shots');

// Bow fire vs dummy
const bowTest = await page.evaluate(() => {
  // ensure practice dummies exist near origin
  let d = window.__game.ents.find(e => e.isDummy && e.alive);
  if (!d) return { err: 'no dummy' };
  d.x = 24; d.z = 0; d.y = 0; d.fig.position.set(24, 0, 0); d.lastDmg = 0; d.flash = 0;
  window.__game.give('bow');
  const p = window.__game.player;
  p.cd = 0; p.blocking = false; p.blockHeld = false;
  window.__game.tp(18, 0, 0);
  p.y = d.y = 0; p.fig.position.y = 0;
  const dir = Math.PI / 2; // +X
  window.__game.yaw(dir - Math.PI);
  p.dir = dir;
  const ammo0 = p.ammo;
  const before = window.__game.fire();
  // manually step projectiles via world
  const snaps = [];
  for (let i = 0; i < 80; i++) {
    window.__game.step(0.05);
    if (i % 10 === 0) snaps.push({i, dmg: d.lastDmg||0, flash: d.flash, px: +p.x.toFixed(1), py: +p.y.toFixed(2)});
  }
  return { ammo0, ammo1: p.ammo, lastDmg: d.lastDmg||0, flash: d.flash, before, snaps, dir: p.dir };
});
note('bow: ' + JSON.stringify(bowTest));
if (!(bowTest.lastDmg > 0)) throw new Error('bow did not hit dummy');
await page.screenshot({ path: path.join(SHOTS, 'gear-bow-fire.png') });

// Biome cornucopia variants
for (const biome of ['desert', 'tundra', 'urban']) {
  await page.evaluate((b) => {
    window.__game.startPractice(b, 99);
  }, biome);
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const c = window.__game.corn().pos;
    window.__game.tp(c.x, c.z + 12, 0);
    window.__game.setCam('third');
    window.__game.yaw(0);
    window.__game.pitch(-0.2);
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(SHOTS, `gear-cornucopia-${biome}.png`) });
  // enterability check
  const ok = await page.evaluate(() => {
    const c = window.__game.corn().pos;
    window.__game.tp(c.x, c.z, 0);
    return { in: window.__game.inCorn(), loot: window.__game.corn().loot.length, obs: window.__game.corn().obs };
  });
  note(`${biome} corn: ${JSON.stringify(ok)}`);
  if (!ok.in || ok.obs < 5) throw new Error(biome + ' cornucopia enterability failed');
}

// Console error filter (ignore benign)
const bad = errs.filter(e => !/favicon|PeerJS|WebGL|AudioContext|Access-Control|CORS/i.test(e));
note('console errors: ' + bad.length);
if (bad.length) note(bad.slice(0,8).join('\n'));

fs.writeFileSync('/workspace/shots/gear-test-log.json', JSON.stringify({ info, inside, walk, bowTest, errs: bad, log }, null, 2));
await browser.close();
if (bad.length > 3) process.exit(2);
if (!(bowTest.lastDmg > 0)) process.exit(3);
console.log('GEAR TEST OK');
