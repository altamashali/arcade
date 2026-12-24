const test = require('node:test');
const assert = require('node:assert');
const Sudoku = require('../games/sudoku/logic.js');

// Checks a finished grid without using the game's own helpers.
function isComplete(grid) {
  const whole = (values) => new Set(values).size === 9 && values.every((v) => v >= 1 && v <= 9);
  for (let i = 0; i < 9; i++) {
    const row = [];
    const column = [];
    const box = [];
    for (let j = 0; j < 9; j++) {
      row.push(grid[i * 9 + j]);
      column.push(grid[j * 9 + i]);
      box.push(grid[(Math.floor(i / 3) * 3 + Math.floor(j / 3)) * 9 + (i % 3) * 3 + (j % 3)]);
    }
    if (![row, column, box].every(whole)) return false;
  }
  return true;
}

for (const level of ['easy', 'medium', 'hard']) {
  test(`${level} puzzles have the right number of clues and exactly one solution`, () => {
    const { clues, simple } = Sudoku.LEVELS[level];
    for (let i = 0; i < 15; i++) {
      const puzzle = Sudoku.makePuzzle(level);
      assert.equal(puzzle.filter(Boolean).length, clues);
      const found = Sudoku.solutions(puzzle, 2);
      assert.equal(found.length, 1);
      assert.ok(isComplete(found[0]));
      assert.ok(puzzle.every((value, cell) => !value || value === found[0][cell]));
      assert.equal(Sudoku.solvesSimply(puzzle), simple);
    }
  });
}

test('the solver notices puzzles with several solutions, or none', () => {
  assert.equal(Sudoku.solutions(Array(81).fill(0), 2).length, 2);
  // The last cell of row 1 needs a 9, but its column already has one.
  const impossible = Array(81).fill(0);
  [1, 2, 3, 4, 5, 6, 7, 8].forEach((value, i) => { impossible[i] = value; });
  impossible[44] = 9;
  assert.equal(Sudoku.solutions(impossible, 2).length, 0);
});

test('entering the solution solves the game', () => {
  const game = Sudoku.newGame('medium');
  const [solution] = Sudoku.solutions(game.givens, 1);
  solution.forEach((value, cell) => {
    if (!game.givens[cell]) {
      assert.equal(game.solved, false);
      Sudoku.enter(game, cell, value);
    }
  });
  assert.equal(game.solved, true);
});

test('given numbers cannot be changed', () => {
  const game = Sudoku.newGame('easy');
  const cell = game.givens.findIndex(Boolean);
  const before = game.grid[cell];
  Sudoku.enter(game, cell, (before % 9) + 1);
  Sudoku.erase(game, cell);
  assert.equal(game.grid[cell], before);
});

test('repeats are flagged and a full grid with repeats is not solved', () => {
  const game = Sudoku.newGame('easy');
  const [solution] = Sudoku.solutions(game.givens, 1);
  const empty = game.givens.flatMap((value, cell) => (value ? [] : [cell]));
  for (const cell of empty.slice(1)) Sudoku.enter(game, cell, solution[cell]);
  assert.equal(Sudoku.clashes(game).size, 0);
  Sudoku.enter(game, empty[0], (solution[empty[0]] % 9) + 1);
  assert.ok(Sudoku.clashes(game).has(empty[0]));
  assert.equal(game.solved, false);
});

test('entering a number crosses it off nearby notes, and undo restores them', () => {
  const game = Object.assign(Sudoku.newGame('easy'), { givens: Array(81).fill(0), grid: Array(81).fill(0) });
  Sudoku.toggleNote(game, 1, 5);
  Sudoku.toggleNote(game, 1, 6);
  Sudoku.toggleNote(game, 80, 5);
  Sudoku.enter(game, 0, 5);
  assert.deepEqual([game.notes[1], game.notes[80]], [[6], [5]]);
  Sudoku.undo(game);
  assert.equal(game.grid[0], 0);
  assert.deepEqual(game.notes[1], [5, 6]);
});

test('entering the same number again clears the cell', () => {
  const game = Sudoku.newGame('easy');
  const cell = game.grid.indexOf(0);
  Sudoku.enter(game, cell, 4);
  Sudoku.enter(game, cell, 4);
  assert.equal(game.grid[cell], 0);
});
