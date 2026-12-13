'use strict';
// Bouncekick Keeper — canvas renderer.
// Floodlit stadium: stands, ad boards, striped pitch, goals with nets,
// animated players, bouncy ball, particles, scoreboard HUD.
const RENDER = (() => {
  const VW = 960, VH = 540;

  // ---------- decor particles (screen space) ----------
  let decor = [];
  let lastScore = -1, T = 0;
  function stepDecor(s, vw, vh, dt) {
    T += dt;
    // dust puffs behind running players
    for (const key of ['home', 'away']) {
      const p = s.s && s.s[key];
      if (!p || !p.onGround || Math.abs(p.vx) < 40 || !FX.motion()) continue;
      if (Math.random() < 0.3) {
        decor.push({ x: p._sx != null ? p._sx : vw / 2, y: (p._sy != null ? p._sy : vh / 2) + 6,
          vx: -Math.sign(p.vx || 1) * (30 + Math.random() * 40), vy: -10 - Math.random() * 20,
          life: 0.5, ttl: 0.5, r: 3 + Math.random() * 3, color: '#c8b890', kind: 'smoke', drag: 0.92, grav: 40 });
      }
    }
    // goal confetti when score changes
    if (s.score && lastScore >= 0 && (s.score.home + s.score.away) > lastScore) {
      FX.burst(decor, vw / 2, vh * 0.45, FX.motion() ? 60 : 20, { color: ['#ffd977', '#42a5f5', '#ef5350', '#7fe89a', '#ff9ad5'], speed: 320, life: 1.4, r: 4, kind: 'dot', grav: 420, drag: 0.985 });
    }
    lastScore = s.score ? s.score.home + s.score.away : -1;
    // kick impact sparks when ball speed spikes? use sim parts already
    FX.stepParts(decor, dt);
    decor = decor.filter(d => d.life > 0 && d.x > -60 && d.x < vw + 60 && d.y > -60 && d.y < vh + 60);
  }

  // ---------- scene ----------
  function layout(s, vw, vh) {
    const P = DATA.pitch;
    // pitch occupies center; HUD strips top & bottom
    const hudH = Math.max(64, 84 * Math.min(vw / VW, vh / VH));
    const sc = Math.min(vw / P.w, (vh - hudH * 2) / (P.h * 0.72));
    const pw = P.w * sc, ph = P.h * sc;
    return { sc, ox: (vw - pw) / 2, oy: hudH + ((vh - hudH * 2) - ph) / 2, pw, ph, hudH, P };
  }

  function drawStadium(ctx, s, vw, vh, L) {
    // sky / arena bowl gradient
    const g = ctx.createLinearGradient(0, 0, 0, vh);
    g.addColorStop(0, '#0b1020'); g.addColorStop(0.5, '#141c30'); g.addColorStop(1, '#0a0e18');
    ctx.fillStyle = g; ctx.fillRect(0, 0, vw, vh);
    // floodlight towers
    for (const fx of [vw * 0.12, vw * 0.88]) {
      ctx.fillStyle = '#1a2238'; ctx.fillRect(fx - 4, 0, 8, L.oy * 0.7);
      ctx.fillStyle = '#2a3654'; ctx.fillRect(fx - 14, L.oy * 0.7 - 16, 28, 18);
      for (let i = 0; i < 4; i++) {
        FX.glow(ctx, fx - 9 + i * 6, L.oy * 0.7 - 7, 10, '#fff4c8', 0.7);
        ctx.fillStyle = '#fff4c8'; ctx.fillRect(fx - 11 + i * 6, L.oy * 0.7 - 10, 4, 4);
      }
      // light cone
      const lg = ctx.createLinearGradient(fx, L.oy * 0.7, fx + (fx < vw / 2 ? vw * 0.3 : -vw * 0.3), vh);
      lg.addColorStop(0, 'rgba(255,244,200,0.10)'); lg.addColorStop(1, 'rgba(255,244,200,0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.moveTo(fx - 12, L.oy * 0.7); ctx.lineTo(fx + 12, L.oy * 0.7);
      ctx.lineTo(fx + (fx < vw / 2 ? vw * 0.35 : -vw * 0.35), vh); ctx.lineTo(fx + (fx < vw / 2 ? vw * 0.1 : -vw * 0.1), vh); ctx.fill();
    }
    // stands: two tiers of crowd dots
    const rng = FX.rng(31);
    for (const [y0, y1, n, sat] of [[L.hudH * 0.3, L.oy * 0.55, 400, 55], [L.oy + L.ph + (vh - L.oy - L.ph) * 0.4, vh - L.hudH * 0.4, 300, 45]]) {
      if (y1 <= y0) continue;
      for (let i = 0; i < n; i++) {
        const cx = rng() * vw, cy = y0 + rng() * (y1 - y0);
        ctx.fillStyle = `hsla(${rng() * 360},${sat}%,${30 + rng() * 35}%,0.8)`;
        ctx.fillRect(cx, cy, 3.5, 3.5);
      }
    }
    // ad boards along pitch top & bottom
    const boardY = [L.oy - 26, L.oy + L.ph + 4];
    const ads = ['BOUNCEKICK', 'SUPERBALL', 'KEEPER CUP', 'GOAL!'];
    for (const by of boardY) {
      ctx.fillStyle = '#101828'; ctx.fillRect(0, by, vw, 22);
      ctx.fillStyle = '#ffd977'; ctx.font = `bold ${Math.max(10, 13 * Math.min(vw / VW, vh / VH))}px monospace`; ctx.textAlign = 'center';
      for (let i = 0; i < 4; i++) ctx.fillText(ads[(i + (by | 0)) % 4], vw * (0.125 + i * 0.25), by + 16);
    }
  }

  function drawPitch(ctx, s, L) {
    const { sc, ox, oy, P } = L;
    const X = v => ox + v * sc, Y = v => oy + v * sc;
    // apron around pitch
    ctx.fillStyle = '#1c5a26'; ctx.fillRect(ox - 30, oy - 34, L.pw + 60, L.ph + 68);
    // pitch with mow stripes
    const stripes = 10;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 ? '#2e7d32' : '#35913a';
      ctx.fillRect(X(0), Y(0) + (P.h / stripes) * sc * i, P.w * sc, (P.h / stripes) * sc + 1);
    }
    // worn center circle area
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.beginPath(); ctx.ellipse(X(P.w / 2), Y(P.groundY * 0.45), 90 * sc, 26 * sc, 0, 0, 7); ctx.fill();
    // boundary lines
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = Math.max(1.5, 3 * sc);
    ctx.strokeRect(X(0), Y(0), P.w * sc, P.groundY * sc);
    ctx.beginPath(); ctx.moveTo(X(P.w / 2), Y(0)); ctx.lineTo(X(P.w / 2), Y(P.groundY)); ctx.stroke();
    ctx.beginPath(); ctx.arc(X(P.w / 2), Y(P.groundY * 0.45), 60 * sc, 0, 7); ctx.stroke();
    // penalty boxes
    ctx.strokeRect(X(0), Y(P.groundY - 220), 300 * sc, 220 * sc);
    ctx.strokeRect(X(P.w - 300), Y(P.groundY - 220), 300 * sc, 220 * sc);
    // goals with nets
    for (const gx of [0, P.w]) {
      const dir = gx === 0 ? 1 : -1;
      const gx0 = gx - (dir < 0 ? P.goalW : 0);
      // net: mesh
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1;
      const nx = X(gx0), ny = Y(P.groundY - P.goalH), nw = P.goalW * sc, nh = P.goalH * sc;
      for (let i = 1; i < 8; i++) { ctx.beginPath(); ctx.moveTo(nx + nw * i / 8, ny); ctx.lineTo(nx + nw * i / 8, ny + nh); ctx.stroke(); }
      for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(nx, ny + nh * i / 5); ctx.lineTo(nx + nw, ny + nh * i / 5); ctx.stroke(); }
      // posts
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(3, 6 * sc); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(nx, ny + nh); ctx.lineTo(nx, ny); ctx.lineTo(nx + nw, ny); ctx.lineTo(nx + nw, ny + nh); ctx.stroke();
    }
    return { X, Y };
  }

  // ---------- main ----------
  let lastHealth = {};
  function draw(ctx, s, vw, vh) {
    vw = vw || VW; vh = vh || VH;
    const dt = 1 / 60; T += dt;
    stepDecor(s, vw, vh, dt);
    const L = layout(s, vw, vh);
    drawStadium(ctx, s, vw, vh, L);
    if (!s.s || s.phase === 'title') { drawTitle(ctx, s, vw, vh); FX.drawParts(ctx, decor); drawHUD(ctx, s, vw, vh, L); return; }

    const { X, Y } = drawPitch(ctx, s, L);
    const sc = L.sc;
    // store screen pos for decor dust
    const P = DATA.pitch;

    // players (sorted by y for depth)
    const players = [['home', s.s.home], ['away', s.s.away]];
    for (const [key, p] of players) {
      p._sx = X(p.x); p._sy = Y(p.y);
      drawKicker(ctx, p, X(p.x), Y(p.y), DATA.colors[key], sc, s, key);
    }
    // ball
    const b = s.s.ball;
    drawBall(ctx, X(b.x), Y(b.y), b, sc, Y(P.groundY));
    // sim particles
    for (const pt of s.s.parts) {
      ctx.globalAlpha = Math.min(1, pt.t * 2);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(X(pt.x), Y(pt.y), Math.max(1.5, 4 * sc), 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.save(); FX.drawParts(ctx, decor); ctx.restore();
    drawHUD(ctx, s, vw, vh, L);
    if (s.phase === 'win' || s.phase === 'lose' || s.phase === 'draw') drawEnd(ctx, s, vw, vh);
    FX.vignette(ctx, vw, vh, 0.4);
  }

  function drawKicker(ctx, p, px, py, color, sc, s, key) {
    const u = DATA.player.h * sc; // player height px
    ctx.save(); ctx.translate(px, py);
    if (p.stun > 0 && Math.floor(T * 8) % 2) ctx.globalAlpha = 0.6;
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(0, 2, 16 * sc, 5 * sc, 0, 0, 7); ctx.fill();
    ctx.scale(p.face, 1);
    const run = Math.sin(p.runPhase) * 7 * sc;
    const airborne = !p.onGround;
    // legs
    ctx.strokeStyle = '#1c2733'; ctx.lineWidth = Math.max(3, 6 * sc); ctx.lineCap = 'round';
    const l1 = airborne ? -8 * sc : run, l2 = airborne ? 6 * sc : -run;
    ctx.beginPath(); ctx.moveTo(-4 * sc, -u * 0.45); ctx.lineTo(-5 * sc + l1 * 0.5, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4 * sc, -u * 0.45); ctx.lineTo(5 * sc + l2 * 0.5, 0); ctx.stroke();
    // boots
    ctx.fillStyle = '#111';
    ctx.fillRect(-9 * sc + l1 * 0.4, -3 * sc, 8 * sc, 3.5 * sc);
    ctx.fillRect(1 * sc + l2 * 0.4, -3 * sc, 8 * sc, 3.5 * sc);
    // torso (kit)
    const g = ctx.createLinearGradient(0, -u, 0, -u * 0.4);
    g.addColorStop(0, FX.shade(color, 0.2)); g.addColorStop(1, color);
    ctx.fillStyle = g;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-12 * sc, -u * 0.78, 24 * sc, u * 0.42, 6 * sc);
    else ctx.rect(-12 * sc, -u * 0.78, 24 * sc, u * 0.42);
    ctx.fill();
    ctx.strokeStyle = FX.shade(color, -0.4); ctx.lineWidth = 1.5; ctx.stroke();
    // arms
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(3, 5 * sc); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-10 * sc, -u * 0.68); ctx.lineTo(-17 * sc, -u * 0.5 + run * 0.3); ctx.stroke();
    // kicking leg forward when kickCd fresh
    if (p.kickCd > 0.22) {
      ctx.strokeStyle = '#263238'; ctx.lineWidth = Math.max(3.5, 6.5 * sc);
      ctx.beginPath(); ctx.moveTo(4 * sc, -u * 0.45); ctx.lineTo(20 * sc, -u * 0.4); ctx.stroke();
      ctx.fillStyle = '#111'; ctx.fillRect(16 * sc, -u * 0.42, 9 * sc, 3.5 * sc);
    }
    // head
    ctx.fillStyle = '#f0c8a0';
    ctx.beginPath(); ctx.arc(3 * sc, -u * 0.86, 8.5 * sc, 0, 7); ctx.fill();
    // hair
    ctx.fillStyle = key === 'home' ? '#3a2a1a' : '#14100c';
    ctx.beginPath(); ctx.arc(2 * sc, -u * 0.9, 8 * sc, Math.PI * 0.95, Math.PI * 1.9); ctx.fill();
    // eye
    ctx.fillStyle = '#1a2430';
    ctx.beginPath(); ctx.arc(6 * sc, -u * 0.85, 1.6 * sc, 0, 7); ctx.fill();
    ctx.restore();
  }

  function drawBall(ctx, bx, by, b, sc, groundSY) {
    const r = b.r * sc;
    ctx.save(); ctx.translate(bx, by);
    // shadow on the grass below
    const hFrac = Math.max(0, Math.min(1, (groundSY - by) / (260 * sc)));
    ctx.fillStyle = `rgba(0,0,0,${0.4 * (1 - hFrac * 0.8)})`;
    ctx.beginPath(); ctx.ellipse(0, r * 1.4, r * 0.9, r * 0.3, 0, 0, 7); ctx.fill();
    // ball body
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#c8ccd4');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#3a3f4a'; ctx.lineWidth = 1.6; ctx.stroke();
    // pentagon patches + spin
    ctx.save(); ctx.rotate(b.spin);
    ctx.fillStyle = '#22262e';
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.22, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#22262e';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.2, 0, 7); ctx.fill();
    ctx.restore();
    // motion streak when fast
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > 500) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-b.vx / sp * r * 2.4, -b.vy / sp * r * 2.4); ctx.lineTo(0, 0); ctx.stroke();
    }
    ctx.restore();
  }
  // ---------- HUD & screens ----------
  function drawHUD(ctx, s, vw, vh, L) {
    const u = Math.min(vw / VW, vh / VH);
    // scoreboard center-top
    const bw = Math.min(360, vw * 0.4), bx = vw / 2 - bw / 2, by = 10;
    FX.panel(ctx, bx, by, bw, Math.max(48, 58 * u), { radius: 14, fill: 'rgba(8,12,22,0.85)', border: 'rgba(255,255,255,0.18)' });
    const sc = s.score || { home: 0, away: 0 };
    FX.text(ctx, 'HOME', bx + 14 * u, by + 17 * u, Math.max(11, 14 * u), '#42a5f5', { align: 'left', bold: true });
    FX.text(ctx, 'AWAY', bx + bw - 14 * u, by + 17 * u, Math.max(11, 14 * u), '#ef5350', { align: 'right', bold: true });
    FX.text(ctx, `${sc.home} — ${sc.away}`, vw / 2, by + 33 * u, Math.max(18, 26 * u), '#ffd977', { bold: true });
    // timer right
    FX.text(ctx, `${Math.max(0, Math.ceil(s.time || 0))}s`, vw - 16, by + 20 * u, Math.max(14, 20 * u), '#fff', { align: 'right', bold: true, stroke: true, strokeColor: 'rgba(0,0,0,0.8)' });
    // controls bottom-left
    FX.text(ctx, 'A/D move · W jump · J kick', 14, vh - 12, Math.max(10, 12 * u), '#8aa0c0', { align: 'left' });
    // toast
    if (s.msgT > 0 && s.msg && s.phase === 'play') {
      FX.text(ctx, s.msg, vw / 2, vh * 0.3, Math.max(18, 30 * u), '#ffd54f', { bold: true, alpha: Math.min(1, s.msgT / 0.5), stroke: true, strokeColor: 'rgba(0,0,0,0.85)', shadow: true });
    }
  }

  function drawTitle(ctx, s, vw, vh) {
    const g = ctx.createLinearGradient(0, 0, 0, vh);
    g.addColorStop(0, '#0b1020'); g.addColorStop(0.55, '#16203a'); g.addColorStop(1, '#0a0e18');
    ctx.fillStyle = g; ctx.fillRect(0, 0, vw, vh);
    // pitch strip
    const py = vh * 0.62;
    for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#2e7d32' : '#35913a'; ctx.fillRect(0, py + i * vh * 0.03, vw, vh * 0.03 + 1); }
    // ball bouncing
    const bt = T * 2;
    const bx = vw / 2 + Math.sin(bt) * vw * 0.22, by = py - Math.abs(Math.sin(bt * 1.7)) * vh * 0.12;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(bx, by, 16, 0, 7); ctx.fill();
    ctx.strokeStyle = '#222'; ctx.lineWidth = 2; ctx.stroke();
    ctx.save(); ctx.translate(bx, by); ctx.rotate(bt * 3);
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, 7); ctx.fill(); ctx.restore();
    const u = Math.min(vw / VW, vh / VH);
    FX.text(ctx, 'BOUNCEKICK KEEPER', vw / 2, vh * 0.20, Math.max(30, 64 * u), '#ffd54f', { bold: true, stroke: true, strokeColor: 'rgba(0,0,0,0.8)', shadow: true });
    FX.text(ctx, 'One bouncy ball. One stubborn keeper.', vw / 2, vh * 0.27, Math.max(14, 22 * u), '#9fd0f0');
    FX.text(ctx, 'First to 5 goals or best score in 2:00.', vw / 2, vh * 0.32, Math.max(12, 16 * u), '#8aa0c0');
    FX.text(ctx, 'A/D move · W jump · J kick — you are HOME (blue)', vw / 2, vh * 0.78, Math.max(12, 16 * u), '#cfe0f0', { stroke: true, strokeColor: 'rgba(0,0,0,0.8)' });
    FX.text(ctx, 'ENTER — kick off      M — reduce motion', vw / 2, vh * 0.85, Math.max(12, 15 * u), '#ffd977');
    FX.vignette(ctx, vw, vh, 0.45);
  }

  function drawEnd(ctx, s, vw, vh) {
    FX.darkness(ctx, vw, vh, 0.72);
    const u = Math.min(vw / VW, vh / VH);
    const label = s.phase === 'win' ? 'HOME WINS!' : s.phase === 'lose' ? 'AWAY WINS' : 'FULL TIME — DRAW';
    const col = s.phase === 'win' ? '#66bb6a' : s.phase === 'lose' ? '#ef5350' : '#ffd54f';
    FX.panel(ctx, vw / 2 - 240 * u, vh / 2 - 110 * u, 480 * u, 220 * u, { radius: 18, fill: 'rgba(10,14,26,0.94)', border: 'rgba(255,255,255,0.2)' });
    FX.text(ctx, label, vw / 2, vh / 2 - 60 * u, Math.max(24, 44 * u), col, { bold: true });
    const sc = s.score || { home: 0, away: 0 };
    FX.text(ctx, `${sc.home} — ${sc.away}`, vw / 2, vh / 2 - 10 * u, Math.max(18, 30 * u), '#fff', { bold: true });
    FX.text(ctx, 'ENTER — title', vw / 2, vh / 2 + 60 * u, Math.max(13, 18 * u), '#ffd977');
  }

  return { draw, VW, VH };
})();
if (typeof module !== 'undefined') module.exports = RENDER;
