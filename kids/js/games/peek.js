// Hide and seek: watch where a friend hides, then find them. The last level mixes up the buckets.
import { animate, calm, drawing, el, hop, range, rounds, shuffle, sound } from '../core.js';
import { AVATARS, head } from '../avatars.js';
import { number } from '../words.js';

const LINE = 'stroke="#1d2b2a" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
const PLACES = {
  bush: `<path d="M10 96c-10-14 0-30 12-30 0-16 18-22 28-12 10-10 28-4 28 12 12 0 22 16 12 30Z" fill="#3fa34d" ${LINE}/><g fill="#e8432e"><circle cx="34" cy="76" r="4"/><circle cx="58" cy="68" r="4"/><circle cx="70" cy="84" r="4"/></g>`,
  rock: `<path d="m8 96 6-30 26-16 32 6 20 40Z" fill="#8d99a0" ${LINE}/><path d="m40 50 8 18-10 12" fill="none" ${LINE}/>`,
  box: `<path d="M12 54h76v42H12Z" fill="#d9a566" ${LINE}/><path d="M12 54h76M42 54v18h16V54" fill="#c08a4a" ${LINE}/>`,
  basket: `<path d="M10 58h80l-10 38H20Z" fill="#c98a24" ${LINE}/><path d="M16 70h68M20 83h60M36 58l4 38m24-38-4 38" fill="none" ${LINE}/>`,
  bucket: `<path d="M14 54h72l-9 42H23Z" fill="#2f7de0" ${LINE}/><path d="M12 54h76" fill="none" stroke="#1d2b2a" stroke-width="9" stroke-linecap="round"/>`
};
export default {
  id: 'peek', title: 'Hide and seek', levels: ['One friend', 'Two friends', 'Mixed up'],
  async start(game) {
    const {level} = game;
    await rounds(game, 4, async ({i, table, check}) => {
      const mixing = level === 3 && !calm.matches;
      const kinds = mixing ? range(3).map(() => 'bucket') : shuffle(['bush', 'rock', 'box', 'basket']).slice(0, level === 1 ? 3 : 4);
      const friends = shuffle(AVATARS).slice(0, level === 2 ? 2 : 1), homes = shuffle(range(kinds.length));
      let ready = false, misses = 0, looking = 0;
      const spots = kinds.map((kind, k) => {
        const friend = friends[homes.indexOf(k)];
        const b = el('button.hideout', {disabled: true, onclick: () => open(b)}, friend ? el('span.den', {}, el('span.friend', {}, head(friend))) : null, drawing(PLACES[kind], '0 44 100 56', 'cover'));
        b.friend = friend;
        b.kind = kind;
        return b;
      });
      const row = el('div.hideouts', {}, spots);
      const label = () => [...row.children].forEach((b, k) => {
        b.setAttribute('aria-label', mixing ? `Bucket ${k + 1}` : b.kind);
        b.dataset.say = mixing ? number(k + 1) : `${b.kind}|${number(k + 1)}`;
        b.dataset.badge = k + 1;
      });
      const question = () => `Where is the ${friends[looking]}?`;
      async function open(b) {
        if (!ready || b.classList.contains('up')) return;
        if (b.friend !== friends[looking]) {
          misses++;
          if (misses > 1) { const at = spots.find(s => s.friend === friends[looking]); at.classList.add('ear'); }
          check(false, b, b.friend ? `That’s where the ${b.friend} is. ${question()}` : `Nobody there! ${question()}`);
          return;
        }
        b.classList.add('up');
        b.classList.remove('ear');
        sound('perk', {pitch: 1.2});
        hop(b.firstChild, 12);
        if (++looking < friends.length) { misses = 0; game.say(`You found the ${b.friend}! ${question()}`); return; }
        ready = false;
        game.say(`You found the ${b.friend}!`);
        await game.wait(700);
        check(true);
      }
      label();
      table.append(row);
      game.say(level === 2 ? 'Watch where they hide!' : `Watch the ${friends[0]}!`);
      await game.wait(900);
      for (const friend of friends) {
        const b = spots.find(s => s.friend === friend);
        b.classList.add('up');
        sound('plop', {pitch: 1.3});
        await game.wait(1500);
        b.classList.remove('up');
        await game.wait(350);
      }
      if (mixing) for (const _ of range(i < 2 ? 2 : 3)) {
        const [x, y] = shuffle(range(3)).slice(0, 2).sort(), a = row.children[x], c = row.children[y], from = [a, c].map(n => n.getBoundingClientRect().x);
        const mark = document.createComment('');
        a.replaceWith(mark); c.replaceWith(a); mark.replaceWith(c);
        sound('toss');
        await Promise.all([a, c].map((n, k) => {
          const d = from[k] - n.getBoundingClientRect().x;
          return animate(n, [{transform: `translateX(${d}px)`}, {transform: `translate(${d / 2}px, ${k ? 34 : -34}px)`}, {transform: 'none'}], {duration: 950 - i * 80, easing: 'ease-in-out'});
        }));
        await game.wait(120);
      }
      label();
      spots.forEach(b => { b.disabled = false; });
      ready = true;
      game.say(question(), {then: game.ears && (mixing ? 'Say one, two or three.' : `Is it the ${kinds.slice(0, -1).join(', the ')} or the ${kinds.at(-1)}?`)});
    });
    game.say('You found everybody!');
    game.win();
  }
};
