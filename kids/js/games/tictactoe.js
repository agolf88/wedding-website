import { drawing, el, hop, pick, range, shake, sound } from '../core.js';
import { number } from '../words.js';
import { advice, best, forks, open, winLine, wins } from './strategy.js';

const MARK = {
  X: () => drawing('<path class="ink-x" pathLength="1" d="M24 24 76 76M76 24 24 76"/>', '0 0 100 100', 'mark'),
  O: () => drawing('<circle class="ink-o" pathLength="1" cx="50" cy="50" r="29"/>', '0 0 100 100', 'mark')
};
const TIPS = {
  win: 'You have two in a row. Finish it!', block: 'Watch out! Block their two in a row.',
  fork: 'This spot makes two ways to win at once. That’s called a fork.', middle: 'The middle touches the most lines.',
  corner: 'Corners are strong. Take one.', safe: 'This is a safe spot.'
};
const X = 'X', O = 'O', _ = '';
export const PUZZLES = [
  {board: [X, X, _, O, O, _, _, _, _], ask: 'You are X. Can you win right now?', right: b => wins(b, X), yes: 'Three in a row!'},
  {board: [X, _, _, O, O, _, _, _, X], ask: 'Uh oh. O is about to win. Can you block it?', right: b => wins(b, O), yes: 'Blocked! Nice save.'},
  {board: [X, O, _, O, X, _, _, _, _], ask: 'Lines can be slanted too. Where can X win?', right: b => wins(b, X), yes: 'You saw the slanted one!'},
  {board: [O, X, _, O, _, _, _, _, X], ask: 'Look up and down. Where should X block?', right: b => wins(b, O), yes: 'Great blocking.'},
  {board: Array(9).fill(_), ask: 'You go first. Which spots are strongest? Try a corner or the middle.', right: () => [0, 2, 4, 6, 8], yes: 'Strong start!'},
  {board: [X, O, _, _, X, _, _, _, O], ask: 'Here’s the big trick. Find a spot that makes two ways to win at once.', right: b => forks(b, X), yes: 'That’s a fork! They can only block one.'}
];

const PLACE = ['top left', 'top middle', 'top right', 'middle left', 'middle|center|the middle', 'middle right', 'bottom left', 'bottom middle', 'bottom right'];
function grid(onpick) {
  const cells = range(9).map(i => el('button.cell', {onclick: () => onpick(i)}));
  const node = el('div.ttt', {}, cells);
  return {node, cells, show(board, fresh = -1) {
    cells.forEach((c, i) => {
      if (c.dataset.mark !== board[i]) c.replaceChildren(...(board[i] ? [MARK[board[i]]()] : []));
      c.dataset.mark = board[i];
      c.classList.toggle('fresh', i === fresh);
      if (board[i]) ['data-say', 'data-badge'].forEach(a => c.removeAttribute(a));
      else { c.dataset.say = `${number(i + 1)}|${PLACE[i]}`; c.dataset.badge = i + 1; }
      c.setAttribute('aria-label', `Row ${Math.floor(i / 3) + 1}, column ${i % 3 + 1}, ${board[i] || 'empty'}`);
    });
  }};
}

export default {
  id: 'tictactoe', title: 'Tic-tac-toe', levels: ['Learn the moves', 'Play the mole', 'Play the clever mole'],
  async start(game) {
    if (game.level === 1) return lesson(game);
    return match(game);
  }
};

async function lesson(game) {
  const pips = el('div.pips', {'aria-hidden': 'true'}, PUZZLES.map(() => el('i')));
  const slot = el('div.table');
  game.root.replaceChildren(pips, slot);
  for (const [n, p] of PUZZLES.entries()) {
    const right = p.right(p.board);
    await new Promise(done => {
      let over = false;
      const g = grid(async i => {
        if (over || p.board[i]) return;
        if (!right.includes(i)) { sound('bump'); shake(g.cells[i]); game.say('Not that one. Look again!', {then: p.ask}); return; }
        over = true;
        const after = p.board.with(i, X);
        g.show(after, i);
        sound('landed');
        (winLine(after) || [i]).forEach(k => g.cells[k].classList.add('won'));
        pips.children[n].classList.add('on');
        game.say(p.yes);
        await game.wait(1700);
        done();
      });
      slot.replaceChildren(g.node);
      g.show(p.board);
      game.say(p.ask, {then: game.ears && !n && 'Say the number of the square.'});
    });
  }
  game.win();
}

async function match(game) {
  const clever = game.level === 3;
  let board, turn, kidFirst = true, over;
  const g = grid(i => { if (turn === X && !over && !board[i]) play(i, X); });
  const hint = el('button.quiet', {'data-say': 'hint|help|help me', onclick() {
    if (turn !== X || over) return;
    const a = advice(board, X);
    hop(g.cells[a.spot]);
    g.cells[a.spot].classList.add('glow');
    game.say(TIPS[a.why]);
  }}, 'Give me a hint');
  const again = el('button.go', {'data-say': 'play again|again|yes', hidden: true, onclick: () => begin()}, 'Play again');
  game.root.replaceChildren(el('div.table', {}, g.node), el('div.row', {}, hint, again));

  function begin() {
    board = Array(9).fill('');
    over = false;
    again.hidden = true;
    hint.hidden = false;
    g.cells.forEach(c => c.classList.remove('won', 'glow'));
    g.show(board);
    turn = kidFirst ? X : O;
    game.say(kidFirst ? (clever ? 'This mole never slips up. If you tie, you win a rock! You go first.' : 'You are X. You go first!') : 'My turn to go first.', {then: game.ears && kidFirst && 'Say the number of a square.'});
    if (!kidFirst) mole();
    kidFirst = !kidFirst;
  }
  async function mole() {
    await game.wait(900);
    const free = open(board);
    let spot = pick(best(board, O));
    if (!clever) {                          // sees its own wins, misses half the blocks
      const [win] = wins(board, O), [block] = wins(board, X);
      spot = win ?? (block !== undefined && Math.random() < .5 ? block : pick(free));
    }
    play(spot, O);
  }
  async function play(i, me) {
    board = board.with(i, me);
    g.cells.forEach(c => c.classList.remove('glow'));
    g.show(board, i);
    sound(me === X ? 'plop' : 'tick');
    const line = winLine(board);
    if (!line && open(board).length) {
      turn = me === X ? O : X;
      if (turn === O) mole();
      else if (wins(board, O).length) game.say('Careful. Look at my line!');
      return;
    }
    over = true;
    hint.hidden = true;
    line?.forEach((k, n) => { g.cells[k].classList.add('won'); setTimeout(() => hop(g.cells[k]), n * 120); });
    if (line ? me === X : clever) {
      game.say(line ? 'You did it! Three in a row!' : 'A tie! Nobody can beat a perfect player, so that’s as good as it gets.');
      await game.wait(1600);
      game.win();
    } else {
      game.say(line ? 'I got three this time. Want to try again?' : 'It’s a tie! Try again to win.');
      again.hidden = false;
      again.focus();
    }
  }
  begin();
}
