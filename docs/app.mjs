import { checkedSnapshot, checkedTrip, DESTINATIONS, findPlans, gbToMb } from './engine.mjs';

const $ = (id) => document.getElementById(id);
const form = $('trip-form');
const result = $('result');
const fields = ['days', 'data'];
const examples = [
  { title: 'Japan · 14 days', countries: ['JP'], days: 14, data: '20' },
  { title: 'Japan + Korea', countries: ['JP', 'KR'], days: 10, data: '5' },
  { title: 'Japan + Thailand', countries: ['JP', 'TH'], days: 14, data: '20' },
];
let snapshot;

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

const countryInputs = Object.entries(DESTINATIONS).map(([code, name]) => {
  const label = node('label', '', 'choice');
  const checkbox = node('input');
  checkbox.type = 'checkbox';
  checkbox.name = 'destinations';
  checkbox.value = code;
  label.append(checkbox, node('span', name));
  $('countries').append(label);
  return checkbox;
});

function clearError() {
  $('form-error').hidden = true;
  $('form-error').textContent = '';
}

function fillTrip(example) {
  for (const field of fields) $(field).value = example[field];
  for (const input of countryInputs) input.checked = example.countries.includes(input.value);
  clearError();
}

function readTrip() {
  return checkedTrip({
    countries: countryInputs.filter((input) => input.checked).map((input) => input.value),
    days: $('days').valueAsNumber,
    minMb: gbToMb($('data').valueAsNumber),
  });
}

function planLink(text, url, className) {
  const link = node('a', text, className);
  link.href = url;
  return link;
}

function render(trip, focus = false) {
  const plans = findPlans(snapshot, trip);
  const [best, ...others] = plans;
  const names = trip.countries.map((code) => DESTINATIONS[code]).join(' + ');
  const summary = node('p', `${names} · ${trip.days} days · ${trip.minMb / 1000} GB minimum`, 'route');
  const content = [summary];
  if (!best) {
    content.push(node('h3', 'No single plan fits this trip.', 'plan-title'));
    content.push(node('p', 'None of the sampled plans meets all your stops, days and data. The live shop has a wider catalogue.', 'explain'));
    content.push(planLink('Browse RoamNope ↗', 'https://esim.roamnope.travel/', 'button secondary'));
  } else {
    const coverage = best.countries.map((code) => DESTINATIONS[code]).join(' + ');
    content.push(node('span', 'Lowest price in this sample', 'badge'));
    content.push(node('h3', `${best.amount} ${best.unit} · ${best.days} days`, 'plan-title'));
    content.push(node('p', `£${best.price} ${best.currency}`, 'price'));
    content.push(node('p', `Covers ${coverage}. It meets your trip length and total data requirements.`, 'explain'));
    content.push(planLink('View this plan at RoamNope ↗', best.url, 'button secondary'));
    if (others.length) {
      const details = node('details', '', 'alternatives');
      details.append(node('summary', others.length === 1 ? '1 other qualifying offer' : `${others.length} other qualifying offers`));
      const list = node('ul');
      for (const offer of others) {
        const row = node('li');
        row.append(planLink(`${offer.amount} ${offer.unit} · ${offer.days} days · £${offer.price} ${offer.currency}`, offer.url));
        list.append(row);
      }
      details.append(list);
      content.push(details);
    }
  }
  result.replaceChildren(...content);
  if (focus && matchMedia('(max-width: 820px)').matches) {
    $('result-panel').scrollIntoView({ block: 'nearest' });
  }
}

const exampleButtons = examples.map((example) => {
  const button = node('button', example.title, 'example');
  button.type = 'button';
  button.disabled = true;
  button.addEventListener('click', () => {
    fillTrip(example);
    render(readTrip(), true);
  });
  $('examples').append(button);
  return button;
});

form.addEventListener('input', () => {
  clearError();
  if (snapshot && result.firstElementChild?.classList.contains('route')) {
    result.replaceChildren(node('p', 'Trip updated. Select “Find a plan” to check the new requirements.', 'explain'));
  }
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!snapshot) return;
  try {
    clearError();
    render(readTrip(), true);
  } catch (error) {
    $('form-error').textContent = error.message;
    $('form-error').hidden = false;
    if (!countryInputs.some((input) => input.checked)) countryInputs[0].focus();
  }
});

try {
  const res = await fetch(new URL('./catalog.json', import.meta.url));
  if (!res.ok) throw new Error('Catalog unavailable');
  snapshot = checkedSnapshot(await res.json());
  const date = $('snapshot-date');
  date.dateTime = snapshot.retrievedAt;
  date.textContent = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' })
    .format(new Date(snapshot.retrievedAt));
  fillTrip(examples[0]);
  render(readTrip());
  $('find').disabled = false;
  for (const button of exampleButtons) button.disabled = false;
} catch {
  result.replaceChildren(node('p', 'The published plan sample could not be loaded.', 'explain'),
    planLink('Browse RoamNope ↗', 'https://esim.roamnope.travel/', 'button secondary'));
}
