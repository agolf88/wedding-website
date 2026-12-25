// Rainbow bells: hear a short tune, then play it back.
import { animate, drawing, el, pick, range, rounds, sound } from '../core.js';

const BELLS = [['red', '#e8432e', 1], ['yellow', '#ffc533', 1.125], ['green', '#3fa34d', 1.25], ['blue', '#2f7de0', 1.5], ['purple', '#8a4fc7', 1.667]];
const bell = color => drawing(`<path d="M50 6v10" stroke="#1d2b2a" stroke-width="7" stroke-linecap="round"/><circle cx="50" cy="86" r="9" fill="#1d2b2a"/><path d="M50 14c22 0 28 18 29 38 1 14 5 20 11 26H10c6-6 10-12 11-26 1-20 7-38 29-38Z" fill="${color}" stroke="#1d2b2a" stroke-width="5" stroke-linejoin="round"/><path d="M36 32c-4 6-5 14-5 22" fill="none" stroke="#fffefb" stroke-width="5" stroke-linecap="round" opacity=".7"/>`);
const PLAN = {1: {bells: 3, notes: [1, 2, 2]}, 2: {bells: 4, notes: [2, 3, 3]}, 3: {bells: 5, notes: [3, 4, 4]}};
export default {
  id: 'bells', title: 'Rainbow bells', levels: ['Two notes', 'Three notes', 'Four notes'],
  async start(game) {
    const plan = PLAN[game.level], song = [];
    await rounds(game, 3, async ({i, table, check}) => {
      const tune = [];
      while (tune.length < plan.notes[i]) { const n = pick(range(plan.bells)); if (n !== tune.at(-1)) tune.push(n); }
      let at = 0, busy = true, misses = 0;
      const ring = n => {
        const b = bells[n];
        sound('bell', {pitch: BELLS[n][2]});
        b.classList.add('lit');
        clearTimeout(b.dim);
        b.dim = setTimeout(() => b.classList.remove('lit'), 380);
        animate(b.firstChild, [0, -16, 13, -8, 4, 0].map(a => ({transform: `rotate(${a}deg)`})), {duration: 620});
      };
      const bells = range(plan.bells).map(n => el('button.bell', {'aria-label': `${BELLS[n][0]} bell`, 'data-say': BELLS[n][0], 'data-many': true, async onclick() {
        if (busy) return;
        ring(n);
        if (n !== tune[at]) {
          busy = true;
          at = 0;
          misses++;
          await game.wait(500);
          check(false, table, 'Almost! Listen again.');
          await game.wait(1500);
          return teach();
        }
        if (++at < tune.length) return;
        busy = true;
        song.push(...tune);
        await game.wait(550);
        check(true);
      }}, bell(BELLS[n][1])));
      const again = el('button.quiet', {'data-say': 'listen again|play it again|again', onclick() { if (!busy) { busy = true; at = 0; teach(); } }}, 'Hear it again');
      async function teach() {
        for (const n of tune) { ring(n); await game.wait(misses > 1 ? 1000 : 720); }
        busy = false;
        game.say(misses > 1 ? `Your turn! ${tune.map(n => BELLS[n][0]).join(', ')}.` : 'Your turn!');
      }
      table.append(el('div.bells', {}, bells), again);
      game.say(i ? 'Here’s a new tune!' : 'Listen to my tune. Then you play it!');
      await game.wait(i ? 1500 : 2700);
      teach();
    });
    game.say('What a song!');
    for (const n of song) { sound('bell', {pitch: BELLS[n][2]}); await game.wait(260); }
    game.win();
  }
};
