// Flash frames, Math tricks and Rocket sums.
import { animate, between, burst, calm, choices, drawing, el, glide, hop, near, pick, range, rounds, shake, sound } from '../core.js';

const gem = color => el(`i.gem.${color}`);
const frame = () => el('div.frame', {}, range(10).map(() => el('span')));
const fill = (f, from, count, color) => range(count).map(i => { const g = gem(color); f.children[from + i].append(g); return g; });
const popIn = (list, step = 70) => list.forEach((g, i) => animate(g, [{transform: 'scale(0)'}, {transform: 'scale(1.2)', offset: .7}, {transform: 'none'}], {duration: 320, delay: i * step, fill: 'backwards'}));

/* ---- Flash frames: see how many without counting one by one ---- */
export const frames = {
  id: 'frames', title: 'Flash frames', levels: ['Up to 5', 'Up to 10', 'Make ten'],
  async start(game) {
    const {level} = game;
    let last = 0;
    await rounds(game, 5, ({table, check}) => {
      let n;
      do { n = level === 1 ? between(1, 5) : level === 2 ? between(4, 10) : between(1, 9); } while (n === last);
      last = n;
      const f = frame(), answer = level === 3 ? 10 - n : n;
      popIn(fill(f, 0, n, 'gold'), 0);
      const hide = async () => { f.classList.remove('hidden'); await game.wait(level === 1 ? 1800 : 1600); f.classList.add('hidden'); };
      const ask = level === 3 ? `Here are ${n}. How many more to make ten?` : 'Look fast! How many gems?';
      table.append(f, choices(near(answer, 3, level === 3 ? 0 : 1), (v, b) => {
        f.classList.remove('hidden');
        if (v === answer && level === 3) popIn(fill(f, n, answer, 'blue'));
        check(v === answer, b, level === 3 ? 'Count the empty boxes.' : 'Have another look.');
      }));
      if (level < 3) { table.append(el('div.row', {}, el('button.quiet', {'data-say': 'peek|peek again|look again', onclick: hide}, 'Peek again'))); hide(); }
      game.say(ask);
    });
    game.win();
  }
};

/* ---- Math tricks: a short moving picture, then three questions ---- */
const two = () => { const a = frame(), b = frame(); return {a, b, node: el('div.frames', {}, a, b)}; };
function fillTen(a, b) {
  const s = two(), need = 10 - a, first = fill(s.a, 0, a, 'gold'), second = fill(s.b, 0, b, 'blue');
  popIn([...first, ...second], 40);
  return {node: s.node, move() { second.slice(-need).forEach((g, i) => setTimeout(() => { glide(g, s.a.children[a + i]); sound('tick', {pitch: 1 + i * .1}); }, i * 260)); }};
}
const sum = (a, b) => ({text: `${a} + ${b}`, answer: a + b});
const TRICKS = {
  ten: {
    name: 'Make a ten',
    show(stage) {
      let s;
      return [
        ['Let’s add 8 and 5. Ten is easy to add to, so let’s make a ten!', () => stage.replaceChildren((s = fillTen(8, 5)).node)],
        ['8 needs 2 more to be ten. Take 2 from the 5.', () => s.move()],
        ['Now it’s 10 and 3. That’s 13!', () => stage.append(el('p.sum', {}, '8 + 5 = 13'))]];
    },
    ask() { const a = between(7, 9), b = between(11 - a, 6); return {...sum(a, b), hint: `Give ${10 - a} to the ${a} to make ten. Then add ${b - 10 + a}.`}; }
  },
  doubles: {
    name: 'Doubles',
    show(stage) {
      const rows = el('div.mirror');
      return [
        ['Here are 4 gems by a lake.', () => { stage.replaceChildren(rows); const r = el('div', {}, range(4).map(() => gem('gold'))); rows.append(r); popIn([...r.children]); }],
        ['Look in the water. There are 4 more! That’s a double.', () => { const r = el('div', {}, range(4).map(() => gem('blue'))); rows.append(r); popIn([...r.children]); }],
        ['Double 4 is 8. Doubles are worth knowing by heart.', () => stage.append(el('p.sum', {}, '4 + 4 = 8'))]];
    },
    ask() { const a = between(2, 9); return {...sum(a, a), hint: `Picture ${a} gems and ${a} more in the water.`}; }
  },
  nearly: {
    name: 'Nearly doubles',
    show(stage) {
      const rows = el('div.mirror');
      return [
        ['6 and 7 are neighbors. So it’s nearly a double!', () => { stage.replaceChildren(rows); [['gold', 6], ['blue', 7]].forEach(([c, n]) => { const r = el('div', {}, range(n).map(() => gem(c))); rows.append(r); popIn([...r.children], 40); }); }],
        ['You know double 6. That’s 12.', () => rows.querySelectorAll('div').forEach(d => [...d.children].slice(0, 6).forEach((g, i) => setTimeout(() => hop(g, 14), i * 60)))],
        ['Then add the 1 left over. 13!', () => { const g = rows.lastChild.lastChild; g.classList.add('glow'); hop(g, 40); stage.append(el('p.sum', {}, '6 + 7 = 13')); }]];
    },
    ask() { const a = between(3, 8); return {...sum(a, a + 1), hint: `Double ${a} is ${a * 2}. Then one more.`}; }
  },
  nine: {
    name: 'The sneaky nine',
    show(stage) {
      let s;
      return [
        ['9 really wants to be 10. Let’s add 9 and 6.', () => stage.replaceChildren((s = fillTen(9, 6)).node)],
        ['Sneak 1 from the 6 to the 9.', () => s.move()],
        ['10 and 5 is 15. With 9, add ten and take one away!', () => stage.append(el('p.sum', {}, '9 + 6 = 15'))]];
    },
    ask() { const b = between(3, 9); return {...sum(9, b), hint: `10 and ${b} is ${10 + b}. Now take 1 away.`}; }
  },
  up: {
    name: 'Count up to take away',
    show(stage) {
      const line = numberLine(8, 14);
      return [
        ['13 take away 9. They’re close together, so don’t count back. Count up!', () => stage.replaceChildren(line.node)],
        ['Start at 9 and hop to 13. Count the hops.', () => line.hops(9, 13)],
        ['4 hops! So 13 take away 9 is 4.', () => stage.append(el('p.sum', {}, '13 − 9 = 4'))]];
    },
    ask() { const b = between(6, 12), d = between(2, 4); return {text: `${b + d} − ${b}`, answer: d, hint: `Start at ${b}. How many hops to ${b + d}?`}; }
  },
  fingers: {
    name: 'Nines on your fingers',
    show(stage) {
      const h = hands();
      return [
        ['Here’s a magic one for big kids. What are 4 nines? Hold up ten fingers.', () => stage.replaceChildren(h.node)],
        ['Count to finger 4 and fold it down.', () => h.fold(4)],
        ['3 fingers before it, 6 after it. 36! That’s 4 nines.', () => stage.append(el('p.sum', {}, '4 × 9 = 36'))]];
    },
    ask() { const n = between(2, 9); return {text: `${n} × 9`, answer: n * 9, others: [n * 9 - 9, n * 9 + 9], hint: `Fold down finger ${n}. Count ${n - 1} before it and ${10 - n} after it.`}; }
  }
};
function numberLine(from, to) {
  const spots = range(to - from + 1).map(i => el('span', {}, String(from + i)));
  const bug = el('b.bug'), node = el('div.line', {}, spots);
  return {node, async hops(a, b) {
    spots[a - from].append(bug);
    for (let n = a + 1; n <= b; n++) {
      await new Promise(r => setTimeout(r, 260));
      const box = bug.getBoundingClientRect();
      spots[n - from].append(bug);
      const now = bug.getBoundingClientRect(), dx = box.x - now.x;
      sound('plop', {pitch: 1 + (n - a) * .12});
      await animate(bug, [{transform: `translate(${dx}px, 0)`}, {transform: `translate(${dx / 2}px, -46px)`, offset: .5}, {transform: 'none'}], {duration: 420, easing: 'ease-in-out'});
    }
  }};
}
function hands() {
  const fingers = range(10).map(i => el('i.finger', {'--h': [62, 88, 100, 92, 56, 56, 92, 100, 88, 62][i]}, el('em', {}, String(i + 1))));
  return {node: el('div.hands', {}, el('div', {}, fingers.slice(0, 5)), el('div', {}, fingers.slice(5))), fold(n) { fingers[n - 1].classList.add('down'); sound('crinkle'); }};
}
const PAIRS = {1: ['ten', 'doubles'], 2: ['nearly', 'nine'], 3: ['up', 'fingers']};
export const tricks = {
  id: 'tricks', title: 'Math tricks', levels: ['Tens and doubles', 'Nearly and nine', 'Hops and fingers'],
  async start(game) {
    for (const key of PAIRS[game.level]) {
      const t = TRICKS[key], stage = el('div.stage'), next = el('button.go', {'data-say': 'next|okay|yes|ready'}, 'Next');
      game.root.replaceChildren(el('h3.trick', {}, t.name), stage, el('div.row', {}, next));
      for (const [i, [words, act]] of t.show(stage).entries()) {
        next.disabled = true;
        act();
        game.say(words, {then: game.ears && !i && 'Say next when you’re ready.'});
        await game.wait(calm.matches ? 300 : 900);
        next.disabled = false;
        next.focus({preventScroll: true});
        await new Promise(r => { next.onclick = r; });
        sound('tick');
      }
      const seen = new Set();
      await rounds(game, 3, ({table, check}) => {
        let q;
        do { q = t.ask(); } while (seen.has(q.text));
        seen.add(q.text);
        const options = q.others ? [q.answer, ...q.others].sort((a, b) => a - b) : near(q.answer, 3, 0);
        table.append(el('p.sum.big', {}, q.text), choices(options, (v, b) => check(v === q.answer, b, q.hint)));
        game.say(q.text.replace('−', 'take away').replace('×', 'times').replace('+', 'plus'), {show: `Use the trick: ${t.name.toLowerCase()}.`});
      });
    }
    game.win();
  }
};

/* ---- Rocket sums: a minute of quick sums. A wrong answer costs nothing but time ---- */
const ROCKET = `<g class="flame"><path fill="#ffc533" d="M38 92 50 128 62 92Z"/><path fill="#ff6b3d" d="M43 92 50 114 57 92Z"/></g>
<path fill="#ff6b3d" d="M28 66 12 92 34 86ZM72 66 88 92 66 86Z"/><path fill="#fff" d="M50 4C70 22 74 52 68 90H32C26 52 30 22 50 4Z"/><path fill="#ff6b3d" d="M50 4C60 13 66 25 68 36H32C34 25 40 13 50 4Z"/><circle cx="50" cy="54" r="11" fill="#2f7f95" stroke="#1d2b2a" stroke-width="4"/>`;
export const sprint = {
  id: 'sprint', title: 'Rocket sums', levels: ['Sums to 10', 'Sums to 20', 'Add and take away'],
  start(game) {
    const {level} = game, GOAL = game.ears ? 5 : 8;         // saying an answer takes longer than tapping it
    const ship = drawing(ROCKET, '0 0 100 130', 'ship'), stars = el('div.stars', {}, range(26).map(() => el('i', {'--x': Math.random(), '--y': Math.random(), '--s': Math.random()})));
    const sky = el('div.space', {}, stars, ship), fuel = el('i'), scoreEl = el('strong.count', {}, '0');
    const table = el('div.table'), go = el('button.go', {'data-say': 'blast off|go|ready|fly again|again', onclick: run}, 'Blast off');
    game.root.replaceChildren(el('div.launch', {}, sky, el('div', {}, el('div.fuel', {'aria-hidden': 'true'}, fuel), scoreEl, table, el('div.row', {}, go))));
    game.say(`You have one minute of fuel. Get ${GOAL} sums right to dig up a rock. ${game.ears ? 'Say blast off!' : 'Ready?'}`);
    function question() {
      let a, b, text, answer;
      if (level === 3 && Math.random() < .5) { a = between(5, 18); b = between(1, Math.min(a, 9)); text = `${a} − ${b}`; answer = a - b; }
      else { const top = level === 1 ? 10 : 20; a = between(1, top === 10 ? 8 : 10); b = between(1, Math.min(10, top - a)); text = `${a} + ${b}`; answer = a + b; }
      return {text, answer};
    }
    function run() {
      let score = 0, left = 60, last = performance.now(), prev = '';
      go.hidden = true;
      sound('whisk');
      const ask = () => {
        let q;
        do { q = question(); } while (q.text === prev);
        prev = q.text;
        const row = choices(near(q.answer, 3, 0), (v, b) => {
          if (left <= 0) return;
          if (v !== q.answer) { sound('bump'); shake(b); b.disabled = true; return; }
          score++;
          scoreEl.textContent = score;
          hop(scoreEl);
          sound('perk', {pitch: 1 + score * .03});
          ship.style.setProperty('--up', Math.min(score / 20, 1));
          ask();
        });
        table.replaceChildren(el('p.sum.big', {}, q.text), row);
        row.firstChild.focus({preventScroll: true});
      };
      scoreEl.textContent = 0;
      sky.classList.add('fly');
      ask();
      const tick = now => {
        if (!game.live()) return;
        left -= Math.min((now - last) / 1000, .25);       // stops while the page is hidden
        last = now;
        fuel.style.transform = `scaleX(${Math.max(left / 60, 0)})`;
        if (left > 0) return void requestAnimationFrame(tick);
        sky.classList.remove('fly');
        const record = game.best(score);
        table.replaceChildren(el('p.sum', {}, `${score} right`), record ? el('p', {}, 'That’s your new best!') : null);
        if (score >= GOAL) { burst(); game.say(`${score} sums! What a flight.`); game.wait(1400).then(() => game.win()); }
        else { game.say(`You got ${score}. Get ${GOAL} to dig up the rock. The tricks help!`); go.textContent = 'Fly again'; go.hidden = false; ship.style.setProperty('--up', 0); }
      };
      requestAnimationFrame(tick);
    }
  }
};
