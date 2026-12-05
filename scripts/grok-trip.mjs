import { readFile } from 'node:fs/promises';
import { createInterface } from 'node:readline/promises';
import { pathToFileURL } from 'node:url';
import { checkedSnapshot, DESTINATIONS, findPlans } from '../docs/engine.mjs';
import { CLARIFICATIONS, extractTrip } from '../src/grok.mjs';

export async function runTripCli(itinerary, { apiKey, fetchImpl, confirm, print = console.log } = {}) {
  const text = itinerary.trim();
  if (!text) throw new Error('Usage: npm run grok -- "Two weeks in Japan, 20 GB total."');
  const snapshot = checkedSnapshot(JSON.parse(await readFile(new URL('../docs/catalog.json', import.meta.url), 'utf8')));
  const { model, trip, issue } = await extractTrip(text, { apiKey, fetchImpl });
  if (issue) {
    print(`${model}: ${CLARIFICATIONS[issue]} No recommendation was made.`);
    return;
  }

  const countries = trip.countries.map((c) => DESTINATIONS[c]).join(', ');
  print(`${model} extracted: ${countries} | ${trip.days} days | ${trip.minMb} MB total`);
  if (!confirm) {
    print('Not an interactive terminal. No recommendation was made.');
    return;
  }
  const answer = await confirm('Are all stops, days, and total data correct? [y/N] ');
  if (!/^y(?:es)?$/i.test(answer.trim())) {
    print('Trip not confirmed. No recommendation was made.');
    return;
  }

  const [choice] = findPlans(snapshot, trip);
  print(`Published GBP snapshot: ${snapshot.retrievedAt.slice(0, 10)}`);
  print(choice
    ? `${choice.name} | £${choice.price} GBP\n${choice.url}\nConfirm the current price and availability on RoamNope.`
    : 'No single fixed-data plan in this sample meets all the confirmed requirements.');
}

async function ask(question) {
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await prompt.question(question);
  } finally {
    prompt.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await runTripCli(process.argv.slice(2).join(' '), {
      apiKey: process.env.XAI_API_KEY,
      confirm: process.stdin.isTTY ? ask : undefined,
    });
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
