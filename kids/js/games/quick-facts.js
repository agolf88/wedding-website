// Quick math. Six questions per trip. Only skill/result pairs from finished trips travel between devices.
export const skills = {t: 'Make a ten', d: 'Near doubles', n: 'Round and fix', g: 'Count the gap', p: 'Find a pair', f: 'Fives'};
const practice = {
  t: 'Try 8 + 5. Move two to make 10 + 3.',
  d: 'Try 7 + 8. Double 7, then add one.',
  n: 'Try 16 + 9. Add ten, then take one back.',
  g: 'Ask how many coins it takes to get from 7 to 13.',
  p: 'Try 6 + 3 + 4. Which two make ten?',
  f: 'Ask how much five nickels are worth. Pair them into tens.'
};
const pools = ['tdn', 'gpf', 'tdngpf'];

export function combine(a = [], b = []) {
  const all = [...a];
  for (const r of b) if (!all.some(old => old.n === r.n && old.marks === r.marks)) all.push(r);
  return all.sort((x, y) => x.n - y.n || x.marks.localeCompare(y.marks)).slice(-10);
}

// A first try earns a step after two successes, or immediately if quick.
// A hint or miss eases that skill alone. There is no countdown.
export function progressOf(marks, skill) {
  let step = 1, steady = false, seen = 0, first = 0, quick = 0;
  for (let i = 0; i < marks.length; i += 2) {
    if (marks[i] !== skill) continue;
    seen++;
    const result = marks[i + 1];
    if (result !== 'h') first++;
    if (result === 'q') quick++;
    if (result === 'h') step = Math.max(0, step - 1);
    else if (result === 'q' || steady) step = Math.min(4, step + 1);
    steady = result === 's' && !steady;
  }
  return {step, seen, first, quick};
}

export function report(rounds = []) {
  if (!rounds.length) return 'Quick math is ready to try.';
  const marks = rounds.map(r => r.marks).join('');
  const rows = Object.keys(skills).map(key => ({key, ...progressOf(marks, key)})).filter(r => r.seen);
  const count = field => rows.reduce((n, r) => n + r[field], 0);
  const focus = rows.sort((a, b) => a.step - b.step || a.first / a.seen - b.first / b.seen)[0];
  const tip = focus.step === 4 ? 'Try making up a story problem together.' : practice[focus.key];
  return `Quick math · Last ${count('seen')} questions. ${count('first')} right without help, ${count('quick')} of those quick. ${skills[focus.key]} (${focus.first}/${focus.seen} without help). ${tip}`;
}

// Cover all the skills in the chosen game, starting with the one that needs work.
// Revisit a tricky one after a different question, with fresh numbers.
export function trip(level, rounds = []) {
  const history = rounds.map(r => r.marks).join('');
  const pool = [...pools[level - 1]];
  const todo = [...pool, ...(level === 3 ? [] : pool)];
  const seen = new Set();
  let marks = '', review = '';
  return {
    get marks() { return marks; },
    next() {
      const progress = k => progressOf(history + marks, k);
      const keys = [...new Set(todo)].filter(k => k !== marks.at(-2));
      const candidates = keys.length ? keys : todo;
      const key = candidates.includes(review) ? review : candidates.sort((a, b) =>
        progress(a).step - progress(b).step || progress(a).seen - progress(b).seen)[0];
      if (review === key) review = '';
      todo.splice(todo.indexOf(key), 1);
      const {step} = progress(key);
      let q;
      for (let i = 0; i < 20; i++) {
        q = problem(key, step);
        if (!seen.has(q.sum)) break;
      }
      seen.add(q.sum);
      return {...q, key, step};
    },
    record(key, result) {
      marks += key + result;
      if (result === 'h') review = key;
    }
  };
}

const roll = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
const pick = choices => choices[roll(0, choices.length - 1)];
const make = (sum, answer, hint, shortcut, story, hops) => ({sum, answer, hint, shortcut, story, hops});

export function problem(key, step) {
  const tens = [0, 0, 10, roll(2, 4) * 10, roll(5, 7) * 10][step];
  switch (key) {
    case 't': {
      const a = tens + roll(6, 9), need = tens + 10 - a;
      const b = step === 0 ? need : roll(need + 1, 9) + (step === 4 ? 10 : 0);
      return make(`${a} + ${b}`, a + b,
        step ? `Move ${need} from ${b} to ${a}. Now add what’s left.` : `How many more does ${a} need to make ten?`,
        `${a + need} + ${b - need}`,
        pick([`You dug up ${a} gems. I found ${b} more. How many in our cart?`, `You have ${a} points. A trick shot scores ${b} more. What’s your score?`]),
        step && [a, need, a + need, b - need]);
    }
    case 'd': {
      const a = [roll(2, 5), roll(5, 9), roll(11, 14), roll(15, 24), roll(25, 44)][step];
      const b = a + (step ? 1 : 0);
      return make(`${a} + ${b}`, a + b, step ? `Double ${a} to get ${2 * a}. Then add one more.` : `Picture two rows of ${a}. Count by twos.`,
        step ? `${2 * a} + 1` : `2 × ${a}`,
        pick([`The red team hit ${a} balls. Blue hit ${b}. How many balls in all?`, `I put ${a} stickers on one page and ${b} on the next. How many stickers?`]),
        step && [a, a, a * 2, 1]);
    }
    case 'n': {
      const b = step >= 3 ? 19 : 9, minus = step >= 2 && Math.random() < .5;
      const a = minus ? tens + roll(10, 18) : tens + roll(2, step ? 9 : 4);
      return minus
        ? make(`${a} − ${b}`, a - b, `Take away ${b + 1}. That’s one too many. Put one back!`, `${a - b - 1} + 1`,
          `You have ${a} tickets. A ride costs ${b}. How many are left?`, [a, -b - 1, a - b - 1, 1])
        : make(`${a} + ${b}`, a + b, `Add ${b + 1}. Now take away the extra one.`, `${a + b + 1} − 1`,
          `You had ${a} marbles. You won ${b} more. How many now?`, [a, b + 1, a + b + 1, -1]);
    }
    case 'g': {
      const start = tens + roll(5, 9), goal = tens + [10, roll(11, 15), roll(15, 20), roll(21, 28), roll(21, 29)][step];
      return make(step >= 2 && Math.random() < .5 ? `${goal} − ? = ${start}` : `${start} + ? = ${goal}`, goal - start,
        step ? `Hop from ${start} to ${tens + 10}. Then hop to ${goal}. Add the hops.` : `Start at ${start} and count up to ten.`,
        `${tens + 10 - start} + ${goal - tens - 10}`,
        pick([`You need ${goal} coins for a kite. You have ${start}. How many more?`, `A robot is on square ${start}. How many steps to square ${goal}?`]),
        step && [start, tens + 10 - start, tens + 10, goal - tens - 10]);
    }
    case 'p': {
      const a = tens + roll(2, 8), b = tens + 10 - a, extra = roll(2, step ? 9 : 4) + (step >= 3 ? 10 : 0);
      const parts = step && Math.random() < .5 ? [extra, a, b] : [a, extra, b];
      const story = step > 1 ? `Three bags hold ${parts[0]}, ${parts[1]} and ${parts[2]} gems. How many gems in all?`
        : `You took ${parts[0]}, ${parts[1]} and ${parts[2]} shots on three golf holes. What’s your total?`;
      return make(parts.join(' + '), a + b + extra, `Find ${a} and ${b}. Together they make ${a + b}. Now add ${extra}.`,
        `${a + b} + ${extra}`, story, [a, b, a + b, extra]);
    }
    case 'f': {
      const a = [roll(2, 4), roll(4, 7), roll(7, 10), roll(11, 14), roll(15, 19)][step], pairs = Math.floor(a / 2);
      return make(`${a} × 5`, 5 * a, `Two fives make ten. Count ${pairs} ${pairs === 1 ? 'pair' : 'pairs'} of fives.${a % 2 ? ' Add one more five.' : ''}`,
        `${pairs} × 10${a % 2 ? ' + 5' : ''}`,
        pick([`Each nickel is five cents. How many cents in ${a} nickels?`, `Each star has five points. How many points on ${a} stars?`]));
    }
  }
}
