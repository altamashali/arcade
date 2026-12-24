// Flight, pillars and scoring. No DOM access, so it can be tested in Node.
// Distances are in screen units, speeds in units per second; y points down.
const Updraft = (() => {
  const WIDTH = 480;
  const HEIGHT = 480;
  const GROUND = HEIGHT - 16;
  const PLANE_X = 130;
  const PLANE_RADIUS = 11;
  const PILLAR_WIDTH = 60;
  const PILLAR_SPACING = 230;

  const GRAVITY = 1400;
  const LIFT = -400; // vertical speed straight after a gust
  const MAX_FALL = 520;

  const MAX_GAP_SHIFT = 150; // height change from one gap to the next
  const EDGE_MARGIN = 30; // rock always left above and below a gap
  const DRIFT_FROM = 10; // pillars after this many drift up and down
  const DRIFT_DISTANCE = 28;
  const DRIFT_PERIOD = 3; // seconds

  const LEVELS = {
    easy: { speed: 130, gap: 170 },
    medium: { speed: 155, gap: 145 },
    hard: { speed: 185, gap: 126 },
  };

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function newGame(level) {
    const game = {
      level: LEVELS[level],
      plane: { y: HEIGHT * 0.42, vy: 0 },
      pillars: [],
      created: 0,
      time: 0,
      score: 0,
      over: false,
    };
    addPillar(game, WIDTH + 60);
    return game;
  }

  // x is the left edge. The gap is centred on `y`.
  function addPillar(game, x) {
    const { gap } = game.level;
    const drifts = game.created >= DRIFT_FROM;
    const margin = EDGE_MARGIN + gap / 2 + (drifts ? DRIFT_DISTANCE : 0);
    const previous = game.pillars.at(-1);
    const from = previous ? previous.base : HEIGHT / 2;
    const base = clamp(from + (Math.random() * 2 - 1) * MAX_GAP_SHIFT, margin, GROUND - margin);
    game.pillars.push({ x, base, y: base, gap, drifts, phase: Math.random() * 2 * Math.PI, passed: false });
    game.created += 1;
  }

  function lift(game) {
    game.plane.vy = LIFT;
  }

  // The plane counts as a circle; each pillar is one rectangle above the gap
  // and one below it.
  function hits(plane, pillar) {
    const dx = PLANE_X - clamp(PLANE_X, pillar.x, pillar.x + PILLAR_WIDTH);
    const top = pillar.y - pillar.gap / 2;
    const bottom = pillar.y + pillar.gap / 2;
    const dy = Math.min(Math.max(0, plane.y - top), Math.max(0, bottom - plane.y));
    return Math.hypot(dx, dy) < PLANE_RADIUS;
  }

  function step(game, dt) {
    if (game.over) return;
    const { plane } = game;
    game.time += dt;

    plane.vy = Math.min(plane.vy + GRAVITY * dt, MAX_FALL);
    plane.y += plane.vy * dt;
    if (plane.y < PLANE_RADIUS) {
      plane.y = PLANE_RADIUS;
      plane.vy = Math.max(plane.vy, 0);
    }

    for (const pillar of game.pillars) {
      pillar.x -= game.level.speed * dt;
      if (pillar.drifts) {
        const angle = (game.time / DRIFT_PERIOD) * 2 * Math.PI + pillar.phase;
        pillar.y = pillar.base + DRIFT_DISTANCE * Math.sin(angle);
      }
      if (!pillar.passed && pillar.x + PILLAR_WIDTH < PLANE_X - PLANE_RADIUS) {
        pillar.passed = true;
        game.score += 1;
      }
    }

    const last = game.pillars.at(-1);
    if (last.x < WIDTH + 60 - PILLAR_SPACING) addPillar(game, last.x + PILLAR_SPACING);
    if (game.pillars[0].x < -PILLAR_WIDTH - 20) game.pillars.shift();

    if (plane.y > GROUND - PLANE_RADIUS) {
      plane.y = GROUND - PLANE_RADIUS;
      game.over = true;
    } else if (game.pillars.some((pillar) => hits(plane, pillar))) {
      game.over = true;
    }
  }

  return {
    WIDTH, HEIGHT, GROUND, PLANE_X, PLANE_RADIUS, PILLAR_WIDTH, GRAVITY, LIFT, MAX_FALL,
    newGame, lift, step, hits,
  };
})();

if (typeof module !== 'undefined') module.exports = Updraft;
