# RoamNope eSIM Concierge

**[Try the browser demo](https://mineshh.github.io/roamnope-esim-concierge/)** · [How it works](DESIGN.md) · [Tests](test/)

A cheap eSIM is no use if it expires halfway through the trip or leaves you offline at the second stop. The concierge compares published RoamNope offers against **every destination**, the full trip length, and the minimum total data you need.

The browser demo uses a date-stamped sample of retail offers. It does not call an AI model, take payment, or send your trip details anywhere. An optional local Grok adapter translates an itinerary into reviewable trip requirements. Its HTTP contract is fixture-tested; it has **not** been verified against a live Grok account.

## Try three itineraries

| Trip | What the current sample does |
| --- | --- |
| Japan · 14 days · 20 GB | Finds a 20 GB / 30-day Japan offer. |
| Japan + South Korea · 10 days · 5 GB | Finds one offer covering both countries, not a cheaper single-country plan. |
| Japan + Thailand · 14 days · 20 GB | Reports no single match in the sample. It does not imply the live shop has no options. |

## Run locally

Requires Node.js 22 or later. No dependencies to install.

```sh
npm test
npm run dev
```

Open `http://127.0.0.1:4173/`. The same static assets in [`docs/`](docs/) run on GitHub Pages.

## Where the facts come from

```text
Manual trip fields ──────────────────┐
                                     ├─ validated trip → match/rank → published variant URL
Itinerary → Grok → manual confirmation┘                     ↑
                                                 published offer snapshot
```

- The sample covers Japan, South Korea, Singapore, Malaysia, and Thailand. It includes two explicitly named cross-border product families, but does not infer coverage for broader regions. A single-country trip ranks country plans only; a multi-country trip requires one plan covering every stop.
- [`catalog.json`](docs/catalog.json) includes the UTC retrieval time, exact public GBP price, allowance and validity, and source URL for each offer. [`npm run catalog`](scripts/export-catalog.mjs) refreshes this sample from seven public RoamNope product pages. No storefront token or provider data export is needed.
- The matcher's first sort is price, then lower excess data, then shorter validity. It converts units only for comparisons (`1 GB = 1,000 MB`). Display values come from the source unchanged. Checkout price and availability can change; the link opens the selected variant for confirmation.
- This is an independent demo alongside the [live RoamNope store](https://esim.roamnope.travel/), not a store feature or customer support service. It does not recommend daily-data or unlimited offers.

## Optional Grok trip extraction

With an `XAI_API_KEY` set **locally in your terminal environment**, run:

```sh
npm run grok -- "Two weeks in Japan and South Korea, at least 5 GB total."
```

This makes one live [Responses API request](https://docs.grok.com/developers/model-capabilities/text/structured-outputs) with `grok-4.7` and may use API quota. It sends the itinerary, not the catalog, and opts out of storing the response for later retrieval (`store: false`). Use a synthetic itinerary, not a booking reference or personal information. The demo never needs a key in the browser.

The adapter returns destinations, total days and minimum data, or a clarification. A valid schema is not proof the model understood every stop: the CLI only ranks after you confirm the extracted trip. Grok never supplies a price, coverage, link, or offer ID. The synthetic fixture tests check the request shape, malformed responses, refusals, and rate-limit behavior; they do not measure accuracy or latency.

For a first live evaluation, compare the extraction to these expectations before confirming anything:

- “Two weeks across Japan and South Korea, 5 GB total” → both countries, 14 days, 5,000 MB.
- “Japan and Peru for two weeks, 5 GB total” → unsupported destination. Do not drop Peru.
- “Thailand for seven days, 2 GB per day” → out of scope. Do not reinterpret daily data as a trip total.
