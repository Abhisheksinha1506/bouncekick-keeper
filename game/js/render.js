'use strict';
const RENDER = (() => {
  const VW = 960, VH = 540;
  function draw(ctx, s) {
    ctx.fillStyle = '#0d1b2a'; ctx.fillRect(0, 0, VW, VH);
    if (s.phase === 'title') return drawTitle(ctx, s);
    const P = DATA.pitch;
    const sc = Math.min(VW / P.w, (VH - 40) / P.h);
    const ox = (VW - P.w * sc) / 2, oy = 30 + ((VH - 40) - P.h * sc) / 2;
    const X = v => ox + v * sc, Y = v => oy + v * sc;
    ctx.save();
    if (s.shake > 0) ctx.translate((Math.random() - 0.5) * s.shake * 14, (Math.random() - 0.5) * s.shake * 14);
    // stands backdrop
    ctx.fillStyle = '#1b2a3a'; ctx.fillRect(0, 0, VW, VH);
    // pitch
    ctx.fillStyle = '#2e7d32'; ctx.fillRect(X(0), Y(0), P.w * sc, P.groundY * sc);
    ctx.fillStyle = '#388e3c'; ctx.fillRect(X(0), Y(0), P.w * sc, P.groundY * sc * 0.35);
    // lines
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2;
    ctx.strokeRect(X(0), Y(0), P.w * sc, P.groundY * sc);
    ctx.beginPath(); ctx.moveTo(X(P.w / 2), Y(0)); ctx.lineTo(X(P.w / 2), Y(P.groundY)); ctx.stroke();
    ctx.beginPath(); ctx.arc(X(P.w / 2), Y(P.groundY * 0.45), 60 * sc, 0, 7); ctx.stroke();
    // goals
    for (const gx of [0, P.w]) {
      const dir = gx === 0 ? 1 : -1;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
      ctx.strokeRect(X(gx - (dir < 0 ? P.goalW : 0)), Y(P.groundY - P.goalH), P.goalW * sc, P.goalH * sc);
      // net
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
      for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(X(gx - (dir < 0 ? P.goalW : 0) + i * P.goalW / 5 * dir * -1), Y(P.groundY - P.goalH)); ctx.lineTo(X(gx - (dir < 0 ? P.goalW : 0) + i * P.goalW / 5 * dir * -1), Y(P.groundY)); ctx.stroke(); }
    }
    // crowd dots
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = `hsl(${(i * 37) % 360},60%,${45 + (i % 3) * 10}%)`;
      ctx.fillRect(X(0) + (i * 53) % (P.w * sc), Y(-14) + (i * 29) % 22, 4, 4);
      ctx.fillRect(X(0) + (i * 71) % (P.w * sc), Y(P.groundY) + 8 + (i * 17) % 18, 4, 4);
    }
    // players
    drawPlayer(ctx, s.s.home, X, Y, DATA.colors.home, s);
    drawPlayer(ctx, s.s.away, X, Y, DATA.colors.away, s);
    // ball
    const b = s.s.ball;
    ctx.fillStyle = '#fafafa'; ctx.beginPath(); ctx.arc(X(b.x), Y(b.y), b.r * sc, 0, 7); ctx.fill();
    ctx.strokeStyle = '#333'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = '#e53935'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(X(b.x), Y(b.y), b.r * sc * 0.6, b.spin, b.spin + 4); ctx.stroke();
    // particles
    for (const pt of s.s.parts) { ctx.globalAlpha = Math.min(1, pt.t * 2); ctx.fillStyle = pt.color; ctx.beginPath(); ctx.arc(X(pt.x), Y(pt.y), 3 * sc, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
    ctx.restore();
    // HUD
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, VH - 46, VW, 46);
    ctx.font = 'bold 20px monospace'; ctx.textAlign = 'center';
    ctx.fillStyle = DATA.colors.home; ctx.fillText('HOME', VW / 2 - 130, VH - 18);
    ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 24px monospace';
    ctx.fillText(`${s.score.home} — ${s.score.away}`, VW / 2, VH - 16);
    ctx.fillStyle = DATA.colors.away; ctx.font = 'bold 20px monospace'; ctx.fillText('AWAY', VW / 2 + 130, VH - 18);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.font = 'bold 18px monospace';
    ctx.fillText(`${Math.max(0, Math.ceil(s.time))}s`, VW - 14, VH - 16);
    ctx.textAlign = 'left'; ctx.font = '12px monospace'; ctx.fillStyle = '#aaa';
    ctx.fillText('A/D move · W jump · J kick', 12, VH - 16);
    if (s.msgT > 0 && s.phase === 'play') { ctx.textAlign = 'center'; ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 22px monospace'; ctx.fillText(s.msg, VW / 2, VH / 2 - 40); }
    if (s.phase === 'win' || s.phase === 'lose' || s.phase === 'draw') drawEnd(ctx, s);
  }
  function drawPlayer(ctx, p, X, Y, color, s) {
    const sc = Math.min(VW / DATA.pitch.w, (VH - 40) / DATA.pitch.h);
    const px = X(p.x), py = Y(p.y);
    ctx.save(); ctx.translate(px, py);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 2, 18 * sc, 5 * sc, 0, 0, 7); ctx.fill();
    ctx.scale(p.face, 1);
    // legs
    ctx.strokeStyle = '#263238'; ctx.lineWidth = 5 * sc; ctx.lineCap = 'round';
    const lp = Math.sin(p.runPhase) * 8 * sc;
    ctx.beginPath(); ctx.moveTo(-4 * sc, -30 * sc); ctx.lineTo(-6 * sc + lp, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4 * sc, -30 * sc); ctx.lineTo(6 * sc - lp, 0); ctx.stroke();
    // body
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-11 * sc, -DATA.player.h * sc, 22 * sc, DATA.player.h * sc * 0.75, 6 * sc) : ctx.rect(-11 * sc, -DATA.player.h * sc, 22 * sc, DATA.player.h * sc * 0.75); ctx.fill();
    // head
    ctx.fillStyle = '#ffcc9e'; ctx.beginPath(); ctx.arc(3 * sc, -DATA.player.h * sc - 6 * sc, 9 * sc, 0, 7); ctx.fill();
    // arm
    ctx.strokeStyle = color; ctx.lineWidth = 5 * sc;
    ctx.beginPath(); ctx.moveTo(0, -DATA.player.h * sc * 0.6); ctx.lineTo(16 * sc, -DATA.player.h * sc * 0.45); ctx.stroke();
    ctx.restore();
  }
  function drawTitle(ctx, s) {
    ctx.fillStyle = '#0d1b2a'; ctx.fillRect(0, 0, VW, VH);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 52px monospace';
    ctx.fillText('BOUNCEKICK KEEPER', VW / 2, VH / 2 - 80);
    ctx.fillStyle = '#7ec8e3'; ctx.font = 'bold 20px monospace';
    ctx.fillText('One bouncy ball. One stubborn keeper.', VW / 2, VH / 2 - 48);
    ctx.fillStyle = '#ccc'; ctx.font = '15px monospace';
    ctx.fillText('First to 5 goals or best score in 2:00.', VW / 2, VH / 2 + 14);
    ctx.fillStyle = '#fff'; ctx.font = '15px monospace';
    ctx.fillText('A/D move · W jump · J kick — you are HOME (blue)', VW / 2, VH / 2 + 48);
    ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 20px monospace';
    ctx.fillText('— PRESS ENTER —', VW / 2, VH / 2 + 100);
  }
  function drawEnd(ctx, s) {
    ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(0, 0, VW, VH);
    ctx.textAlign = 'center';
    ctx.fillStyle = s.phase === 'win' ? '#66bb6a' : s.phase === 'lose' ? '#ef5350' : '#ffd54f';
    ctx.font = 'bold 42px monospace';
    ctx.fillText(s.phase === 'win' ? 'HOME WINS!' : s.phase === 'lose' ? 'AWAY WINS' : 'FULL TIME — DRAW', VW / 2, VH / 2 - 30);
    ctx.fillStyle = '#fff'; ctx.font = '22px monospace';
    ctx.fillText(`${s.score.home} — ${s.score.away}`, VW / 2, VH / 2 + 14);
    ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 18px monospace';
    ctx.fillText('ENTER — title', VW / 2, VH / 2 + 60);
  }
  return { draw, VW, VH };
})();
