#!/usr/bin/env node
import { rename, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { checkedSnapshot, DESTINATIONS } from '../docs/engine.mjs';

const BASE = 'https://esim.roamnope.travel/products/';
// Explicitly named coverage only. Do not infer regional coverage from a tag or count.
const FAMILIES = [
  ['jp', ['JP']], ['kr', ['KR']], ['sg', ['SG']], ['my', ['MY']], ['th', ['TH']],
  ['jpkr-2', ['JP', 'KR']], ['sgmyth-3', ['SG', 'MY', 'TH']],
];
const IN_STOCK = 'https://schema.org/InStock';
const OUT_OF_STOCK = 'https://schema.org/OutOfStock';

function parseOffers(html, page, countries) {
  const exactLabel = countries.map((c) => DESTINATIONS[c]).join(' & ');
  const docs = [...html.matchAll(/<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
    .flatMap((match) => {
      const json = JSON.parse(match[1]);
      return json?.['@graph'] ?? (Array.isArray(json) ? json : [json]);
    });
  const products = docs.filter((doc) => doc?.['@type'] === 'Product');
  if (products.length !== 1 || products[0].name !== `${exactLabel} eSIM`) {
    throw new Error(`Coverage label changed at ${page}; review the family before refreshing.`);
  }
  const { offers } = products[0];
  if (!Array.isArray(offers) || offers.length === 0) throw new Error(`Missing offers at ${page}.`);

  return offers.flatMap((offer) => {
    if (offer?.availability === OUT_OF_STOCK) return [];
    const prefix = `${exactLabel} `;
    const match = typeof offer?.name === 'string' && offer.name.startsWith(prefix) &&
      /^(\d+(?:\.\d{1,3})?)(MB|GB) (\d+)Days?$/.exec(offer.name.slice(prefix.length));
    if (!match || offer?.['@type'] !== 'Offer' || offer.availability !== IN_STOCK ||
        offer.priceCurrency !== 'GBP' || typeof offer.url !== 'string' ||
        !offer.url.startsWith(`${page}?variant=`) || !/^[1-9]\d*$/.test(offer.url.slice(`${page}?variant=`.length))) {
      throw new Error(`Offer shape or market changed at ${page}; no snapshot written.`);
    }
    return [{
      name: offer.name, countries, amount: match[1], unit: match[2], days: Number(match[3]),
      price: offer.price, currency: offer.priceCurrency, url: offer.url,
    }];
  });
}

export async function snapshotFromStorefront(fetchImpl = fetch, capturedAt = new Date()) {
  const batches = await Promise.all(FAMILIES.map(async ([slug, countries]) => {
    const page = `${BASE}${slug}_package`;
    const res = await fetchImpl(page, { redirect: 'error', signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`Storefront returned HTTP ${res.status} at ${page}.`);
    return parseOffers(await res.text(), page, countries);
  }));
  return checkedSnapshot({ version: 1, currency: 'GBP', retrievedAt: capturedAt.toISOString(), plans: batches.flat() });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const snapshot = await snapshotFromStorefront();
    const out = new URL('../docs/catalog.json', import.meta.url);
    const temporary = new URL(`./catalog.${randomUUID()}.tmp`, out);
    try {
      await writeFile(temporary, `${JSON.stringify(snapshot, null, 2)}\n`, { flag: 'wx' });
      await rename(temporary, out);
    } finally {
      await rm(temporary, { force: true });
    }
    console.log(`Exported ${snapshot.plans.length} GBP offers from ${FAMILIES.length} public pages (${snapshot.retrievedAt}).`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
