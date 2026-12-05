# RoamNope eSIM Concierge

[Try the browser demo](https://mineshh.github.io/roamnope-esim-concierge/) · [How it works](DESIGN.md) · [Tests](test/)

I run [RoamNope](https://esim.roamnope.travel/), a travel eSIM store. A cheap eSIM is no use if it expires halfway through the trip or leaves you offline at the second stop. I built this demo to see whether one plan covers every stop, lasts the whole trip, and provides enough data.

## Try it in 30 seconds

1. Choose **Japan + Korea**. For 10 days and 5 GB, the demo finds one plan covering both countries and links to the exact variant on RoamNope.
2. Try **Japan + Thailand**. The current sample has no single plan for that trip, so the demo reports no match rather than recommending a plan for just one stop.

The starting example is Japan for 14 days with 20 GB minimum; it finds a 20 GB plan valid for 30 days. The browser uses a dated sample of published offers. It doesn't call an AI model, take payment, or send your trip selections anywhere.

## What I'd test with Grok

An itinerary can mention several stops and use phrases like "two weeks" or "2 GB per day." The local CLI asks Grok for structured trip requirements and shows them for you to confirm. The matcher, not the model, checks coverage and selects an offer from the catalogue.

A response can pass the JSON schema and still leave out a country. My first [live evaluation](GROK-EVALUATION.md) would track those errors separately from formatting failures and check when Grok asks for clarification. I'd share the synthetic prompts, expected output, and actual output for any miss that could change the plan.

The adapter is implemented and tested with synthetic HTTP responses; it hasn't been verified against the live Grok API.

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

See the [first live evaluation runbook](GROK-EVALUATION.md) for the synthetic prompts, expected results, and what to record.
