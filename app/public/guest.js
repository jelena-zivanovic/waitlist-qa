const $ = (sel) => document.querySelector(sel);
let selectedRestaurant = null;

function showList(el, items) {
  el.innerHTML = '';
  for (const text of items) {
    const li = document.createElement('li');
    li.textContent = text;
    el.appendChild(li);
  }
  el.hidden = items.length === 0;
}

$('#search-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const zip = $('#zip').value.trim();
  const error = $('#search-error');
  const results = $('#results');
  results.innerHTML = '';
  error.hidden = true;

  if (!/^\d{5}$/.test(zip)) {
    error.textContent = 'Please enter a 5-digit zip code.';
    error.hidden = false;
    return;
  }

  const res = await fetch(`/api/restaurants?zip=${encodeURIComponent(zip)}`);
  const restaurants = await res.json();
  if (!restaurants.length) {
    error.textContent = `No restaurants found near ${zip}.`;
    error.hidden = false;
    return;
  }

  for (const r of restaurants) {
    const li = document.createElement('li');
    li.className = 'result';
    li.innerHTML = `
      <div>
        <h3></h3>
        <p class="muted"></p>
        <p class="wait"></p>
      </div>
      <button type="button"></button>`;
    li.querySelector('h3').textContent = r.name;
    li.querySelector('.muted').textContent = `${r.city} ${r.zip}`;
    li.querySelector('.wait').textContent = `Current wait: about ${r.estimatedWaitMinutes} minutes`;
    const button = li.querySelector('button');
    button.textContent = 'Join waitlist';
    button.setAttribute('aria-label', `Join waitlist at ${r.name}`);
    button.addEventListener('click', () => selectRestaurant(r));
    results.appendChild(li);
  }
});

function selectRestaurant(restaurant) {
  selectedRestaurant = restaurant;
  $('#selected-restaurant').textContent = `Joining the waitlist at ${restaurant.name}.`;
  $('#join-section').hidden = false;
  $('#confirmation').hidden = true;
  $('#firstName').focus();
}

$('#join-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  const button = $('#join-button');
  if (button.disabled) return; // prevents double submits
  button.disabled = true;

  const payload = {
    restaurantId: selectedRestaurant.id,
    firstName: form.firstName.value,
    lastName: form.lastName.value,
    email: form.email.value,
    phone: form.phone.value.replace(/\D/g, ''),
    partySize: Number(form.partySize.value),
    preferences: {
      seating: form.seating.value,
      wheelchair: form.wheelchair.checked,
      highChair: form.highChair.checked,
      notes: form.notes.value,
    },
  };

  try {
    const res = await fetch('/api/parties', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = await res.json();
    if (!res.ok) {
      showList($('#form-errors'), body.details || [body.error]);
      return;
    }
    showList($('#form-errors'), []);
    const banner = $('#confirmation');
    banner.textContent = `You're on the waitlist, ${body.firstName}! You are number ${body.position} in line. Estimated wait: ${body.estimatedWaitMinutes} minutes.`;
    banner.hidden = false;
    $('#join-section').hidden = true;
    form.reset();
  } finally {
    button.disabled = false;
  }
});
