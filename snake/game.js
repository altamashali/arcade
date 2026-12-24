const MOVES_PER_SECOND = { slow: 6, normal: 9, fast: 14 };
const MAX_FRAME = 0.1; // after a stall, slow down rather than jump ahead
const SWIPE_DISTANCE = 20; // CSS pixels
const RESTART_GUARD_MS = 600; // ignore taps meant as a last-moment turn
const KEYS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
};
const BUTTON_LABELS = { ready: 'Start', playing: 'Pause', paused: 'Resume', over: 'Play again' };

const options = document.getElementById('options');
const statusText = document.getElementById('status');
const canvas = document.getElementById('screen');
const toggleButton = document.getElementById('toggle');
const restartButton = document.getElementById('restart');
const context = canvas.getContext('2d');

const styles = getComputedStyle(document.documentElement);
const color = (name) => styles.getPropertyValue(name).trim();
const COLORS = {
  board: color('--panel'), check: color('--paper'), snake: color('--teal'), food: color('--red'), crash: color('--red'),
};

let game;
let phase; // 'ready', 'playing', 'paused' or 'over'
let endedAt = 0;
let lastTime;
let pending; // time not yet simulated
let frameId = 0;
let swipeStart = null;

const scoreText = () => `Score: ${game.score}`;

function setPhase(next, message) {
  phase = next;
  statusText.textContent = message;
  toggleButton.textContent = BUTTON_LABELS[phase];
  restartButton.hidden = phase !== 'playing' && phase !== 'paused';
  canvas.classList.toggle('playing', phase === 'playing');
  draw();
}

function reset() {
  game = Snake.newGame();
  setPhase('ready', 'Ready?');
}

function run() {
  setPhase('playing', scoreText());
  lastTime = undefined;
  pending = 0;
  cancelAnimationFrame(frameId);
  frameId = requestAnimationFrame(frame);
}

function pause() {
  if (phase === 'playing') setPhase('paused', `Paused. ${scoreText()}`);
}

function toggle() {
  if (phase === 'playing') return pause();
  if (phase === 'over') reset();
  run();
}

function finish() {
  endedAt = performance.now();
  setPhase('over', game.result === 'won' ? 'You filled the board!' : `Game over. ${scoreText()}`);
}

function frame(time) {
  if (phase !== 'playing') return;
  const stepTime = 1 / MOVES_PER_SECOND[options.elements.speed.value];
  pending += Math.min((time - (lastTime ?? time)) / 1000, MAX_FRAME);
  lastTime = time;
  for (; pending >= stepTime; pending -= stepTime) {
    const { score } = game;
    Snake.step(game);
    if (game.result) return finish();
    if (game.score !== score) statusText.textContent = scoreText();
  }
  draw();
  frameId = requestAnimationFrame(frame);
}

// Drawn in cell units: each cell is 1 x 1.
function draw() {
  const { COLUMNS, ROWS, DIRECTIONS } = Snake;
  context.setTransform(canvas.width / COLUMNS, 0, 0, canvas.height / ROWS, 0, 0);
  context.fillStyle = COLORS.board;
  context.fillRect(0, 0, COLUMNS, ROWS);
  context.fillStyle = COLORS.check;
  context.globalAlpha = 0.5;
  for (let y = 0; y < ROWS; y++) {
    for (let x = y % 2; x < COLUMNS; x += 2) context.fillRect(x, y, 1, 1);
  }
  context.globalAlpha = 1;

  const dot = (x, y, radius, fill) => {
    context.fillStyle = fill;
    context.beginPath();
    context.arc(x, y, radius, 0, 2 * Math.PI);
    context.fill();
  };

  if (game.food) dot(game.food.x + 0.5, game.food.y + 0.5, 0.36, COLORS.food);

  context.strokeStyle = COLORS.snake;
  context.lineWidth = 0.76;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.beginPath();
  for (const { x, y } of game.snake) context.lineTo(x + 0.5, y + 0.5);
  context.stroke();

  const [head] = game.snake;
  const facing = DIRECTIONS[game.direction];
  const x = head.x + 0.5;
  const y = head.y + 0.5;
  if (game.result === 'lost') dot(x, y, 0.38, COLORS.crash);
  for (const side of [-0.17, 0.17]) {
    dot(x + facing.x * 0.12 + facing.y * side, y + facing.y * 0.12 + facing.x * side, 0.08, COLORS.board);
  }
}

function resize() {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(canvas.clientWidth * ratio);
  canvas.height = Math.round(canvas.clientHeight * ratio);
  draw();
}

window.addEventListener('keydown', (event) => {
  if (event.target.matches('input') || event.metaKey || event.ctrlKey || event.altKey) return;
  const direction = KEYS[event.code];
  if (direction) {
    event.preventDefault(); // stop the arrow keys scrolling the page
    if (event.repeat) return;
    if (phase === 'ready') run();
    if (phase === 'playing') Snake.turn(game, direction);
  } else if (event.key === ' ' && !event.target.matches('button, a')) {
    event.preventDefault();
    if (!event.repeat) toggle();
  }
});

canvas.addEventListener('pointerdown', (event) => {
  if (phase === 'over' && performance.now() - endedAt < RESTART_GUARD_MS) return;
  if (phase !== 'playing') toggle();
  canvas.setPointerCapture(event.pointerId); // swipes can run off the board
  swipeStart = { x: event.clientX, y: event.clientY };
});
canvas.addEventListener('pointermove', (event) => {
  if (!swipeStart || phase !== 'playing') return;
  const dx = event.clientX - swipeStart.x;
  const dy = event.clientY - swipeStart.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_DISTANCE) return;
  if (Math.abs(dx) > Math.abs(dy)) Snake.turn(game, dx > 0 ? 'right' : 'left');
  else Snake.turn(game, dy > 0 ? 'down' : 'up');
  // Measure on from here, so one continuous drag can make several turns.
  swipeStart = { x: event.clientX, y: event.clientY };
});
for (const type of ['pointerup', 'pointercancel']) {
  canvas.addEventListener(type, () => { swipeStart = null; });
}

window.addEventListener('blur', pause);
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
new ResizeObserver(resize).observe(canvas);
