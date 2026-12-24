// Physics, scoring and computer player. No DOM access, so it can be tested in
// Node. Distances are in table units and speeds in units per second. All
// positions are centres. The human is on the left.
const Pong = (() => {
  const WIDTH = 800;
  const HEIGHT = 500;
  const BALL = 14;
  const PADDLE_WIDTH = 14;
  const PADDLE_HEIGHT = 90;
  const PADDLE_INSET = 31; // table edge to paddle centre
  const WINNING_SCORE = 11;

  const START_SPEED = 420;
  const MAX_SPEED = 900;
  const SPEED_UP = 1.06; // applied on every paddle hit
  const MAX_BOUNCE = (50 * Math.PI) / 180;
  const MAX_SERVE = (25 * Math.PI) / 180;
  const SERVE_DELAY = 0.9;

  const KEY_SPEED = 560;
  const POINTER_SPEED = 2400;

  // speed: how fast the paddle moves. error: how far off its aim can be when
  // the ball is at full speed. Slower balls are judged proportionally better.
  const COMPUTER = {
    easy: { speed: 260, error: 160 },
    medium: { speed: 360, error: 110 },
    hard: { speed: 480, error: 75 },
  };

  // Ball centre when it touches the front of each paddle.
  const LEFT_FACE = PADDLE_INSET + (PADDLE_WIDTH + BALL) / 2;
  const RIGHT_FACE = WIDTH - LEFT_FACE;
  const REACH = (PADDLE_HEIGHT + BALL) / 2;

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const randomBetween = (min, max) => min + Math.random() * (max - min);
  const moveToward = (from, to, distance) => from + clamp(to - from, -distance, distance);
  const clampPaddle = (y) => clamp(y, PADDLE_HEIGHT / 2, HEIGHT - PADDLE_HEIGHT / 2);

  function newGame(difficulty) {
    const game = {
      difficulty,
      player: HEIGHT / 2,
      computer: HEIGHT / 2,
      computerError: 0,
      score: { player: 0, computer: 0 },
      winner: null,
    };
    prepareServe(game, -1);
    return game;
  }

  // direction: -1 serves toward the player, 1 toward the computer.
  function prepareServe(game, direction) {
    const angle = randomBetween(-MAX_SERVE, MAX_SERVE);
    game.ball = { x: WIDTH / 2, y: HEIGHT / 2 };
    launch(game, direction, angle, START_SPEED);
    game.serveDelay = SERVE_DELAY;
  }

  function launch(game, direction, angle, speed) {
    game.ball.speed = speed;
    game.ball.vx = direction * speed * Math.cos(angle);
    game.ball.vy = speed * Math.sin(angle);
    if (direction > 0) {
      const { error } = COMPUTER[game.difficulty];
      game.computerError = randomBetween(-error, error) * (speed / MAX_SPEED);
    }
  }

  // Height at which the ball will reach the computer, allowing for wall bounces.
  function predictArrival(ball) {
    const min = BALL / 2;
    const span = HEIGHT - BALL;
    const travelled = ball.y - min + ball.vy * ((RIGHT_FACE - ball.x) / ball.vx);
    const folded = ((travelled % (2 * span)) + 2 * span) % (2 * span);
    return min + (folded > span ? 2 * span - folded : folded);
  }

  function moveComputer(game, dt) {
    const { ball } = game;
    const incoming = ball.vx > 0 && ball.x < RIGHT_FACE;
    const target = incoming ? predictArrival(ball) + game.computerError : HEIGHT / 2;
    const { speed } = COMPUTER[game.difficulty];
    game.computer = clampPaddle(moveToward(game.computer, target, speed * dt));
  }

  // input.target: height to follow (pointer), or null to use input.direction
  // (keys): -1 up, 0 still, 1 down.
  function movePlayer(game, input, dt) {
    const y = input.target === null
      ? game.player + input.direction * KEY_SPEED * dt
      : moveToward(game.player, input.target, POINTER_SPEED * dt);
    game.player = clampPaddle(y);
  }

  function bounceOffPaddle(game, paddleY, direction) {
    const { ball } = game;
    const offset = (ball.y - paddleY) / REACH;
    if (Math.abs(offset) > 1) return;
    ball.x = direction > 0 ? LEFT_FACE : RIGHT_FACE;
    launch(game, direction, offset * MAX_BOUNCE, Math.min(ball.speed * SPEED_UP, MAX_SPEED));
  }

  function moveBall(game, dt) {
    const { ball } = game;
    const previousX = ball.x;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    if (ball.y < BALL / 2) {
      ball.y = BALL - ball.y;
      ball.vy = Math.abs(ball.vy);
    } else if (ball.y > HEIGHT - BALL / 2) {
      ball.y = 2 * HEIGHT - BALL - ball.y;
      ball.vy = -Math.abs(ball.vy);
    }

    // Only count crossing the front of a paddle, so a missed ball stays missed.
    if (previousX > LEFT_FACE && ball.x <= LEFT_FACE) bounceOffPaddle(game, game.player, 1);
    else if (previousX < RIGHT_FACE && ball.x >= RIGHT_FACE) bounceOffPaddle(game, game.computer, -1);
  }

  // Advances the game. Returns who scored in this step, or null.
  function step(game, input, dt) {
    if (game.winner) return null;
    movePlayer(game, input, dt);
    if (game.serveDelay > 0) {
      game.serveDelay -= dt;
      return null;
    }
    moveComputer(game, dt);
    moveBall(game, dt);

    const { x } = game.ball;
    if (x > -BALL && x < WIDTH + BALL) return null;
    const scorer = x < 0 ? 'computer' : 'player';
    game.score[scorer] += 1;
    if (game.score[scorer] === WINNING_SCORE) game.winner = scorer;
    // The side that lost the point receives the next serve.
    else prepareServe(game, scorer === 'player' ? 1 : -1);
    return scorer;
  }

  return {
    WIDTH, HEIGHT, BALL, PADDLE_WIDTH, PADDLE_HEIGHT, PADDLE_INSET, WINNING_SCORE,
    newGame, step, predictArrival,
  };
})();

if (typeof module !== 'undefined') module.exports = Pong;
