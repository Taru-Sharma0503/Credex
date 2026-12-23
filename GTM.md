# Go-to-market

These are my assumptions, not findings: they have not been checked in customer conversations yet.

## Target user

The **founding engineer or CTO at a seed to Series A SaaS company (5 to 40 people)** whose AI feature has been live for at least three months and who pays $2,000 to $30,000 a month for LLM APIs. They picked the model themselves at launch, they see the bill, and they can change the code without asking anyone.

Not the target: hobbyists (too little spend for Meterline) and large enterprises (procurement decides, not an engineer with a free tool).

## The moment they need this

The monthly invoice is noticeably higher than last month's, or an investor or co-founder asks about gross margin. The feature works, so nobody has looked at the model choice since launch. They search for:

- "reduce OpenAI API costs"
- "cheaper alternative to" followed by their current model
- "prompt caching savings calculator"
- "LLM API pricing comparison"

## Where they spend time online

- **Hacker News**, especially Show HN and comments on model price changes
- **Reddit:** r/LLMDevs and r/SaaS
- **Discord:** the Latent Space and LangChain communities
- **Newsletters:** TLDR AI and Latent Space
- **X:** engineers who post about evals, inference costs and new model releases

## First 100 users in 30 days, no paid budget

A user means someone who completes a report.

| Days | What I do | Target |
|---|---|---|
| 1-10 | Message 60 founding engineers whose product visibly uses an LLM. Offer to run their numbers and send the report link. No pitch. | 20 |
| 8-20 | Answer existing cost questions on r/LLMDevs, r/SaaS and the two Discords with worked numbers, linking a report only where the rules allow it. | 30 |
| 14 | Show HN on a weekday morning, US time: "Show HN: See what your LLM bill should cost". Stay in the comments all day. The hook is that every price links to an official source and the maths is plain code, not AI. | 40 |
| 1-30 | Every report has a public link with the savings figure in its preview image and a "check your own bill" button. | 10 |

Outreach goes first on purpose. It is slow, but those 20 people show me what is confusing before Hacker News sees it.

If Show HN gets no traction, I would publish one worked teardown, such as "What a 40,000-chat support bot costs on 20 models", and offer it to the two newsletters.

## A channel only Meterline could use

**The routing gateway.** Meterline already sees which requests its customers send to which model. With each customer's permission, it could publish anonymised monthly figures such as "share of classification requests still sent to frontier models", each linking to the tool. An independent calculator has no traffic data, and a model provider has little reason to publish how to spend less.

Existing customers could also send a prefilled report to a peer from their Meterline dashboard.

## Good week-1 numbers

Counted from the day of the Show HN post:

- 40 completed reports
- At least 40% of people who start the form finish it
- 6 reports (15%) showing savings above $1,000 a month
- 1 call booked
- 4 new reports started from someone else's shared link

The third number matters most. Plenty of reports with little to save would mean I am reaching hobbyists.
