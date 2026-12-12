'use strict';
// "Bouncekick Keeper.exe", dat.cb, cb.bod. Physics-based ball game, v0.4 beta.
const DATA = {
  pitch: { w: 1600, h: 600, groundY: 500, goalW: 130, goalH: 170 },
  ball: { r: 22, g: 1400, bounce: 0.72, friction: 0.995, spinDecay: 0.98, maxV: 1600 },
  player: { w: 34, h: 84, speed: 320, jumpV: -560, g: 1500, kickPower: 780, kickUp: -260 },
  ai: { speed: 300, react: 0.18, err: 60 },
  match: { time: 120, winScore: 5, goldenGoal: true },
  colors: { home: '#42a5f5', away: '#ef5350' },
};
if (typeof module !== 'undefined') module.exports = DATA;
