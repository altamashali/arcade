const STEP = 1 / 120; // fixed physics step, so play is the same on any display
const MAX_FRAME = 0.1; // after a stall, slow down rather than jump ahead
const CONTINUE_GUARD_MS = 600; // ignore taps meant as last-moment steering
const KEYS = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
const BUTTON_LABELS = {
  ready: 'Start', playing: 'Pause', paused: 'Resume', arrived: 'Next leg', over: 'Play again',
};

// Scene size and perspective. Something `z` metres ahead is drawn at
// DEPTH / (DEPTH + z) of its full size.
const WIDTH = 480;
const HEIGHT = 384;
const HORIZON = 122;
const VAN_Y = 350;
const DEPTH = 12;
const LANE = 92; // lane width beside the van
const DRAW_DISTANCE = 220;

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
const SEA = color('--teal');
const CAR_COLORS = [RED, YELLOW, SEA];

let game;
let phase; // 'ready', 'playing', 'paused', 'arrived' or 'over'
let endedAt = 0;
let lastTime;
let pending; // time not yet simulated
let frameId = 0;

function setPhase(next, message) {
  phase = next;
  statusText.textContent = message;
  toggleButton.textContent = BUTTON_LABELS[phase];
  restartButton.hidden = phase !== 'playing' && phase !== 'paused';
  canvas.classList.toggle('playing', phase === 'playing');
  draw();
}

function reset() {
  game = LastFerry.newGame(options.elements.difficulty.value);
  setPhase('ready', 'Catch the ferry');
}

function run() {
  setPhase('playing', `Leg ${game.leg}`);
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
  if (phase === 'arrived') LastFerry.nextLeg(game);
  run();
}

function frame(time) {
  if (phase !== 'playing') return;
  pending += Math.min((time - (lastTime ?? time)) / 1000, MAX_FRAME);
  lastTime = time;
  for (; pending >= STEP; pending -= STEP) {
    LastFerry.step(game, STEP);
    if (game.result) {
      endedAt = performance.now();
      if (game.result === 'arrived') setPhase('arrived', `You made it! Score: ${game.score}`);
      else setPhase('over', `The ferry has sailed. Score: ${game.score}`);
      return;
    }
  }
  draw();
  frameId = requestAnimationFrame(frame);
}

// --- Drawing ---------------------------------------------------------------

const scaleAt = (z) => DEPTH / (DEPTH + z);
const groundY = (scale) => HORIZON + (VAN_Y - HORIZON) * scale;

// The road sways gently: far points shift sideways by the current bend.
function roadCentre(z) {
  const bend = Math.sin(game.position / 170) * 0.0022;
  return WIDTH / 2 + bend * Math.min(z, DRAW_DISTANCE) ** 2;
}

function box(fill, x, y, width, height) {
  context.fillStyle = fill;
  context.fillRect(x, y, width, height);
}

function shape(fill, ...points) {
  context.fillStyle = fill;
  context.beginPath();
  for (const [x, y] of points) context.lineTo(x, y);
  context.fill();
}

// Runs `paint` with the origin on the road, scaled for distance.
function at(z, across, paint) {
  const scale = scaleAt(z);
  context.save();
  context.translate(roadCentre(z) + across * LANE * scale, groundY(scale));
  context.scale(scale, scale);
  paint();
  context.restore();
}

function drawSky() {
  box(YELLOW, 0, 0, WIDTH, HORIZON);
  box(ORANGE, 0, 62, WIDTH, HORIZON - 62);
  context.fillStyle = RED;
  context.beginPath();
  context.arc(365, HORIZON, 34, Math.PI, 0);
  context.fill();
}

function drawGround() {
  box(SEA, 0, HORIZON, WIDTH, HEIGHT - HORIZON);
  const row = 2;
  const strip = row + 0.5; // overlap slightly so no seams show between rows
  const half = LastFerry.LANES / 2;
  for (let y = HORIZON + row; y < HEIGHT; y += row) {
    const scale = (y - HORIZON) / (VAN_Y - HORIZON);
    const z = DEPTH / scale - DEPTH;
    if (game.position + z > game.length + 6) continue; // open water past the dock
    const centre = roadCentre(z);
    const lane = LANE * scale;
    const left = centre - half * lane;
    const along = game.position + z;

    box(INK, 0, y, Math.max(0, left), strip); // headland on the left, sea on the right
    box(SLATE, left, y, 2 * half * lane, strip);
    box(PAPER, left, y, lane * 0.06, strip);
    box(PAPER, left + 2 * half * lane, y, lane * 0.12, strip);
    if (z < 130 && ((along % 14) + 14) % 14 < 6) {
      for (let line = 1; line < LastFerry.LANES; line++) {
        box(PAPER, left + line * lane - lane * 0.025, y, lane * 0.05, strip);
      }
    }
  }
}

function drawPine() {
  box(ORANGE, -5, -24, 10, 24);
  shape(SEA, [0, -150], [-42, -20], [42, -20]);
  shape(SEA, [0, -185], [-30, -85], [30, -85]);
}

function drawPost() {
  box(CREAM, -5, -42, 10, 42);
  box(RED, -5, -36, 10, 9);
}

function drawFerry() {
  shape(INK, [-250, -70], [250, -70], [215, 25], [-215, 25]);
  box(RED, -232, -32, 464, 12);
  box(CREAM, -175, -135, 340, 65);
  box(CREAM, -95, -190, 170, 55);
  box(ORANGE, -30, -245, 50, 55);
  for (let x = -155; x < 150; x += 42) box(INK, x, -115, 22, 20);
}

function drawCar(style) {
  box(INK, -31, -12, 14, 12);
  box(INK, 17, -12, 14, 12);
  shape(INK, [-22, -52], [22, -52], [29, -30], [-29, -30]);
  shape(PAPER, [-17, -47], [17, -47], [21, -33], [-21, -33]);
  box(CAR_COLORS[style], -34, -31, 68, 23);
  box(CREAM, -30, -25, 10, 7);
  box(CREAM, 20, -25, 10, 7);
}

function drawParcel(bob) {
  box(INK, -18, -4, 36, 4);
  box(ORANGE, -17, -44 - bob, 34, 32);
  box(CREAM, -4, -44 - bob, 8, 32);
  box(CREAM, -17, -32 - bob, 34, 7);
}

function drawVan() {
  const lean = (game.lane - game.x) * 0.07;
  context.save();
  context.rotate(lean);
  box(INK, -31, -12, 15, 14);
  box(INK, 16, -12, 15, 14);
  box(CREAM, -35, -80, 70, 72);
  box(RED, -35, -38, 70, 11);
  box(INK, -27, -72, 24, 24);
  box(INK, 3, -72, 24, 24);
  box(ORANGE, -32, -22, 11, 8);
  box(ORANGE, 21, -22, 11, 8);
  context.restore();
}

function drawHud() {
  const items = [
    ['Time', Math.ceil(game.time)],
    ['Metres left', Math.max(0, Math.ceil(game.length - game.position))],
    ['Score', game.score],
  ];
  context.fillStyle = INK;
  context.textBaseline = 'top';
  context.textAlign = 'left';
  items.forEach(([label, value], i) => {
    const x = 18 + i * 160;
    context.font = `600 14px ${color('--body')}`;
    context.fillText(label, x, 10);
    context.font = `700 30px ${color('--display')}`;
    context.fillText(value, x, 26);
  });
}

function draw() {
  context.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
  drawSky();
  drawGround();

  // Collect everything standing on the road, then paint far to near.
  const { position, length } = game;
  const scenery = [];
  const add = (z, across, paint) => {
    if (z > -DEPTH * 0.6 && z < DRAW_DISTANCE) scenery.push({ z, across, paint });
  };
  const middle = (LastFerry.LANES - 1) / 2;
  for (let z = Math.floor(position / 20) * 20; z < Math.min(position + DRAW_DISTANCE, length); z += 20) {
    add(z - position, -2.7 - ((z / 20) % 3) * 0.7, drawPine);
    add(z - position, 2.3, drawPost);
  }
  for (const thing of game.things) {
    if (thing.z > length - 8) continue;
    const bob = 4 + 4 * Math.sin(position / 6);
    add(thing.z - position, thing.lane - middle,
      thing.kind === 'car' ? () => drawCar(thing.style) : () => drawParcel(bob));
  }
  add(length + 14 - position, 0, drawFerry);
  // Blink while recovering from a crash.
  if (game.recovery === 0 || Math.floor(game.recovery * 8) % 2) add(0, game.x - middle, drawVan);

  scenery.sort((a, b) => b.z - a.z);
  for (const { z, across, paint } of scenery) at(z, across, paint);
  drawHud();
}

function resize() {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(canvas.clientWidth * ratio);
  canvas.height = Math.round(canvas.clientHeight * ratio);
  draw();
}

// --- Controls --------------------------------------------------------------

const canContinue = () => performance.now() - endedAt > CONTINUE_GUARD_MS;

canvas.addEventListener('pointerdown', (event) => {
  if (phase !== 'playing') {
    if (canContinue()) toggle();
    return;
  }
  const bounds = canvas.getBoundingClientRect();
  const tapX = ((event.clientX - bounds.left) / bounds.width) * WIDTH;
  const vanX = WIDTH / 2 + (game.lane - (LastFerry.LANES - 1) / 2) * LANE;
  LastFerry.steer(game, tapX < vanX ? -1 : 1);
});

window.addEventListener('keydown', (event) => {
  if (event.target.matches('input') || event.metaKey || event.ctrlKey || event.altKey) return;
  const direction = KEYS[event.code];
  if (direction) {
    event.preventDefault();
    if (event.repeat) return;
    if (phase === 'ready') run();
    if (phase === 'playing') LastFerry.steer(game, direction);
  } else if (event.key === ' ' && !event.target.matches('button, a')) {
    event.preventDefault(); // stop the page scrolling
    if (!event.repeat && canContinue()) toggle();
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
  toggleButton.focus(); // so Space pauses rather than restarting again
});

reset();
new ResizeObserver(resize).observe(canvas);
