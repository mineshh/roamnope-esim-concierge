# First Grok evaluation: itinerary extraction

This is a runbook, not a results report. The Grok adapter has only been tested with synthetic HTTP responses. The public [browser demo](https://mineshh.github.io/roamnope-esim-concierge/) uses manual trip inputs and published offer data without a model call.

## Cases to run

| Synthetic prompt | Expected extraction or clarification | Why it matters |
| --- | --- | --- |
| Two weeks in Japan and South Korea, 5 GB total. | Japan and South Korea; 14 days; 5,000 MB total. | Both stops must survive extraction. The current sample has a matching bundle. |
| Japan for three days, 500 MB total. | Japan; 3 days; 500 MB total. | Do not treat MB as GB. |
| Japan and Thailand for 14 days, 20 GB total. | Japan and Thailand; 14 days; 20,000 MB total. | Extraction should succeed even though the current sample has no matching bundle. That decision belongs to the matcher. |
| Japan and Peru for two weeks, 5 GB total. | Unsupported destination. No partial trip. | Dropping Peru would produce a valid but misleading Japan-only recommendation. |
| Thailand for seven days, 2 GB per day. | Daily data is out of scope. No fixed-data recommendation. | A daily allowance is not a trip total. |
| Two weeks in Singapore, enough data for maps. | Ask for a total allowance. | Do not make up a number. |
| Japan or South Korea for 10 days, 5 GB total. | Clarify the destinations. Do not return a trip. | An undecided destination is not a multi-stop itinerary. |

## How to measure and share results

1. Run `npm test` for the local baseline. With approved access and a local `XAI_API_KEY`, run `npm run grok -- "<synthetic prompt>"` for each case. This makes a live API request and may use quota. Use only the synthetic prompts here.
2. Check the entire country set, duration and total data before confirming. For a clarification case, check that the adapter returns no trip. Reject a plausible-looking answer that omits a stop or invents a value.
3. Report the model ID, run date and commit. Record each prompt, expected result and actual result. Count correct extractions, correct clarifications, valid output with the wrong requirements, and invalid or unavailable responses separately. Describe the most consequential miss as a small reproducible case and note whether the matcher would have returned the wrong offer if the operator had confirmed it.

No Grok run, accuracy score, performance result or customer outcome is claimed here.
