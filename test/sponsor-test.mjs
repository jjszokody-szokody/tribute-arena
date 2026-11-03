import { chromium } from '/tmp/pw/node_modules/playwright/index.mjs';
import fs from 'fs';
const SHOTS='/workspace/shots';
const browser = await chromium.launch({
  headless: true,
  executablePath: '/home/box/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome',
  args: ['--use-gl=angle','--use-angle=swiftshader','--no-sandbox','--autoplay-policy=no-user-gesture-required']
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs=[];
page.on('pageerror', e => errs.push(String(e)));
await page.goto('http://127.0.0.1:8123/', { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForFunction(() => window.__game?.forceGift, { timeout: 90000 });
await page.waitForTimeout(3500);
await page.click('canvas', { force: true }).catch(()=>{});

await page.evaluate(() => {
  window.__game.startSolo('wilds', 42);
  document.getElementById('tut')?.classList.add('hidden');
  document.getElementById('msg').style.opacity = 0;
});
await page.waitForTimeout(2500);

const drop = await page.evaluate(() => {
  const g = window.__game;
  g.killFar();
  g.setFavor(80);
  g.tp(20, 0, 0);
  const r = g.forceGift({ favor: 80, contents: ['medicine', 'food'], instant: false });
  for (let i = 0; i < 130; i++) g.step(0.05);
  const list = g.gifts();
  return { r, list, favor: g.getFavor(), favorBar: document.getElementById('favor')?.style.width };
});
console.log('drop', JSON.stringify(drop));
if (!drop.list.length && !drop.r) throw new Error('no gift dropped');
const landed = drop.list.find(x => x.landed) || drop.list[0];
if (!landed) throw new Error('gift missing after fall');

// camera on parachute
await page.evaluate((gft) => {
  const g = window.__game;
  const gift = g.gifts()[0];
  if (gift) {
    g.tp(gift.x - 4, gift.z, 0);
    g.yaw(Math.PI / 2 - Math.PI);
    g.player.dir = Math.PI / 2;
    g.setCam('third');
    g.pitch(-0.2);
  }
}, landed);
await page.waitForTimeout(600);
await page.screenshot({ path: SHOTS + '/sponsor-parachute.png' });

const pick = await page.evaluate(() => {
  const g = window.__game;
  const gift = g.gifts().find(x => x.landed) || g.gifts()[0];
  if (gift) g.tp(gift.x, gift.z, 0);
  for (let i = 0; i < 5; i++) g.step(0.05);
  const hp0 = g.player.hp;
  g.player.hp = 40;
  const ok = g.openNearestGift();
  return { ok, hp0: 40, hp1: g.player.hp, favor: g.getFavor(), left: g.gifts().length, anns: g.announcements.slice(-4) };
});
console.log('pick', pick);
if (!pick.ok) throw new Error('failed to open gift');
if (!(pick.hp1 > pick.hp0)) throw new Error('medicine did not heal');

await page.waitForTimeout(400);
await page.screenshot({ path: SHOTS + '/sponsor-opened.png' });

// HUD favor
const hud = await page.evaluate(() => {
  window.__game.setFavor(72);
  for (let i = 0; i < 3; i++) window.__game.step(0.05);
  return {
    width: document.getElementById('favor')?.style.width,
    text: document.getElementById('hud')?.innerText?.slice(0, 200),
    aid: !!document.getElementById('aidBtn') && !document.getElementById('aidBtn').classList.contains('hidden')
  };
});
console.log('hud', hud);
await page.screenshot({ path: SHOTS + '/sponsor-hud-favor.png' });

// request aid
const aid = await page.evaluate(() => {
  const g = window.__game;
  g.setFavor(60);
  g.requestAid();
  for (let i = 0; i < 100; i++) g.step(0.05);
  return { favor: g.getFavor(), gifts: g.gifts().length, anns: g.announcements.filter(a => /sponsor|plea|favor|gift/i.test(a)).slice(-5) };
});
console.log('aid', aid);

// emergency-style gift
const emerg = await page.evaluate(() => {
  const g = window.__game;
  g.setFavor(70);
  g.player.hp = 15;
  const r = g.forceGift({ favor: 70, emerg: true, contents: ['medicine'], instant: true });
  const gift = g.gifts()[0];
  if (gift) g.tp(gift.x, gift.z, 0);
  const ok = g.openNearestGift();
  return { hp: g.player.hp, r, ok, left: g.gifts().length };
});
console.log('emerg', emerg);
if (!(emerg.hp > 50)) throw new Error('emergency medicine weak');

const bad = errs.filter(e => !/favicon|PeerJS|AudioContext|WebGL/i.test(e));
console.log('errors', bad);
fs.writeFileSync(SHOTS + '/sponsor-test-log.json', JSON.stringify({ drop, pick, hud, aid, emerg, errs: bad }, null, 2));
await browser.close();
if (bad.length > 2) process.exit(2);
console.log('SPONSOR TEST OK');
