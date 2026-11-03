import { chromium } from '/tmp/pw/node_modules/playwright/index.mjs';
const browser = await chromium.launch({
  headless: true,
  executablePath: '/home/box/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome',
  args: ['--no-sandbox','--autoplay-policy=no-user-gesture-required','--use-gl=angle','--use-angle=swiftshader']
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs=[]; page.on('pageerror', e => errs.push(String(e)));
await page.goto('http://127.0.0.1:8123/', { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForFunction(() => window.__game?.startSolo, { timeout: 90000 });
await page.waitForTimeout(3500);
await page.click('canvas', { force: true }).catch(()=>{});

await page.evaluate(() => {
  window.__game.startSolo('wilds', 42);
  document.getElementById('tut')?.classList.add('hidden');
  document.getElementById('msg').style.opacity = 0;
});
await page.waitForTimeout(2000);

// 1) Kill AI → cannon path, no BOOM banner
const kill = await page.evaluate(() => {
  const g = window.__game;
  const victim = g.ents.find(e => e.alive && !e.isPlayer && !e.isDummy);
  const n0 = g.announcements.length;
  const pending0 = g.pendingReel().length;
  g.kill(victim, g.player);
  const anns = g.announcements.slice(n0);
  const boom = anns.filter(a => /BOOM|has fallen/i.test(a));
  const msg = document.getElementById('msg').textContent || '';
  return {
    boomAnns: boom,
    msgHasBoom: /BOOM|has fallen/i.test(msg),
    pending: g.pendingReel().length,
    pendingGrew: g.pendingReel().length > pending0,
    count: document.getElementById('count')?.textContent,
    name: victim.name, d: victim.d
  };
});
console.log('kill', kill);
if (kill.boomAnns.length || kill.msgHasBoom) throw new Error('BOOM banner still shown');
if (!kill.pendingGrew) throw new Error('death not queued for reel');

// 2) Night → anthem + names in strip
const night = await page.evaluate(() => {
  const g = window.__game;
  g.setTime(50); g.step(0.05);
  g.setTime(90); g.step(0.15);
  const reel = document.getElementById('nightReel');
  const name = document.getElementById('reelName')?.textContent;
  const dist = document.getElementById('reelDist')?.textContent;
  return {
    anthem: g.anthemPlaying(),
    night: g.isNight(),
    reelOn: reel?.classList.contains('on'),
    reelHidden: reel?.classList.contains('hidden'),
    name, dist,
    pendingLeft: g.pendingReel().length,
    annsNight: g.announcements.filter(a => /BOOM|has fallen|night has/i.test(a))
  };
});
console.log('night', night);
if (!night.anthem) throw new Error('anthem missing');
if (night.reelHidden || !night.name) throw new Error('reel not showing names');
if (night.annsNight.length) throw new Error('bad anns: '+night.annsNight);

await page.waitForTimeout(500);
await page.screenshot({ path: '/workspace/shots/cannon-night-reel.png' });

// 3) Mutts not every night — simulate nights by calling take-night logic
const mutts = await page.evaluate(() => {
  const g = window.__game;
  // fresh solo for clean mutt counters
  g.startSolo('wilds', 99);
  document.getElementById('tut')?.classList.add('hidden');
  const dayLen = 150;
  const releases = [];
  // Force consider 8 nights: set time into each night, step once
  for (let day = 1; day <= 8; day++) {
    const before = g.muttStats().releases;
    // day fraction 0.6 = night (isNight: p>.55 && p<.95)
    g.setTime(day * dayLen + dayLen * 0.6);
    // animalsStep needs running; stepWorld triggers it
    for (let i = 0; i < 5; i++) g.step(0.2);
    const after = g.muttStats().releases;
    releases.push({ day, before, after, fired: after > before, lastDay: g.muttStats().lastDay });
  }
  const firedNights = releases.filter(r => r.fired).length;
  return { releases, firedNights, total: g.muttStats().releases };
});
console.log('mutts', JSON.stringify(mutts, null, 2));
if (mutts.firedNights >= 7) throw new Error('mutts still nearly every night: '+mutts.firedNights);
if (mutts.firedNights > 5) throw new Error('mutts too frequent: '+mutts.firedNights+'/8');

// Practice: no mutts
const prac = await page.evaluate(() => {
  const g = window.__game;
  g.startPractice('wilds', 1);
  document.getElementById('tut')?.classList.add('hidden');
  const dayLen = 150;
  let fired = 0;
  for (let day = 1; day <= 5; day++) {
    const b = g.muttStats().releases;
    g.setTime(day * dayLen + dayLen * 0.6);
    for (let i = 0; i < 5; i++) g.step(0.2);
    if (g.muttStats().releases > b) fired++;
  }
  return { fired, releases: g.muttStats().releases };
});
console.log('practice mutts', prac);
if (prac.fired > 0) throw new Error('mutts in practice');

const bad = errs.filter(e => !/favicon|PeerJS|AudioContext|WebGL/i.test(e));
console.log('errors', bad);
if (bad.length) throw new Error(bad.join('\n'));
console.log('CANNON+MUTT TEST OK');
await browser.close();
