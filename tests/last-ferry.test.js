const test = require('node:test');
const assert = require('node:assert');
const LastFerry = require('../games/last-ferry/logic.js');

const DT = 1 / 120;
const drive = (game, seconds) => {
  for (let t = 0; t < seconds; t += DT) LastFerry.step(game, DT);
};
// An otherwise empty road at top speed.
const setup = (things = []) =>
  Object.assign(LastFerry.newGame('easy'), { things, nextRow: 1e6, speed: LastFerry.TOP_SPEED });

test('steering moves one lane at a time and stops at the edges', () => {
  const game = setup();
  LastFerry.steer(game, 1);
  drive(game, 0.3);
  assert.equal(game.x, 2);
  for (let i = 0; i < 9; i++) LastFerry.steer(game, 1);
  assert.equal(game.lane, LastFerry.LANES - 1);
  for (let i = 0; i < 9; i++) LastFerry.steer(game, -1);
  assert.equal(game.lane, 0);
});

test('hitting a car slows the van, once', () => {
  const game = setup([{ kind: 'car', lane: 1, z: 5 }, { kind: 'car', lane: 1, z: 6 }]);
  drive(game, 0.1);
  assert.ok(game.speed < LastFerry.CRASH_SPEED + 2);
  assert.ok(game.recovery > 0);
  assert.equal(game.things.length, 1);
});

test('a car in the next lane is not hit', () => {
  const game = setup([{ kind: 'car', lane: 2, z: 5 }]);
  drive(game, 0.5);
  assert.equal(game.speed, LastFerry.TOP_SPEED);
});

test('parcels add time and points', () => {
  const game = setup([{ kind: 'parcel', lane: 1, z: 5 }]);
  const before = game.time;
  drive(game, 0.1);
  assert.equal(game.score, 100);
  assert.ok(game.time > before);
});

test('arriving scores the time left; the next leg is longer', () => {
  const game = setup();
  Object.assign(game, { position: game.length - 1, time: 4.5 });
  drive(game, 0.1);
  assert.equal(game.result, 'arrived');
  assert.equal(game.score, 250);
  const { length } = game;
  LastFerry.nextLeg(game);
  assert.ok(game.length > length && game.result === null && game.score === 250);
});

test('running out of time ends the game', () => {
  const game = setup();
  game.time = 0.05;
  drive(game, 0.1);
  assert.equal(game.result, 'late');
});

test('every row of traffic leaves a lane open', () => {
  for (const level of ['easy', 'medium', 'hard']) {
    const game = LastFerry.newGame(level);
    for (let leg = 0; leg < 15; leg++) {
      const rows = new Map();
      for (const { kind, z, lane } of game.things) {
        if (kind === 'car') rows.set(z, (rows.get(z) || new Set()).add(lane));
      }
      for (const lanes of rows.values()) assert.ok(lanes.size < LastFerry.LANES);
      LastFerry.nextLeg(game);
    }
  }
});
