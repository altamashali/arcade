const test = require('node:test');
const assert = require('node:assert');
const Pong = require('../games/pong/logic.js');

const DT = 1 / 120;
const still = { target: null, direction: 0 };

// A game with the ball already in play at the given position and velocity.
function rally(ball, overrides = {}) {
  const game = Pong.newGame('medium');
  Object.assign(game, { serveDelay: 0, computerError: 0 }, overrides);
  game.ball = { speed: Math.hypot(ball.vx, ball.vy), ...ball };
  return game;
}

test('ball bounces off the player paddle and speeds up', () => {
  const game = rally({ x: 60, y: 250, vx: -420, vy: 0 });
  for (let i = 0; i < 20; i++) Pong.step(game, still, DT);
  assert.ok(game.ball.vx > 420);
});

test('hitting the top of the paddle sends the ball up', () => {
  const game = rally({ x: 60, y: 215, vx: -420, vy: 0 });
  for (let i = 0; i < 20; i++) Pong.step(game, still, DT);
  assert.ok(game.ball.vx > 0 && game.ball.vy < 0);
});

test('a missed ball scores for the computer and is served to the player', () => {
  const game = rally({ x: 60, y: 450, vx: -420, vy: 0 });
  let scorer = null;
  for (let i = 0; i < 60 && !scorer; i++) scorer = Pong.step(game, still, DT);
  assert.equal(scorer, 'computer');
  assert.deepEqual(game.score, { player: 0, computer: 1 });
  assert.ok(game.serveDelay > 0 && game.ball.vx < 0);
});

test('a paddle cannot save a ball that is already past it', () => {
  const game = rally({ x: 40, y: 250, vx: -420, vy: 0 });
  let scorer = null;
  for (let i = 0; i < 60 && !scorer; i++) scorer = Pong.step(game, still, DT);
  assert.equal(scorer, 'computer');
});

test('paddle stays on the table for keys and pointer', () => {
  for (const input of [{ target: null, direction: -1 }, { target: -999, direction: 0 }]) {
    const game = Pong.newGame('easy');
    for (let i = 0; i < 100; i++) Pong.step(game, input, DT);
    assert.equal(game.player, Pong.PADDLE_HEIGHT / 2);
  }
});

test('predicted arrival matches the simulated ball, including wall bounces', () => {
  const game = rally({ x: 100, y: 250, vx: 400, vy: 690 }, { computer: 250 });
  const predicted = Pong.predictArrival(game.ball);
  let y;
  while (game.ball.vx > 0) {
    y = game.ball.y;
    Pong.step(game, still, DT);
  }
  // y is from the last step before contact, so allow one step of travel.
  assert.ok(Math.abs(predicted - y) <= 690 * DT, `predicted ${predicted}, arrived ${y}`);
});

test('the game ends at 11 points and then stays finished', () => {
  const game = rally({ x: 60, y: 450, vx: -420, vy: 0 }, { score: { player: 3, computer: 10 } });
  for (let i = 0; i < 60; i++) Pong.step(game, still, DT);
  assert.equal(game.winner, 'computer');
  assert.deepEqual(game.score, { player: 3, computer: 11 });
});

test('ball stays between the walls for whole matches at every level', () => {
  for (const level of ['easy', 'medium', 'hard']) {
    const game = Pong.newGame(level);
    for (let i = 0; i < 1e6 && !game.winner; i++) {
      Pong.step(game, { target: game.ball.y + 30 * Math.sin(i), direction: 0 }, DT);
      assert.ok(game.ball.y >= Pong.BALL / 2 && game.ball.y <= Pong.HEIGHT - Pong.BALL / 2);
    }
  }
});
