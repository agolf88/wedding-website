// Rock shop: pay with real coin values, then with the fewest coins, then work the till and give change.
import { animate, between, el, hop, pick, rounds, shuffle, sound } from '../core.js';
import { AVATARS, head } from '../avatars.js';
import { ALL, rockPicture } from '../rocks.js';

export const COINS = [25, 10, 5, 1];
const NAME = {25: 'quarter', 10: 'dime', 5: 'nickel', 1: 'penny'};
export const fewest = cents => { const out = []; for (const c of COINS) while (cents >= c) { out.push(c); cents -= c; } return out; };
const total = list => list.reduce((a, b) => a + b, 0);
// Counting up from the price, the way shopkeepers do it.
export function countUp(price, paid) { const out = []; for (const step of [5, 10, 25, 50, 100]) { const next = Math.min(paid, Math.ceil(price / step) * step); if (next > price) { out.push([next - price, next]); price = next; } } return out; }
const coin = (c, props = {}) => el('button.coin', {'data-coin': c, 'aria-label': NAME[c], ...props}, `${c}¢`);
const words = list => COINS.map(c => [list.filter(v => v === c).length, NAME[c]]).filter(([n]) => n).map(([n, name]) => `${n} ${n === 1 ? name : name === 'penny' ? 'pennies' : name + 's'}`).join(' and ');

export default {
  id: 'shop', title: 'Rock shop', levels: ['Pay for it', 'Fewest coins', 'Give change'],
  async start(game) {
    const {level} = game, goods = shuffle(ALL), guests = shuffle(AVATARS);
    await rounds(game, level === 1 ? 4 : 3, ({i, table, check}) => {
      const paid = level === 3 ? [25, 50, 100][i] : 0;
      const price = level === 1 ? [between(3, 9), between(10, 14), between(15, 24), between(26, 40)][i] : level === 2 ? [pick([11, 15, 20]), pick([30, 35, 36]), pick([41, 60, 66])][i]
        : [pick([20, 15, 19]), pick([45, 40, 35, 39]), pick([75, 90, 65, 85])][i];
      const goal = level === 3 ? paid - price : price, best = fewest(goal);
      let given = [], busy = false;
      const till = el('div.till'), count = el('p.sum'), rock = goods[i];
      const show = () => {
        till.replaceChildren(...given.map((c, k) => coin(c, {'aria-label': `Take back a ${NAME[c]}`, 'data-say': k === given.length - 1 ? 'oops|undo|take it back' : null, onclick() { if (busy) return; given.splice(k, 1); sound('tick'); show(); }})));
        count.textContent = given.length ? `${total(given)}¢` : level === 3 ? 'Change: 0¢' : '0¢';
      };
      const hint = el('button.quiet', {'data-say': 'hint|help|help me', onclick() {
        if (busy) return;
        game.slip();
        const left = goal - total(given);
        if (left < 0) game.say('That’s too much. Tap a coin to take it back.');
        else if (level === 3 && !given.length) game.say(`Count up! Start at ${price}. ${countUp(price, paid).map(([d, to]) => `Add ${d} to get to ${to}.`).join(' ')}`);
        else game.say(`You need ${left} more. Try a ${NAME[fewest(left)[0]]}.`);
      }}, 'Give me a hint');
      async function add(c) {
        if (busy) return;
        if (given.length === 12) { game.say('That’s a lot of coins! Tap some to take them back.'); return; }
        given.push(c);
        sound('coin', {pitch: {25: .8, 10: 1.25, 5: 1, 1: 1.1}[c]});
        show();
        animate(till.lastChild, [{transform: 'translateY(40px) scale(.6)', opacity: 0}, {transform: 'none', opacity: 1}], {duration: 260});
        const now = total(given);
        if (now < goal) return;
        if (now > goal) { game.slip(); game.say(`${now} is ${now - goal} too much. Tap a coin to take it back.`); return; }
        if (level === 2 && given.length > best.length) { game.slip(); game.say(`Yes, that’s ${goal}! Now try it with only ${best.length} coins. Take some back and trade up.`); return; }
        busy = true;
        sound('paid');
        hop(guest);
        game.say(level === 3 ? `${price} and ${goal} makes ${paid}. Perfect change!` : level === 2 ? `${words(given)}. Nobody can do it with fewer!` : `${goal} cents. Sold!`);
        await game.wait(2300);
        check(true);
      }
      const guest = el('div.guest', {}, level === 3 ? head(guests[i]) : rockPicture(rock, 150));
      const tag = el('p.price', {}, level === 3 ? `Costs ${price}¢` : `${price}¢`);
      table.append(el('div.counter', {}, guest, el('div.ticket', {}, tag, level === 3 ? el('p.price.paid', {}, paid === 100 ? 'Paid $1' : `Paid ${paid}¢`) : null)), till, count,
        el('div.purse', {}, COINS.map(c => coin(c, {'data-say': NAME[c], 'data-many': true, onclick: () => add(c)}))), hint);
      show();
      game.say(level === 3 ? `The ${rock.name.toLowerCase()} costs ${price} cents. I gave you ${paid === 100 ? 'a dollar. That’s 100 cents' : `${paid} cents`}. How much do I get back?`
        : level === 2 ? `The ${rock.name.toLowerCase()} costs ${price} cents. Use as few coins as you can!` : i ? `This one costs ${price} cents.` : `You’re buying ${rock.name.toLowerCase()} for ${price} cents. Tap coins to pay!`);
    });
    game.win();
  }
};
