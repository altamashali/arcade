const STEP = 1 / 120; // fixed physics step, so play is the same on any display
const MAX_FRAME = 0.1; // after a stall, slow down rather than jump ahead
const RESTART_GUARD_MS = 600; // ignore presses meant to save the cat
const JUMP_KEYS = ['Space', 'ArrowUp', 'KeyW'];
const DUCK_KEYS = ['ArrowDown', 'KeyS'];
const BUTTON_LABELS = { ready: 'Start', playing: 'Pause', paused: 'Resume', over: 'Play again' };
const ROOF = 232; // screen height of the rooftops

const options = document.getElementById('options');
const statusText = document.getElementById('status');
const canvas = document.getElementById('screen');
const toggleButton = document.getElementById('toggle');
const restartButton = document.getElementById('restart');
const context = canvas.getContext('2d');

const styles = getComputedStyle(document.documentElement);
const color = (name) => styles.getPropertyValue(name).trim();
const INK = color('--ink');
const SLATE = color('--ink-soft');
const PAPER = color('--paper');
const CREAM = color('--panel');
const RED = color('--red');
const ORANGE = color('--orange');
const YELLOW = color('--yellow');
const TEAL = color('--teal');

let game;
let phase; // 'ready', 'playing', 'paused' or 'over'
let endedAt = 0;
let lastTime;
let pending; // time not yet simulated
let frameId = 0;

const scoreText = () => `Score: ${TinRoof.score(game)}`;

function setPhase(next, message) {
  phase = next;
  statusText.textContent = message;
  toggleButton.textContent = BUTTON_LABELS[phase];
  restartButton.hidden = phase !== 'playing' && phase !== 'paused';
  canvas.classList.toggle('playing', phase === 'playing');
  draw();
}

function reset() {
  game = TinRoof.newGame(options.elements.difficulty.value);
  setPhase('ready', 'Ready?');
}

function run() {
  // The running score is drawn on the canvas, not announced on every change.
  setPhase('playing', 'Run!');
  document.activeElement.blur(); // so Space jumps instead of pressing a button
  TinRoof.duck(game, false);
  lastTime = undefined;
  pending = 0;
  cancelAnimationFrame(frameId);
  frameId = requestAnimationFrame(frame);
}

function pause() {
  if (phase === 'playing') setPhase('paused', 'Paused');
}

function toggle() {
  if (phase === 'playing') return pause();
  if (phase === 'over') reset();
  run();
}

function pressJump() {
  if (phase === 'playing') TinRoof.jump(game);
  else if (phase !== 'over' || performance.now() - endedAt > RESTART_GUARD_MS) toggle();
}

function frame(time) {
  if (phase !== 'playing') return;
  pending += Math.min((time - (lastTime ?? time)) / 1000, MAX_FRAME);
  lastTime = time;
  for (; pending >= STEP; pending -= STEP) {
    TinRoof.step(game, STEP);
    if (game.over) {
      endedAt = performance.now();
      setPhase('over', `Game over. ${scoreText()}`);
      return;
    }
  }
  draw();
  frameId = requestAnimationFrame(frame);
}

// --- Drawing ---------------------------------------------------------------

function box(fill, x, y, width, height) {
  context.fillStyle = fill;
  context.fillRect(x, y, width, height);
}

function circle(fill, x, y, radius) {
  context.fillStyle = fill;
  context.beginPath();
  context.arc(x, y, radius, 0, 2 * Math.PI);
  context.fill();
}

function line(stroke, width, ...points) {
  context.strokeStyle = stroke;
  context.lineWidth = width;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.beginPath();
  for (const [x, y] of points) context.lineTo(x, y);
  context.stroke();
}

// Far-off buildings that slide past slowly, with a few lit windows.
function drawSkyline() {
  const SPACING = 74;
  const offset = game.distance * 0.15;
  for (let i = Math.floor(offset / SPACING); i * SPACING < offset + TinRoof.WIDTH; i++) {
    const x = i * SPACING - offset;
    const height = 62 + ((i * 37) % 5) * 15;
    context.globalAlpha = 0.45;
    box(SLATE, x, ROOF - height, SPACING + 1, height + 80);
    context.globalAlpha = 0.6;
    for (let window = 0; window < 4; window++) {
      if ((i * 7 + window * 5) % 3 === 0) {
        box(YELLOW, x + 14 + (window % 2) * 28, ROOF - height + 14 + (window >> 1) * 22, 8, 11);
      }
    }
    context.globalAlpha = 1;
  }
}

function drawRoofs() {
  const gaps = game.things.filter((thing) => thing.kind === 'gap');
  let from = game.distance - 60;
  const roof = (start, end) => {
    const x = start - game.distance;
    const width = end - start;
    box(TEAL, x, ROOF, width, 70);
    for (let seam = Math.ceil(start / 30) * 30; seam < end; seam += 30) {
      box(INK, seam - game.distance, ROOF + 8, 2, 62);
    }
    box(PAPER, x, ROOF, width, 7);
  };
  for (const gap of gaps) {
    if (gap.x > from) roof(from, gap.x);
    from = gap.x + gap.width;
  }
  roof(from, Math.max(from, game.distance + TinRoof.WIDTH + 60));
}

function drawThing({ kind, x: position, width, height }) {
  const x = position - game.distance;
  if (kind === 'chimney') {
    box(RED, x, ROOF - height, width, height);
    for (let y = 16; y < height - 2; y += 9) box(INK, x, ROOF - height + y, width, 1.5);
    box(ORANGE, x - 3, ROOF - height, width + 6, 8);
  } else if (kind === 'washing') {
    line(SLATE, 4, [x - 16, ROOF], [x - 16, ROOF - 150]);
    line(SLATE, 4, [x + width + 16, ROOF], [x + width + 16, ROOF - 150]);
    line(PAPER, 2, [x - 16, ROOF - 146], [x + width / 2, ROOF - 138], [x + width + 16, ROOF - 146]);
    const hem = ROOF - TinRoof.WASHING_GAP;
    box(CREAM, x, ROOF - 140, width * 0.62, hem - ROOF + 140);
    box(RED, x, hem - 16, width * 0.62, 6);
    box(YELLOW, x + width * 0.66, ROOF - 140, width * 0.34, hem - ROOF + 140);
  } else if (kind === 'fish') {
    const y = ROOF - height - 9;
    context.fillStyle = CREAM;
    context.beginPath();
    context.ellipse(x + 14, y, 11, 7, 0, 0, 2 * Math.PI);
    context.moveTo(x + 5, y);
    context.lineTo(x - 2, y - 7);
    context.lineTo(x - 2, y + 7);
    context.fill();
    circle(INK, x + 19, y - 1.5, 1.6);
  }
}

function drawCat() {
  const { cat } = game;
  const low = cat.ducking && cat.grounded;
  const stride = Math.sin(game.distance / 14) * 9;
  context.save();
  context.translate(TinRoof.CAT_X, ROOF - cat.height);
  const back = low ? -13 : -22; // top of the body
  const thickness = low ? 9 : 13;
  const middle = back + thickness / 2;

  line(ORANGE, 4, [4, middle], [-8, middle - (low ? 2 : 6)], [-13, middle - (low ? 4 : 17)]);
  if (cat.grounded) {
    line(ORANGE, 4, [8, middle], [8 + stride, -2]);
    line(ORANGE, 4, [28, middle], [28 - stride, -2]);
    line(ORANGE, 4, [12, middle], [12 - stride, -2]);
    line(ORANGE, 4, [24, middle], [24 + stride, -2]);
  } else {
    line(ORANGE, 4, [8, middle], [-3, -4]);
    line(ORANGE, 4, [12, middle], [3, -2]);
    line(ORANGE, 4, [27, middle], [38, -5]);
  }
  line(ORANGE, thickness, [8, middle], [27, middle]);

  const headY = low ? -10 : -24;
  context.fillStyle = ORANGE;
  context.beginPath();
  for (const [x, y] of [[26, -3], [27, -13], [33, -7]]) context.lineTo(x, headY + y);
  context.closePath();
  for (const [x, y] of [[34, -7], [40, -13], [41, -3]]) context.lineTo(x, headY + y);
  context.fill();
  circle(ORANGE, 33, headY, 8);
  circle(INK, 36, headY - 1, 1.7);
  context.restore();
}

function draw() {
  const { WIDTH, HEIGHT } = TinRoof;
  context.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
  box(INK, 0, 0, WIDTH, HEIGHT);
  circle(YELLOW, 455, 66, 30);
  drawSkyline();
  drawRoofs();
  game.things.forEach(drawThing);
  drawCat();

  context.fillStyle = PAPER;
  context.font = `700 26px ${color('--display')}`;
  context.textAlign = 'left';
  context.textBaseline = 'top';
  context.fillText(TinRoof.score(game), 18, 16);
}

function resize() {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(canvas.clientWidth * ratio);
  canvas.height = Math.round(canvas.clientHeight * ratio);
  draw();
}

// --- Controls --------------------------------------------------------------

canvas.addEventListener('pointerdown', (event) => {
  const bounds = canvas.getBoundingClientRect();
  const leftSide = event.clientX < bounds.left + bounds.width / 2;
  if (phase === 'playing' && event.pointerType !== 'mouse' && leftSide) TinRoof.duck(game, true);
  else pressJump();
});
// Listened for on the window, so lifting a finger off the canvas still counts.
for (const type of ['pointerup', 'pointercancel']) {
  window.addEventListener(type, () => {
    TinRoof.releaseJump(game);
    TinRoof.duck(game, false);
  });
}

window.addEventListener('keydown', (event) => {
  if (event.target.matches('input') || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.code === 'Space' && event.target.matches('button, a')) return;
  if (event.code === 'KeyP') {
    if (!event.repeat && (phase === 'playing' || phase === 'paused')) toggle();
  } else if (JUMP_KEYS.includes(event.code)) {
    event.preventDefault(); // stop the page scrolling
    if (!event.repeat) pressJump();
  } else if (DUCK_KEYS.includes(event.code)) {
    event.preventDefault();
    if (!event.repeat && phase === 'playing') TinRoof.duck(game, true);
  }
});
window.addEventListener('keyup', (event) => {
  if (JUMP_KEYS.includes(event.code)) TinRoof.releaseJump(game);
  if (DUCK_KEYS.includes(event.code)) TinRoof.duck(game, false);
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
