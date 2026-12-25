// Mind reader: a real number trick. Each card holds the numbers that use its first number, so the first numbers add up to the secret.
import { animate, between, choices, drawing, el, hop, near, pick, range, rounds, sound } from '../core.js';

export const bitsOf = top => range(Math.log2(top + 1)).map(i => 2 ** i).reverse();
export const cardOf = (bit, top) => range(top + 1).filter(n => n & bit);
export const yesCards = (secret, top) => bitsOf(top).filter(bit => secret & bit);
const card = (bit, top) => el('div.magic-card', {'data-size': top}, cardOf(bit, top).map(n => el('span', {}, String(n))));
const HAT = '<path d="M26 20h48l-4 52H30Z" fill="#1d2b2a"/><path d="M28 56h44l-1 14H29Z" fill="#e8432e"/><path d="M8 72h84" stroke="#1d2b2a" stroke-width="12" stroke-linecap="round"/>';

export default {
  id: 'magic', title: 'Mind reader', levels: ['I read your mind', 'You read mine', 'Bigger magic'],
  async start(game) {
    const {level} = game, top = level === 3 ? 31 : 15;
    let last = 0;
    await rounds(game, level === 1 ? 3 : 4, ({i, table, check}) => (level === 1 && !i ? read(table, check) : guess(table, check, i)));
    game.say('You know the secret! Now read a grown-up’s mind.');
    await game.wait(2600);
    game.win();

    // Digby guesses the player's number.
    async function read(table, check) {
      const yes = await new Promise(done => {
        const found = [], bits = bitsOf(top);
        const ask = n => {
          if (n === bits.length) return done(found);
          let over = false;
          const answer = v => { if (over) return; over = true; if (v) found.push(bits[n]); sound(v ? 'perk' : 'tick'); ask(n + 1); };
          table.replaceChildren(card(bits[n], top), el('div.row', {}, el('button.go', {'data-say': 'yes', onclick: () => answer(true)}, 'Yes'), el('button.quiet', {'data-say': 'no|nope', onclick: () => answer(false)}, 'No')));
          animate(table.firstChild, [{transform: 'rotateY(90deg)'}, {transform: 'none'}], {duration: 360});
          game.say(n ? 'Is it on this card?' : 'Is your number on this card?');
        };
        table.replaceChildren(el('div.top-hat', {}, drawing(HAT)), el('button.go', {'data-say': 'ready|I’m ready|okay|go', onclick: () => ask(0)}, 'I’m ready'));
        game.say(`Think of a number from 1 to ${top}. Keep it secret!`);
      });
      const secret = yes.reduce((a, b) => a + b, 0);
      if (!secret) { game.say('It wasn’t on any card! Pick a number from 1 to 15, and let’s try again.'); await game.wait(4200); return read(table, check); }
      const number = el('p.sum.big', {}, '?');
      table.replaceChildren(number);
      game.say('I’m reading your mind…');
      for (const _ of range(9)) { number.textContent = between(1, top); sound('tick', {pitch: 1.5}); await game.wait(150); }
      number.textContent = secret;
      sound('paid');
      hop(number);
      game.say(`Your number is ${secret}!`);
      table.append(el('div.row', {}, el('button.go', {'data-say': 'yes|show me|how', onclick: reveal}, 'How did you do that?'), el('button.quiet', {'data-say': 'no|wrong', onclick: () => read(table, check)}, 'That’s not it')));
      function reveal() {
        table.replaceChildren(el('div.magic-hand', {}, yes.map(bit => { const c = card(bit, top); c.classList.add('told'); return c; })), el('p.sum', {}, yes.length > 1 ? `${yes.join(' + ')} = ${secret}` : `${secret}`),
          el('button.go', {'data-say': 'I got it|got it|next|okay', onclick: () => check(true)}, 'Got it'));
        game.say(yes.length > 1 ? `Look at the first number on each yes card. Add them up! ${yes.join(' plus ')} is ${secret}.` : `You said yes to one card. Its first number is ${secret}. With more cards, add the first numbers!`);
      }
    }

    // The player guesses Digby's number.
    function guess(table, check, i) {
      let secret;
      do secret = between(3, top); while (secret === last || yesCards(secret, top).length < 2 || i < 2 && yesCards(secret, top).length > 2);
      last = secret;
      const yes = yesCards(secret, top), hand = el('div.magic-hand', {}, yes.map(bit => card(bit, top)));
      const tell = () => { hand.querySelectorAll('.magic-card').forEach(c => c.classList.add('told')); return `Add the first number on each card: ${yes.join(' plus ')}.`; };
      const hint = el('button.quiet', {'data-say': 'hint|help|help me', onclick: () => { game.slip(); game.say(tell()); }}, 'Give me a hint');
      table.append(hand, choices(near(secret, 4, 1), (v, b) => {
        if (v === secret) { tell(); hint.replaceWith(el('p.sum', {}, `${yes.join(' + ')} = ${secret}`)); check(true, b); } else check(false, b, tell());
      }), hint);
      game.say(level === 1 ? `Your turn! My number is on ${yes.length === 2 ? 'both cards' : `all ${yes.length} cards`}. What is it?` : i ? 'What’s my number now?' : `I’m thinking of a number from 1 to ${top}. It’s on ${yes.length === 2 ? 'both of these cards' : `all ${yes.length} of these cards`}. Read my mind!`);
    }
  }
};
