// Puzzle making and play. No DOM access, so it can be tested in Node.
// Grids are arrays of 81 numbers, row by row, with 0 for empty.
const Sudoku = (() => {
  // clues: how many numbers are given. simple: whether it can be solved just by
  // spotting a cell with one possible number, or a number with one possible cell.
  const LEVELS = {
    easy: { clues: 42, simple: true },
    medium: { clues: 33, simple: true },
    hard: { clues: 27, simple: false },
  };

  const CELLS = Array.from({ length: 81 }, (_, i) => i);
  const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const rowOf = (cell) => Math.floor(cell / 9);
  const columnOf = (cell) => cell % 9;
  const boxOf = (cell) => Math.floor(rowOf(cell) / 3) * 3 + Math.floor(columnOf(cell) / 3);

  // The 27 rows, columns and boxes, and the 20 cells that share one with each cell.
  const UNITS = [rowOf, columnOf, boxOf].flatMap((unitOf) =>
    DIGITS.map((digit) => CELLS.filter((cell) => unitOf(cell) === digit - 1)));
  const PEERS = CELLS.map((cell) => CELLS.filter((other) => other !== cell
    && [rowOf, columnOf, boxOf].some((unitOf) => unitOf(other) === unitOf(cell))));

  function shuffled(items) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function options(grid, cell) {
    const used = new Set(PEERS[cell].map((peer) => grid[peer]));
    return DIGITS.filter((digit) => !used.has(digit));
  }

  // Finds up to `limit` solutions, always filling the most restricted cell next.
  function solutions(grid, limit) {
    const found = [];
    const work = [...grid];
    const search = () => {
      let target = -1;
      let choices = null;
      for (const cell of CELLS) {
        if (work[cell]) continue;
        const possible = options(work, cell);
        if (!choices || possible.length < choices.length) {
          target = cell;
          choices = possible;
          if (possible.length < 2) break;
        }
      }
      if (!choices) {
        found.push([...work]);
        return;
      }
      for (const digit of shuffled(choices)) {
        work[target] = digit;
        search();
        if (found.length >= limit) return;
      }
      work[target] = 0;
    };
    search();
    return found;
  }

  function solvesSimply(grid) {
    const work = [...grid];
    for (let progress = true; progress;) {
      progress = false;
      for (const cell of CELLS) {
        if (work[cell]) continue;
        const possible = options(work, cell);
        if (possible.length === 1) {
          [work[cell]] = possible;
          progress = true;
        }
      }
      for (const unit of UNITS) {
        for (const digit of DIGITS) {
          if (unit.some((cell) => work[cell] === digit)) continue;
          const places = unit.filter((cell) => !work[cell] && options(work, cell).includes(digit));
          if (places.length === 1) {
            work[places[0]] = digit;
            progress = true;
          }
        }
      }
    }
    return !work.includes(0);
  }

  // Starts from a finished grid and removes numbers for as long as the puzzle
  // still has exactly one solution. Tries another grid if it gets stuck, or if a
  // puzzle meant to be hard turns out simple.
  function makePuzzle(level) {
    const { clues, simple } = LEVELS[level];
    for (;;) {
      const [solution] = solutions(Array(81).fill(0), 1);
      const puzzle = [...solution];
      let left = 81;
      for (const cell of shuffled(CELLS)) {
        puzzle[cell] = 0;
        const fair = simple ? solvesSimply(puzzle) : solutions(puzzle, 2).length === 1;
        if (fair) left -= 1;
        else puzzle[cell] = solution[cell];
        if (left === clues) break;
      }
      if (left === clues && solvesSimply(puzzle) === simple) return puzzle;
    }
  }

  function newGame(level) {
    const givens = makePuzzle(level);
    return {
      givens,
      grid: [...givens],
      notes: CELLS.map(() => []),
      history: [],
      solved: false,
    };
  }

  const canEdit = (game, cell) => !game.solved && !game.givens[cell];

  function remember(game) {
    game.history.push({ grid: [...game.grid], notes: game.notes.map((notes) => [...notes]) });
  }

  // Writes a number, or clears it if it is already there. Notes of the same
  // number in the same row, column and box are crossed off.
  function enter(game, cell, digit) {
    if (!canEdit(game, cell)) return;
    remember(game);
    game.notes[cell] = [];
    game.grid[cell] = game.grid[cell] === digit ? 0 : digit;
    if (game.grid[cell]) {
      for (const peer of PEERS[cell]) game.notes[peer] = game.notes[peer].filter((note) => note !== digit);
    }
    game.solved = !game.grid.includes(0) && clashes(game).size === 0;
  }

  function toggleNote(game, cell, digit) {
    if (!canEdit(game, cell) || game.grid[cell]) return;
    remember(game);
    const notes = game.notes[cell];
    game.notes[cell] = notes.includes(digit) ? notes.filter((note) => note !== digit) : [...notes, digit];
  }

  function erase(game, cell) {
    if (!canEdit(game, cell) || (!game.grid[cell] && !game.notes[cell].length)) return;
    remember(game);
    game.grid[cell] = 0;
    game.notes[cell] = [];
  }

  function undo(game) {
    if (!game.solved && game.history.length) Object.assign(game, game.history.pop());
  }

  // Every cell whose number is repeated in its row, column or box.
  const clashes = ({ grid }) => new Set(CELLS.filter((cell) =>
    grid[cell] && PEERS[cell].some((peer) => grid[peer] === grid[cell])));

  return {
    LEVELS, DIGITS, PEERS,
    solutions, solvesSimply, makePuzzle, newGame, enter, toggleNote, erase, undo, clashes,
  };
})();

if (typeof module !== 'undefined') module.exports = Sudoku;
