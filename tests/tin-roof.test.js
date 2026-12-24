const test = require('node:test');
const assert = require('node:assert');
const TinRoof = require('../games/tin-roof/logic.js');

const DT = 1 / 120;
const setup = (...things) => Object.assign(TinRoof.newGame('medium'), { things, nextX: 1e9 });
const run = (game, seconds) => {
  for (let t = 0; t < seconds; t += DT) TinRoof.step(game, DT);
};
const chimney = { kind: 'chimney', x: 150, width: 26, height: 40 };
const washing = { kind: 'washing', x: 150, width: 54 };

test('the cat jumps, lands, and cannot jump again in the air', () => {
  const game = setup();
  TinRoof.jump(game);
  run(game, 0.1);
  const { rise } = game.cat;
  TinRoof.jump(game);
  assert.equal(game.cat.rise, rise);
  run(game, 0.7);
  assert.ok(game.cat.grounded && game.cat.height === 0);
});

test('letting go early makes a lower jump', () => {
  const peak = (letGo) => {
    const game = setup();
    let highest = 0;
    TinRoof.jump(game);
    for (let i = 0; i < 90; i++) {
      if (letGo && i === 5) TinRoof.releaseJump(game);
      TinRoof.step(game, DT);
      highest = Math.max(highest, game.cat.height);
    }
    return highest;
  };
  assert.ok(peak(true) < peak(false) - 20);
  assert.ok(peak(true) > 55, 'a quick tap still clears a chimney');
});

test('chimneys end the run unless jumped', () => {
  const crashed = setup({ ...chimney });
  run(crashed, 0.5);
  assert.equal(crashed.over, true);
  const jumped = setup({ ...chimney });
  TinRoof.jump(jumped);
  run(jumped, 0.6);
  assert.equal(jumped.over, false);
});

test('washing ends the run unless ducked, and cannot be jumped', () => {
  for (const [action, over] of [[() => {}, true], [TinRoof.jump, true], [(g) => TinRoof.duck(g, true), false]]) {
    const game = setup({ ...washing });
    action(game);
    run(game, 0.6);
    assert.equal(game.over, over);
  }
});

test('gaps end the run unless jumped', () => {
  for (const jumps of [false, true]) {
    const game = setup({ kind: 'gap', x: 160, width: 90 });
    if (jumps) TinRoof.jump(game);
    run(game, 0.9);
    assert.equal(game.over, !jumps);
  }
});

test('fish add points and are eaten once', () => {
  const game = setup({ kind: 'fish', x: 150, width: 24, height: 8 });
  run(game, 0.5);
  assert.equal(game.fish, 1);
  assert.equal(game.over, false);
});

// A runner that reacts to each obstacle just before reaching it.
for (const level of ['easy', 'medium', 'hard']) {
  test(`${level} runs can always be survived`, () => {
    for (let i = 0; i < 40; i++) {
      const game = TinRoof.newGame(level);
      for (let t = 0; t < 120 && !game.over; t += DT) {
        const left = game.distance + TinRoof.CAT_X;
        const next = game.things.find((thing) => thing.kind !== 'fish' && thing.x + thing.width > left);
        // On a long clear stretch the next obstacle may not exist yet.
        const time = next ? (next.x - left - TinRoof.CAT_WIDTH) / game.speed : Infinity;
        TinRoof.duck(game, next?.kind === 'washing' && time < 0.1);
        if (next?.kind !== 'washing' && time < 0.08) TinRoof.jump(game);
        TinRoof.step(game, DT);
      }
      assert.equal(game.over, false);
    }
  });
}
