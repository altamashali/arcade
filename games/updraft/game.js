const STEP = 1 / 120; // fixed physics step, so play is the same on any display
const MAX_FRAME = 0.1; // after a stall, slow down rather than jump ahead
const RESTART_GUARD_MS = 600; // ignore taps meant to save the plane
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
  sky: color('--teal'), sun: color('--yellow'), ground: color('--ink'), fold: color('--ink-soft'),
  wing: color('--panel'), underside: color('--paper'),
};
const ROCK = [color('--red'), color('--orange'), color('--yellow')];
const LAYER = 22; // height of each band of rock
const LEDGES = [0, 4, 1, 5, 2]; // how far each band juts out, so edges look worn

let game;
let phase; // 'ready', 'playing', 'paused' or 'over'
let endedAt = 0;
let lastTime;
let pending; // time not yet simulated
let frameId = 0;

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
  game = Updraft.newGame(options.elements.difficulty.value);
  setPhase('ready', 'Ready?');
}

function run() {
  setPhase('playing', scoreText());
  document.activeElement.blur(); // so Space gives lift instead of pressing a button
  Updraft.lift(game);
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

// A tap on the canyon or a press of Space: lift, or start flying.
function gust() {
  if (phase === 'playing') Updraft.lift(game);
  else if (phase !== 'over' || performance.now() - endedAt > RESTART_GUARD_MS) toggle();
}

function frame(time) {
  if (phase !== 'playing') return;
  pending += Math.min((time - (lastTime ?? time)) / 1000, MAX_FRAME);
  lastTime = time;
  for (; pending >= STEP; pending -= STEP) {
    const { score } = game;
    Updraft.step(game, STEP);
    if (game.over) {
      endedAt = performance.now();
      setPhase('over', `Game over. ${scoreText()}`);
      return;
    }
    if (game.score !== score) statusText.textContent = scoreText();
  }
  draw();
  frameId = requestAnimationFrame(frame);
}

function polygon(fill, ...points) {
  context.fillStyle = fill;
  context.beginPath();
  for (const [x, y] of points) context.lineTo(x, y);
  context.fill();
}

// Bands line up with the canyon, not the pillar, so drifting gaps look carved.
function drawRock(x, top, bottom) {
  for (let i = Math.floor(top / LAYER); i * LAYER < bottom; i++) {
    const from = Math.max(top, i * LAYER);
    const to = Math.min(bottom, (i + 1) * LAYER);
    const ledge = LEDGES[i % LEDGES.length];
    context.fillStyle = ROCK[i % ROCK.length];
    context.fillRect(x - ledge, from, Updraft.PILLAR_WIDTH + 2 * ledge, to - from + 0.5);
  }
}

function drawPlane() {
  const { plane } = game;
  context.save();
  context.translate(Updraft.PLANE_X, plane.y);
  context.rotate(Math.max(-0.4, (plane.vy / Updraft.MAX_FALL) * 0.7));
  polygon(COLORS.wing, [21, 0], [-17, -13], [-9, 0]);
  polygon(COLORS.underside, [21, 0], [-9, 0], [-13, 11]);
  polygon(COLORS.fold, [21, 0], [-9, 0], [-10, 4.5]);
  context.restore();
}

function draw() {
  const { WIDTH, HEIGHT, GROUND } = Updraft;
  context.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
  context.fillStyle = COLORS.sky;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  context.fillStyle = COLORS.sun;
  context.beginPath();
  context.arc(370, 95, 34, 0, 2 * Math.PI);
  context.fill();

  // Distant mesas
  context.globalAlpha = 0.25;
  polygon(COLORS.ground, [0, GROUND], [0, 350], [70, 350], [95, 400], [190, 400], [215, 320],
    [330, 320], [355, 380], [430, 380], [445, 345], [WIDTH, 345], [WIDTH, GROUND]);
  context.globalAlpha = 1;

  for (const { x, y, gap } of game.pillars) {
    drawRock(x, 0, y - gap / 2);
    drawRock(x, y + gap / 2, GROUND);
  }

  context.fillStyle = COLORS.ground;
  context.fillRect(0, GROUND, WIDTH, HEIGHT - GROUND);
  drawPlane();
}

function resize() {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(canvas.clientWidth * ratio);
  canvas.height = Math.round(canvas.clientHeight * ratio);
  draw();
}

canvas.addEventListener('pointerdown', gust);

window.addEventListener('keydown', (event) => {
  if (event.target.matches('input') || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.code === 'KeyP') {
    if (!event.repeat && (phase === 'playing' || phase === 'paused')) toggle();
  } else if ((event.key === ' ' && !event.target.matches('button, a')) || event.key === 'ArrowUp') {
    event.preventDefault(); // stop the page scrolling
    if (!event.repeat) gust();
  }
});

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
});

reset();
new ResizeObserver(resize).observe(canvas);
