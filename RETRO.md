# Retro

## 1. The hardest bug I hit, and how I found it

The hardest bug was plain-English intake failing on every request once the app was live. All the automated tests were green, the server log said "AI intake: on", and the status endpoint said it was enabled. But the first real description sent to it came back with a 502: "The AI service is unavailable right now."

My API key was the obvious suspect, because I had just added it in Render. The server deliberately hides provider errors from users, so the page gave no clue. The Render log did. Gemini had answered with a 400: "The specified schema produces a constraint that has too many states for serving." So the key was fine and Gemini was reachable. It was refusing our response schema.

Gemini's message listed typical causes, including long array limits and numbers with minimum and maximum bounds. The schema had both: up to 20 workload lines, and limits on five numeric fields. The same limits were already checked in `gemini-output.ts` after the reply arrives, so they could be removed from the schema without accepting bad values.

The next local test also failed, which looked as if the fix was wrong. The log showed a different error, a 503 for high demand. On a retry, three test descriptions behaved correctly: one workload, two workloads in one description, and unrelated text that was refused.

The tests missed this because they use a fake Gemini that accepts any schema. The lesson for me is that an integration isn't finished until it has made at least one real call.

## 2. A decision I reversed during the week

The original design made exactly one Gemini call per request and never retried. The reasoning was written in PROMPTS.md: "A retry would double cost and latency; the user can retry or use the form." With a hard $5 daily cap and a 15-second limit, that seemed sensible, and it was easy to explain.

Live testing changed my mind. After the schema fix, 3 of 7 attempts on the live site failed because `gemini-3.5-flash-lite` was overloaded. Someone arriving from a link would see the main AI feature fail and probably not press the button again. Protecting a cent of budget was costing the first impression.

The new version retries once, under narrow conditions. It only does so for a 503, because a bad request would fail the same way twice. The retry shares the original 15 seconds and is skipped if fewer than 3 remain. It also makes its own reservation against the daily cap, so the $5 limit still holds.

The trade-offs are real. An overloaded request can now reserve about two cents instead of one, and the user may wait longer before seeing an error. It also doesn't fix everything: in local testing, some overload errors arrived too late for a retry to fit. In a small live test afterwards, all five requests that reached the server succeeded, and the log showed one retry.

What I'd keep from the first decision is the reasoning. Cost and latency still needed a limit. The mistake was treating "bounded" as "never".

## 3. How my intake prompt evolved

The honest answer is that the prompt text did not change. What changed was the output schema sent with it.

The first version was only ever run against a fake Gemini client. On the first real run, this input broke it:

> We run a support chatbot on Gemini Pro handling about 40,000 requests a month, roughly 2000 input tokens and 300 output tokens each. Good enough quality is fine.

There is nothing unusual about that sentence. Every input would have failed, because Gemini rejected the schema before reading the description. The schema included `maxItems` on the lists and `minimum`/`maximum` on the numbers, and Gemini said it had too many states. I removed those limits and left the checks to our own code.

After that, the unchanged prompt handled the cases I tried:

- "about 3 pages in and 400 words out" became 1,500 and 533 tokens, both marked as inferred.
- Two workloads in one description became two lines, and "can wait until morning" marked the second as fully batchable.
- A sentence about walking a dog returned no workloads instead of an invented one.
- When token counts were missing, the fields stayed empty and a note said so.

I tested only a handful of descriptions, so I don't claim the prompt is robust. I haven't tried messy, contradictory or non-English text, or a deliberate prompt injection. With more time, I would save about 30 real descriptions with expected results and run them against the real API after every prompt change.

## 4. How I used AI coding tools

I used Claude Code for almost all of the implementation. It wrote most of the code, tests and documentation, including drafts of this file. I set the project rules, started each phase, made the decisions it brought to me, and set up the accounts and keys. Most of the application was built in one session on Day 1, which the git history shows.

**What I didn't leave to it**

- **Publishing.** My project rules banned deploying or pushing without my explicit permission.
- **Secrets.** I added the database URL and API key to Render myself.
- **Prices and savings.** No AI calculates a number in the product. Prices are recorded with official sources, and a deterministic engine with tests does the arithmetic.

**Where it was wrong**

The clearest case was the Gemini response schema. Claude Code wrote it, wrote tests for it and reported them passing, but the real API rejected it. It was caught when I asked for a test on the live site after adding the keys, not by reviewing the code. The tests shared the same wrong assumption as the code, so they could not have found it.

It also made a mistake while testing the database setup. A check that was meant to be isolated picked up my real `.env` and tried to run migrations on my actual database. The connection failed, so nothing changed, and it told me what had happened.

**What I take from this**

It was very fast, but speed moved the risk instead of removing it. Passing tests written by the same tool are weaker evidence than one real request. My weak spot is now understanding: I need to be able to explain every part of code I didn't type, and that is what I would spend more time on next time.

## 5. Self-rating

- **Discipline: 4/10.** Most of the app was built on Day 1, I took Day 3 off, and the customer conversations were left too late.
- **Code quality: 7/10.** The code is strictly typed and tested, with the cost engine kept separate from the web layer, but Claude Code wrote most of it and the Postgres tests have not been run against a real database.
- **Design sense: 6/10.** The form and report are clear and consistent, but I haven't tested them with real users.
- **Problem-solving: 7/10.** The deployment, DNS and Gemini problems were each traced to a cause in logs or measurements, although AI did much of that tracing.
- **Product thinking: 5/10.** The tool is honest when there is little to save, but my view of the customer is still untested.

If I did this again, I would message potential users on the first day, before writing any code, and spread the build over the week so I could review each part properly.
