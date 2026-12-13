'use strict';
(function () {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  function fit() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  fit(); addEventListener('resize', fit);
  const s = SIM.create();
  const keys = {}; let last = 0;
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)) e.preventDefault();
    if (!keys[k]) {
      if (s.phase === 'title' && k === 'enter') SIM.start(s);
      else if (['win','lose','draw'].includes(s.phase) && k === 'enter') { s.phase = 'title'; s.score = { home: 0, away: 0 }; s.time = DATA.match.time; }
    }
    keys[k] = true;
  });
  addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  function frame(ts) {
    requestAnimationFrame(frame);
    if (!last) last = ts;
    const dt = Math.min(0.05, (ts - last) / 1000); last = ts;
    if (s.phase !== 'title') {
      SIM.step(s, {
        l: keys['a'] || keys['arrowleft'], r: keys['d'] || keys['arrowright'],
        jump: keys['w'] || keys['arrowup'] || keys[' '], kick: keys['j'] || keys['x'] || keys['k'],
      }, dt);
    }
    RENDER.draw(ctx, s, canvas.clientWidth, canvas.clientHeight);
  }
  requestAnimationFrame(frame);
})();
