import { readFile } from 'node:fs/promises';
import { createInterface } from 'node:readline/promises';
import { checkedSnapshot, DESTINATIONS, findPlans } from '../docs/engine.mjs';
import { CLARIFICATIONS, extractTrip } from '../src/grok.mjs';

try {
  const text = process.argv.slice(2).join(' ').trim();
  if (!text) throw new Error('Usage: npm run grok -- "Two weeks in Japan, 20 GB total."');
  const apiKey = process.env.XAI_API_KEY;
  const snapshot = checkedSnapshot(JSON.parse(await readFile(new URL('../docs/catalog.json', import.meta.url), 'utf8')));
  const { model, trip, issue } = await extractTrip(text, { apiKey });
  if (issue) {
    console.log(`${model}: ${CLARIFICATIONS[issue]} No recommendation was made.`);
  } else {
    const countries = trip.countries.map((c) => DESTINATIONS[c]).join(', ');
    console.log(`${model} extracted: ${countries} | ${trip.days} days | ${trip.minMb} MB total`);
    if (!process.stdin.isTTY) {
      console.log('Not an interactive terminal. No recommendation was made.');
    } else {
      const prompt = createInterface({ input: process.stdin, output: process.stdout });
      let answer;
      try {
        answer = await prompt.question('Are all stops, days, and total data correct? [y/N] ');
      } finally {
        prompt.close();
      }
      if (!/^y(?:es)?$/i.test(answer.trim())) {
        console.log('Trip not confirmed. No recommendation was made.');
      } else {
        const [choice] = findPlans(snapshot, trip);
        console.log(`Published GBP snapshot: ${snapshot.retrievedAt.slice(0, 10)}`);
        console.log(choice
          ? `${choice.name} | £${choice.price} GBP\n${choice.url}\nConfirm the current price and availability on RoamNope.`
          : 'No single fixed-data plan in this sample meets all the confirmed requirements.');
      }
    }
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
