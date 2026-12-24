// Rules. No DOM access, so it can be tested in Node.
// Cells are numbered row by row. Odd rows sit half a cell to the right, so
// every cell touches up to six others.
const HushHive = (() => {
  const LEVELS = {
    easy: { columns: 7, rows: 8, bees: 8 },
    medium: { columns: 9, rows: 10, bees: 15 },
    hard: { columns: 11, rows: 13, bees: 28 },
  };

  function newGame(level) {
    const { columns, rows, bees } = LEVELS[level];
    return {
      columns,
      rows,
      beeCount: bees,
      bees: null, // Set of cells, placed on the first open so it is always safe
      open: new Set(),
      marks: new Set(),
      woken: null, // the cell that woke the bees
      result: null, // 'won' or 'lost'
    };
  }

  function neighbours({ columns, rows }, cell) {
    const row = Math.floor(cell / columns);
    const column = cell % columns;
    const shift = row % 2; // where the touching pair starts in the rows above and below
    return [
      [row, column - 1], [row, column + 1],
      [row - 1, column - 1 + shift], [row - 1, column + shift],
      [row + 1, column - 1 + shift], [row + 1, column + shift],
    ]
      .filter(([r, c]) => r >= 0 && r < rows && c >= 0 && c < columns)
      .map(([r, c]) => r * columns + c);
  }

  const countBees = (game, cell) => neighbours(game, cell).filter((n) => game.bees.has(n)).length;

  // Deals boards until one can be finished by logic alone. Bees are kept away
  // from the first cell and everything touching it.
  function placeBees(game, first) {
    const clear = new Set([first, ...neighbours(game, first)]);
    do {
      const spots = [];
      for (let cell = 0; cell < game.columns * game.rows; cell++) {
        if (!clear.has(cell)) spots.push(cell);
      }
      game.bees = new Set();
      while (game.bees.size < game.beeCount) {
        const [spot] = spots.splice(Math.floor(Math.random() * spots.length), 1);
        game.bees.add(spot);
      }
    } while (!solve(game, first).solved);
  }

  // Plays from `first` without guessing, using only what a player can see: the
  // numbers in opened cells and the total number of bees.
  function solve(game, first) {
    const total = game.columns * game.rows;
    const safe = new Set([first]); // opened, or proven to have no bee
    const bees = new Set(); // proven to have a bee
    const opened = new Map(); // cell -> its number

    for (;;) {
      for (const cell of safe) {
        if (!opened.has(cell)) opened.set(cell, countBees(game, cell));
      }
      if (safe.size === total - game.beeCount) return { solved: true, safe, bees };

      // Each clue says how many bees are in a group of undecided cells.
      const clues = [];
      const addClue = (group, count) => {
        const cells = group.filter((cell) => !safe.has(cell) && !bees.has(cell));
        const left = count - group.filter((cell) => bees.has(cell)).length;
        if (cells.length) clues.push({ cells, set: new Set(cells), left });
      };
      for (const [cell, count] of opened) addClue(neighbours(game, cell), count);
      addClue(Array.from({ length: total }, (_, cell) => cell), game.beeCount);

      const known = safe.size + bees.size;
      for (const { cells, left } of clues) {
        if (left === 0) cells.forEach((cell) => safe.add(cell));
        else if (left === cells.length) cells.forEach((cell) => bees.add(cell));
      }
      // Compare pairs only when single clues settle nothing. If one group needs
      // so many more bees than another that every cell outside the overlap must
      // hold one, the other group's cells outside the overlap must be empty.
      if (safe.size + bees.size === known) {
        for (const a of clues) {
          for (const b of clues) {
            if (a === b) continue;
            const onlyA = a.cells.filter((cell) => !b.set.has(cell));
            if (a.left - b.left !== onlyA.length) continue;
            onlyA.forEach((cell) => bees.add(cell));
            b.cells.forEach((cell) => { if (!a.set.has(cell)) safe.add(cell); });
          }
        }
      }
      if (safe.size + bees.size === known) return { solved: false, safe, bees };
    }
  }

  // Opens a cell, spreading outward from any cell that touches no bees.
  function reveal(game, start) {
    const queue = [start];
    while (queue.length) {
      const cell = queue.pop();
      if (game.open.has(cell) || game.marks.has(cell)) continue;
      if (game.bees.has(cell)) {
        game.woken = cell;
        game.result = 'lost';
        return;
      }
      game.open.add(cell);
      if (countBees(game, cell) === 0) queue.push(...neighbours(game, cell));
    }
    if (game.open.size === game.columns * game.rows - game.beeCount) game.result = 'won';
  }

  // Opening a number that already has all its bees marked opens the rest of
  // its neighbours.
  function openCell(game, cell) {
    if (game.result || game.marks.has(cell)) return;
    if (!game.bees) placeBees(game, cell);
    if (!game.open.has(cell)) {
      reveal(game, cell);
      return;
    }
    const around = neighbours(game, cell);
    if (around.filter((n) => game.marks.has(n)).length !== countBees(game, cell)) return;
    for (const next of around) if (!game.result) reveal(game, next);
  }

  function toggleMark(game, cell) {
    if (game.result || game.open.has(cell)) return;
    if (!game.marks.delete(cell)) game.marks.add(cell);
  }

  return { LEVELS, newGame, neighbours, countBees, solve, openCell, toggleMark };
})();

if (typeof module !== 'undefined') module.exports = HushHive;
