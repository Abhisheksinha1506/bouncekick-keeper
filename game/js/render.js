'use strict';
/* Bouncekick Keeper renderer: a floodlit night stadium seen from the side.
   Reads the simulation state and draws it; it never changes the rules. */
const RENDER = (() => {
  const VW = 1880, VH = 820;          // stage size in stage units
  const OX = 140, OY = 150;           // world (0,0) sits at stage (OX,OY)
  const P = DATA.pitch, PL = DATA.player;
  const GY = OY + P.groundY;          // ground line on the stage
  const FAR = GY - 40;                // far touchline, where the grass starts
  const { TAU } = FX;
  const FONT = "'Trebuchet MS','Segoe UI',sans-serif";
  const HOME = DATA.colors.home, AWAY = DATA.colors.away;
  const KIT = {
    home: { shirt: HOME, dark: '#1559a8', trim: '#e3f2fd', shorts: '#0d2a52', sock: '#1e88e5', farSock: '#134f8c', hair: '#3e2723', skin: '#f1c27d', num: '7' },
    away: { shirt: AWAY, dark: '#a82323', trim: '#ffebee', shorts: '#f5f5f5', sock: '#e53935', farSock: '#8e1d1d', hair: '#1b1b1b', skin: '#c68642', num: '9' },
  };
  const INK = '#15110f';
  const look = { rot: 0, score: '', pop: 0, kick: { home: 0, away: 0 }, cd: { home: 0, away: 0 }, ripple: { l: 0, r: 0 },
    vy: 0, phase: '', demo: { x: 940, y: 300, vx: 210, vy: 0 } };
  const idle = [
    { x: P.w * 0.3, y: P.groundY, vx: 0, face: 1, runPhase: 0, onGround: true, stun: 0 },
    { x: P.w * 0.7, y: P.groundY, vx: 0, face: -1, runPhase: 0, onGround: true, stun: 0 },
  ];

  // ---------- small drawing helpers ----------
  function seg(ctx, x1, y1, x2, y2, w, color) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = w + 3.5;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  function pent(ctx, x, y, r, a) {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) { const t = (a || 0) - Math.PI / 2 + i * TAU / 5; ctx.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r); }
    ctx.closePath(); ctx.fill();
  }
  function keycap(ctx, x, y, label) {
    ctx.font = `700 20px ${FONT}`;
    const w = Math.max(38, ctx.measureText(label).width + 20);
    FX.box(ctx, x, y - 19, w, 38, 8); FX.ink(ctx, '#eef3ff', 2, '#0b1430');
    FX.box(ctx, x + 2, y + 9, w - 4, 7, 4); ctx.fillStyle = 'rgba(20,40,90,.18)'; ctx.fill();
    FX.text(ctx, label, x + w / 2, y, { size: 20, color: '#0b1430' });
    return w;
  }
  function hint(ctx, x, y, keys, words, size) {
    let cx = x;
    keys.forEach((k, i) => { cx += keycap(ctx, cx, y, k) + 6; });
    FX.text(ctx, words, cx + 4, y + 1, { size: size || 20, align: 'left', color: '#e8eefc', line: 'rgba(0,0,0,.6)' });
    ctx.font = `700 ${size || 20}px ${FONT}`;
    return cx + 4 + ctx.measureText(words).width;
  }
  function clock(t) {
    const s = Math.max(0, Math.ceil(t));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  // ---------- stadium backdrop (cached per window size) ----------
  function paintStadium(g, v) {
    const L = v.x, R = v.x + v.w, T = v.y, B = v.y + v.h, rnd = FX.rnd;
    g.fillStyle = FX.fade(g, 0, T, 0, OY + 120, ['#03050f', '#0a1230', '#18275a']); g.fillRect(L, T, v.w, OY + 120 - T);
    for (let i = 0; i < 140; i++) {
      g.fillStyle = `rgba(220,230,255,${0.25 + rnd(i) * 0.6})`;
      g.fillRect(L + rnd(i + 3) * v.w, T + rnd(i + 9) * Math.max(10, OY - 120 - T), 1.6, 1.6);
    }
    // roof
    const roof = OY - 70;
    g.fillStyle = '#0b1128'; g.fillRect(L, roof - 26, v.w, 40);
    g.strokeStyle = '#1d2a55'; g.lineWidth = 2;
    for (let x = L - (L % 60); x < R; x += 60) { g.beginPath(); g.moveTo(x, roof - 26); g.lineTo(x + 30, roof + 12); g.lineTo(x + 60, roof - 26); g.stroke(); }
    g.fillStyle = '#26356b'; g.fillRect(L, roof + 12, v.w, 4);
    // stands: two tiers of crowd
    const tiers = [[roof + 16, OY + 150], [OY + 178, FAR - 92]];
    g.fillStyle = '#101a3c'; g.fillRect(L, roof + 16, v.w, FAR - roof - 16);
    const shirts = [HOME, AWAY, '#ffd54f', '#e0e0e0', '#7e57c2', '#26a69a', HOME, AWAY, '#ff8a65'];
    const skins = ['#f1c27d', '#c68642', '#8d5524', '#e0ac69', '#ffdbac'];
    let n = 0;
    for (const [y0, y1] of tiers) {
      for (let y = y0 + 16, row = 0; y < y1; y += 21, row++) {
        g.fillStyle = row % 2 ? '#16224a' : '#131e42'; g.fillRect(L, y + 6, v.w, 15);
        for (let x = L - 10 + (row % 2) * 8; x < R + 10; x += 16) {
          n++;
          if (rnd(n) < 0.08) continue;
          const sx = x + rnd(n + 1) * 5, sy = y + rnd(n + 2) * 3;
          g.fillStyle = shirts[Math.floor(rnd(n + 4) * shirts.length)];
          g.beginPath(); g.moveTo(sx - 7, sy + 16); g.lineTo(sx - 5, sy + 4); g.lineTo(sx + 5, sy + 4); g.lineTo(sx + 7, sy + 16); g.fill();
          g.fillStyle = skins[Math.floor(rnd(n + 5) * skins.length)];
          g.beginPath(); g.arc(sx, sy, 4.6, 0, TAU); g.fill();
          if (rnd(n + 6) < 0.12) { g.fillStyle = shirts[Math.floor(rnd(n + 7) * 3)]; g.fillRect(sx - 6, sy - 15, 3, 13); g.fillRect(sx - 6, sy - 15, 14, 7); }
        }
      }
      g.fillStyle = 'rgba(4,8,24,.72)'; g.fillRect(L, y0, v.w, y1 - y0);
    }
    // concourse band between the tiers
    g.fillStyle = '#1b2754'; g.fillRect(L, OY + 150, v.w, 28);
    g.fillStyle = '#0a1024'; g.fillRect(L, OY + 174, v.w, 4);
    // pitch-side wall with advertising boards
    g.fillStyle = '#0b1024'; g.fillRect(L, FAR - 92, v.w, 52);
    const boards = [['#1565c0', '#0d47a1', 'BOUNCEKICK'], ['#f9a825', '#e65100', 'NIGHT LEAGUE'], ['#c62828', '#7f0000', 'KEEPER CUP'], ['#2e7d32', '#1b5e20', 'GOLDEN GOAL']];
    for (let x = L - (L % 260) - 260, i = 0; x < R; x += 260, i++) {
      const b = boards[((i % 4) + 4) % 4];
      g.fillStyle = FX.fade(g, 0, FAR - 84, 0, FAR - 46, [b[0], b[1]]); g.fillRect(x + 4, FAR - 84, 252, 38);
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 4, FAR - 84, 252, 10);
      g.font = `800 22px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
      g.fillText(b[2], x + 130, FAR - 64);
    }
    // grass with mowing stripes in gentle perspective
    const cx = VW / 2;
    g.fillStyle = FX.fade(g, 0, FAR, 0, B, ['#2f7d34', '#2a7330', '#1d5422']); g.fillRect(L, FAR, v.w, B - FAR);
    for (let i = -14; i < 16; i += 2) {
      const x0 = cx + i * 120, x1 = x0 + 120;
      const f = 0.82;
      g.fillStyle = 'rgba(255,255,255,.055)';
      g.beginPath(); g.moveTo(cx + (x0 - cx) * f, FAR); g.lineTo(cx + (x1 - cx) * f, FAR); g.lineTo(cx + (x1 - cx) * 1.35, B); g.lineTo(cx + (x0 - cx) * 1.35, B); g.fill();
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = rnd(i + 50) < 0.5 ? 'rgba(10,40,12,.35)' : 'rgba(150,220,140,.12)';
      g.fillRect(L + rnd(i + 70) * v.w, FAR + 4 + rnd(i + 90) * (B - FAR), 1.5, 3.5);
    }
    // markings
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(L, FAR + 4); g.lineTo(R, FAR + 4); g.stroke();
    g.beginPath(); g.moveTo(OX + P.w / 2, FAR + 4); g.lineTo(OX + P.w / 2, B); g.stroke();
    g.beginPath(); g.ellipse(OX + P.w / 2, GY + 34, 170, 46, 0, 0, TAU); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(OX + P.w / 2, GY + 34, 7, 3, 0, 0, TAU); g.fill();
    for (const side of [-1, 1]) {
      const line = OX + (side < 0 ? 0 : P.w);
      g.beginPath(); g.moveTo(line, FAR + 4); g.lineTo(line, B); g.stroke();
      const bx = line - side * 230;
      g.beginPath(); g.moveTo(line - side * 210, FAR + 4); g.lineTo(bx, GY + 90); g.lineTo(line, GY + 90); g.stroke();
    }
    // floodlight towers
    for (const tx of [OX + 120, OX + P.w - 120]) {
      g.fillStyle = '#0d1430';
      g.beginPath(); g.moveTo(tx - 10, roof - 20); g.lineTo(tx - 4, OY - 250); g.lineTo(tx + 4, OY - 250); g.lineTo(tx + 10, roof - 20); g.fill();
      g.fillStyle = '#1a2348'; FX.box(g, tx - 64, OY - 300, 128, 56, 6); g.fill();
      for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) {
        g.fillStyle = '#fff8dc'; g.beginPath(); g.arc(tx - 50 + c * 20, OY - 286 + r * 15, 5.5, 0, TAU); g.fill();
      }
    }
  }
  function backdrop(ctx) {
    const v = FX.view;
    const c = FX.layer('stadium', v.w, v.h, g => { g.translate(-v.x, -v.y); paintStadium(g, v); });
    ctx.drawImage(c, v.x, v.y, v.w, v.h);
    const t = v.t;
    // floodlight glow and soft beams
    for (const tx of [OX + 120, OX + P.w - 120]) {
      FX.glow(ctx, tx, OY - 272, 260, 'rgba(255,244,210,.9)', 0.55);
      FX.glow(ctx, tx, OY - 272, 90, '#ffffff', 0.7);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const dir = tx < VW / 2 ? 1 : -1;
      ctx.fillStyle = FX.fade(ctx, 0, OY - 270, 0, GY, ['rgba(255,244,210,.10)', 'rgba(255,244,210,0)']);
      ctx.beginPath(); ctx.moveTo(tx - 50, OY - 260); ctx.lineTo(tx + 50, OY - 260); ctx.lineTo(tx + dir * 900, GY); ctx.lineTo(tx + dir * 300, GY); ctx.fill();
      ctx.restore();
    }
    // camera flashes in the crowd
    if (!v.calm) {
      const tick = Math.floor(t * 9);
      for (let i = 0; i < 3; i++) {
        const seed = tick * 7 + i * 31;
        if (FX.rnd(seed) < 0.55) continue;
        const fx = v.x + FX.rnd(seed + 1) * v.w, fy = OY - 40 + FX.rnd(seed + 2) * (FAR - OY - 30);
        FX.glow(ctx, fx, fy, 22, '#ffffff', 0.85);
      }
    }
  }

  // ---------- pitch furniture ----------
  function drawGoal(ctx, side, ripple) {
    const mouth = OX + (side < 0 ? 0 : P.w), back = mouth + side * P.goalW;
    const top = GY - P.goalH, backTop = top + 36;
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.beginPath(); ctx.moveTo(mouth, GY); ctx.lineTo(back, GY); ctx.lineTo(back + side * 20, GY + 14); ctx.lineTo(mouth, GY + 14); ctx.fill();
    ctx.save();
    ctx.strokeStyle = 'rgba(230,238,255,.42)'; ctx.lineWidth = 1.3;
    const cols = 10, rows = 11;
    for (let i = 0; i <= cols; i++) {
      const f = i / cols, x = FX.lerp(mouth, back, f), y0 = FX.lerp(top, backTop, f);
      const bulge = ripple * Math.sin(f * Math.PI) * 20 * side;
      ctx.beginPath(); ctx.moveTo(x, y0); ctx.quadraticCurveTo(x + bulge, (y0 + GY) / 2, x, GY); ctx.stroke();
    }
    for (let j = 0; j <= rows; j++) {
      const f = j / rows, y0 = FX.lerp(top, GY, f), y1 = FX.lerp(backTop, GY, f);
      const bulge = ripple * Math.sin(f * Math.PI) * 26 * side;
      ctx.beginPath(); ctx.moveTo(mouth, y0); ctx.quadraticCurveTo((mouth + back) / 2 + bulge, (y0 + y1) / 2 + ripple * 6, back, y1); ctx.stroke();
    }
    ctx.restore();
    seg(ctx, mouth, top, back, backTop, 3, '#b0bec5');
    seg(ctx, back, backTop, back, GY, 3, '#b0bec5');
    seg(ctx, mouth, top, mouth, GY, 10, '#ffffff');
    ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(mouth + 3 * side, top + 6); ctx.lineTo(mouth + 3 * side, GY); ctx.stroke();
    FX.disc(ctx, mouth, top, 8); FX.ink(ctx, '#ffffff', 2.5, INK);
    FX.glow(ctx, mouth, top, 40, 'rgba(255,255,255,.6)', 0.35);
  }

  // ---------- characters ----------
  function leg(ctx, hip, ang, knee, kit, far) {
    const T = 23, S = 23;
    const kx = Math.sin(ang) * T, ky = hip + Math.cos(ang) * T;
    const sa = ang - knee, fx = kx + Math.sin(sa) * S, fy = ky + Math.cos(sa) * S;
    seg(ctx, 0, hip, kx, ky, 10, far ? '#b98d5e' : kit.skin);
    seg(ctx, kx, ky, fx, fy, 10, far ? kit.farSock : kit.sock);
    ctx.save(); ctx.translate(fx, fy); ctx.rotate(-sa * 0.7);
    FX.box(ctx, -5, -5, 17, 9, 4); FX.ink(ctx, far ? '#222' : '#111', 2, INK);
    ctx.fillStyle = '#fff'; ctx.fillRect(1, -4, 7, 2);
    ctx.restore();
  }
  function arm(ctx, ang, kit, far) {
    const sx = 0, sy = -70, U = 17, F = 16;
    const ex = sx + Math.sin(ang) * U, ey = sy + Math.cos(ang) * U;
    const fa = ang + 0.7, hx = ex + Math.sin(fa) * F, hy = ey + Math.cos(fa) * F;
    seg(ctx, sx, sy, ex, ey, 9, far ? kit.dark : kit.shirt);
    seg(ctx, ex, ey, hx, hy, 7, far ? '#b98d5e' : kit.skin);
  }
  function drawPlayer(ctx, p, kit, kickT, t) {
    const x = OX + p.x, y = OY + p.y, air = !p.onGround;
    const lift = Math.max(0, GY - y);
    FX.shadow(ctx, x, GY + 3, Math.max(10, 26 - lift * 0.05), Math.max(3, 7 - lift * 0.012), 0.38 * (1 - Math.min(0.6, lift / 380)));
    ctx.save(); ctx.translate(x, y); ctx.scale(p.face || 1, 1);
    const moving = Math.abs(p.vx) > 25 && !air;
    const run = moving ? Math.sin(p.runPhase) : 0;
    const breathe = moving || air ? 0 : Math.sin(t * 2.4 + p.x) * 1.2;
    ctx.translate(0, -Math.abs(run) * 3 + breathe);
    let back = -run * 0.75, front = run * 0.75, kb = 0.25 + Math.max(0, -run) * 0.9, kf = 0.25 + Math.max(0, run) * 0.9;
    let aNear = -run * 0.9, aFar = run * 0.9;
    if (air) { back = -0.55; front = 0.75; kb = 1.2; kf = 0.9; aNear = 2.4; aFar = 2.0; }
    if (kickT > 0) {
      const k = Math.sin(Math.min(1, kickT / 0.25) * Math.PI);
      front = -0.3 + k * 1.9; kf = 0.15; back = -0.25 - k * 0.2; kb = 0.3; aNear = -0.9 - k * 0.6; aFar = 1.4 * k;
    }
    if (p.stun > 0) { aNear = 0.5; aFar = -0.3; }
    const hip = -42;
    arm(ctx, aFar, kit, true);
    leg(ctx, hip, back, kb, kit, true);
    // shorts
    FX.box(ctx, -12, hip - 8, 25, 16, 5); FX.ink(ctx, kit.shorts, 2.5, INK);
    // torso
    ctx.beginPath(); ctx.moveTo(-12, hip - 2); ctx.lineTo(13, hip - 2); ctx.lineTo(14, -72); ctx.quadraticCurveTo(2, -80, -11, -75); ctx.closePath();
    FX.ink(ctx, FX.fade(ctx, -12, 0, 14, 0, [kit.dark, kit.shirt, kit.shirt]), 2.5, INK);
    ctx.fillStyle = kit.trim; ctx.fillRect(-11, hip - 6, 24, 3);
    FX.text(ctx, kit.num, 3, -58, { size: 15, color: kit.trim, weight: 900 });
    leg(ctx, hip, front, kf, kit, false);
    // head
    seg(ctx, 2, -76, 3, -82, 7, kit.skin);
    FX.disc(ctx, 3, -90, 11); FX.ink(ctx, kit.skin, 2.5, INK);
    ctx.fillStyle = kit.hair; ctx.beginPath(); ctx.arc(2, -91, 11.5, Math.PI * 0.95, Math.PI * 2.1); ctx.quadraticCurveTo(10, -97, -8, -86); ctx.fill();
    ctx.fillStyle = INK; FX.disc(ctx, 9, -90, 1.7); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.18)'; FX.disc(ctx, -1, -88, 3); ctx.fill();
    arm(ctx, aNear, kit, false);
    ctx.restore();
    if (p.stun > 0) {
      for (let i = 0; i < 3; i++) {
        const a = t * 5 + i * TAU / 3;
        FX.text(ctx, '★', x + Math.cos(a) * 18, y - 112 + Math.sin(a) * 6, { size: 14, color: '#ffd54f', line: INK, width: 2 });
      }
    }
  }

  function drawBall(ctx, b, rot) {
    const x = OX + b.x, y = OY + b.y, r = b.r;
    const lift = Math.max(0, GY - (y + r));
    FX.shadow(ctx, x, GY + 3, r * Math.max(0.35, 1.15 - lift / 520), r * 0.28, 0.42 * (1 - Math.min(0.75, lift / 420)));
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > 600 && !FX.view.calm) {
      for (let i = 4; i >= 1; i--) {
        ctx.globalAlpha = 0.09 * (5 - i);
        FX.disc(ctx, x - b.vx * 0.011 * i, y - b.vy * 0.011 * i, r * (1 - i * 0.06)); ctx.fillStyle = '#e8f0ff'; ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.save(); ctx.translate(x, y);
    FX.disc(ctx, 0, 0, r); FX.ink(ctx, '#f7f7f2', 3, INK);
    ctx.save(); FX.disc(ctx, 0, 0, r - 1.5); ctx.clip(); ctx.rotate(rot);
    ctx.fillStyle = '#1f2030';
    pent(ctx, 0, 0, r * 0.36, 0);
    ctx.strokeStyle = 'rgba(20,20,30,.5)'; ctx.lineWidth = 1.4;
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * TAU / 5;
      pent(ctx, Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98, r * 0.32, a + Math.PI / 5);
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36); ctx.lineTo(Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.68); ctx.stroke();
    }
    ctx.restore();
    const g = ctx.createRadialGradient(-r * 0.38, -r * 0.42, r * 0.08, 0, 0, r);
    g.addColorStop(0, 'rgba(255,255,255,.65)'); g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(10,20,60,.5)');
    FX.disc(ctx, 0, 0, r); ctx.fillStyle = g; ctx.fill();
    ctx.restore();
  }

  // ---------- events seen from state changes ----------
  function watch(s) {
    const v = FX.view, dt = v.dt, w = s.s;
    if (look.phase !== s.phase) { if (s.phase === 'play' && look.phase === 'title') FX.clear(); look.phase = s.phase; }
    const key = `${s.score.home}-${s.score.away}`;
    if (look.score && key !== look.score && s.phase !== 'title') {
      const [h] = look.score.split('-').map(Number);
      const side = s.score.home > h ? 'r' : 'l';
      look.ripple[side] = 1; look.pop = 1;
      const gx = side === 'r' ? OX + P.w + 40 : OX - 40, team = side === 'r' ? HOME : AWAY;
      FX.burst(60, 520, { x: gx, y: GY - P.goalH / 2, life: 1.6, size: 6, color: team, kind: 'chunk', g: 520, drag: 1.2 });
      FX.burst(40, 480, { x: gx, y: GY - P.goalH / 2, life: 1.4, size: 6, color: '#ffd54f', kind: 'chunk', g: 520, drag: 1.2 });
      FX.emit({ x: gx, y: GY - P.goalH / 2, life: 0.7, size: 30, grow: 420, color: '#fff3c4', kind: 'ring', width: 10 });
    }
    look.score = key;
    look.pop = Math.max(0, look.pop - dt * 1.6);
    look.ripple.l = Math.max(0, look.ripple.l - dt * 1.4); look.ripple.r = Math.max(0, look.ripple.r - dt * 1.4);
    if (!w) return;
    for (const side of ['home', 'away']) {
      const p = w[side];
      if (p.kickCd > look.cd[side] + 0.2) {
        look.kick[side] = 0.25;
        const b = w.ball;
        FX.burst(10, 380, { x: OX + b.x, y: OY + b.y, life: 0.35, size: 3, color: '#fff6c8', kind: 'spark' });
        FX.emit({ x: OX + b.x, y: OY + b.y, life: 0.3, size: 12, grow: 160, color: 'rgba(255,255,255,.9)', kind: 'ring', width: 5 });
      }
      look.cd[side] = p.kickCd;
      look.kick[side] = Math.max(0, look.kick[side] - dt);
    }
    const b = w.ball;
    if (look.vy > 150 && b.vy < 0 && b.y + b.r > P.groundY - 4) {
      FX.burst(7, 160, { x: OX + b.x, y: GY, vy: -120, life: 0.6, size: 3, color: '#4caf50', kind: 'chunk', g: 700 });
      FX.burst(4, 60, { x: OX + b.x, y: GY - 4, life: 0.8, size: 10, grow: 18, color: '#cfe8c8', kind: 'smoke', alpha: 0.18 });
    }
    look.vy = b.vy;
    look.rot += (b.vx / b.r) * dt * 0.9 + b.spin * dt;
  }

  // ---------- HUD ----------
  function scoreboard(ctx, s) {
    const v = FX.view, cx = VW / 2, top = v.y + 18, pop = 1 + look.pop * 0.35;
    FX.box(ctx, cx - 320, top, 640, 94, 20); FX.ink(ctx, FX.fade(ctx, 0, top, 0, top + 94, ['rgba(16,26,60,.95)', 'rgba(6,10,28,.95)']), 2, 'rgba(255,255,255,.22)');
    for (const [side, x, color, name] of [[-1, cx - 308, HOME, 'HOME'], [1, cx + 108, AWAY, 'AWAY']]) {
      FX.box(ctx, x, top + 12, 200, 70, 14); FX.ink(ctx, color, 0);
      ctx.fillStyle = 'rgba(0,0,0,.22)'; FX.box(ctx, x, top + 52, 200, 30, 14); ctx.fill();
      FX.text(ctx, name, x + 100, top + 42, { size: 34, weight: 900, color: '#fff', line: 'rgba(0,0,0,.45)', width: 5 });
      FX.text(ctx, side < 0 ? 'YOU' : 'CPU', x + 100, top + 70, { size: 15, color: 'rgba(255,255,255,.85)' });
    }
    ctx.save(); ctx.translate(cx, top + 48); ctx.scale(pop, pop);
    FX.text(ctx, `${s.score.home}`, -34, 2, { size: 58, weight: 900, color: '#ffd54f', line: INK, width: 7 });
    FX.text(ctx, ':', 0, 0, { size: 46, weight: 900, color: '#ffffff', line: INK, width: 6 });
    FX.text(ctx, `${s.score.away}`, 34, 2, { size: 58, weight: 900, color: '#ffd54f', line: INK, width: 7 });
    ctx.restore();
    const golden = s.time <= 0 && s.phase === 'play';
    const cw = golden ? 230 : 140;
    FX.box(ctx, cx - cw / 2, top + 98, cw, 42, 12); FX.ink(ctx, golden ? '#ffb300' : 'rgba(6,10,28,.92)', 2, 'rgba(255,255,255,.22)');
    const low = !golden && s.time < 10 && s.phase === 'play';
    FX.text(ctx, golden ? 'GOLDEN GOAL' : clock(s.time), cx, top + 120, { size: 26, weight: 900, color: golden ? '#3a1d00' : low ? '#ff8a80' : '#ffffff' });
  }
  function controls(ctx) {
    const v = FX.view, y = v.y + v.h - 40;
    let x = v.x + 24;
    x = hint(ctx, x, y, ['A', 'D'], 'move', 20) + 22;
    x = hint(ctx, x, y, ['W'], 'jump', 20) + 22;
    hint(ctx, x, y, ['J'], 'kick', 20);
  }
  function toast(ctx, s) {
    if (!(s.msgT > 0) || s.phase !== 'play') return;
    const a = Math.min(1, s.msgT * 2.5), grow = 1 + Math.max(0, s.msgT - 1.35) * 1.6;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(VW / 2, OY + 120); ctx.scale(grow, grow);
    ctx.fillStyle = 'rgba(6,10,28,.82)';
    ctx.beginPath(); ctx.moveTo(-360, -50); ctx.lineTo(380, -50); ctx.lineTo(360, 50); ctx.lineTo(-380, 50); ctx.fill();
    ctx.fillStyle = '#ffd54f'; ctx.fillRect(-380, 44, 740, 6); ctx.fillRect(-360, -50, 740, 6);
    FX.text(ctx, s.msg, 0, 3, { size: 58, weight: 900, color: '#ffffff', line: INK, width: 8, fit: 680 });
    ctx.restore();
  }

  // ---------- screens ----------
  function drawTitle(ctx) {
    const v = FX.view, t = v.t, d = look.demo, dt = v.dt;
    drawGoal(ctx, -1, 0); drawGoal(ctx, 1, 0);
    // a ball that bounces across the pitch while the menu is open
    d.vy += 1400 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
    if (d.y > P.groundY - 22) { d.y = P.groundY - 22; d.vy = -Math.max(520, Math.abs(d.vy) * 0.82); }
    if (d.x < 80 || d.x > P.w - 80) d.vx *= -1;
    idle[0].face = d.x > idle[0].x ? 1 : -1; idle[1].face = d.x > idle[1].x ? 1 : -1;
    drawPlayer(ctx, idle[1], KIT.away, 0, t);
    drawPlayer(ctx, idle[0], KIT.home, 0, t);
    look.rot += d.vx / 22 * dt;
    drawBall(ctx, { x: d.x, y: d.y, r: 22, vx: d.vx, vy: d.vy }, look.rot);
    ctx.fillStyle = 'rgba(3,6,18,.45)'; ctx.fillRect(v.x, v.y, v.w, v.h);
    const cx = VW / 2, y0 = OY - 60;
    ctx.save(); ctx.translate(cx, y0); ctx.rotate(-0.04);
    FX.text(ctx, 'BOUNCEKICK', 6, 8, { size: 132, weight: 900, color: 'rgba(0,0,0,.5)' });
    FX.text(ctx, 'BOUNCEKICK', 0, 0, { size: 132, weight: 900, color: FX.fade(ctx, 0, -60, 0, 60, ['#fff8d6', '#ffd54f', '#ff9f1c']), line: INK, width: 14 });
    ctx.restore();
    FX.text(ctx, 'KEEPER', cx + 40, y0 + 108, { size: 84, weight: 900, color: FX.fade(ctx, 0, y0 + 70, 0, y0 + 140, ['#e3f2fd', HOME]), line: INK, width: 11 });
    FX.text(ctx, 'One bouncy ball. One stubborn keeper.', cx, y0 + 178, { size: 30, color: '#cfe3ff', line: 'rgba(0,0,0,.6)' });
    const py = y0 + 210;
    FX.box(ctx, cx - 380, py, 760, 236, 22); FX.ink(ctx, 'rgba(8,14,36,.88)', 2, 'rgba(255,255,255,.2)');
    FX.text(ctx, 'First to 5 goals, or the best score in 2:00.', cx, py + 40, { size: 26, color: '#ffffff' });
    FX.text(ctx, 'You play HOME in blue. Level at full time means golden goal.', cx, py + 76, { size: 21, color: '#9fb6e8' });
    let x = cx - 300;
    x = hint(ctx, x, py + 130, ['A', 'D'], 'move', 22) + 30;
    x = hint(ctx, x, py + 130, ['W'], 'jump', 22) + 30;
    hint(ctx, x, py + 130, ['J'], 'kick', 22);
    const pulse = 0.65 + Math.sin(t * 4) * 0.35;
    ctx.globalAlpha = v.calm ? 1 : 0.55 + pulse * 0.45;
    FX.text(ctx, 'Press Enter to kick off', cx, py + 196, { size: 38, weight: 900, color: '#ffd54f', line: INK, width: 7 });
    ctx.globalAlpha = 1;
  }
  function drawEnd(ctx, s) {
    const v = FX.view, cx = VW / 2, cy = OY + 230;
    ctx.fillStyle = 'rgba(3,6,18,.62)'; ctx.fillRect(v.x, v.y, v.w, v.h);
    const win = s.phase === 'win', lose = s.phase === 'lose';
    const head = win ? 'YOU WIN!' : lose ? 'AWAY WINS' : 'FULL TIME: DRAW';
    const color = win ? '#69f0ae' : lose ? '#ff8a80' : '#ffd54f';
    if (win && !v.calm && Math.random() < 0.5) {
      FX.emit({ x: v.x + Math.random() * v.w, y: v.y - 10, vx: (Math.random() - 0.5) * 80, vy: 120 + Math.random() * 120, life: 3.2, size: 5,
        color: [HOME, '#ffd54f', '#ffffff'][Math.floor(Math.random() * 3)], kind: 'chunk', g: 60 });
    }
    FX.box(ctx, cx - 360, cy - 130, 720, 280, 26); FX.ink(ctx, 'rgba(8,14,36,.94)', 3, color);
    FX.text(ctx, head, cx, cy - 60, { size: 72, weight: 900, color, line: INK, width: 9, fit: 640 });
    FX.text(ctx, `HOME  ${s.score.home} : ${s.score.away}  AWAY`, cx, cy + 20, { size: 44, weight: 900, color: '#ffffff' });
    FX.text(ctx, 'Press Enter for the title screen', cx, cy + 96, { size: 26, color: '#cfe3ff' });
  }

  // ---------- frame ----------
  function draw(ctx, s) {
    const v = FX.begin(ctx, VW, VH);
    ctx.fillStyle = '#03050f'; ctx.fillRect(v.x, v.y, v.w, v.h);
    watch(s);
    ctx.save();
    if (s.shake > 0) { const m = v.calm ? 3 : 18; ctx.translate((Math.random() - 0.5) * s.shake * m, (Math.random() - 0.5) * s.shake * m); }
    backdrop(ctx);
    if (s.phase === 'title' || !s.s) {
      drawTitle(ctx);
      FX.particles(ctx);
      ctx.restore();
      FX.vignette(ctx, 0.55);
      return;
    }
    const w = s.s;
    drawGoal(ctx, -1, look.ripple.l); drawGoal(ctx, 1, look.ripple.r);
    drawPlayer(ctx, w.away, KIT.away, look.kick.away, v.t);
    drawPlayer(ctx, w.home, KIT.home, look.kick.home, v.t);
    for (const pt of w.parts) {
      ctx.globalAlpha = Math.min(1, pt.t * 2); ctx.fillStyle = pt.color;
      FX.disc(ctx, OX + pt.x, OY + pt.y, 3.5); ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawBall(ctx, w.ball, look.rot);
    FX.particles(ctx);
    ctx.restore();
    FX.vignette(ctx, 0.5);
    scoreboard(ctx, s);
    controls(ctx);
    toast(ctx, s);
    if (s.phase === 'win' || s.phase === 'lose' || s.phase === 'draw') drawEnd(ctx, s);
  }
  return { draw, VW, VH };
})();
