// Running, obstacles and scoring. No DOM access, so it can be tested in Node.
// Distances are in screen units, speeds in units per second. `x` positions are
// measured along the rooftops; heights are measured up from the roof.
const TinRoof = (() => {
  const WIDTH = 600;
  const HEIGHT = 300;
  const CAT_X = 90; // left edge of the cat on screen
  const CAT_WIDTH = 40;
  const CAT_HEIGHT = 30;
  const DUCK_HEIGHT = 16;

  const GRAVITY = 2200;
  const JUMP = 720;
  const SHORT_JUMP = 420; // rising speed is cut to this when jump is let go
  const DIVE = 900; // falling speed when ducking in the air

  const WASHING_GAP = 23; // space under the washing
  const GAP_TIME = 0.3; // gaps widen with speed, so they always take this long
  const FISH_POINTS = 25;
  const POINT_DISTANCE = 25;
  const FALL_LIMIT = -70;

  // spacing: seconds from one obstacle to the next.
  const LEVELS = {
    easy: { start: 240, top: 420, acceleration: 3, spacing: [1.4, 2.2] },
    medium: { start: 290, top: 520, acceleration: 5, spacing: [1.15, 1.9] },
    hard: { start: 350, top: 620, acceleration: 7, spacing: [0.95, 1.55] },
  };

  const randomBetween = (min, max) => min + Math.random() * (max - min);
  const pick = (items) => items[Math.floor(Math.random() * items.length)];

  function newGame(level) {
    const game = {
      level: LEVELS[level],
      distance: 0,
      speed: LEVELS[level].start,
      cat: { height: 0, rise: 0, ducking: false, grounded: true },
      things: [], // obstacles and fish, nearest first
      nextX: CAT_X + 620,
      fish: 0,
      over: false,
    };
    addThings(game);
    return game;
  }

  function addThings(game) {
    while (game.nextX < game.distance + WIDTH + 400) {
      const x = game.nextX;
      const kind = pick(['gap', 'chimney', 'chimney', 'washing']);
      if (kind === 'gap') game.things.push({ kind, x, width: game.speed * GAP_TIME });
      if (kind === 'chimney') game.things.push({ kind, x, width: 26, height: randomBetween(30, 48) });
      if (kind === 'washing') game.things.push({ kind, x, width: 54 });
      const [min, max] = game.level.spacing;
      const advance = game.speed * randomBetween(min, max);
      if (Math.random() < 0.4) {
        game.things.push({ kind: 'fish', x: x + advance * 0.62, width: 24, height: pick([8, 72]) });
      }
      game.nextX += advance;
    }
  }

  function jump(game) {
    if (!game.cat.grounded) return;
    game.cat.rise = JUMP;
    game.cat.grounded = false;
  }

  // Letting go early makes a shorter jump.
  function releaseJump(game) {
    game.cat.rise = Math.min(game.cat.rise, SHORT_JUMP);
  }

  function duck(game, ducking) {
    game.cat.ducking = ducking;
    if (ducking && !game.cat.grounded) game.cat.rise = Math.min(game.cat.rise, -DIVE);
  }

  const catHeight = ({ ducking, grounded }) => (ducking && grounded ? DUCK_HEIGHT : CAT_HEIGHT);

  function overlaps(thing, left, bottom, top) {
    if (left + CAT_WIDTH - 5 < thing.x || left + 5 > thing.x + thing.width) return false;
    if (thing.kind === 'chimney') return bottom < thing.height;
    if (thing.kind === 'washing') return top > WASHING_GAP;
    return bottom < thing.height + 18 && top > thing.height; // fish
  }

  function step(game, dt) {
    if (game.over) return;
    const { cat, level } = game;
    game.speed = Math.min(level.top, game.speed + level.acceleration * dt);
    game.distance += game.speed * dt;
    const left = game.distance + CAT_X;

    // The cat falls only once its paws are entirely over a gap.
    const overGap = game.things.some((thing) => thing.kind === 'gap'
      && left + 8 > thing.x && left + CAT_WIDTH - 8 < thing.x + thing.width);
    if (overGap && cat.grounded) {
      cat.grounded = false;
      cat.rise = 0;
    }
    if (!cat.grounded) {
      const before = cat.height;
      cat.rise -= GRAVITY * dt;
      cat.height += cat.rise * dt;
      // Land only when coming down from above roof level.
      if (before >= 0 && cat.height <= 0 && !overGap) {
        Object.assign(cat, { height: 0, rise: 0, grounded: true });
      }
    }

    const top = cat.height + catHeight(cat);
    game.things = game.things.filter((thing) => {
      if (thing.kind !== 'gap' && overlaps(thing, left, cat.height, top)) {
        if (thing.kind !== 'fish') {
          game.over = true;
          return true;
        }
        game.fish += 1;
        return false;
      }
      return thing.x + thing.width > game.distance - 60;
    });
    if (cat.height < FALL_LIMIT) game.over = true;
    addThings(game);
  }

  const score = (game) => Math.floor(game.distance / POINT_DISTANCE) + game.fish * FISH_POINTS;

  return {
    WIDTH, HEIGHT, CAT_X, CAT_WIDTH, CAT_HEIGHT, DUCK_HEIGHT, WASHING_GAP,
    newGame, jump, releaseJump, duck, step, score,
  };
})();

if (typeof module !== 'undefined') module.exports = TinRoof;
