// Rules. No DOM access, so it can be tested in Node.
// The board is a grid of cells; the snake is a list of cells, head first.
const Snake = (() => {
  const COLUMNS = 20;
  const ROWS = 16;

  const DIRECTIONS = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 },
  };
  const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const MAX_QUEUED_TURNS = 2;

  const same = (a, b) => a.x === b.x && a.y === b.y;

  function newGame() {
    const y = ROWS / 2;
    const game = {
      snake: [{ x: 5, y }, { x: 4, y }, { x: 3, y }],
      direction: 'right',
      turns: [], // queued, so two quick key presses both count
      food: null,
      score: 0,
      result: null, // 'lost' or 'won' once finished
    };
    placeFood(game);
    return game;
  }

  function placeFood(game) {
    const free = [];
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLUMNS; x++) {
        if (!game.snake.some((part) => same(part, { x, y }))) free.push({ x, y });
      }
    }
    game.food = free.length ? free[Math.floor(Math.random() * free.length)] : null;
  }

  // Queues a turn. Repeats and reversals are ignored.
  function turn(game, direction) {
    const current = game.turns.at(-1) || game.direction;
    if (direction === current || direction === OPPOSITE[current]) return;
    if (game.turns.length < MAX_QUEUED_TURNS) game.turns.push(direction);
  }

  // Moves the snake one cell.
  function step(game) {
    if (game.result) return;
    game.direction = game.turns.shift() || game.direction;
    const move = DIRECTIONS[game.direction];
    const head = { x: game.snake[0].x + move.x, y: game.snake[0].y + move.y };
    const eating = game.food !== null && same(head, game.food);

    // The tail moves out of the way, unless the snake is growing.
    const body = eating ? game.snake : game.snake.slice(0, -1);
    const outside = head.x < 0 || head.y < 0 || head.x >= COLUMNS || head.y >= ROWS;
    if (outside || body.some((part) => same(part, head))) {
      game.result = 'lost';
      return;
    }

    game.snake = [head, ...body];
    if (eating) {
      game.score += 1;
      placeFood(game);
      if (!game.food) game.result = 'won';
    }
  }

  return { COLUMNS, ROWS, DIRECTIONS, newGame, turn, step };
})();

if (typeof module !== 'undefined') module.exports = Snake;
