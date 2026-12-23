import { animate, el, hop, range, sound } from '../core.js';
import { number } from '../words.js';
import { W, H, bestColumn, drop, fourLine } from './strategy.js';

export default {
  id: 'four', title: 'Four in a row', levels: ['Sleepy mole', 'Awake mole', 'Clever mole'],
  start(game) {
    let board, turn, over;
    const holes = range(W * H).map(() => el('i.hole'));
    const cols = range(W).map(c => el('button.col', {'aria-label': `Column ${c + 1}`, 'data-say': `${number(c + 1)}|column ${number(c + 1)}`, 'data-badge': c + 1, onclick: () => { if (turn && !over && drop(board, c) >= 0) play(c, 'K'); }},
      range(H).map(r => holes[(H - 1 - r) * W + c])));
    const hint = el('button.quiet', {'data-say': 'hint|help|help me', onclick() {
      if (!turn || over) return;
      const c = bestColumn(board, 'K', 'M', 7);
      hop(cols[c]);
      cols[c].classList.add('glow');
      game.say(`Try column ${c + 1}. Always look for my threes, and stay near the middle.`);
    }}, 'Give me a hint');
    const again = el('button.go', {'data-say': 'play again|again|yes', hidden: true, onclick: begin}, 'Play again');
    game.root.replaceChildren(el('div.table', {}, el('div.four', {}, cols)), el('div.row', {}, hint, again));
    function begin() {
      board = Array(W * H).fill('');
      holes.forEach(h => { h.className = 'hole'; h.replaceChildren(); });
      turn = true; over = false; again.hidden = true; hint.hidden = false;
      game.say('Drop a gem. Get four in a row: across, up, or slanted!', {then: game.ears && 'Say a number from one to seven.'});
    }
    async function play(c, who) {
      turn = false;
      cols.forEach(b => b.classList.remove('glow'));
      const i = drop(board, c), disc = el(`b.disc.${who === 'K' ? 'kid' : 'mole'}`);
      board[i] = who;
      holes[i].append(disc);
      const rows = H - Math.floor(i / W);
      await animate(disc, [{transform: `translateY(-${rows * 112}%)`, easing: 'cubic-bezier(.5, 0, 1, .6)'}, {transform: 'none', offset: .7}, {transform: 'translateY(-14%)', offset: .84}, {transform: 'none'}], {duration: 260 + rows * 55, easing: 'linear'});
      if (!game.live()) return;
      sound('landed', {volume: .6, pitch: who === 'K' ? 1.2 : .9});
      const line = fourLine(board);
      if (line || board.every(Boolean)) {
        over = true; hint.hidden = true;
        line?.forEach((k, n) => { holes[k].classList.add('won'); setTimeout(() => hop(holes[k]), n * 100); });
        if (line && who === 'K') { game.say('Four in a row! You win!'); await game.wait(1500); game.win(); }
        else { game.say(line ? 'I got four! Look how I did it, then try again.' : 'The board is full. It’s a tie!'); again.hidden = false; again.focus(); }
        return;
      }
      if (who === 'M') { turn = true; return; }
      await game.wait(650);
      const depth = {1: 1, 2: 2, 3: 4}[game.level];
      let col = bestColumn(board, 'M', 'K', depth, 12);
      if (game.level === 1 && Math.random() < .55) { const free = range(W).filter(k => drop(board, k) >= 0); col = free[Math.floor(Math.random() * free.length)]; }
      play(col, 'M');
    }
    begin();
  }
};
