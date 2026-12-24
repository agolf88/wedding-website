'use strict';
const byId = id => document.getElementById(id);
let people = [], busy = false;

async function call(endpoint, body) {
  const options = {cache:'no-store',redirect:'manual'};
  if (body) Object.assign(options, {method:'POST',headers:{'X-Member':'1','Content-Type':'application/json'},body:JSON.stringify(body)});
  const r = await fetch('/members/api/' + endpoint, options);
  if (r.type === 'opaqueredirect') throw new Error('Sign-in expired. Reload to sign in again.');
  if (r.status === 404) throw new Error('This connection is still reaching the old website. Try again later or switch networks.');
  if (r.status === 400) throw new Error('Check the address. Use a personal Google account other than the site owner.');
  if (!r.ok) throw new Error('Access is unavailable. Try again later with a personal Google account.');
  return r.json();
}

async function decide(email, action) {
  if (busy) return;
  busy = true;
  byId('result').textContent = 'Saving…';
  try {
    const {person} = await call('people', {email, action});
    people = people.filter(p => p.email !== email);
    if (person) people.unshift(person);
    byId('result').textContent = 'Saved changes for ' + email + '.';
    draw();
    return true;
  } catch (e) { byId('result').textContent = e.message; }
  finally { busy = false; }
}
function draw() {
  const container = byId('people');
  container.replaceChildren();
  for (const [state,title,actions] of [
    ['ask','Waiting for approval',[['Approve','yes'],['Decline','no']]],
    ['yes','Approved',[['Revoke','no']]],
    ['no','Declined',[['Approve','yes'],['Forget','clear']]]
  ]) {
    const rows = people.filter(p=>p.state===state);
    if (!rows.length && state==='no') continue;
    const heading=document.createElement('h3'), list=document.createElement('ul');
    heading.textContent=title;
    container.append(heading,list);
    if (!rows.length) list.textContent=state==='ask' ? 'No requests waiting.' : 'Only the site owners.';
    for (const person of rows) {
      const line=document.createElement('li'), who=document.createElement('span');
      who.textContent=person.email;
      line.append(who);
      for (const [label,action] of actions) {
        const button=document.createElement('button');
        button.textContent=label;
        button.setAttribute('aria-label',label+' '+person.email);
        button.className='pill '+(action==='yes'?'primary':'dark');
        button.onclick=()=>decide(person.email,action);
        line.append(button);
      }
      list.append(line);
    }
  }
}
byId('add').onsubmit=async event=>{
  event.preventDefault();
  if (await decide(byId('email').value.trim().toLowerCase(),'yes')) byId('add').reset();
};
async function check(body) {
  const request=byId('request');
  request.disabled=true;
  try {
    const {owner,state,email,access} = await call('join',body);
    byId('account').textContent='Signed in as '+email;
    request.hidden=!!state;
    byId('message').textContent={
      '':'Request access to Andy’s private page. Your Google email will be shared with the site owners. Unanswered requests expire after 30 days.',
      ask:'Your request is waiting for approval. Check back here later.',
      no:'This account hasn’t been approved. Contact Andy if you think that’s a mistake.',
      yes:'You’re in. You’ll also find the link on the homepage while signed in.'
    }[state];
    if (access) {
      const link=byId('enter');
      link.href=access.href;
      link.textContent='Open '+access.title+' ↗';
      link.hidden=false;
    }
    if (owner) {
      byId('manage').hidden=false;
      try { people=(await call('people')).people; draw(); }
      catch (e) { byId('result').textContent=e.message; }
    }
  } catch (e) { byId('message').textContent=e.message; }
  finally {request.disabled=false;}
}
byId('request').onclick=()=>check({request:true});
check();
