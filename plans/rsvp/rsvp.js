'use strict';
const el = id => document.getElementById(id);
const when = new Intl.DateTimeFormat('en-US', {
  timeZone:'America/Indiana/Indianapolis', weekday:'short', month:'short',
  day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit'
});
const date = t => when.format(t * 1000);
const linkPattern = /#v1\.([a-zA-Z0-9_-]{48,2400})/;
let encrypted = location.hash.match(linkPattern)?.[1];
try {
  const saved = sessionStorage.getItem('pending-invite');
  sessionStorage.removeItem('pending-invite');
  if (!location.hash && saved && /^[a-zA-Z0-9_-]{48,2400}$/.test(saved)) encrypted = saved;
} catch { /* The full email can still be pasted. */ }
if (location.hash) history.replaceState(null, '', location.pathname);
el('paste').hidden = !!encrypted;
el('found').hidden = !encrypted;
el('link').required = !encrypted;

function bytes(value) {
  return Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
}
function problem(message) {
  el('problem').textContent = message;
  el('problem').hidden = false;
}
el('link').oninput = () => {
  const code = el('link').value.match(/Invitation code:\s*([a-zA-Z0-9_-]{22})(?![a-zA-Z0-9_-])/i);
  if (code) el('code').value = code[1];
};
el('unlock').onsubmit = async event => {
  event.preventDefault();
  const payload = encrypted || el('link').value.match(linkPattern)?.[1];
  const code = el('code').value.trim();
  if (!payload || !/^[a-zA-Z0-9_-]{22}$/.test(code)) {
    return problem('Check the link and the 22-character code in your invitation email.');
  }
  try {
    const sealed = bytes(payload);
    const key = await crypto.subtle.importKey('raw', bytes(code), 'AES-GCM', false, ['decrypt']);
    const plain = await crypto.subtle.decrypt({name:'AES-GCM',iv:sealed.slice(0,12)}, key, sealed.slice(12));
    const invite = JSON.parse(new TextDecoder().decode(plain));
    const clean = (s,n) => typeof s === 'string' && s.length > 0 && s.length <= n && !/[\x00-\x1f\x7f]/.test(s);
    if (invite.card) return showCard(invite.card,clean);
    if (!clean(invite.title,80) || !clean(invite.format,40) || !/^[0-9a-f]{16}$/.test(invite.id)
      || typeof invite.id !== 'string' || typeof invite.confirmed !== 'boolean'
      || !Number.isInteger(invite.capacity) || invite.capacity < 1 || invite.capacity > 100
      || !Array.isArray(invite.dates) || invite.dates.length < 1 || invite.dates.length > 6
      || (invite.confirmed && invite.dates.length !== 1)
      || !invite.dates.every(t => Number.isInteger(t) && t > 0 && t < 4102444800)
      || new Set(invite.dates).size !== invite.dates.length) throw Error();
    invite.dates = invite.dates.filter(t => t * 1000 > Date.now());
    if (!invite.dates.length) return problem('These dates have passed. Ask your host for a new invitation.');
    show(invite);
  } catch {
    problem('We couldn’t open this invitation. Use the link and code from the same email.');
  }
};
function makeOption(t) {
  const group = document.createElement('fieldset');
  const heading = document.createElement('legend');
  heading.textContent = date(t);
  const choices = document.createElement('div');
  choices.className = 'answers';
  for (const answer of ['Yes','Maybe','No']) {
    const label = document.createElement('label');
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.required = true;
    radio.name = String(t);
    radio.value = answer;
    const text = document.createElement('span');
    text.textContent = answer;
    label.append(radio,text);
    choices.append(label);
  }
  group.append(heading,choices);
  return group;
}
function show(invite) {
  el('unlock').reset();
  el('unlock').hidden = true;
  el('details').hidden = false;
  el('title').textContent = invite.title;
  el('format').textContent = invite.format;
  el('prompt').textContent = invite.confirmed ? 'Can you make it?' : 'Which dates work?';
  el('intro').textContent = invite.confirmed
    ? 'The date is set. Let us know who can make it with one headcount for your household.'
    : 'Give each date a yes, maybe or no. We’ll follow up once we’ve picked a day.';
  el('options').replaceChildren(...invite.dates.map(makeOption));
  el('count').max = invite.capacity;
  el('calendar').hidden = !invite.confirmed;
  el('calendar').onclick = () => saveCalendar(invite);
  el('poll').onchange = () => {
    const fd = new FormData(el('poll'));
    const none = invite.dates.every(t => fd.get(String(t)) === 'No');
    el('party').hidden = none;
    el('count').disabled = none;
  };
  el('poll').onsubmit = event => {
    event.preventDefault();
    const fd = new FormData(el('poll'));
    const count = el('count').valueAsNumber;
    const lines = invite.dates.map(t => {
      const answer = fd.get(String(t));
      return date(t)+' ET — '+answer+(answer === 'No' ? '' : ' × '+count);
    });
    const summary = 'Bateman Social RSVP · '+invite.id+'\n'+invite.title+'\n\n'+lines.join('\n');
    el('note').textContent = summary;
    el('send').href = 'mailto:andy@sabateman.com?subject='+encodeURIComponent('RSVP · '+invite.title)+'&body='+encodeURIComponent(summary);
    el('poll').hidden = true;
    el('review').hidden = false;
    el('send').focus();
  };
  el('options').querySelector('input').focus({preventScroll:true});
  window.scrollTo(0,0);
}
el('edit').onclick = () => {
  el('review').hidden = true;
  el('poll').hidden = false;
  el('status').textContent = '';
  el('options').querySelector('input:checked').focus();
};
el('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(el('note').textContent);
    el('status').textContent = 'Copied. Paste your reply into an email and send it to Andy.';
  } catch {
    el('status').textContent = 'Select and copy your reply above.';
  }
};
el('close').onclick = () => location.replace(location.pathname);
function saveCalendar(invite) {
  const utc = ms => new Date(ms).toISOString().replace(/[:-]/g,'').replace('.000','');
  const contents = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Bateman Social//Plans//EN','BEGIN:VEVENT',
    'UID:'+invite.id+'@sabateman.com','DTSTAMP:'+utc(Date.now()),'DTSTART:'+utc(invite.dates[0]*1000),
    'SUMMARY:'+invite.title.replace(/[\\,;]/g,m=>'\\'+m),'END:VEVENT','END:VCALENDAR',''].join('\r\n');
  const file = document.createElement('a');
  file.href = URL.createObjectURL(new Blob([contents],{type:'text/calendar'}));
  file.download = 'bateman-social.ics';
  file.click();
  setTimeout(() => URL.revokeObjectURL(file.href),5000);
}

function showCard(card,clean) {
  const {course,team,holes,par,rows} = card;
  const valid = (xs,max) => Array.isArray(xs) && xs.length === holes.length &&
    xs.every(x => Number.isInteger(x) && x > 0 && x <= max);
  if (!clean(course,90) || typeof team !== 'boolean' || !Array.isArray(holes)
    || !holes.length || holes.length > 18 || !valid(holes,18) || new Set(holes).size !== holes.length
    || !valid(par,9) || !Array.isArray(rows) || !rows.length || rows.length > 12
    || !rows.every(row => valid(row,99))) throw Error();
  const sum = list => list.reduce((a,b)=>a+b,0);
  const name = i => (team?'Team ':'Player ')+(i+1);
  const cell = (tag,text,cls) => {
    const node = document.createElement(tag);
    node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const scores = el('scores');
  scores.replaceChildren();
  const best = Math.min(...rows.map(sum));
  rows.forEach((row,i) => {
    const result = document.createElement('div');
    result.className='row result';
    const total = sum(row), diff = total-sum(par);
    result.append(cell('strong',name(i)+(total===best?' ★':'')),cell('span',total+' strokes · '+(diff>0?'+'+diff:diff||'E')));
    scores.append(result);
  });
  for(let start=0;start<holes.length;start+=9) {
    const table = document.createElement('table');
    const section = document.createElement('div');
    section.className='scroll';
    section.tabIndex=0;
    section.append(table);
    table.append(cell('caption','Holes '+holes[start]+'–'+holes[Math.min(start+8,holes.length-1)]));
    for (const [i,xs] of [holes,par,...rows].entries()) {
      const line = document.createElement('tr');
      const block = xs.slice(start,start+9);
      line.append(cell('th',i===0?'Hole':i===1?'Par':name(i-2)));
      block.forEach((x,k)=>line.append(cell(i===0?'th':'td',x,i>1&&x<par[start+k]?'under':'')));
      line.append(cell('th',i===0?'Σ':sum(block)));
      table.append(line);
    }
    scores.append(section);
  }
  scores.append(cell('p','★ Low score. Circles mark holes under par.','fine'));
  el('unlock').reset();
  el('unlock').hidden=true;
  el('kicker').textContent='Nineteen · '+holes.length+' holes';
  el('title').textContent=course;
  el('intro').textContent='Par '+sum(par)+' · '+(team?'Team':'Individual')+' scorecard';
  el('card').hidden=false;
  el('done').onclick=()=>location.replace(location.pathname);
  window.scrollTo(0,0);
}
