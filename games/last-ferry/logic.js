// Driving, traffic and scoring. No DOM access, so it can be tested in Node.
// Distances along the road (z) are in metres; positions across it are in
// lanes, where 0 is the leftmost lane.
const LastFerry = (() => {
  const LANES = 4;
  const TOP_SPEED = 45; // metres per second
  const ACCELERATION = 11;
  const CRASH_SPEED = 6;
  const TRAFFIC_SPEED = 18; // shared by all traffic, so gaps never close up
  const STEER_SPEED = 6.5; // lanes per second
  const RECOVERY = 1.2; // seconds after a crash when nothing can be hit

  const VIEW = 260; // how far ahead traffic is created
  const HIT_LENGTH = 4.2;
  const HIT_WIDTH = 0.7;
  const MIN_ROW_GAP = 30;

  const PACE_PER_LEG = 0.025; // the schedule tightens until no one can keep up

  const PARCEL_CHANCE = 0.45;
  const PARCEL_TIME = 1;
  const PARCEL_POINTS = 100;
  const SECOND_POINTS = 50; // for each second left at the ferry

  // pace: average share of top speed needed to arrive on time in the first leg.
  const LEVELS = {
    easy: { pace: 0.66, rowGap: 62, crowd: [1, 1, 2] },
    medium: { pace: 0.75, rowGap: 50, crowd: [1, 2, 2, 3] },
    hard: { pace: 0.82, rowGap: 42, crowd: [2, 2, 3] },
  };

  const pick = (items) => items[Math.floor(Math.random() * items.length)];
  const moveToward = (from, to, distance) =>
    from + Math.min(distance, Math.max(-distance, to - from));

  function newGame(level) {
    const game = { level: LEVELS[level], leg: 0, score: 0 };
    nextLeg(game);
    return game;
  }

  // Each leg is longer, busier and on a tighter schedule than the last.
  function nextLeg(game) {
    game.leg += 1;
    game.length = 1000 + 200 * game.leg;
    const pace = game.level.pace + PACE_PER_LEG * (game.leg - 1);
    game.time = game.length / (TOP_SPEED * pace);
    game.position = 0;
    game.speed = 0;
    game.lane = 1; // lane being steered to
    game.x = 1; // actual position across the road
    game.recovery = 0;
    game.things = []; // traffic and parcels, nearest first
    game.nextRow = 90;
    game.result = null; // 'arrived' or 'late'
    addTraffic(game);
  }

  // Rows always leave at least one lane open.
  function addTraffic(game) {
    const gap = Math.max(MIN_ROW_GAP, game.level.rowGap - 3 * (game.leg - 1));
    while (game.nextRow < game.position + VIEW) {
      const lanes = Array.from({ length: LANES }, (_, lane) => lane);
      for (let cars = pick(game.level.crowd); cars > 0; cars--) {
        const [lane] = lanes.splice(Math.floor(Math.random() * lanes.length), 1);
        game.things.push({ kind: 'car', lane, z: game.nextRow, style: Math.floor(Math.random() * 3) });
      }
      if (Math.random() < PARCEL_CHANCE) {
        const lane = Math.floor(Math.random() * LANES);
        game.things.push({ kind: 'parcel', lane, z: game.nextRow + gap / 2 });
      }
      game.nextRow += gap;
    }
  }

  // direction: -1 left, 1 right.
  function steer(game, direction) {
    game.lane = Math.min(LANES - 1, Math.max(0, game.lane + direction));
  }

  function touch(game, thing) {
    if (thing.kind === 'parcel') {
      game.time += PARCEL_TIME;
      game.score += PARCEL_POINTS;
      return true;
    }
    if (game.recovery > 0) return false;
    game.speed = CRASH_SPEED;
    game.recovery = RECOVERY;
    return true;
  }

  function step(game, dt) {
    if (game.result) return;
    game.speed = Math.min(TOP_SPEED, game.speed + ACCELERATION * dt);
    game.position += game.speed * dt;
    game.x = moveToward(game.x, game.lane, STEER_SPEED * dt);
    game.recovery = Math.max(0, game.recovery - dt);
    game.time = Math.max(0, game.time - dt);

    // Parcels keep pace with the traffic so they stay between the rows.
    game.nextRow += TRAFFIC_SPEED * dt;
    game.things = game.things.filter((thing) => {
      thing.z += TRAFFIC_SPEED * dt;
      const ahead = thing.z - game.position;
      const touching = Math.abs(ahead) < HIT_LENGTH && Math.abs(thing.lane - game.x) < HIT_WIDTH;
      return ahead > -12 && !(touching && touch(game, thing));
    });
    addTraffic(game);

    if (game.position >= game.length) {
      game.result = 'arrived';
      game.score += Math.ceil(game.time) * SECOND_POINTS;
    } else if (game.time === 0) {
      game.result = 'late';
    }
  }

  return { LANES, TOP_SPEED, CRASH_SPEED, newGame, nextLeg, steer, step };
})();

if (typeof module !== 'undefined') module.exports = LastFerry;
