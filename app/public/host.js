const $ = (sel) => document.querySelector(sel);
const TOKEN_KEY = 'waitlist.hostToken';
const SEATING_LABELS = { indoor: 'Indoor', outdoor: 'Outdoor', no_preference: 'No preference' };

const getToken = () => localStorage.getItem(TOKEN_KEY);

async function api(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}`, ...(options.headers || {}) },
  });
  if (res.status === 401) {
    localStorage.removeItem(TOKEN_KEY);
    showLogin();
    throw new Error('Session expired');
  }
  return res;
}

function showLogin() {
  $('#login-section').hidden = false;
  $('#dashboard').hidden = true;
}

async function showDashboard() {
  $('#login-section').hidden = true;
  $('#dashboard').hidden = false;
  const select = $('#restaurant');
  if (!select.options.length) {
    const restaurants = await (await fetch('/api/restaurants')).json();
    for (const r of restaurants) select.add(new Option(r.name, r.id));
  }
  await loadParties();
}

async function loadParties() {
  const res = await api(`/api/parties?restaurantId=${$('#restaurant').value}`);
  const parties = await res.json();
  const tbody = $('#parties tbody');
  tbody.innerHTML = '';
  $('#empty').hidden = parties.length > 0;

  for (const p of parties) {
    const name = `${p.firstName} ${p.lastName}`;
    const needs = [p.preferences.wheelchair && 'Wheelchair', p.preferences.highChair && 'High chair', p.preferences.notes]
      .filter(Boolean).join(', ') || 'None';
    const tr = document.createElement('tr');
    tr.dataset.testid = `party-${p.id}`;
    tr.innerHTML = `
      <td></td><th scope="row"></th><td></td><td></td><td></td><td></td>
      <td class="actions">
        <button type="button" class="seat"></button>
        <button type="button" class="cancel secondary"></button>
      </td>`;
    const cells = tr.children;
    cells[0].textContent = p.position;
    cells[1].textContent = name;
    cells[2].textContent = p.partySize;
    cells[3].textContent = SEATING_LABELS[p.preferences.seating];
    cells[4].textContent = needs;
    cells[5].textContent = `${p.estimatedWaitMinutes} min`;
    const seat = tr.querySelector('.seat');
    seat.textContent = 'Seat';
    seat.setAttribute('aria-label', `Seat ${name}`);
    seat.addEventListener('click', () => updateParty(p.id, { status: 'seated' }));
    const cancel = tr.querySelector('.cancel');
    cancel.textContent = 'Cancel';
    cancel.setAttribute('aria-label', `Cancel ${name}`);
    cancel.addEventListener('click', () => cancelParty(p.id));
    tbody.appendChild(tr);
  }
}

async function updateParty(id, changes) {
  await api(`/api/parties/${id}`, { method: 'PATCH', body: JSON.stringify(changes) });
  await loadParties();
}

async function cancelParty(id) {
  await api(`/api/parties/${id}`, { method: 'DELETE' });
  await loadParties();
}

$('#login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const res = await fetch('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: $('#username').value, password: $('#password').value }),
  });
  const body = await res.json();
  const error = $('#login-error');
  if (!res.ok || body.role !== 'host') {
    error.textContent = res.ok ? 'Only hosts can use the dashboard.' : body.error;
    error.hidden = false;
    return;
  }
  error.hidden = true;
  localStorage.setItem(TOKEN_KEY, body.token);
  await showDashboard();
});

$('#refresh').addEventListener('click', loadParties);
$('#restaurant').addEventListener('change', loadParties);
$('#logout').addEventListener('click', () => {
  localStorage.removeItem(TOKEN_KEY);
  showLogin();
});

if (getToken()) showDashboard().catch(showLogin);
else showLogin();
