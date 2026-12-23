import { animate, choices, drawing, el, hop, range, shake, shuffle, sound } from '../core.js';
import { number } from '../words.js';
import { skills, trip } from './quick-facts.js';

// A cart rolls along the rail, collecting one crystal at each stop.
function railway() {
  const cart = drawing(`<g stroke="#1d2b2a" stroke-width="4" stroke-linejoin="round">
    <path fill="#5fd3c6" d="M21 29 36 6 48 10 52 31M48 30 62 4 77 12 81 31"/>
    <path fill="#ff8a1f" d="M10 28H90L79 60H21Z"/><path fill="#ffc533" d="M6 24H94V33H6Z"/>
    <path d="M28 43H72" stroke="#fffaf0" stroke-linecap="round"/>
    <g fill="#8fd0dd"><circle cx="31" cy="63" r="9"/><circle cx="69" cy="63" r="9"/></g></g>`, '0 0 100 76', 'minecart');
  const gems = range(6).map(() => el('i'));
  const node = el('div.railway', {role: 'img'}, gems, cart);
  function move(n) {
    node.setAttribute('aria-label', `${n} of 6 solved`);
    node.style.setProperty('--stop', n);
    if (n) { gems[n - 1].classList.add('lit'); hop(gems[n - 1], 12); }
  }
  move(0);
  return {node, move};
}

const read = sum => sum.replaceAll('+', 'plus').replace('−', 'minus').replace('×', 'times').replace('?', 'what').replace('=', 'equals');
function options(q) {
  // Use plausible slips, including a whole group of five either way.
  const offsets = q.key === 'f' ? [-5, 5, -10, 10, 1] : [-1, 1, -2, 2, -10, 10];
  const other = shuffle(offsets.map(d => q.answer + d).filter(n => n >= 0 && n <= 99));
  return shuffle([q.answer, ...other.slice(0, q.step >= 2 ? 3 : 2)]);
}

// Show the detour as two jumps. In a missing-number puzzle the jumps
// themselves are the answer, so the destination is already known.
function trail(q, solved) {
  if (!q.hops) return el('span', {}, `${q.shortcut}${solved ? ' = ' + q.answer : ''}`);
  const [start, first, middle, last] = q.hops;
  const jump = n => el('small', {}, n < 0 ? '−' + -n : '+' + n,
    drawing('<path d="M3 15Q28 -8 53 15L52 6M53 15L44 15" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>', '0 0 56 18'));
  return el('div.hops', {}, el('b', {}, start), jump(first), el('b', {}, middle), jump(last),
    el('b', {}, solved || q.key === 'g' ? middle + last : '?'));
}

export const quick = {
  id: 'quick', title: 'Quick math', levels: ['Shortcuts', 'Puzzles', 'On a mission'],
  start(game) {
    const rail = railway(), table = el('div.table'), run = trip(game.level, game.math);
    game.root.replaceChildren(rail.node, table);
    const story = game.level === 3;
    function ask() {
      const q = run.next(), index = run.marks.length / 2;
      let helped = false, solved = false;
      const sum = el('p.quick-sum', {}, q.sum), work = el('div.quick-work');
      const hint = el('button.quiet', {'data-say': 'hint|help|show me|trick', onclick: explain}, 'Show the trick');
      const values = options(q), row = choices(values, answer);
      // A practiced player works out which operation the story needs.
      if (story && q.step >= 2) sum.textContent = ' ? ';
      const prompt = story ? q.story : q.sum.includes('?') ? 'Which number is hiding?' : index === 0 ? 'Fill the cart with six gems!' : 'What’s the answer?';
      const started = performance.now();
      table.replaceChildren(sum, row, work, hint);
      game.say(story ? prompt : `${index ? '' : prompt} ${read(q.sum)}?`, {show: prompt});
      // Spoken and typed numbers outside the offered choices count as a try too.
      game.want({words: range(100).filter(n => !values.includes(n)).map(number), on: () => explain()});

      function showWork() {
        const steps = trail(q, solved);
        work.replaceChildren(el('strong', {}, skills[q.key]), steps);
        const pieces = steps.children.length ? [...steps.children] : [steps];
        pieces.forEach((part, i) => animate(part, [{transform: 'translateY(12px)', opacity: 0}, {transform: 'none', opacity: 1}],
          {duration: 240, delay: i * 140, fill: 'backwards'}));
      }
      function explain() {
        if (solved || !game.live()) return;
        helped = true;
        sum.textContent = q.sum;
        showWork();
        game.say(q.hint, {show: story ? `${prompt} ${q.hint}` : q.hint});
        hint.textContent = 'Hear it again';
      }
      function answer(n, button) {
        if (solved || !game.live()) return;
        if (n !== q.answer) {
          sound('bump');
          shake(button);
          button.disabled = true;
          explain();
          return;
        }
        solved = true;
        game.want(null);
        const windowMs = 5000 + (story ? 5000 : 0) + (game.ears ? 4000 : 0);
        run.record(q.key, helped ? 'h' : performance.now() - started < windowMs ? 'q' : 's');
        rail.move(index + 1);
        sound('perk', {pitch: 1 + index * .08});
        sum.classList.add('solved');
        sum.textContent = q.sum.includes('?') ? q.sum.replace('?', n) : `${q.sum} = ${n}`;
        row.remove();
        showWork();
        game.say(`${q.hint} ${read(q.shortcut)} equals ${n}.${game.ears ? ' Say next.' : ''}`, {show: q.hops ? `${q.hint} ${q.shortcut} = ${n}` : q.hint});
        const next = el('button.go', {'data-say': 'next|go|ready|dig', onclick() {
          if (!game.live()) return;
          if (index < 5) ask();
          else game.win(run.marks);
        }}, index < 5 ? 'Next' : 'Dig up my rock');
        hint.replaceWith(next);
        next.focus({preventScroll: true});
      }
    }
    ask();
  }
};
