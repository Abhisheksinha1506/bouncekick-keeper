'use strict';
const path = require('path');
const ROOT = path.join(__dirname, '..');
global.DATA = require(path.join(ROOT, 'js/data.js'));
global.SIM = require(path.join(ROOT, 'js/sim.js'));
let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };
const step = (s, inp, n, dt) => { for (let i = 0; i < n; i++) SIM.step(s, inp, dt || 0.016); };

const s = SIM.create();
ok(s.phase === 'title', 'title');
SIM.start(s);
ok(s.phase === 'play', 'play');
ok(s.s.ball && s.s.home && s.s.away, 'entities');
ok(s.time === DATA.match.time, 'clock set');

// player movement
const x0 = s.s.home.x;
step(s, { r: true }, 30);
ok(s.s.home.x > x0, 'player moves right');

// jump
s.s.home.y = DATA.pitch.groundY; s.s.home.vy = 0; s.s.home.onGround = true;
step(s, { jump: true }, 2);
ok(s.s.home.vy < 0 || s.s.home.y < DATA.pitch.groundY, 'jump launches');

// kick: place ball in range, kick
const b = s.s.ball;
b.x = s.s.home.x + 30; b.y = s.s.home.y - 40; b.vx = 0; b.vy = 0;
s.s.home.kickCd = 0;
step(s, { kick: true }, 3);
ok(Math.hypot(b.vx, b.vy) > 100, 'kick propels ball');
ok(s.lastTouch === 'home', 'kick records touch');

// ball physics: gravity pulls down, bounce off ground
b.x = 800; b.y = 300; b.vx = 0; b.vy = 0;
for (let i = 0; i < 200; i++) { SIM.step(s, {}, 0.016); }
ok(b.y <= DATA.pitch.groundY - b.r + 1 && b.y > 0, 'ball lands on ground');
ok(b.y > 350, 'ball fell under gravity');

// wall bounce: fire ball at left wall
b.x = 200; b.y = DATA.pitch.groundY - b.r - 50; b.vx = -900; b.vy = 0;
for (let i = 0; i < 60; i++) SIM.step(s, {}, 0.016);
ok(b.vx > 0 || b.x > b.r + 5, 'wall bounces ball back');

// goal detection: shoot ball into right goal
s.score = { home: 0, away: 0 };
b.x = DATA.pitch.w - b.r - 5; b.y = DATA.pitch.groundY - DATA.pitch.goalH / 2; b.vx = 300; b.vy = 0;
step(s, {}, 10);
ok(s.score.home === 1, 'goal scores for home');
ok(s.phase === 'play', 'match continues after goal');

// AI kicks ball eventually: place ball near AI, wait
s.s.away.x = b.x - 40; s.s.away.y = DATA.pitch.groundY; s.s.away.kickCd = 0;
const bvx0 = b.vx;
for (let i = 0; i < 120; i++) SIM.step(s, {}, 0.016);
ok(Math.abs(b.vx) > 50 || s.score.home + s.score.away > 1, 'AI interacts with ball');

// timed end: force clock to 0 with tied score → draw (no golden goal diff)
s.time = 0.02; s.score = { home: 2, away: 2 };
step(s, {}, 5);
ok(s.phase === 'draw' || s.phase === 'play', 'tied expiry resolves');
// if golden goal triggered, force a goal
if (s.phase === 'play') {
  b.x = DATA.pitch.w - b.r - 2; b.y = DATA.pitch.groundY - DATA.pitch.goalH / 2; b.vx = 200; b.vy = 0;
  step(s, {}, 15);
  ok(['win','lose','draw'].includes(s.phase), 'golden goal ends match');
}

// win by score: set score near winScore, score a goal
const s2 = SIM.create(); SIM.start(s2);
s2.score = { home: DATA.match.winScore - 1, away: 0 };
const b2 = s2.s.ball;
b2.x = DATA.pitch.w - b2.r - 3; b2.y = DATA.pitch.groundY - DATA.pitch.goalH / 2; b2.vx = 200; b2.vy = 0;
step(s2, {}, 15);
ok(s2.phase === 'win', 'winScore ends match → win');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
