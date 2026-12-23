import { animate, el, range, sound } from '../core.js';
import { takeBest } from './strategy.js';
import { number } from '../words.js';

const SETUP = {1: {rocks: 7, most: 2}, 2: {rocks: 10, most: 2}, 3: {rocks: 15, most: 3}};
export default {
  id: 'lastrock', title: 'Last rock', levels: ['7 rocks', '10 rocks', '15 rocks'],
  start(game) {
    const {rocks, most} = SETUP[game.level];
    let left, mine, over;
    const pile = el('div.pile'), count = el('strong.count');
    const takes = range(most).map(i => el('button.choice', {'aria-label': `Take ${i + 1}`, 'data-say': `take ${number(i + 1)}|${number(i + 1)}`, onclick: () => { if (mine && !over) take(i + 1, true); }}, `Take ${i + 1}`));
    const hint = el('button.quiet', {'data-say': 'hint|help|help me', onclick() {
      if (!mine || over) return;
      const n = takeBest(left, most);
      game.say(n ? `Take ${n}. That leaves ${left - n}, and ${left - n} is a magic number.` : `Tricky! ${left} is a magic number, and it’s my magic now. Take 1 and hope I slip.`);
    }}, 'Give me a hint');
    const again = el('button.go', {'data-say': 'play again|again|yes', hidden: true, onclick: begin}, 'Play again');
    game.root.replaceChildren(el('div.table', {}, count, pile), el('div.choices', {}, takes), el('div.row', {}, hint, again));

    function begin() {
      left = rocks; mine = true; over = false; again.hidden = true; hint.hidden = false;
      pile.replaceChildren(...range(rocks).map(i => el('i.pebble', {'--i': i, 'data-c': i % 4})));
      count.textContent = left;
      ready();
      game.say(`Take 1${most === 3 ? ', 2 or 3' : ' or 2'} rocks. Then I go. Whoever takes the last rock wins!`);
    }
    const ready = () => takes.forEach((b, i) => { b.disabled = !mine || over || i + 1 > left; });
    async function take(n, kid) {
      mine = false;
      ready();
      for (const p of [...pile.querySelectorAll('.pebble:not(.gone)')].slice(-n)) {
        sound('tick', {pitch: kid ? 1.2 : .8});
        p.classList.add('gone');
        animate(p, [{transform: 'none', opacity: 1}, {transform: `translateY(${kid ? 160 : -160}px) rotate(90deg) scale(.6)`, opacity: 0}], {duration: 520});
        left--;
        count.textContent = left;
        await game.wait(230);
      }
      if (!left) {
        over = true; hint.hidden = true;
        if (kid) { game.say('You took the last rock. You win!'); await game.wait(1300); game.win(); }
        else { game.say(`I got the last rock! Here’s a secret: try to leave me ${most + 1} rocks.`); again.hidden = false; again.focus(); }
        return;
      }
      if (!kid) { mine = true; ready(); return; }
      await game.wait(900);
      const good = takeBest(left, most);
      // Level 1 slips up often, so the idea can be found by playing.
      const n2 = good && (game.level > 1 || Math.random() < .5) ? good : Math.min(left, 1 + Math.floor(Math.random() * most));
      game.say(`I take ${n2}.`);
      await game.wait(500);
      take(n2, false);
    }
    begin();
  }
};
