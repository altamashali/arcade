// Loading and balance rules. No DOM access, so it can be tested in Node.
// The hold is a grid; row 0 is the top, where crates are lowered in.
const EvenKeel = (() => {
  const ROWS = 14;
  const COLUMNS = 9;
  const MIDDLE = (COLUMNS - 1) / 2;

  // Each crate is a list of [row, column] boxes.
  const CRATES = [
    [[0, 0], [0, 1]],
    [[0, 0], [0, 1], [0, 2]],
    [[0, 0], [1, 0], [1, 1]],
    [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1]],
    [[0, 0], [0, 2], [1, 0], [1, 1], [1, 2]],
    [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]],
  ];
  // One batch; it is shuffled and dealt in full before the next. Small crates
  // appear more often, because they are the ones that fill gaps.
  const BATCH = [0, 0, 1, 1, 2, 2, 3, 3, 4, 5];

  // interval: seconds per row. limit: how lopsided the load can get. Each box
  // counts for its distance from the middle column.
  const LEVELS = {
    easy: { interval: 0.75, limit: 60 },
    medium: { interval: 0.52, limit: 46 },
    hard: { interval: 0.34, limit: 36 },
  };
  const LEVEL_SHARE = 0.15; // a list this small or smaller counts as an even keel
  const SPEED_UP = 0.88; // applied each time the crane gets faster
  const ROWS_PER_SPEED = 6;
  const MIN_INTERVAL = 0.07;
  const HURRY_INTERVAL = 0.045;
  const SETTLE_TIME = 0.45; // grace once a crate touches, restarted by moving it
  const MAX_SETTLES = 12;
  const ROW_POINTS = 100; // multiplied by the square of rows stowed together

  function newGame(level) {
    const game = {
      interval: LEVELS[level].interval,
      limit: LEVELS[level].limit,
      grid: Array.from({ length: ROWS }, () => Array(COLUMNS).fill(null)),
      queue: [],
      crate: null, // { kind, boxes, row, column }
      timer: 0,
      settles: 0,
      hurrying: false,
      stowed: 0,
      score: 0,
      result: null, // 'full' or 'capsized' once finished
    };
    bringCrate(game);
    return game;
  }

  const size = (boxes, axis) => 1 + Math.max(...boxes.map((box) => box[axis]));

  function bringCrate(game) {
    if (game.queue.length < 2) {
      const batch = [...BATCH];
      while (batch.length) game.queue.push(...batch.splice(Math.floor(Math.random() * batch.length), 1));
    }
    const kind = game.queue.shift();
    const boxes = CRATES[kind];
    game.crate = { kind, boxes, row: 0, column: Math.floor((COLUMNS - size(boxes, 1)) / 2) };
    game.timer = 0;
    game.settles = 0;
    if (!fits(game, game.crate)) game.result = 'full';
  }

  const boxesOf = ({ boxes, row, column }) => boxes.map(([r, c]) => [r + row, c + column]);

  const fits = (game, crate) => boxesOf(crate).every(([r, c]) =>
    r >= 0 && r < ROWS && c >= 0 && c < COLUMNS && game.grid[r][c] === null);

  // How far the ship leans: -1 is capsizing to the left, 1 to the right. Only
  // settled crates count, not the one still on the crane.
  function lean(game) {
    let moment = 0;
    for (const row of game.grid) {
      row.forEach((kind, c) => { if (kind !== null) moment += c - MIDDLE; });
    }
    return moment / game.limit;
  }

  const isTouching = (game) => !fits(game, { ...game.crate, row: game.crate.row + 1 });

  // Moves the crate if the new place is free. Returns whether it moved.
  function tryChange(game, change) {
    if (game.result) return false;
    const next = { ...game.crate, ...change };
    if (!fits(game, next)) return false;
    game.crate = next;
    if (isTouching(game) && game.settles < MAX_SETTLES) {
      game.settles += 1;
      game.timer = 0;
    }
    return true;
  }

  const move = (game, columns) => tryChange(game, { column: game.crate.column + columns });

  // Turns clockwise about the middle, nudging the crate if it would not fit.
  function turn(game) {
    const { boxes, row, column } = game.crate;
    const height = size(boxes, 0);
    const width = size(boxes, 1);
    const turned = boxes.map(([r, c]) => [c, height - 1 - r]);
    const newRow = Math.max(0, row + Math.trunc((height - width) / 2));
    const newColumn = column + Math.trunc((width - height) / 2);
    const nudges = [[0, 0], [-1, 0], [0, -1], [0, 1], [1, 0], [-1, -1], [-1, 1], [-2, 0], [0, -2], [0, 2]];
    return nudges.some(([r, c]) =>
      tryChange(game, { boxes: turned, row: newRow + r, column: newColumn + c }));
  }

  // Where the crate would stop if dropped now.
  function landing(game) {
    const crate = { ...game.crate };
    while (fits(game, { ...crate, row: crate.row + 1 })) crate.row += 1;
    return crate;
  }

  function drop(game) {
    if (game.result) return;
    game.crate = landing(game);
    settle(game);
  }

  // Fixes the crate in place, stows full rows, then checks the balance.
  function settle(game) {
    for (const [r, c] of boxesOf(game.crate)) game.grid[r][c] = game.crate.kind;
    const keep = game.grid.filter((row) => row.includes(null));
    const full = ROWS - keep.length;
    if (full) {
      game.grid = [...Array.from({ length: full }, () => Array(COLUMNS).fill(null)), ...keep];
      const speed = (stowed) => Math.floor(stowed / ROWS_PER_SPEED);
      const faster = speed(game.stowed + full) - speed(game.stowed);
      game.interval = Math.max(MIN_INTERVAL, game.interval * SPEED_UP ** faster);
      game.stowed += full;
      game.score += ROW_POINTS * full * full * (isLevel(game) ? 2 : 1);
    }
    if (Math.abs(lean(game)) >= 1) game.result = 'capsized';
    else bringCrate(game);
  }

  const isLevel = (game) => Math.abs(lean(game)) <= LEVEL_SHARE;

  function step(game, dt) {
    if (game.result) return;
    game.timer += dt;
    if (isTouching(game)) {
      if (game.timer >= SETTLE_TIME) settle(game);
      return;
    }
    const interval = game.hurrying ? Math.min(HURRY_INTERVAL, game.interval) : game.interval;
    if (game.timer >= interval) {
      game.timer = 0;
      game.crate = { ...game.crate, row: game.crate.row + 1 };
    }
  }

  return {
    ROWS, COLUMNS, CRATES, LEVEL_SHARE,
    newGame, move, turn, drop, step, landing, boxesOf, fits, lean, isLevel,
  };
})();

if (typeof module !== 'undefined') module.exports = EvenKeel;
