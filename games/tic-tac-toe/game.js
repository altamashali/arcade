const COMPUTER_DELAY_MS = 450;
const MARKS = {
  X: '<svg class="X" viewBox="0 0 100 100" aria-hidden="true"><path d="M14 14l72 72M86 14L14 86"/></svg>',
  O: '<svg class="O" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="38"/></svg>',
};

const options = document.getElementById('options');
const statusText = document.getElementById('status');
const boardElement = document.getElementById('board');

let board;
let human;
let difficulty;
let turn;
let computerTimer;

const cells = Array.from({ length: 9 }, (_, i) => {
  const cell = document.createElement('button');
  cell.type = 'button';
  cell.className = 'cell';
  cell.addEventListener('click', () => {
    if (turn === human && !board[i]) makeMove(i);
  });
  boardElement.append(cell);
  return cell;
});

function newGame() {
  clearTimeout(computerTimer);
  human = options.elements.side.value;
  difficulty = options.elements.difficulty.value;
  board = Array(9).fill(null);
  startTurn('X');
}

function startTurn(player) {
  turn = player;
  render(player === human ? 'Your turn' : 'Computer is thinking…');
  if (player !== human) {
    computerTimer = setTimeout(
      () => makeMove(TicTacToe.chooseMove(board, player, difficulty)),
      COMPUTER_DELAY_MS,
    );
  }
}

function makeMove(index) {
  const player = turn;
  board = TicTacToe.play(board, index, player);
  const line = TicTacToe.winningLine(board);

  if (line || !TicTacToe.emptyCells(board).length) {
    turn = null; // game over
    render(!line ? 'It’s a draw' : player === human ? 'You win!' : 'Computer wins', line);
  } else {
    startTurn(TicTacToe.opponent(player));
  }
}

function render(message, line) {
  statusText.textContent = message;
  cells.forEach((cell, i) => {
    const mark = board[i] || '';
    // Only touch changed cells, so the entry animation plays once per mark.
    if (cell.dataset.mark !== mark) {
      cell.dataset.mark = mark;
      cell.innerHTML = MARKS[mark] || '';
    }
    cell.classList.toggle('win', Boolean(line && line.includes(i)));
    // aria-disabled, not disabled, so keyboard focus stays on the board.
    cell.setAttribute('aria-disabled', String(Boolean(mark) || turn !== human));
    cell.setAttribute(
      'aria-label',
      `Row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}: ${mark || 'empty'}`,
    );
  });
}

options.addEventListener('change', newGame);
options.addEventListener('submit', (event) => event.preventDefault());
document.getElementById('restart').addEventListener('click', newGame);
newGame();
