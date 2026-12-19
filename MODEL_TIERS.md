# Model Quality Tiers

The engine only recommends a cheaper model when it sits in a tier the user's quality requirement accepts. Tiers are computed in code ([`shared/src/catalog/tiers.ts`](shared/src/catalog/tiers.ts)) from one public benchmark plus two written rules, so every placement below can be traced and reproduced. The tables are generated from that code.

## Source and method

**Primary source:** Artificial Analysis Intelligence Index (AA II), https://artificialanalysis.ai/leaderboards/models — checked 2026-12-19. It aggregates reasoning, knowledge, maths and coding evaluations, run independently of the providers.

**Base tier from AA II score:**

| Tier | AA II score |
|---|---|
| Frontier | ≥ 55 |
| Strong | 45–54 |
| Efficient | 30–44 |
| Basic | < 30 |

**Quality requirement → accepted tiers:**

- *Must stay frontier* → Frontier only
- *Good enough is fine* → Frontier or Strong
- *Cheapest that works* → Frontier, Strong or Efficient (Basic is never recommended)

**Cross-check:** Arena's Agent leaderboard (https://arena.ai/leaderboard, checked 2026-12-19) puts the same five models at the top (Fable 5.2 1448, GPT-6.3 Astra 1396 (Max), Opus 5.5 1378, Gemini 4 Neon 1342, Gemini 4 Carbon 1314), followed by Sonnet 5.5 1289, Gemini Helium 1285, Gemini 4 Hydrogen 1265 and GPT-6.1 Terra 1234. That's consistent with our Frontier/Strong split. Its Coding index top three (Fable 5.2, GPT-6.3 Astra, Opus 5.5) are all Frontier here too.

## Placements by task type

### Chat

| Tier | Models (AA II) |
|---|---|
| Frontier | Claude Fable 5.2 (62), GPT-6.3 Astra (61), Gemini 4 Neon (59), Claude Opus 5.5 (55), Gemini 4 Carbon (55) |
| Strong | GPT-6.2 Sol (54), Claude Sonnet 5.5 (52), Gemini 4 Hydrogen (50), GPT-6.1 Terra (47) |
| Efficient | DeepSeek Flash (V4.1) (38), Mistral 5 Flash (37), Claude Haiku 5.5 (34), Mistral 5 Nano (33) |
| Basic | GPT-6 Luna (24), Mistral Large 4 (24) |

### RAG / Q&A

Same placements as Chat.

### Classification / extraction and Summarisation

| Tier | Models (AA II) |
|---|---|
| Frontier | Claude Fable 5.2 (62), GPT-6.3 Astra (61), Gemini 4 Neon (59), Claude Opus 5.5 (55), Gemini 4 Carbon (55) |
| Strong | GPT-6.2 Sol (54), Claude Sonnet 5.5 (52), Gemini 4 Hydrogen (50), GPT-6.1 Terra (47), DeepSeek Flash (V4.1) (38), Mistral 5 Flash (37), Claude Haiku 5.5 (34), Mistral 5 Nano (33) |
| Efficient | GPT-6 Luna (24), Mistral Large 4 (24) |

### Code generation and Agentic / multi-step

| Tier | Models (AA II) |
|---|---|
| Frontier | Claude Fable 5.2 (62), GPT-6.3 Astra (61), Gemini 4 Neon (59), Claude Opus 5.5 (55), Gemini 4 Carbon (55) |
| Strong | GPT-6.2 Sol (54), Claude Sonnet 5.5 (52), Gemini 4 Hydrogen (50), GPT-6.1 Terra (47) |
| Efficient | DeepSeek Flash (V4.1) (38), Mistral 5 Flash (37), Claude Haiku 5.5 (34), Mistral 5 Nano (33) |
| Not suitable | GPT-6 Luna, Mistral Large 4 |

### Never recommended (no AA II score)

Gemini 3.5 Flash-Lite, Mistral Small 4, DeepSeek V4 Pro, GPT-OSS 120B and GPT-OSS 20B on Groq show "--" or "N/A" on Artificial Analysis. Users can still enter them as their **current** model, and we price them correctly, but we never suggest switching **to** them, and we flag that we can't confirm they meet the user's quality bar.

## Where human judgment was used

1. **Thresholds (55 / 45 / 30).** AA doesn't publish tiers. I chose the cut-offs at visible gaps in the score distribution (55→54 is the line between the five models that also lead Arena's Agent leaderboard and the rest; 47→38 is the largest gap in the list). Moving a threshold by one or two points would move individual models, so these are a judgment call, not a measurement.
2. **Narrow tasks promoted one tier.** For classification/extraction and summarisation, Basic→Efficient and Efficient→Strong. The reasoning: these tasks have a constrained output and rely less on multi-step reasoning, which is most of what separates AA II scores. Nothing is promoted into Frontier: that stays benchmark-earned. This is the most consequential judgment in the engine, because it means small models can satisfy "good enough" for classification. The results page tells users to test on their own data before switching.
3. **Weak models excluded from code and agentic work.** Basic-tier models are not offered at all for these tasks, because errors compound across steps and tool calls.
4. **One index for all tasks.** AA II is a general index, not a per-task measurement. A per-task benchmark set (e.g. coding-only scores) would be more precise but isn't available for every model in the catalog from one source, and mixing sources would make the tiers harder to audit.
5. **"Size" ≠ tier.** The catalog's flagship/mid/small labels describe each provider's lineup and are only used for display. Mistral Large 4 is Mistral's flagship but scores 24, so it's Basic. Gemini 4 Neon is listed as "mid" by price but scores 59, so it's Frontier.
6. **Benchmark variants.** Where AA or Arena list several reasoning-effort variants (e.g. "Max", "High"), the score used is the one shown on the AA main leaderboard on the check date. Users running a lower-effort setting may see lower quality than the tier suggests.

## Limits

- Benchmarks measure general capability, not a specific user's prompts. Tiers decide what we're *willing* to suggest; they're not a promise that a cheaper model will match quality on your workload.
- DeepSeek publishes only two API models and Groq only two production models with public prices, so those providers have no mid-sized option in the catalog.
- DeepSeek has no Batch API. Instead, its off-peak hours are half price. For today's bill we assume traffic is spread evenly across the week (35 of 168 hours are peak), and the batch lever moves the "can wait 24h" share to off-peak rates.
- Scores and prices change. Both were checked on 2026-12-19 and should be re-checked before each release.
