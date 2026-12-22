'use strict';
// Outing ideas -> a short email the adult reviews and sends. Nothing leaves the page.
const byId = id => document.getElementById(id);
const make = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) el.setAttribute(k, v === true ? '' : v);
  el.append(...kids.flat().filter(k => k != null && k !== false));
  return el;
};
const SVG = 'http://www.w3.org/2000/svg';
const TIMES = ['Weekday evenings', 'Weekend mornings', 'Weekend afternoons', 'Weekend evenings', 'School breaks'];
const picked = new Set();
let ideas = [], filter = 'All';

const sheet = byId('sheet'), form = byId('request'), review = byId('review'), note = byId('note');

function art(id) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 156 120');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG, 'use');
  use.setAttribute('href', 'badges.svg#' + id);
  svg.append(use);
  return svg;
}

function card([id, title, place, text, , , href, linkText]) {
  const on = picked.has(id);
  const pick = make('button', { type: 'button', 'aria-pressed': String(on), 'data-id': id },
    make('span', { class: 'mark', 'aria-hidden': 'true' }, on ? '✓' : '+'),
    make('span', { class: 'place' }, place.toUpperCase()),
    make('strong', {}, title),
    make('span', { class: 'description' }, text));
  pick.addEventListener('click', () => toggle(id));
  return make('article', { class: 'idea' },
    make('div', { class: 'art' }, art(id)), pick,
    href && make('a', { href, target: '_blank', rel: 'noopener noreferrer' }, linkText + ' ↗'));
}

function drawCards() {
  const shown = ideas.filter(i => filter === 'All' || i[5].includes(filter));
  byId('cards').replaceChildren(...shown.map(card));
}

function drawFilters() {
  const tags = ['All', ...new Set(ideas.flatMap(i => i[5]).filter(t => t !== 'Your idea'))];
  byId('filters').replaceChildren(...tags.map(t => {
    const b = make('button', { type: 'button', 'aria-pressed': String(t === filter) }, t);
    b.addEventListener('click', () => { filter = t; drawFilters(); drawCards(); });
    return b;
  }));
}

function titles() { return ideas.filter(i => picked.has(i[0])).map(i => i[1]); }

function toggle(id) {
  picked.has(id) ? picked.delete(id) : picked.add(id);
  const button = document.querySelector('.idea [data-id="' + id + '"]');
  const on = picked.has(id);
  if (button) {
    button.setAttribute('aria-pressed', String(on));
    button.querySelector('.mark').textContent = on ? '✓' : '+';
    button.focus();
  }
  update();
}

function update() {
  const n = picked.size, list = titles();
  byId('bar').hidden = !n;
  byId('picked').textContent = n === 1 ? '1 idea picked' : n + ' ideas picked';
  byId('recap').textContent = list.join(' · ');
  byId('count').textContent = n ? 'Tap a card again to remove it.' : 'Choose as many as you like.';
}

function drawSheet() {
  const chips = byId('chips'), list = ideas.filter(i => picked.has(i[0]));
  chips.replaceChildren(...list.map(i => {
    const b = make('button', { type: 'button', 'aria-label': 'Remove ' + i[1] }, i[1], make('span', { 'aria-hidden': 'true' }, '×'));
    b.addEventListener('click', () => {
      toggle(i[0]);
      if (!picked.size) sheet.close(); else drawSheet();
    });
    return b;
  }));
  const idea = picked.has('other');
  const field = form.elements.suggestion;
  field.required = idea;
  byId('optional').hidden = idea;
  byId('noteLabel').firstChild.textContent = idea ? 'What’s your idea? ' : 'Have a spot or another idea in mind? ';
}

function open() {
  review.hidden = true;
  form.hidden = false;
  byId('status').textContent = '';
  drawSheet();
  if (!sheet.open) {
    sheet.showModal();
    history.pushState({ sheet: true }, '');      // so a phone's Back closes the sheet, not the page
  }
  form.elements.adult.focus();
}

addEventListener('popstate', () => { if (sheet.open) sheet.close(); });
sheet.addEventListener('close', () => { if (history.state?.sheet) history.back(); });

byId('next').addEventListener('click', open);
byId('close').addEventListener('click', () => sheet.close());
sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });

form.addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(form);
  const times = data.getAll('time'), idea = (data.get('suggestion') || '').trim();
  const lines = ['Hi Andy, we’d love to join you for some plans.', '',
    'Adult: ' + data.get('adult').trim(), 'Interests: ' + titles().join(', ')];
  if (times.length) lines.push('Times: ' + times.join(', '));
  if (idea) lines.push('Idea: ' + idea);
  note.textContent = lines.join('\n');
  byId('mail').href = 'mailto:andy@sabateman.com?subject=' + encodeURIComponent('Bateman Social: ' + titles().length + ' ideas') +
    '&body=' + encodeURIComponent(note.textContent);
  form.hidden = true;
  review.hidden = false;
  byId('mail').focus();
});

byId('edit').addEventListener('click', () => {
  review.hidden = true;
  byId('status').textContent = '';
  form.hidden = false;
  form.elements.adult.focus();
});

// The phone's own share sheet: from the browser, or through the Android app when this page runs inside it.
const app = globalThis.Capacitor?.isNativePlatform?.();
const share = app ? text => globalThis.Capacitor.nativePromise('Share', 'share', { text, dialogTitle: 'Send to Andy' })
  : navigator.share && (text => navigator.share({ text }));
byId('share').hidden = !share;
byId('share').addEventListener('click', async () => {
  try {
    await share(note.textContent);
    byId('status').textContent = 'Handed to the app you picked. Check there that it was sent.';
  } catch (e) {
    byId('status').textContent = /cancel|abort/i.test(e.name + e.message) ? '' : 'Sharing didn’t work here. Copy the note instead.';
  }
});

byId('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(note.textContent);
    byId('status').textContent = 'Copied. Paste it into an email to Andy and send.';
  } catch {
    byId('status').textContent = 'Select the note above to copy it by hand.';
  }
});

byId('times').replaceChildren(...TIMES.map(t =>
  make('label', {}, make('input', { type: 'checkbox', name: 'time', value: t }), t)));

fetch('activities.json').then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).then(list => {
  ideas = list;
  drawFilters();
  drawCards();
  update();
}).catch(() => {
  byId('cards').replaceChildren(make('p', {}, 'The ideas didn’t load. Email andy@sabateman.com what you’d like to do and when you’re free.'));
});
