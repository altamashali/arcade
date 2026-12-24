const test = require('node:test');
const assert = require('node:assert');
const Updraft = require('../games/updraft/logic.js');

const DT = 1 / 120;
const pillar = (overrides) =>
  ({ x: 300, y: 240, base: 240, gap: 145, drifts: false, phase: 0, passed: false, ...overrides });
const setup = (y, pillars) => Object.assign(Updraft.newGame('medium'), { plane: { y, vy: 0 }, pillars });

test('lift raises the plane, then gravity brings it down', () => {
  const game = setup(240, [pillar({ x: 450 })]);
  Updraft.lift(game);
  for (let i = 0; i < 20; i++) Updraft.step(game, DT);
  assert.ok(game.plane.y < 200);
  for (let i = 0; i < 60; i++) Updraft.step(game, DT);
  assert.ok(game.plane.vy > 0);
});

test('hitting the ground ends the game', () => {
  const game = setup(440, [pillar({ x: 450 })]);
  for (let i = 0; i < 60; i++) Updraft.step(game, DT);
  assert.equal(game.over, true);
});

test('the top of the screen stops the plane but is safe', () => {
  const game = setup(15, [pillar({ x: 450 })]);
  Updraft.lift(game);
  Updraft.step(game, DT);
  Updraft.step(game, DT);
  assert.equal(game.plane.y, Updraft.PLANE_RADIUS);
  assert.equal(game.over, false);
});

test('rock above and below the gap is solid; the gap is not', () => {
  for (const [y, over] of [[150, true], [240, false], [330, true]]) {
    const game = setup(y, [pillar({ x: 110 })]);
    Updraft.step(game, DT);
    assert.equal(game.over, over, `height ${y}`);
  }
});

test('each pillar scores once', () => {
  const game = setup(240, [pillar({ x: 60 }), pillar({ x: 400 })]);
  for (let i = 0; i < 10; i++) Updraft.step(game, DT);
  assert.equal(game.score, 1);
});

// A simple pilot that taps whenever it sinks below a point in the next gap.
for (const level of ['easy', 'medium', 'hard']) {
  test(`${level} can always be flown, including drifting pillars`, () => {
    for (let flight = 0; flight < 30; flight++) {
      const game = Updraft.newGame(level);
      while (!game.over && game.score < 100) {
        const next = game.pillars.find((p) => !p.passed);
        if (game.plane.vy >= 0 && game.plane.y > next.y + 25) Updraft.lift(game);
        Updraft.step(game, DT);
      }
      assert.equal(game.score, 100);
    }
  });
}
