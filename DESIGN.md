# First release: RoamNope eSIM Concierge

**Goal:** a reviewer can try a real travel-plan decision without a key, inspect the code, and reproduce it. This is a standalone builder demo, not a production RoamNope feature.

## Acceptance criteria

- The browser accepts destination(s), trip days, and a minimum **total** allowance. It shows an exact, source-linked fixed-data offer or an explicit no-match state. No model or accounts are required in the browser.
- A one-country trip ranks country offers only. A multi-country trip requires one offer whose coverage includes every selected stop. Never silently relax coverage, validity, or allowance. Rank eligible offers by GBP price, then lower excess data, then shorter validity, then source URL.
- Publish only a small, date-stamped sample of published retail offers. The browser displays the exact amount, currency, allowance unit, and validity from the source. Coverage is explicitly allowlisted for the supported product families. Price comparisons do not mix currencies. Link to the public variant page, never auto-add or buy. No customer data, provider exports, or credentials are published.
- An optional local CLI uses Grok's Responses API for structured extraction **only**. Validate the response and ask the operator to confirm the proposed requirements before ranking. Unsupported/ambiguous trips do not turn into a recommendation. Document that the initial verification uses HTTP fixtures rather than a live key.
- A public reader can find the demo, repository, data provenance, and tests. Verify the demo at mobile and tablet widths and read back the deployment before claiming it is live.

## Test seams

1. `findPlans(snapshot, trip)` — checkout-facing plan matches and honest no-match; does not test upstream model quality.
2. `snapshotFromStorefront()` — published retail assortment, price, and scope; does not promise stock beyond snapshot time.
3. `extractTrip()` — Grok HTTP request/response contract and safe rejection; fixtures are not evidence that xAI accepted the request or parsed live.
4. Browser form → results → public variant link — reviewer workflow, including narrow viewport and unsupported itinerary.

## Deliberate limits

Five destinations (Japan, South Korea, Singapore, Malaysia, Thailand), two named cross-border product families, GBP only, a single fixed-data eSIM per trip, no login, no analytics, no booking. Daily/unlimited, unsampled regions, and multiple-eSIM strategies are out of scope. The public demo does not send trip inputs to Grok.