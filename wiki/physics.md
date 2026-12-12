# Physics model

- Ball: gravity 1400, bounce 0.72, exponential friction, spin decay,
  max speed 1600, radius 22.
- Players: run speed 320 with acceleration lerp, jump V -560, gravity 1500.
- Kick: power 780 toward goal + positional bias, 0.45s cooldown.
- Collisions: ball-player elastic response with momentum transfer + spin.
