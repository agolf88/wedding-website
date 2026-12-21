'use strict';
const byId = id => document.getElementById(id);
const form = byId('request'), review = byId('review'), note = byId('note');
const first = form.querySelector('[name=group]');
form.addEventListener('change', () => first.setCustomValidity(''));
form.addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(form), groups = data.getAll('group');
  if (!groups.length) {
    first.setCustomValidity('Pick at least one activity.');
    first.reportValidity();
    return;
  }
  note.textContent = 'Hi Andy, please keep me in mind for upcoming plans.\n\nAdult: ' +
    data.get('adult').trim() + '\nInterests: ' + groups.join(', ');
  byId('mail').href = 'mailto:andy@sabateman.com?subject=Bateman%20Social%20request&body=' + encodeURIComponent(note.textContent);
  form.hidden = true;
  review.hidden = false;
  byId('mail').focus();
});
byId('edit').onclick = () => {
  review.hidden = true;
  byId('status').textContent = '';
  form.hidden = false;
  first.focus();
};
byId('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(note.textContent);
    byId('status').textContent = 'Copied. Paste into an email to Andy and send.';
  } catch {
    byId('status').textContent = 'Select the note above to copy it manually.';
  }
};
