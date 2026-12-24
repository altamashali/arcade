const STEP = 1 / 120; // fixed physics step, so play is the same on any display
const MAX_FRAME = 0.1; // after a stall, slow down rather than jump ahead
const DIRECTIONS = { ArrowUp: -1, KeyW: -1, ArrowDown: 1, KeyS: 1 }; // by event.code

const options = document.getElementById('options');
const statusText = document.getElementById('status');
const table = document.getElementById('table');
const toggleButton = document.getElementById('toggle');
const restartButton = document.getElementById('restart');
const context = table.getContext('2d');

const styles = getComputedStyle(document.documentElement);
const color = (name) => styles.getPropertyValue(name).trim();
const COLORS = { ink: color('--ink'), paper: color('--paper'), player: color('--yellow'), computer: color('--orange') };
const FONT = color('--display');

const input = { target: null, direction: 0 };
const heldKeys = new Set();

let game;
let phase; // 'ready', 'playing', 'paused' or 'over'
let lastTime;
let pending; // time not yet simulated

const BUTTON_LABELS = { ready: 'Start', playing: 'Pause', paused: 'Resume', over: 'Play again' };

function setPhase(next, message) {
  phase = next;
  if (message) statusText.textContent = message;
  toggleButton.textContent = BUTTON_LABELS[phase];
  restartButton.hidden = phase !== 'playing' && phase !== 'paused';
  table.classList.toggle('playing', phase === 'playing');
  draw();
}

function reset() {
  game = Pong.newGame(options.elements.difficulty.value);
  input.target = null;
  setPhase('ready', `First to ${Pong.WINNING_SCORE} wins`);
}

function run(message) {
  setPhase('playing', message);
  lastTime = undefined;
  pending = 0;
  requestAnimationFrame(frame);
}

function pause() {
  if (phase === 'playing') setPhase('paused', 'Paused');
}

function toggle() {
  if (phase === 'playing') return pause();
  if (phase === 'over') reset();
  run(phase === 'paused' ? scoreText() : undefined);
}

const scoreText = () => `You ${game.score.player}, computer ${game.score.computer}`;

let frameId = 0;
function frame(time) {
  // Pausing and resuming within one frame could queue two loops; keep the newest.
  cancelAnimationFrame(frameId);
  if (phase !== 'playing') return;

  pending += Math.min((time - (lastTime ?? time)) / 1000, MAX_FRAME);
  lastTime = time;
  for (; pending >= STEP; pending -= STEP) {
    const scorer = Pong.step(game, input, STEP);
    if (scorer) statusText.textContent = scoreText();
    if (game.winner) {
      setPhase('over', game.winner === 'player' ? 'You win!' : 'Computer wins');
      return;
    }
  }
  draw();
  frameId = requestAnimationFrame(frame);
}

function draw() {
  const { WIDTH, HEIGHT, BALL, PADDLE_WIDTH, PADDLE_HEIGHT, PADDLE_INSET } = Pong;
  const scale = table.width / WIDTH;
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.fillStyle = COLORS.ink;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  const block = (x, y, width, height) => context.fillRect(x - width / 2, y - height / 2, width, height);

  context.fillStyle = COLORS.paper;
  context.globalAlpha = 0.35;
  for (let y = 15; y < HEIGHT; y += 30) block(WIDTH / 2, y + 2.5, 5, 16);
  context.globalAlpha = 1;

  context.font = `700 72px ${FONT}`;
  context.textAlign = 'center';
  context.textBaseline = 'top';
  context.fillText(game.score.player, WIDTH / 4, 28);
  context.fillText(game.score.computer, (WIDTH * 3) / 4, 28);

  context.fillStyle = COLORS.player;
  block(PADDLE_INSET, game.player, PADDLE_WIDTH, PADDLE_HEIGHT);
  context.fillStyle = COLORS.computer;
  block(WIDTH - PADDLE_INSET, game.computer, PADDLE_WIDTH, PADDLE_HEIGHT);

  if (!game.winner) {
    context.fillStyle = COLORS.paper;
    block(game.ball.x, game.ball.y, BALL, BALL);
  }
}

function resize() {
  const ratio = window.devicePixelRatio || 1;
  table.width = Math.round(table.clientWidth * ratio);
  table.height = Math.round(table.clientHeight * ratio);
  draw();
}

function followPointer(event) {
  const bounds = table.getBoundingClientRect();
  input.target = ((event.clientY - bounds.top) / bounds.height) * Pong.HEIGHT;
}

function updateDirection() {
  input.direction = Math.sign([...heldKeys].reduce((sum, key) => sum + DIRECTIONS[key], 0));
}

// Tracked on the window so the paddle keeps up when the pointer leaves the table.
window.addEventListener('pointermove', (event) => {
  if (phase === 'playing') followPointer(event);
});
table.addEventListener('pointerdown', (event) => {
  if (phase !== 'playing') toggle();
  followPointer(event);
});

window.addEventListener('keydown', (event) => {
  if (event.target.matches('input') || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.code in DIRECTIONS) {
    event.preventDefault(); // stop the arrow keys scrolling the page
    heldKeys.add(event.code);
    input.target = null;
    updateDirection();
  } else if (event.key === ' ' && !event.target.matches('button, a')) {
    event.preventDefault();
    if (!event.repeat) toggle();
  }
});
window.addEventListener('keyup', (event) => {
  heldKeys.delete(event.code);
  updateDirection();
});
window.addEventListener('blur', () => {
  heldKeys.clear();
  updateDirection();
  pause();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});

options.addEventListener('change', reset);
// After a mouse or touch choice, release focus so the keys control the game.
options.addEventListener('click', (event) => {
  if (event.detail) document.activeElement.blur();
});
options.addEventListener('submit', (event) => event.preventDefault());
toggleButton.addEventListener('click', toggle);
restartButton.addEventListener('click', () => {
  reset();
  run();
  toggleButton.focus(); // so Space pauses rather than restarting again
});

reset();
new ResizeObserver(resize).observe(table);
