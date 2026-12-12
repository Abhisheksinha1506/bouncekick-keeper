'use strict';
// bouncy ball: gravity, ground bounce, friction, spin; players run,
// jump, and kick. First to winScore or most goals when time expires.
const SIM = (() => {
  const P = DATA.pitch;
  function create() { return { phase: 'title', score: { home: 0, away: 0 }, time: DATA.match.time, s: null, msg: '', msgT: 0, shake: 0 }; }
  function mkPlayer(x, dir, isAI) {
    return { x, y: P.groundY, vx: 0, vy: 0, dir, isAI, onGround: true,
      kickCd: 0, stun: 0, face: dir, runPhase: 0 };
  }
  function start(s) {
    s.s = {
      ball: { x: P.w / 2, y: P.groundY - DATA.ball.r * 2, vx: 0, vy: 0, r: DATA.ball.r, spin: 0 },
      home: mkPlayer(P.w * 0.25, 1, false), away: mkPlayer(P.w * 0.75, -1, true),
      parts: [], lastTouch: null,
    };
    s.score = { home: 0, away: 0 }; s.time = DATA.match.time; s.phase = 'play';
    toast(s, 'KICK OFF!');
  }
  function toast(s, m) { s.msg = m; s.msgT = 1.6; }
  function burst(s, x, y, color, n) {
    for (let i = 0; i < n; i++) s.s.parts.push({ x, y, vx: (Math.random() - 0.5) * 260, vy: -Math.random() * 200, t: 0.5, color });
  }
  function goal(s, side) {
    // side 'home' means ball entered LEFT goal (away scored? define: left goal belongs to away defending)
    // ball crossing the LEFT goal line is scored by AWAY (home defends left)
    if (side === 'left') { s.score.away++; toast(s, 'GOAL! AWAY scores'); }
    else { s.score.home++; toast(s, 'GOAL! HOME scores'); }
    burst(s, side === 'left' ? 20 : P.w - 20, P.groundY - P.goalH / 2, '#ffd54f', 30);
    s.shake = 0.5;
    const win = DATA.match.winScore;
    const gg = DATA.match.goldenGoal && s.score.home !== s.score.away;
    if (s.score.home >= win || s.score.away >= win || (s.time <= 0 && gg)) { endMatch(s); return; }
    // reset positions
    const b = s.s.ball;
    b.x = P.w / 2; b.y = P.groundY - b.r * 2; b.vx = 0; b.vy = 0; b.spin = 0;
    s.s.home.x = P.w * 0.25; s.s.home.y = P.groundY; s.s.home.vx = 0; s.s.home.vy = 0;
    s.s.away.x = P.w * 0.75; s.s.away.y = P.groundY; s.s.away.vx = 0; s.s.away.vy = 0;
  }
  function endMatch(s) {
    if (s.score.home > s.score.away) { s.phase = 'win'; toast(s, 'HOME WINS!'); }
    else if (s.score.away > s.score.home) { s.phase = 'lose'; toast(s, 'AWAY WINS'); }
    else { s.phase = 'draw'; toast(s, 'DRAW'); }
    s.msgT = 999;
  }
  function step(s, inp, dt) {
    s.time -= dt;
    if (s.msgT > 0 && s.msgT < 900) s.msgT -= dt;
    if (s.shake > 0) s.shake -= dt;
    for (const pt of s.s.parts) { pt.t -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 900 * dt; }
    s.s.parts = s.s.parts.filter(p => p.t > 0);
    if (s.phase === 'play') {
      if (s.time <= 0) {
        const gg = DATA.match.goldenGoal && s.score.home !== s.score.away;
        if (gg) { /* golden goal: play on */ }
        else { endMatch(s); return; }
      }
      updatePlayer(s, s.s.home, inp, dt, 1);
      updateAI(s, s.s.away, dt);
      collidePlayers(s);
      updateBall(s, dt);
      checkGoal(s);
    } else if (s.phase === 'win' || s.phase === 'lose' || s.phase === 'draw') {
      updateBall(s, dt); // ball keeps bouncing on end screen
    }
  }
  function updatePlayer(s, p, inp, dt, side) {
    if (p.stun > 0) p.stun -= dt;
    if (p.kickCd > 0) p.kickCd -= dt;
    const sp = DATA.player.speed * (p.stun > 0 ? 0.3 : 1);
    let mv = 0;
    if (p.stun <= 0) {
      if (inp.l) mv = -1; else if (inp.r) mv = 1;
    }
    p.vx += (mv * sp - p.vx) * Math.min(1, 12 * dt);
    if ((inp.jump || inp.up) && p.onGround && p.stun <= 0) { p.vy = DATA.player.jumpV; p.onGround = false; }
    p.vy += DATA.player.g * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.y >= P.groundY) { p.y = P.groundY; p.vy = 0; p.onGround = true; }
    p.x = Math.max(30, Math.min(P.w - 30, p.x));
    if (mv) { p.face = mv; p.runPhase += dt * 10; }
    // kick
    if ((inp.kick) && p.kickCd <= 0 && p.stun <= 0) tryKick(s, p);
  }
  function updateAI(s, p, dt) {
    const b = s.s.ball;
    // target: ball if on AI half or loose, else ball anyway (simple)
    const tx = b.x, ty = b.y;
    const dx = tx - p.x, dy = ty - p.y;
    p.face = dx >= 0 ? 1 : -1;
    // move toward ball x, jump if ball above and close
    const want = Math.abs(dx) > 30 ? Math.sign(dx) : 0;
    const fakeInp = { l: want < 0, r: want > 0, jump: dy < -60 && Math.abs(dx) < 120 && p.onGround, kick: false };
    // react delay via err: only update every react seconds
    p.aiT = (p.aiT || 0) - dt;
    if (p.aiT <= 0) { p.aiT = DATA.ai.react; p.aiMv = want; p.aiJump = fakeInp.jump; }
    const inp = { l: p.aiMv < 0, r: p.aiMv > 0, jump: p.aiJump, kick: false };
    updatePlayer(s, p, inp, dt, -1);
    // kick when close to ball
    if (p.kickCd <= 0 && Math.hypot(b.x - p.x, b.y - (p.y - DATA.player.h / 2)) < 60) tryKick(s, p);
    p.runPhase += Math.abs(p.vx) * dt * 0.05;
  }
  function collidePlayers(s) {
    const a = s.s.home, b = s.s.away;
    const dx = b.x - a.x, min = 44;
    if (Math.abs(dx) < min && Math.abs(a.y - b.y) < 60) {
      const push = (min - Math.abs(dx)) / 2 * Math.sign(dx || 1);
      a.x -= push; b.x += push;
    }
  }
  function tryKick(s, p) {
    const b = s.s.ball;
    const px = p.x, py = p.y - DATA.player.h / 2;
    const d = Math.hypot(b.x - px, b.y - py);
    if (d > 70) return;
    // kick direction: toward opponent goal + player facing bias
    const goalX = p === s.s.home ? P.w : 0;
    let kx = goalX - b.x, ky = (P.groundY - P.goalH / 2 - 40) - b.y;
    // if ball is to the side, kick toward it
    const bx = b.x - px, by = b.y - py;
    if (Math.abs(bx) > 40) { kx = bx * 2 + (goalX - b.x) * 0.3; ky = by * 0.5 - 80; }
    const kl = Math.hypot(kx, ky) || 1;
    const pw = DATA.player.kickPower * (p.stun > 0 ? 0.5 : 1);
    b.vx = kx / kl * pw + p.vx * 0.4;
    b.vy = ky / kl * pw * 0.7 + DATA.player.kickUp;
    b.spin = (Math.random() - 0.5) * 6;
    p.kickCd = 0.45;
    s.lastTouch = p === s.s.home ? 'home' : 'away';
    burst(s, b.x, b.y, '#ffd54f', 6);
    s.shake = Math.max(s.shake, 0.12);
  }
  function updateBall(s, dt) {
    const b = s.s.ball, B = DATA.ball;
    b.vy += B.g * dt;
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.vx *= Math.pow(B.friction, dt * 60);
    b.spin *= Math.pow(B.spinDecay, dt * 60);
    // walls (top + behind goals handled by posts)
    if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy) * B.bounce; }
    if (b.y + b.r > P.groundY) {
      b.y = P.groundY - b.r;
      if (Math.abs(b.vy) > 60) { b.vy = -Math.abs(b.vy) * B.bounce; burst(s, b.x, P.groundY, '#8d6e63', 3); }
      else { b.vy = 0; b.vx *= Math.pow(0.9, dt * 60); }
      // spin affects horizontal bounce
      b.vx += b.spin * 30 * dt * 10;
    }
    // side walls except goal mouths
    const gy = P.groundY - P.goalH, gt = P.groundY - P.goalH - b.r;
    const inMouth = b.y < P.groundY - 10 && b.y > gy - b.r;
    if (b.x - b.r < 0 && !inMouth) { b.x = b.r; b.vx = Math.abs(b.vx) * B.bounce; }
    if (b.x + b.r > P.w && !inMouth) { b.x = P.w - b.r; b.vx = -Math.abs(b.vx) * B.bounce; }
    // goal posts
    for (const gx of [0, P.w]) {
      for (const py of [gy, P.groundY]) {
        const dx = b.x - gx, dy = b.y - py, d = Math.hypot(dx, dy), min = b.r + 6;
        if (d < min && d > 0.01) { b.x = gx + dx / d * min; b.y = py + dy / d * min; const vn = (b.vx * dx + b.vy * dy) / d; if (vn < 0) { b.vx -= 1.8 * vn * dx / d; b.vy -= 1.8 * vn * dy / d; } }
      }
    }
    // speed cap
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > B.maxV) { b.vx *= B.maxV / sp; b.vy *= B.maxV / sp; }
    // player-ball collision: push + small transfer
    for (const p of [s.s.home, s.s.away]) {
      const px = p.x, py = p.y - DATA.player.h / 2;
      const dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy), min = b.r + 20;
      if (d < min && d > 0.01) {
        b.x = px + dx / d * min; b.y = py + dy / d * min;
        const rvx = b.vx - p.vx, rvy = b.vy - p.vy;
        const vn = rvx * dx / d + rvy * dy / d;
        if (vn < 0) { b.vx -= 1.6 * vn * dx / d; b.vy -= 1.6 * vn * dy / d; b.spin += vn * 0.002; }
        s.lastTouch = p === s.s.home ? 'home' : 'away';
      }
    }
  }
  function checkGoal(s) {
    const b = s.s.ball;
    if (b.y > P.groundY - P.goalH + 6) {
      if (b.x < b.r) goal(s, 'left');
      else if (b.x > P.w - b.r) goal(s, 'right');
    }
    // safety: ball behind goal line but above crossbar = out? treat as goal anyway handled above
    if (b.x < -100 || b.x > P.w + 100 || b.y > P.groundY + 100) {
      b.x = P.w / 2; b.y = P.groundY - b.r * 2; b.vx = 0; b.vy = 0;
    }
  }
  return { create, start, step };
})();
if (typeof module !== 'undefined') module.exports = SIM;
