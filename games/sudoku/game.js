const optionsForm = document.getElementById('options');
const statusText = document.getElementById('status');
const board = document.getElementById('board');
const pad = document.getElementById('pad');
const notesButton = document.getElementById('notes');

let game;
let selected;
let startedAt;
let notesMode = false;

const cells = Array.from({ length: 81 }, (_, i) => {
  const cell = document.createElement('button');
  cell.type = 'button';
  cell.addEventListener('click', () => select(i));
  board.append(cell);
  return cell;
});

const padButtons = Sudoku.DIGITS.map((digit) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = digit;
  button.addEventListener('click', () => write(digit));
  pad.append(button);
  return button;
});

function newGame() {
  game = Sudoku.newGame(optionsForm.elements.difficulty.value);
  selected = game.grid.indexOf(0);
  startedAt = performance.now();
  render();
}

function select(index) {
  selected = index;
  render();
  cells[index].focus();
}

function write(digit) {
  if (notesMode) Sudoku.toggleNote(game, selected, digit);
  else Sudoku.enter(game, selected, digit);
  render();
}

function toggleNotesMode() {
  notesMode = !notesMode;
  notesButton.setAttribute('aria-pressed', String(notesMode));
}

function duration() {
  const seconds = Math.round((performance.now() - startedAt) / 1000);
  const rest = String(seconds % 60).padStart(2, '0');
  return seconds < 60 ? `${seconds} seconds` : `${Math.floor(seconds / 60)}:${rest}`;
}

function render() {
  const clashes = Sudoku.clashes(game);
  const digit = game.grid[selected];

  cells.forEach((cell, i) => {
    const value = game.grid[i];
    const notes = game.notes[i];
    const classes = {
      given: game.givens[i],
      related: Sudoku.PEERS[selected].includes(i),
      same: digit && value === digit,
      selected: i === selected,
      clash: clashes.has(i),
    };
    cell.className = ['cell', ...Object.keys(classes).filter((name) => classes[name])].join(' ');
    cell.tabIndex = i === selected ? 0 : -1; // one tab stop; arrow keys move within
    if (!value && notes.length) {
      const marks = Sudoku.DIGITS.map((note) => `<span>${notes.includes(note) ? note : ''}</span>`);
      cell.innerHTML = `<span class="notes">${marks.join('')}</span>`;
    } else {
      cell.textContent = value || '';
    }

    let label = value ? `${value}${game.givens[i] ? ', given' : ''}` : 'empty';
    if (!value && notes.length) label = `notes ${[...notes].sort().join(' ')}`;
    if (clashes.has(i)) label += ', repeated';
    cell.setAttribute('aria-label', `Row ${Math.floor(i / 9) + 1}, column ${(i % 9) + 1}: ${label}`);
  });

  padButtons.forEach((button, i) => {
    button.classList.toggle('done', game.grid.filter((value) => value === i + 1).length >= 9);
  });

  const left = game.grid.filter((value) => !value).length;
  if (game.solved) statusText.textContent = `Solved in ${duration()}!`;
  else if (!left) statusText.textContent = 'Not quite: check the red cells';
  else statusText.textContent = `Cells left: ${left}`;
}

document.addEventListener('keydown', (event) => {
  if (event.target.matches('input')) return;
  if ((event.metaKey || event.ctrlKey) && event.code === 'KeyZ' && !event.shiftKey) {
    event.preventDefault();
    Sudoku.undo(game);
    render();
    return;
  }
  if (event.metaKey || event.ctrlKey || event.altKey) return;

  const row = Math.floor(selected / 9);
  const column = selected % 9;
  const moves = {
    ArrowUp: row > 0 && selected - 9,
    ArrowDown: row < 8 && selected + 9,
    ArrowLeft: column > 0 && selected - 1,
    ArrowRight: column < 8 && selected + 1,
  };
  if (event.key in moves) {
    event.preventDefault(); // stop the page scrolling
    if (moves[event.key] !== false) select(moves[event.key]);
  } else if (event.repeat) {
    // Holding a key down should not flicker a number on and off.
  } else if (/^[1-9]$/.test(event.key)) {
    write(Number(event.key));
  } else if (['Backspace', 'Delete', '0'].includes(event.key)) {
    event.preventDefault();
    Sudoku.erase(game, selected);
    render();
  } else if (event.code === 'KeyN') {
    toggleNotesMode();
  }
});

notesButton.addEventListener('click', toggleNotesMode);
document.getElementById('erase').addEventListener('click', () => {
  Sudoku.erase(game, selected);
  render();
});
document.getElementById('undo').addEventListener('click', () => {
  Sudoku.undo(game);
  render();
});
document.getElementById('restart').addEventListener('click', newGame);
optionsForm.addEventListener('change', newGame);
// After a mouse or touch choice, release focus so the keys control the grid.
optionsForm.addEventListener('click', (event) => {
  if (event.detail) document.activeElement.blur();
});
optionsForm.addEventListener('submit', (event) => event.preventDefault());
newGame();
