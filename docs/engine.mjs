export const DESTINATIONS = Object.freeze({
  JP: 'Japan', KR: 'South Korea', SG: 'Singapore', MY: 'Malaysia', TH: 'Thailand',
});
export const MAX_DAYS = 365;
export const MAX_MB = 100_000;

const priceShape = /^\d{1,6}(?:\.\d{1,2})?$/;
const amountShape = /^\d{1,6}(?:\.\d{1,3})?$/;
const variantUrlShape = /^https:\/\/esim\.roamnope\.travel\/products\/[a-z0-9-]+_package\?variant=[1-9]\d*$/;

function scaledInteger(decimal, scale) {
  const [whole, fraction = ''] = decimal.split('.');
  return Number(whole) * 10 ** scale + Number(fraction.padEnd(scale, '0'));
}

function offerMb(plan) {
  // Convert for comparisons only. The displayed amount/unit stay verbatim.
  return plan.unit === 'GB' ? scaledInteger(plan.amount, 3) : Number(plan.amount);
}

function knownCountries(countries) {
  return Array.isArray(countries) && countries.length > 0 &&
    countries.length <= Object.keys(DESTINATIONS).length && new Set(countries).size === countries.length &&
    countries.every((c) => typeof c === 'string' && Object.hasOwn(DESTINATIONS, c));
}

function wholeBetween(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

export function checkedTrip(trip) {
  if (!trip || !knownCountries(trip.countries)) {
    throw new Error('Choose at least one supported destination, without duplicates.');
  }
  if (!wholeBetween(trip.days, 1, MAX_DAYS)) {
    throw new Error(`Enter a trip length from 1 to ${MAX_DAYS} whole days.`);
  }
  if (!wholeBetween(trip.minMb, 1, MAX_MB)) {
    throw new Error('Enter a total data allowance of 1 MB to 100 GB.');
  }
  return { countries: [...trip.countries], days: trip.days, minMb: trip.minMb };
}

export function gbToMb(value) {
  const decimal = Number.isFinite(value) ? String(value) : '';
  return amountShape.test(decimal) ? scaledInteger(decimal, 3) : NaN;
}

function validOffer(plan) {
  return plan && typeof plan.name === 'string' && plan.name.trim().length > 0 &&
    knownCountries(plan.countries) && plan.currency === 'GBP' &&
    typeof plan.price === 'string' && priceShape.test(plan.price) &&
    typeof plan.amount === 'string' && amountShape.test(plan.amount) &&
    (plan.unit === 'GB' || plan.unit === 'MB') &&
    wholeBetween(offerMb(plan), 1, MAX_MB) && wholeBetween(plan.days, 1, MAX_DAYS) &&
    typeof plan.url === 'string' && variantUrlShape.test(plan.url);
}

export function checkedSnapshot(snapshot) {
  const seen = new Set();
  if (snapshot?.version !== 1 || snapshot.currency !== 'GBP' ||
      typeof snapshot.retrievedAt !== 'string' || !Number.isFinite(Date.parse(snapshot.retrievedAt)) ||
      !Array.isArray(snapshot.plans) || !snapshot.plans.length ||
      !snapshot.plans.every((p) => {
        if (!validOffer(p) || seen.has(p.url)) return false;
        seen.add(p.url);
        return true;
      })) {
    throw new Error('Invalid published offer snapshot.');
  }
  return snapshot;
}

export function findPlans(snapshot, input) {
  const trip = checkedTrip(input);
  return snapshot.plans.filter((plan) =>
    plan.currency === 'GBP' && plan.days >= trip.days && offerMb(plan) >= trip.minMb &&
    trip.countries.every((country) => plan.countries.includes(country)) &&
    (trip.countries.length !== 1 || plan.countries.length === 1),
  ).sort((a, b) =>
    scaledInteger(a.price, 2) - scaledInteger(b.price, 2) ||
    offerMb(a) - offerMb(b) || a.days - b.days || (a.url < b.url ? -1 : a.url === b.url ? 0 : 1),
  );
}
