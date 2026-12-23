# Unit economics

Every input below is my assumption unless it says otherwise. Meterline is fictional, so there is no real sales data. The 20% discount comes from the brief.

## What a converted customer is worth

| Step | Value |
|---|---|
| Customer's usage at list price, after optimising | $10,000 a month |
| Meterline charges 20% less than list | $8,000 a month |
| Contract length | 12 months, so **$96,000 a year billed** |
| Gross margin on resold capacity | 15% |
| Gross profit | $1,200 a month, or **$14,400 in year one** |

I use only the first year. Renewals would add to it, but there is no evidence for a renewal rate.

The tool also shrinks the usage Meterline can sell. That is acceptable: a customer who trusts the number is worth more than a larger bill they will question later.

## Conversion rates needed: report → call booked → paying customer

| Step | Assumed rate | Running total |
|---|---|---|
| Report shows savings above $1,000 a month | 15% | 15% of reports |
| Of those, books a call | 10% | 1.5% of reports |
| Of calls, becomes a customer | 15% | **0.225% of reports** |

That is about **444 reports and 7 calls per customer**. Each report is worth 0.225% × $14,400 = **$32.40** in gross profit.

## Customer acquisition cost by channel

Time is costed at $60 an hour for marketing. A sales call costs $150 (two hours at $75), so at a 15% close rate, calls cost $1,000 per customer. Reports come from the 30-day plan in GTM.md.

| Channel | Marketing cost | Reports | Cost per report | CAC including calls |
|---|---|---|---|---|
| Direct outreach | 20 h = $1,200 | 20 | $60 | **$3,667** |
| Communities | 15 h = $900 | 30 | $30 | **$14,333** |
| Show HN | 20 h = $1,200 | 40 | $30 | **$14,333** |
| Shared reports | none | 10 | $0 | **$1,000** |

Outreach has the most expensive reports but a low CAC because the people are hand-picked. I assume 75% have savings above $1,000 and 20% of those book: 20 × 75% × 20% × 15% = 0.45 customers, and $1,200 ÷ 0.45 + $1,000 = $3,667.

For the other channels, CAC = cost per report ÷ 0.225% + $1,000.

The AI cost barely matters. At a worst case of about $0.011 per intake call, 444 reports cost about $5.

**Break-even.** At $30 a report, first-year gross profit covers CAC only if at least **0.224% of reports become customers**, or about 1.5% book a call. My base case is 0.225%, so communities and Show HN only just break even. They pay off through volume for the same hours, or through sharing. Outreach and shared links are where I would put effort first.

## What has to be true for $1M ARR in 18 months

Counting ARR as what Meterline bills:

- $1,000,000 ÷ $96,000 = 10.4, so **11 customers**
- 11 ÷ 15% = 74 calls
- 11 ÷ 0.225% = 4,889 reports
- With a two-month sales cycle, those must arrive in the first 16 months: **about 306 reports a month**

So three things have to hold:

1. Reports grow from 100 in month one to an average of about 306 a month.
2. Customers average $10,000 a month at list price. At $5,000, everything above doubles.
3. No customer leaves before month 18.

Billed ARR is flattering for a reseller. Those 11 customers bring in only about $158,000 a year in gross profit. Reaching $1M in **gross profit** would take 70 customers and about 31,100 reports, which this tool is unlikely to deliver alone.

The assumption I trust least is the 10% booking rate, so I would measure that first.
