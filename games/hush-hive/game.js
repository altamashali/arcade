const BEE = `<svg viewBox="-30 -30 60 60" aria-hidden="true">
  <g fill="var(--teal)" opacity=".5"><ellipse cx="-7" cy="-12" rx="9" ry="13"/><ellipse cx="9" cy="-12" rx="9" ry="13"/></g>
  <ellipse cy="7" rx="25" ry="16" fill="var(--orange)" stroke="var(--ink)" stroke-width="3"/>
  <path d="M-7-7v28M5-7v28" stroke="var(--ink)" stroke-width="6"/>
  <path d="M12 6q4 4 8 0" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/>
</svg>`;
const FLOWER = `<svg viewBox="-30 -30 60 60" aria-hidden="true">
  <g fill="var(--red)"><circle cy="-13" r="11"/><circle cx="12" cy="-4" r="11"/><circle cx="8" cy="11" r="11"/><circle cx="-8" cy="11" r="11"/><circle cx="-12" cy="-4" r="11"/></g>
  <circle r="9" fill="var(--panel)"/>
</svg>`;

const options = document.getElementById('options');
const statusText = document.getElementById('status');
const board = document.getElementById('board');
const markButton = document.getElementById('mark');

let game;
let cells;
let startedAt;
let markMode = false;

function newGame() {
  game = HushHive.newGame(options.elements.difficulty.value);
  startedAt = null;
  board.style.setProperty('--columns', game.columns);
  board.style.setProperty('--rows', game.rows);
  cells = Array.from({ length: game.columns * game.rows }, (_, i) => {
    const row = Math.floor(i / game.columns);
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.tabIndex = i === 0 ? 0 : -1; // one tab stop; arrow keys move within
    cell.style.setProperty('--x', (i % game.columns) + (row % 2) / 2);
    cell.style.setProperty('--y', row * 0.866);
    return cell;
  });
  board.replaceChildren(...cells);
  render();
}

function open(index) {
  startedAt ??= performance.now();
  HushHive.openCell(game, index);
  render();
}

function mark(index) {
  HushHive.toggleMark(game, index);
  render();
}

// What to show in a cell: its class, contents and spoken description.
function describe(index) {
  const marked = game.marks.has(index);
  const bee = game.bees?.has(index);
  if (game.open.has(index)) {
    const count = HushHive.countBees(game, index);
    return { state: count ? 'open' : 'open empty', content: count || '', label: count || 'clear', count };
  }
  if (index === game.woken) return { state: 'open woken', content: BEE, label: 'woken bee' };
  if (game.result === 'lost' && marked && !bee) return { state: 'wrong', content: FLOWER, label: 'marked, but no bee' };
  if (marked || (game.result === 'won' && bee)) return { state: '', content: FLOWER, label: 'marked' };
  if (game.result === 'lost' && bee) return { state: 'open', content: BEE, label: 'bee' };
  return { state: '', content: '', label: 'closed' };
}

function render() {
  cells.forEach((cell, i) => {
    const { state, content, label, count } = describe(i);
    cell.className = `cell ${state}`;
    cell.innerHTML = content;
    cell.dataset.count = count || '';
    cell.setAttribute('aria-label',
      `Row ${Math.floor(i / game.columns) + 1}, column ${(i % game.columns) + 1}: ${label}`);
  });
  board.classList.toggle('finished', Boolean(game.result));

  if (game.result === 'won') {
    const seconds = Math.max(1, Math.round((performance.now() - startedAt) / 1000));
    statusText.textContent = `Cleared in ${seconds} ${seconds === 1 ? 'second' : 'seconds'}`;
  } else if (game.result === 'lost') {
    statusText.textContent = 'You woke the bees!';
  } else {
    statusText.textContent = `Bees left to mark: ${game.beeCount - game.marks.size}`;
  }
}

function focusCell(index) {
  cells.forEach((cell, i) => { cell.tabIndex = i === index ? 0 : -1; });
  cells[index].focus();
}

// The cell an event belongs to, or -1. Clicks that land in the thin gaps
// between cells count for the nearest one.
function indexOf(event) {
  const cell = event.target.closest('.cell');
  if (cell || event.clientX === undefined) return cells.indexOf(cell);
  let nearest = -1;
  let shortest = cells[0].offsetWidth * 0.7; // further than this is the border
  cells.forEach((candidate, i) => {
    const box = candidate.getBoundingClientRect();
    const distance = Math.hypot(
      event.clientX - (box.left + box.right) / 2,
      event.clientY - (box.top + box.bottom) / 2,
    );
    if (distance < shortest) {
      shortest = distance;
      nearest = i;
    }
  });
  return nearest;
}

board.addEventListener('click', (event) => {
  const index = indexOf(event);
  if (index < 0 || event.ctrlKey || game.result) return; // ctrl-click is a right-click on a Mac
  focusCell(index);
  if (markMode && !game.open.has(index)) mark(index);
  else open(index);
});

board.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  const index = indexOf(event);
  if (index >= 0 && !game.result) mark(index);
});

board.addEventListener('keydown', (event) => {
  const index = indexOf(event);
  if (index < 0 || event.metaKey || event.ctrlKey || event.altKey) return;
  const { columns, rows } = game;
  const column = index % columns;
  const row = Math.floor(index / columns);
  const moves = {
    ArrowLeft: column > 0 && index - 1,
    ArrowRight: column < columns - 1 && index + 1,
    ArrowUp: row > 0 && index - columns,
    ArrowDown: row < rows - 1 && index + columns,
  };
  if (event.key in moves) {
    event.preventDefault(); // stop the page scrolling
    if (moves[event.key] !== false) focusCell(moves[event.key]);
  } else if (event.code === 'KeyF' && !event.repeat && !game.result) {
    mark(index);
  }
});

markButton.addEventListener('click', () => {
  markMode = !markMode;
  markButton.setAttribute('aria-pressed', String(markMode));
});

options.addEventListener('change', newGame);
options.addEventListener('submit', (event) => event.preventDefault());
document.getElementById('restart').addEventListener('click', newGame);
newGame();
