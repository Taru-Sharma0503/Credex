# Pricing Sources

All prices are USD per 1M tokens, standard (synchronous, short-context) tier, copied by hand from each provider's official pricing page. The same values live in [`shared/src/catalog/models.ts`](shared/src/catalog/models.ts); a test fails if any model is missing a source URL or check date.

## OpenAI

- gpt-6.3-astra: input $8.00 / output $40.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-19
- gpt-6.2-sol: input $2.00 / output $10.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-19
- gpt-6.1-terra: input $1.00 / output $5.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-19
- gpt-6-luna: input $0.10 / output $0.50 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-19

Also used: cached input ($0.40 / $0.10 / $0.05 / $0.01), 30-minute cache write ($10 / $2.50 / $1.25 / $0.125), long-context rates above 272,000 input tokens, and the published Batch table (50% of every column, cached input included).

## Anthropic

- claude-fable-5-2: input $8.00 / output $40.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-19
- claude-opus-5-5: input $4.00 / output $20.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-19
- claude-sonnet-5-5: input $2.00 / output $10.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-19
- claude-haiku-5-5: input $0.10 / output $0.50 per 1M tokens (prompts ≤100k tokens; $0.50 / $2.50 above) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-19

Also used: 5-minute cache write (1.25× input) and cache read ($0.20 / $0.20 / $0.10 / $0.01). Batch is 50% off, and the page states that cache multipliers stack with the batch discount.

## Google

- gemini-4-carbon: input $4.00 / output $20.00 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-19
- gemini-4-neon: input $3.00 / output $15.00 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-19
- gemini-4-hydrogen: input $1.50 / output $7.50 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-19
- gemini-3.5-flash-lite: input $0.30 / output $2.50 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-19

Also used: cached input at 0.05× (Gemini 4) or $0.03 plus $1.00 per 1M tokens per hour storage (Flash-Lite), and "Batch API (50% cost reduction)". `ai.google.dev/gemini-api/docs/pricing` now redirects to the AI Studio URL above.

**Known upcoming change:** from 2027-01-12 Gemini 4 cache writes will cost 1.25× base input. The catalog uses today's prices (no write fee), so caching savings on Gemini 4 models will be slightly overstated after that date until the catalog is updated.

## Mistral

- mistral-large-4: input $0.70 / output $2.10 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-19
- mistral-5-flash: input $0.21 / output $0.60 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-19
- mistral-small-4: input $0.15 / output $0.60 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-19
- mistral-5-nano: input $0.105 / output $0.30 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-19

Also used: cached input ($0.07 / $0.025 / none / $0.0125). The batch discount ("reduces the price by 50%") comes from the FAQ at https://mistral.ai/pricing. Catalog keys are the slugs on the docs page; API model IDs were not separately verified.

## DeepSeek

- deepseek-v4-pro: input $1.32 / output $3.96 per 1M tokens (peak; off-peak $0.66 / $1.98) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-19
- deepseek-flash: input $0.30 / output $1.20 per 1M tokens (peak; off-peak $0.15 / $0.60) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-19

Also used: cache-hit input ($0.044 / $0.006 peak; half off-peak). Peak hours are 01:00–04:00 and 06:00–10:00 UTC on weekdays. DeepSeek has no Batch API; MODEL_TIERS.md explains how off-peak pricing is modelled.

## Groq

- openai/gpt-oss-120b: input $0.33 / output $0.71 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-19
- openai/gpt-oss-20b: input $0.17 / output $0.36 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-19

Also used: prompt caching at 50% off cached input for gpt-oss models (https://console.groq.com/docs/prompt-caching), and Batch at 50% off, which the batch docs state does not stack with the caching discount (https://console.groq.com/docs/batch). `groq.com/pricing` redirected to the homepage on the check date, so the models page is the source. Groq's Llama models are "Contact Sales" and preview models are excluded, so only these two production models are listed.
