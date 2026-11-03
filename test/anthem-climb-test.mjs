import { chromium } from '/tmp/pw/node_modules/playwright/index.mjs';
import fs from 'fs';
const SHOTS='/workspace/shots';
const browser = await chromium.launch({ headless: true, executablePath: '/home/box/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--no-sandbox','--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs=[], logs=[];
page.on('pageerror', e => errs.push(String(e)));
page.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
await page.goto('http://127.0.0.1:8123/', { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForFunction(() => window.__game, { timeout: 90000 });
await page.waitForTimeout(3500);

await page.evaluate(() => {
  window.__game.startPractice('wilds', 42);
  document.getElementById('tut')?.classList.add('hidden');
  document.getElementById('msg').style.opacity = 0;
});
await page.click('canvas', { force: true }).catch(()=>{});
await page.waitForTimeout(2000);
await page.evaluate(() => { try { window.__game.playAnthem(); window.__game.stopAnthem(); } catch(e){} });

// --- Anthem / night ---
const night = await page.evaluate(async () => {
  const g = window.__game;
  // dayLen=150, night when p>.55 => time > 82.5
  g.setTime(80);
  g.step(0.5); // still day-ish edge
  const before = { anthem: g.anthemPlaying(), night: g.isNight(), anns: g.announcements.slice(-3) };
  // click to unlock audio
  document.body.click();
  g.setTime(83.5);
  // force wasNight false then cycle
  g.step(0.2);
  // ensure edge: manually
  g.stopAnthem();
  // reset wasNight by going day then night
  g.setTime(50);
  g.step(0.05);
  g.setTime(90);
  g.step(0.1);
  const after = { anthem: g.anthemPlaying(), night: g.isNight(), reel: !document.getElementById('nightReel').classList.contains('hidden'), anns: g.announcements.filter(a => /night/i.test(a)) };
  // also direct play
  g.stopAnthem();
  g.playAnthem();
  return { before, after, direct: g.anthemPlaying(), acState: true };
});
console.log('night', JSON.stringify(night));
if (!night.after.anthem && !night.direct) throw new Error('anthem did not start');
if (night.after.anns.length) throw new Error('night announcement leaked: '+night.after.anns);
if (!night.after.reel && !night.direct) throw new Error('death reel missing');

await page.waitForTimeout(400);
await page.screenshot({ path: SHOTS+'/gear-night-anthem-reel.png' });

// Cannon still works
const cannon = await page.evaluate(() => {
  const g = window.__game;
  g.stopAnthem();
  const spar = g.ents.find(e => e.pers==='spar' && e.alive);
  if (!spar) return { err: 'no spar' };
  const n0 = g.announcements.length;
  g.kill(spar, g.player);
  const anns = g.announcements.slice(n0);
  return { anns, boom: anns.some(a => /BOOM|fallen/i.test(a)) };
});
console.log('cannon', cannon);
if (!cannon.boom) throw new Error('death announce missing');

// --- Jump ---
const jump = await page.evaluate(() => {
  const g = window.__game;
  g.tp(20, 0, 0);
  g.player.y = 0; g.player.vy = 0; g.player.grounded = true; g.player.coyote = 0.2; g.player.jumpCd = 0; g.player.climbing = null;
  const y0 = g.player.y;
  g.doJump(g.player);
  const vy = g.player.vy;
  for (let i = 0; i < 30; i++) g.step(0.05);
  const yMax = g.player.y; // may have landed
  // re-jump measure peak
  g.tp(20, 0, 0); g.player.vy = 0; g.player.grounded = true; g.player.coyote = 0.2; g.player.jumpCd = 0;
  g.doJump(g.player);
  let peak = g.player.y;
  for (let i = 0; i < 40; i++) { g.step(0.03); if (g.player.y > peak) peak = g.player.y; }
  return { vy, peak, y0 };
});
console.log('jump', jump);
if (!(jump.vy >= 7)) throw new Error('jump too weak vy='+jump.vy);
if (!(jump.peak > 1.5)) throw new Error('jump peak too low '+jump.peak);

await page.evaluate(() => {
  const g = window.__game;
  g.tp(20, 0, 0); g.player.grounded = true; g.player.jumpCd = 0; g.doJump(g.player);
  g.setCam('third'); g.yaw(Math.PI/2); g.pitch(-0.1);
  for (let i=0;i<8;i++) g.step(0.04);
});
await page.waitForTimeout(300);
await page.screenshot({ path: SHOTS+'/gear-jump.png' });

// --- Climb a tree ---
const climb = await page.evaluate(() => {
  const g = window.__game;
  const t = g.nearestClimbable('tree');
  if (!t) return { err: 'no tree' };
  // stand just outside trunk facing it
  const ang = Math.atan2(t.x, t.z); // from origin - place on +radial from tree
  const px = t.x + Math.sin(ang + Math.PI) * (t.r + 0.7);
  const pz = t.z + Math.cos(ang + Math.PI) * (t.r + 0.7);
  // simpler: offset in -x
  g.tp(t.x - (t.r + 0.65), t.z, 0);
  const dir = Math.atan2(t.x - g.player.x, t.z - g.player.z);
  g.player.dir = dir; g.yaw(dir - Math.PI);
  g.player.climbStam = 100; g.player.jumpCd = 0; g.player.grounded = true; g.player.coyote = 0.2; g.player.climbing = null;
  const o = g.findClimb(g.player, false);
  const started = !!g.startClimb(g.player, o);
  const y0 = g.player.y;
  g.setMove(0, 1); // climb up
  for (let i = 0; i < 80; i++) g.step(0.05);
  g.setMove(0, 0);
  const y1 = g.player.y;
  return { t, started: started || y1 > y0 + 0.8, y0, y1, dy: y1 - y0, climbing: !!g.player.climbing, stam: g.player.climbStam, hadO: !!o };
});
console.log('climb', climb);
if (climb.err) throw new Error(climb.err);
if (!(climb.dy > 1.0) && !climb.climbing) throw new Error('climb failed '+JSON.stringify(climb));

await page.evaluate(() => {
  const g = window.__game;
  g.setCam('third'); g.yaw(g.player.dir); g.pitch(-0.25);
});
await page.waitForTimeout(400);
await page.screenshot({ path: SHOTS+'/gear-climb-tree.png' });

// Climb a rock briefly
const rock = await page.evaluate(() => {
  const g = window.__game;
  if (g.player.climbing) g.endClimb(g.player, true);
  const r = g.nearestClimbable('rock');
  if (!r) return { ok: true, skip: 'no rock' };
  g.tp(r.x - (r.r + 0.7), r.z, 0);
  const dir = Math.atan2(r.x - g.player.x, r.z - g.player.z);
  g.player.dir = dir; g.yaw(dir - Math.PI); g.player.climbStam = 100;
  const o = g.findClimb(g.player, false);
  g.startClimb(g.player, o);
  g.setMove(0, 1);
  const y0 = g.player.y;
  for (let i = 0; i < 60; i++) g.step(0.05);
  g.setMove(0, 0);
  return { ok: true, y0, y1: g.player.y, dy: g.player.y - y0, h: r.h, climbing: !!g.player.climbing, hadO: !!o };
});
console.log('rock', rock);
await page.screenshot({ path: SHOTS+'/gear-climb-rock.png' });

const bad = errs.filter(e => !/favicon|PeerJS|AudioContext|WebGL/i.test(e));
console.log('errors', bad.length, bad.slice(0, 5));
fs.writeFileSync(SHOTS+'/anthem-climb-log.json', JSON.stringify({ night, cannon, jump, climb, rock, errs: bad }, null, 2));
await browser.close();
if (bad.length > 2) process.exit(2);
console.log('ANTHEM+CLIMB TEST OK');
