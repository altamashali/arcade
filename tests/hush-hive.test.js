const test = require('node:test');
const assert = require('node:assert');
const Hive = require('../games/hush-hive/logic.js');

// A 7 by 8 hive with bees in chosen cells.
const setup = (...bees) =>
  Object.assign(Hive.newGame('easy'), { bees: new Set(bees), beeCount: bees.length });

test('cells touch six others inside the hive and fewer at the edges', () => {
  const game = Hive.newGame('easy');
  const sorted = (cell) => Hive.neighbours(game, cell).sort((a, b) => a - b);
  assert.deepEqual(sorted(16), [8, 9, 15, 17, 22, 23]); // even row
  assert.deepEqual(sorted(9), [2, 3, 8, 10, 16, 17]); // odd row
  assert.deepEqual(sorted(0), [1, 7]);
});

test('touching always works both ways', () => {
  for (const level of Object.keys(Hive.LEVELS)) {
    const game = Hive.newGame(level);
    for (let cell = 0; cell < game.columns * game.rows; cell++) {
      for (const other of Hive.neighbours(game, cell)) {
        assert.ok(Hive.neighbours(game, other).includes(cell));
      }
    }
  }
});

test('the first cell never touches a bee, wherever it is', () => {
  for (const level of Object.keys(Hive.LEVELS)) {
    const { columns, rows, bees } = Hive.LEVELS[level];
    for (let cell = 0; cell < columns * rows; cell++) {
      const game = Hive.newGame(level);
      Hive.openCell(game, cell);
      assert.equal(game.bees.size, bees);
      assert.ok(game.open.has(cell));
      assert.equal(Hive.countBees(game, cell), 0);
    }
  }
});

test('opening a clear cell spreads up to the numbers, and can win', () => {
  const game = setup(0);
  Hive.openCell(game, 55);
  assert.equal(game.open.size, 55);
  assert.equal(game.result, 'won');
});

test('opening a number opens only that cell', () => {
  const game = setup(0, 55);
  Hive.openCell(game, 1);
  assert.deepEqual([...game.open], [1]);
  assert.equal(game.result, null);
});

test('opening a bee loses, and nothing changes afterwards', () => {
  const game = setup(10);
  Hive.openCell(game, 10);
  assert.equal(game.result, 'lost');
  assert.equal(game.woken, 10);
  Hive.openCell(game, 55);
  Hive.toggleMark(game, 3);
  assert.equal(game.open.size + game.marks.size, 0);
});

test('marked cells cannot be opened until unmarked', () => {
  const game = setup(10);
  Hive.toggleMark(game, 10);
  Hive.openCell(game, 10);
  assert.equal(game.result, null);
  Hive.toggleMark(game, 10);
  Hive.openCell(game, 10);
  assert.equal(game.result, 'lost');
});

test('opening a satisfied number opens its other neighbours', () => {
  const game = setup(8, 55);
  Hive.openCell(game, 9);
  Hive.openCell(game, 9); // no marks yet, so nothing happens
  assert.equal(game.open.size, 1);
  Hive.toggleMark(game, 8);
  Hive.openCell(game, 9);
  assert.ok(Hive.neighbours(game, 9).every((cell) => cell === 8 || game.open.has(cell)));
});

test('a wrong mark next to a satisfied number wakes the bees', () => {
  const game = setup(8, 55);
  Hive.openCell(game, 9);
  Hive.toggleMark(game, 10);
  Hive.openCell(game, 9);
  assert.equal(game.result, 'lost');
});

test('every dealt board can be solved without guessing', () => {
  for (const level of Object.keys(Hive.LEVELS)) {
    const { columns, rows } = Hive.LEVELS[level];
    for (let cell = 0; cell < columns * rows; cell += 3) {
      const game = Hive.newGame(level);
      Hive.openCell(game, cell);
      const { solved, safe } = Hive.solve(game, cell);
      assert.ok(solved);
      // Playing the solver's moves for real must win.
      for (const next of safe) Hive.openCell(game, next);
      assert.equal(game.result, 'won');
    }
  }
});

test('the solver is never wrong, even on boards it cannot finish', () => {
  let stuck = 0;
  for (let i = 0; i < 300; i++) {
    const bees = new Set();
    while (bees.size < 14) bees.add(1 + Math.floor(Math.random() * 55));
    const game = setup(...bees);
    const result = Hive.solve(game, 0);
    if (!result.solved) stuck += 1;
    assert.ok([...result.safe].every((cell) => !bees.has(cell)));
    assert.ok([...result.bees].every((cell) => bees.has(cell)));
  }
  assert.ok(stuck > 0);
});

test('a genuine fifty-fifty is reported as unsolvable', () => {
  // Bees at 1, 8, 14 and 15 wall off cells 0 and 7, one of which has the fifth.
  const game = setup(1, 7, 8, 14, 15);
  const swapped = setup(0, 1, 8, 14, 15);
  const { solved, safe } = Hive.solve(game, 55);
  assert.equal(solved, false);
  // Every number the player can see is the same either way.
  for (const cell of safe) assert.equal(Hive.countBees(game, cell), Hive.countBees(swapped, cell));
});
