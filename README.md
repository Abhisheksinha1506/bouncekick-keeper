# Bouncekick Keeper

![Concept art: Two players leap for a spinning rainbow ball in front of a floodlit goal.](docs/concept-art.svg)

Run, jump and kick a very bouncy ball past the keeper in a small physics sport.

> Inspired by an older game. It is not affiliated with or endorsed by that game's creators or rights holders.

**Play it:** https://bouncekick-keeper.vercel.app

![bouncekick-keeper Architecture](docs/architecture.svg)

<details>
<summary>Technical Architecture &amp; Audit Flowchart (Mermaid)</summary>

```mermaid
flowchart TB
    subgraph Entry["1. Entry & Interface (JavaScript/HTML)"]
        UI["render.js, fx.js"]
    end
    subgraph Core["2. Audited Code Modules"]
        Logic["seg, pent, keycap, hint"]
    end
    subgraph Data["3. State, Assets & Integrations"]
        Store["React"]
        Audit["[AUDIT] No CI/CD workflow (.github/workflows)"]
    end
    UI -->|"Invokes / Events"| Logic
    Logic -->|"Reads / Writes"| Store
    Logic -.->|"Audit Finding"| Audit
```

</details>

## Features
- **bouncy ball physics** — gravity, ground bounce with energy
  loss, rolling friction, spin that curves bounces, and a speed cap.
- **Run / jump / kick** — acceleration-based movement, variable jump, and a
  directional kick whose power and angle depend on ball position.
- **AI opponent** — the AWAY team seeks the ball, positions under it, jumps
  for high balls, and kicks when in range, with reaction delay and error.
- **Full match rules** — two players, first to 5 goals or best score when
  the 120-second clock expires; tied at full time triggers golden goal.
- **Goal physics** — posts collide, nets contain the ball, goals reset
  play to kickoff positions.
- **Headless sim core** — `sim.js` is pure JS; 16 smoke checks cover
  movement, jumping, kicking, ball physics, wall bounces, goals, AI,
  timed endings, and win conditions.

## How to play
Open `game/index.html` in any modern browser.

- **A / D or ← / →** — run
- **W / ↑ / Space** — jump
- **J / X / K** — kick
- **Enter** — start / return to title

You are HOME (blue), attacking the **right** goal. Score by putting the ball
past the keeper. First to 5 wins outright; at 0:00 the leading team wins,
and a tie goes to golden goal.

## Getting started

```bash
open game/index.html                 # macOS
python3 -m http.server -d game 8000  # or serve statically

node game/tests/smoke.js             # 16 headless checks
```

## Game content
One pitch (1600×600 world units) with goals at both ends, a center line and
circle, crowd backdrop, and a full match state machine: title → kickoff →
goal reset → full time → result. The ball retains spin and momentum through
kicks, bounces, and player collisions, so matches produce emergent rallies.

## Project structure

```
game/js/data.js     — pitch, physics constants, match rules
game/js/sim.js      — pure sim: players, AI, ball physics, goals, match flow
game/js/render.js   — side-view pitch renderer + HUD
game/js/game.js     — input + loop
game/tests/smoke.js — 16 headless checks
```

## Design notes
The physics model deliberately favors readable arcade feel over simulation fidelity: the ball uses a single gravity value, a fixed bounce coefficient, exponential friction, and capped velocity, which keeps rallies lively without rigid-body complexity. Kick direction blends "toward the opponent's goal" with a positional component so the ball reacts naturally whether it is dead ahead, at the player's feet, or slightly behind. The AI uses a reaction timer and target error rather than perfect tracking, which leaves openings for the player while still contesting loose balls. Golden goal preserves tension at full time without needing extra UI.

## Roadmap / known issues
`dat.cb`/`cb.bod` formats are unknown, so all content is invented. See `docs/KNOWN_ISSUES.md` and `TODO.md` for extensions (power-ups, arenas, audio).

## Credits

- Code, art and text in this repository: the project author, with AI assistance.

## License

MIT, see [LICENSE](LICENSE). It covers this project's own code, art and text.
