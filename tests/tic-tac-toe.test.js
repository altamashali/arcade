const test = require('node:test');
const assert = require('node:assert');
const T = require('../games/tic-tac-toe/logic.js');

const parse = (text) => [...text].map((c) => (c === '.' ? null : c));

test('finds rows, columns and diagonals, and nothing else', () => {
  assert.deepEqual(T.winningLine(parse('XXXOO....')), [0, 1, 2]);
  assert.deepEqual(T.winningLine(parse('XO.XO..OX')), [1, 4, 7]);
  assert.deepEqual(T.winningLine(parse('X.O.O.O.X')), [2, 4, 6]);
  assert.equal(T.winningLine(parse('XOXXOOOXX')), null);
  assert.equal(T.winningLine(parse('.........')), null);
});

test('medium and hard take a win over a block', () => {
  for (const level of ['medium', 'hard']) {
    assert.equal(T.chooseMove(parse('XX.OO....'), 'O', level), 5);
  }
});

test('medium and hard block a threat', () => {
  for (const level of ['medium', 'hard']) {
    assert.equal(T.chooseMove(parse('XX..O....'), 'O', level), 2);
  }
});

test('easy only plays empty cells', () => {
  for (let i = 0; i < 100; i++) {
    assert.ok([6, 8].includes(T.chooseMove(parse('XOXXOO.X.'), 'O', 'easy')));
  }
});

// Tries every possible sequence of human moves.
for (const computer of ['X', 'O']) {
  test(`hard never loses as ${computer}`, () => {
    const explore = (board, turn) => {
      if (T.winningLine(board)) {
        assert.equal(turn, T.opponent(computer), `computer lost: ${board}`);
        return;
      }
      const moves = turn === computer && T.emptyCells(board).length
        ? [T.chooseMove(board, computer, 'hard')]
        : T.emptyCells(board);
      for (const cell of moves) explore(T.play(board, cell, turn), T.opponent(turn));
    };
    explore(Array(9).fill(null), 'X');
  });
}
