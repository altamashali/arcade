const test = require('node:test');
const assert = require('node:assert');
const Ship = require('../games/even-keel/logic.js');

const DT = 1 / 120;
const BOTTOM = Ship.ROWS - 1;
const withCrate = (kind, change = {}) => {
  const game = Ship.newGame('medium');
  game.crate = { kind, boxes: Ship.CRATES[kind], row: 5, column: 3, ...change };
  return game;
};
const count = (game) => game.grid.flat().filter((kind) => kind !== null).length;
const fillRow = (game, row, columns) => { for (const c of columns) game.grid[row][c] = 1; };

test('crates fall and settle on the floor after a short grace period', () => {
  const game = withCrate(0, { row: BOTTOM - 2 });
  for (let t = 0; t < 1.3; t += DT) Ship.step(game, DT);
  assert.equal(game.crate.row, BOTTOM);
  assert.equal(count(game), 0);
  for (let t = 0; t < 0.5; t += DT) Ship.step(game, DT);
  assert.equal(count(game), 2);
});

test('crates stay inside the hold', () => {
  const game = withCrate(1);
  for (let i = 0; i < 20; i++) Ship.move(game, -1);
  assert.equal(game.crate.column, 0);
  for (let i = 0; i < 20; i++) Ship.move(game, 1);
  assert.equal(game.crate.column, Ship.COLUMNS - 3);
});

test('four turns bring every crate back to where it started', () => {
  Ship.CRATES.forEach((boxes, kind) => {
    const game = withCrate(kind);
    const before = JSON.stringify(Ship.boxesOf(game.crate).sort());
    for (let i = 0; i < 4; i++) assert.ok(Ship.turn(game));
    assert.equal(JSON.stringify(Ship.boxesOf(game.crate).sort()), before);
  });
});

test('every crate can be turned as soon as it appears', () => {
  Ship.CRATES.forEach((boxes, kind) => assert.ok(Ship.turn(withCrate(kind, { row: 0 }))));
});

test('the ship leans toward the heavier side', () => {
  const game = withCrate(0);
  assert.equal(Ship.lean(game), 0);
  fillRow(game, BOTTOM, [0]);
  assert.ok(Ship.lean(game) < 0);
  fillRow(game, BOTTOM, [8]);
  assert.equal(Ship.lean(game), 0);
  fillRow(game, BOTTOM, [7]);
  assert.ok(Ship.lean(game) > 0);
});

test('a full row is stowed and rows above come down', () => {
  const game = withCrate(0, { column: 0 });
  fillRow(game, BOTTOM, [2, 3, 4, 5, 6, 7, 8]);
  fillRow(game, BOTTOM - 1, [8]);
  Ship.drop(game);
  assert.equal(game.stowed, 1);
  assert.equal(count(game), 1);
  assert.equal(game.grid[BOTTOM][8], 1);
});

test('stowing scores double on an even keel and more for several rows', () => {
  const level = withCrate(0, { column: 0 });
  fillRow(level, BOTTOM, [2, 3, 4, 5, 6, 7, 8]);
  Ship.drop(level);
  assert.equal(level.score, 200);

  const leaning = withCrate(0, { column: 0 });
  fillRow(leaning, BOTTOM, [2, 3, 4, 5, 6, 7, 8]);
  fillRow(leaning, BOTTOM - 1, [6, 7, 8]);
  Ship.drop(leaning);
  assert.equal(leaning.score, 100);

  const two = withCrate(0, { column: 0, boxes: [[0, 0], [1, 0]] });
  for (const row of [BOTTOM, BOTTOM - 1]) fillRow(two, row, [1, 2, 3, 4, 5, 6, 7, 8]);
  Ship.drop(two);
  assert.equal(two.score, 800);
});

test('loading one side too heavily capsizes the ship', () => {
  const game = Ship.newGame('hard');
  while (!game.result) {
    for (let i = 0; i < 9; i++) Ship.move(game, -1);
    Ship.drop(game);
  }
  assert.equal(game.result, 'capsized');
});

test('the game ends when a new crate cannot get in', () => {
  const game = withCrate(0, { row: 2, column: 3 });
  for (let row = 0; row < Ship.ROWS; row++) if (row !== 2) fillRow(game, row, [3, 4, 5]);
  Ship.drop(game);
  assert.equal(game.result, 'full');
});
