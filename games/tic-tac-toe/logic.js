// Rules and computer player. No DOM access, so it can be tested in Node.
// A board is an array of 9 cells, each 'X', 'O' or null. X always starts.
const TicTacToe = (() => {
  const LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6],
  ];

  const opponent = (player) => (player === 'X' ? 'O' : 'X');
  const emptyCells = (board) => board.flatMap((cell, i) => (cell ? [] : [i]));
  const pickRandom = (items) => items[Math.floor(Math.random() * items.length)];

  // Returns the three winning cell indexes, or null.
  const winningLine = (board) =>
    LINES.find(([a, b, c]) => board[a] && board[a] === board[b] && board[a] === board[c]) || null;

  const play = (board, cell, player) => board.map((value, i) => (i === cell ? player : value));

  // Best result `player` can force when it is their turn: positive is a win,
  // zero a draw, negative a loss. Quicker wins and slower losses score higher.
  function score(board, player) {
    if (winningLine(board)) return -(emptyCells(board).length + 1);
    const moves = emptyCells(board);
    if (!moves.length) return 0;
    return Math.max(...moves.map((cell) => -score(play(board, cell, player), opponent(player))));
  }

  function bestMove(board, player) {
    const moves = emptyCells(board);
    if (moves.length === 9) return pickRandom(moves); // every opening is a draw
    const scores = moves.map((cell) => -score(play(board, cell, player), opponent(player)));
    const best = Math.max(...scores);
    return pickRandom(moves.filter((_, i) => scores[i] === best));
  }

  // Easy: random. Medium: wins or blocks when it can, else random. Hard: perfect.
  function chooseMove(board, player, difficulty) {
    if (difficulty === 'hard') return bestMove(board, player);
    const moves = emptyCells(board);
    if (difficulty === 'medium') {
      for (const side of [player, opponent(player)]) {
        const cell = moves.find((move) => winningLine(play(board, move, side)));
        if (cell !== undefined) return cell;
      }
    }
    return pickRandom(moves);
  }

  return { opponent, emptyCells, winningLine, play, chooseMove };
})();

if (typeof module !== 'undefined') module.exports = TicTacToe;
