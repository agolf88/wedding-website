// The thinking behind the three strategy games. No drawing here, so it can be tested on its own.

/* Tic-tac-toe. A board is nine squares holding 'X', 'O' or ''. */
export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export const other = me => (me === 'X' ? 'O' : 'X');
export const open = board => board.flatMap((v, i) => (v ? [] : [i]));
export const winLine = board => LINES.find(([a, b, c]) => board[a] && board[a] === board[b] && board[a] === board[c]);
const put = (board, i, me) => board.with(i, me);
export const wins = (board, me) => open(board).filter(i => winLine(put(board, i, me)));
export const forks = (board, me) => open(board).filter(i => wins(put(board, i, me), me).length > 1);

// 1 if `me`, about to move, can force a win, 0 for a tie, -1 for a loss.
const memo = new Map();
export function value(board, me) {
  if (winLine(board)) return -1;
  const spots = open(board);
  if (!spots.length) return 0;
  const key = board.map(v => v || '.').join('') + me;
  if (!memo.has(key)) memo.set(key, Math.max(...spots.map(i => -value(put(board, i, me), other(me)))));
  return memo.get(key);
}
export function best(board, me) {
  const scored = open(board).map(i => [-value(put(board, i, me), other(me)), i]);
  const top = Math.max(...scored.map(s => s[0]));
  return scored.filter(s => s[0] === top).map(s => s[1]);
}
// The move a good player would make, and the reason, in the order a child should check them.
export function advice(board, me) {
  const you = other(me), good = best(board, me);
  const [win] = wins(board, me);
  if (win !== undefined) return {spot: win, why: 'win'};
  const [block] = wins(board, you);
  if (block !== undefined) return {spot: block, why: 'block'};
  const fork = forks(board, me).find(i => good.includes(i));
  if (fork !== undefined) return {spot: fork, why: 'fork'};
  if (good.includes(4)) return {spot: 4, why: 'middle'};
  const corner = [0, 2, 6, 8].find(i => good.includes(i));
  if (corner !== undefined) return {spot: corner, why: 'corner'};
  return {spot: good[0], why: 'safe'};
}

/* Last rock. Take 1 to `most` rocks. Whoever takes the last one wins, so leave a multiple of most + 1. */
export const takeBest = (rocks, most) => rocks % (most + 1);

/* Four in a row: 7 columns of 6, kept as a list of 42 with the bottom row first. */
export const W = 7, H = 6;
export const drop = (board, col) => { for (let r = 0; r < H; r++) if (!board[r * W + col]) return r * W + col; return -1; };
const FOURS = [];
for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]])
  if (r + 3 * dr < H && c + 3 * dc < W && c + 3 * dc >= 0) FOURS.push([0, 1, 2, 3].map(k => (r + k * dr) * W + c + k * dc));
export const fourLine = board => FOURS.find(f => board[f[0]] && f.every(i => board[i] === board[f[0]]));
const MIDDLE_FIRST = [3, 2, 4, 1, 5, 0, 6];
const score = (board, me) => FOURS.reduce((sum, f) => {
  let mine = 0, yours = 0;
  for (const i of f) if (board[i] === me) mine++; else if (board[i]) yours++;
  return sum + (yours ? (mine ? 0 : -(yours ** 3)) : mine ** 3);
}, 0);
function search(board, me, you, depth, low, high) {
  if (fourLine(board)) return -10000 - depth;
  if (!depth) return score(board, me);
  let top = -Infinity;
  for (const c of MIDDLE_FIRST) {
    const i = drop(board, c);
    if (i < 0) continue;
    board[i] = me;
    const v = -search(board, you, me, depth - 1, -high, -low);
    board[i] = '';
    if (v > top) top = v;
    if (v > low) low = v;
    if (low >= high) break;
  }
  return top === -Infinity ? 0 : top;
}
// `loose` lets the mole pick among moves that are nearly as good, so no two games are the same.
export function bestColumn(board, me, you, depth, loose = 0) {
  let top = -Infinity, col = -1;
  for (const c of MIDDLE_FIRST) {
    const i = drop(board, c);
    if (i < 0) continue;
    board[i] = me;
    const v = -search(board, you, me, depth - 1, -Infinity, loose ? Infinity : -top) + Math.random() * loose;
    board[i] = '';
    if (v > top) { top = v; col = c; }
  }
  return col;
}
