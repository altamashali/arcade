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

// Follows every height and speed the plane could have at once, with the option
// to tap 30 times a second. If none survive, the course was impossible.
function canBeFlown(level, pillars) {
  const { PLANE_RADIUS, GROUND, GRAVITY, LIFT, MAX_FALL } = Updraft;
  const course = Updraft.newGame(level);
  let planes = [{ ...course.plane }];
  while (course.score < pillars && planes.length) {
    planes = planes.flatMap((plane) => [plane, { y: plane.y, vy: LIFT }]);
    for (let i = 0; i < 4; i++) {
      // Advance the course itself with its own plane held safely out of it.
      course.plane = { y: 200, vy: 0 };
      Updraft.step(course, DT);
      course.over = false;
      planes = planes
        .map((plane) => {
          const vy = Math.min(plane.vy + GRAVITY * DT, MAX_FALL);
          const y = plane.y + vy * DT;
          return y < PLANE_RADIUS ? { y: PLANE_RADIUS, vy: Math.max(vy, 0) } : { y, vy };
        })
        .filter((plane) => plane.y <= GROUND - PLANE_RADIUS
          && !course.pillars.some((rock) => Updraft.hits(plane, rock)));
    }
    // Merge near-identical planes to keep the search small.
    const distinct = new Map();
    for (const plane of planes) {
      distinct.set(`${Math.round(plane.y / 4)},${Math.round(plane.vy / 25)}`, plane);
    }
    planes = [...distinct.values()];
  }
  return planes.length > 0;
}

for (const level of ['easy', 'medium', 'hard']) {
  test(`${level} courses always have a way through, including drifting pillars`, () => {
    for (let i = 0; i < 3; i++) assert.ok(canBeFlown(level, 40));
  });
}
