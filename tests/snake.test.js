const test = require('node:test');
const assert = require('node:assert');
const Snake = require('../games/snake/logic.js');

const cells = (...pairs) => pairs.map(([x, y]) => ({ x, y }));
const setup = (snake, direction, food = { x: 19, y: 15 }) =>
  Object.assign(Snake.newGame(), { snake, direction, food });

test('moves one cell and keeps its length', () => {
  const game = setup(cells([5, 8], [4, 8], [3, 8]), 'right');
  Snake.step(game);
  assert.deepEqual(game.snake, cells([6, 8], [5, 8], [4, 8]));
});

test('eating grows the snake, scores, and puts new food on a free cell', () => {
  const game = setup(cells([5, 8], [4, 8], [3, 8]), 'right', { x: 6, y: 8 });
  Snake.step(game);
  assert.equal(game.score, 1);
  assert.deepEqual(game.snake, cells([6, 8], [5, 8], [4, 8], [3, 8]));
  assert.ok(!game.snake.some((part) => part.x === game.food.x && part.y === game.food.y));
});

test('every wall ends the game', () => {
  for (const [x, y, direction] of [[0, 5, 'left'], [19, 5, 'right'], [5, 0, 'up'], [5, 15, 'down']]) {
    const game = setup(cells([x, y]), direction);
    Snake.step(game);
    assert.equal(game.result, 'lost');
  }
});

test('biting itself ends the game', () => {
  const game = setup(cells([5, 5], [5, 6], [6, 6], [6, 5], [6, 4], [5, 4]), 'right');
  Snake.step(game);
  assert.equal(game.result, 'lost');
});

test('moving into the cell the tail is leaving is safe', () => {
  const game = setup(cells([5, 5], [5, 6], [6, 6], [6, 5]), 'right');
  Snake.step(game);
  assert.equal(game.result, null);
});

test('cannot reverse, even with two quick turns', () => {
  const game = setup(cells([5, 8], [4, 8], [3, 8]), 'right');
  Snake.turn(game, 'left');
  assert.deepEqual(game.turns, []);
  Snake.turn(game, 'up');
  Snake.turn(game, 'down');
  assert.deepEqual(game.turns, ['up']);
  Snake.turn(game, 'left'); // a U-turn over two moves is fine
  Snake.step(game);
  Snake.step(game);
  assert.deepEqual(game.snake[0], { x: 4, y: 7 });
  assert.equal(game.result, null);
});

test('filling the whole board wins', () => {
  // Follow a loop that visits every cell: along the top row is the way home.
  const game = Snake.newGame();
  const next = ({ x, y }) => {
    if (y === 0) return x > 0 ? 'left' : 'down';
    if (x % 2 === 0) return y < Snake.ROWS - 1 ? 'down' : 'right';
    if (x === Snake.COLUMNS - 1) return 'up';
    return y > 1 ? 'up' : 'right';
  };
  Object.assign(game, { snake: cells([5, 8], [5, 9], [5, 10]), direction: 'up' });
  for (let i = 0; i < 2e5 && !game.result; i++) {
    Snake.turn(game, next(game.snake[0]));
    Snake.step(game);
  }
  assert.equal(game.result, 'won');
  assert.equal(game.snake.length, Snake.COLUMNS * Snake.ROWS);
});
