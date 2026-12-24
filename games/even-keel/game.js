const STEP = 1 / 120;
const MAX_FRAME = 0.1; // after a stall, slow down rather than jump ahead
const RESTART_GUARD_MS = 600; // ignore presses meant for the last crate
const BUTTON_LABELS = { ready: 'Start', playing: 'Pause', paused: 'Resume', over: 'Play again' };

// Scene layout, in drawing units
const WIDTH = 460;
const HEIGHT = 440;
const BOX = 26;
const HOLD_X = 48;
const HOLD_Y = 32;
const PANEL_X = 340;
const WATER = 408;
const MAX_TILT = (4 * Math.PI) / 180; // drawn at the point of capsizing

const options = document.getElementById('options');
const statusText = document.getElementById('status');
const canvas = document.getElementById('screen');
const toggleButton = document.getElementById('toggle');
const restartButton = document.getElementById('restart');
const context = canvas.getContext('2d');

const styles = getComputedStyle(document.documentElement);
const color = (name) => styles.getPropertyValue(name).trim();
const INK = color('--ink');
const RED = color('--red');
const TEAL = color('--teal');
const CREAM = color('--panel');
const CRATE_COLORS = [
  color('--ink-soft'), color('--yellow'), color('--teal'), color('--red'), '#7b3f98', '#5c7f3a',
];

let game;
let phase; // 'ready', 'playing', 'paused' or 'over'
let endedAt = 0;
let lastTime;
let pending; // time not yet simulated
let frameId = 0;
let drag = null;
let shownLean = 0; // eases toward the real lean, so the ship rocks

function setPhase(next, message) {
  phase = next;
  statusText.textContent = message;
  toggleButton.textContent = BUTTON_LABELS[phase];
  restartButton.hidden = phase !== 'playing' && phase !== 'paused';
  canvas.classList.toggle('playing', phase === 'playing');
  draw();
}

function reset() {
  game = EvenKeel.newGame(options.elements.difficulty.value);
  shownLean = 0;
  setPhase('ready', 'Fill rows, stay balanced');
}

function run() {
  setPhase('playing', 'Keep her level');
  document.activeElement.blur(); // so Space drops instead of pressing a button
  game.hurrying = false;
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

const canStart = () => phase !== 'over' || performance.now() - endedAt > RESTART_GUARD_MS;

// Runs a change to the game, then reports anything that came of it.
function act(change) {
  const { stowed } = game;
  change();
  const rows = game.stowed - stowed;
  if (rows) {
    const bonus = EvenKeel.isLevel(game) ? ' Even keel, double points!' : '';
    statusText.textContent = `Stowed ${rows} ${rows === 1 ? 'row' : 'rows'}!${bonus}`;
  }
  if (game.result) {
    endedAt = performance.now();
    shownLean = EvenKeel.lean(game);
    const reason = game.result === 'capsized' ? 'She tipped over!' : 'The hold is full.';
    setPhase('over', `${reason} Score: ${game.score}`);
  }
}

function frame(time) {
  if (phase !== 'playing') return;
  const elapsed = Math.min((time - (lastTime ?? time)) / 1000, MAX_FRAME);
  pending += elapsed;
  lastTime = time;
  act(() => {
    for (; pending >= STEP && !game.result; pending -= STEP) EvenKeel.step(game, STEP);
  });
  if (phase !== 'playing') return;
  shownLean += (EvenKeel.lean(game) - shownLean) * (1 - Math.exp(-6 * elapsed));
  draw();
  frameId = requestAnimationFrame(frame);
}

// --- Drawing ---------------------------------------------------------------

function box(fill, x, y, width, height, radius = 0) {
  context.fillStyle = fill;
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.fill();
}

function shape(fill, ...points) {
  context.fillStyle = fill;
  context.beginPath();
  for (const [x, y] of points) context.lineTo(x, y);
  context.fill();
}

function drawBox(kind, x, y) {
  box(CRATE_COLORS[kind], x + 0.75, y + 0.75, BOX - 1.5, BOX - 1.5, 3);
  context.globalAlpha = 0.3; // planks
  box(INK, x + 4, y + BOX * 0.36, BOX - 8, 1.5);
  box(INK, x + 4, y + BOX * 0.64, BOX - 8, 1.5);
  context.globalAlpha = 1;
}

const HOLD_WIDTH = EvenKeel.COLUMNS * BOX;
const HOLD_HEIGHT = EvenKeel.ROWS * BOX;
const HOLD_BOTTOM = HOLD_Y + HOLD_HEIGHT;

function drawShip() {
  const right = HOLD_X + HOLD_WIDTH;
  shape(RED, [HOLD_X - 14, HOLD_Y + 60], [HOLD_X, HOLD_Y + 60], [HOLD_X, HOLD_BOTTOM],
    [right, HOLD_BOTTOM], [right, HOLD_Y + 60], [right + 14, HOLD_Y + 60],
    [right + 2, HOLD_BOTTOM + 18], [HOLD_X - 2, HOLD_BOTTOM + 18]);
  box(INK, HOLD_X - 4, HOLD_Y, 4, HOLD_HEIGHT + 4);
  box(INK, right, HOLD_Y, 4, HOLD_HEIGHT + 4);
  box(INK, HOLD_X - 4, HOLD_BOTTOM, HOLD_WIDTH + 8, 4);
  box(CREAM, HOLD_X, HOLD_Y, HOLD_WIDTH, HOLD_HEIGHT);
  // Faint marks help line crates up; the middle one shows the balance point.
  context.globalAlpha = 0.08;
  for (let c = 1; c < EvenKeel.COLUMNS; c++) box(INK, HOLD_X + c * BOX - 0.5, HOLD_Y, 1, HOLD_HEIGHT);
  for (let r = 1; r < EvenKeel.ROWS; r++) box(INK, HOLD_X, HOLD_Y + r * BOX - 0.5, HOLD_WIDTH, 1);
  box(INK, HOLD_X + 4 * BOX, HOLD_Y, BOX, HOLD_HEIGHT);
  context.globalAlpha = 1;
}

function drawCargo() {
  const place = ([r, c]) => [HOLD_X + c * BOX, HOLD_Y + r * BOX];
  game.grid.forEach((row, r) => row.forEach((kind, c) => {
    if (kind !== null) drawBox(kind, ...place([r, c]));
  }));
  if (game.result) return;
  context.strokeStyle = CRATE_COLORS[game.crate.kind];
  context.lineWidth = 2;
  for (const cell of EvenKeel.boxesOf(EvenKeel.landing(game))) {
    const [x, y] = place(cell);
    context.strokeRect(x + 4, y + 4, BOX - 8, BOX - 8);
  }
  for (const cell of EvenKeel.boxesOf(game.crate)) drawBox(game.crate.kind, ...place(cell));
}

function drawLabel(label, y, value) {
  context.fillStyle = INK;
  context.textAlign = 'left';
  context.textBaseline = 'alphabetic';
  context.font = `600 14px ${color('--body')}`;
  context.fillText(label, PANEL_X, y);
  if (value === undefined) return;
  context.font = `700 28px ${color('--display')}`;
  context.fillText(value, PANEL_X, y + 28);
}

// A bar with a marker that slides toward the side the ship is leaning to.
function drawBalance(y) {
  const width = 104;
  const lean = Math.max(-1, Math.min(1, EvenKeel.lean(game)));
  drawLabel('Balance', y);
  box(CREAM, PANEL_X, y + 12, width, 14, 7);
  const level = width * EvenKeel.LEVEL_SHARE;
  box(TEAL, PANEL_X + width / 2 - level / 2, y + 12, level, 14);
  context.fillStyle = Math.abs(lean) > 0.65 ? RED : INK;
  context.beginPath();
  context.arc(PANEL_X + width / 2 + lean * (width / 2 - 9), y + 19, 9, 0, 2 * Math.PI);
  context.fill();
}

function draw() {
  context.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
  box(color('--yellow'), 0, 0, WIDTH, HEIGHT);

  context.save();
  context.translate(HOLD_X + HOLD_WIDTH / 2, HOLD_BOTTOM);
  context.rotate(shownLean * MAX_TILT);
  context.translate(-HOLD_X - HOLD_WIDTH / 2, -HOLD_BOTTOM);
  drawShip();
  drawCargo();
  context.restore();
  box(TEAL, 0, WATER, WIDTH, HEIGHT - WATER);

  drawLabel('Score', 46, game.score);
  drawLabel('Rows stowed', 108, game.stowed);
  drawBalance(172);
  drawLabel('Next', 238);
  box(CREAM, PANEL_X, 248, 3 * BOX + 12, 3 * BOX + 12, 6); // so yellow crates show up
  const [next] = game.queue;
  for (const [r, c] of EvenKeel.CRATES[next]) drawBox(next, PANEL_X + 6 + c * BOX, 254 + r * BOX);
}

function resize() {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(canvas.clientWidth * ratio);
  canvas.height = Math.round(canvas.clientHeight * ratio);
  draw();
}

// --- Controls --------------------------------------------------------------

const ACTIONS = {
  ArrowLeft: () => EvenKeel.move(game, -1),
  ArrowRight: () => EvenKeel.move(game, 1),
  ArrowUp: () => EvenKeel.turn(game),
  ArrowDown: () => { game.hurrying = true; },
  Space: () => EvenKeel.drop(game),
};
Object.assign(ACTIONS, {
  KeyW: ACTIONS.ArrowUp, KeyS: ACTIONS.ArrowDown, KeyD: ACTIONS.ArrowRight, KeyA: ACTIONS.ArrowLeft,
});
const REPEATABLE = ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'];

window.addEventListener('keydown', (event) => {
  if (event.target.matches('input') || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.code === 'Space' && event.target.matches('button, a')) return;
  if (event.code === 'KeyP') {
    if (!event.repeat && (phase === 'playing' || phase === 'paused')) toggle();
    return;
  }
  const action = ACTIONS[event.code];
  if (!action) return;
  event.preventDefault(); // stop the page scrolling
  if (event.repeat && !REPEATABLE.includes(event.code)) return;
  if (phase === 'playing') {
    act(action);
    draw();
  } else if (event.code === 'Space' && canStart()) {
    toggle();
  }
});
window.addEventListener('keyup', (event) => {
  if (event.code === 'ArrowDown' || event.code === 'KeyS') game.hurrying = false;
});

// Touch and mouse: drag sideways to move, tap to turn, swipe down to drop.
canvas.addEventListener('pointerdown', (event) => {
  if (phase !== 'playing') {
    if (canStart()) toggle();
    return;
  }
  canvas.setPointerCapture(event.pointerId);
  drag = { x: event.clientX, y: event.clientY, used: false };
});
canvas.addEventListener('pointermove', (event) => {
  if (!drag || phase !== 'playing') return;
  const box = (canvas.clientWidth / WIDTH) * BOX;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  if (dy > Math.max(40, box * 1.5) && dy > Math.abs(dx) * 1.5) {
    drag = null; // one drop per swipe
    act(ACTIONS.Space);
  } else {
    const columns = Math.trunc(dx / box);
    if (!columns) return;
    for (let i = 0; i < Math.abs(columns); i++) EvenKeel.move(game, Math.sign(columns));
    drag.x += columns * box;
    drag.y = event.clientY;
    drag.used = true;
  }
  if (phase === 'playing') draw();
});
canvas.addEventListener('pointerup', (event) => {
  const tapped = drag && !drag.used && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 12;
  drag = null;
  if (tapped && phase === 'playing') {
    act(ACTIONS.ArrowUp);
    draw();
  }
});
canvas.addEventListener('pointercancel', () => { drag = null; });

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
