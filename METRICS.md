# Metrics

## North Star metric

**Qualified reports saved per week:** reports that show savings above $1,000 a month and where the visitor left an email.

It counts only when both sides get something. The visitor found savings worth keeping, and Meterline got a lead it can help. $1,000 is also the threshold at which the app offers a call.

Daily active users would be the wrong measure. People check their LLM bill a few times a year, so a happy user may not return for months. Total reports is also weak, because it rises when hobbyists with $20 bills try the tool.

## Input metrics

1. **Form completion rate:** completed reports ÷ people who start the form. Token counts are the hardest part, so this shows whether plain-English intake helps. Target: 40%.
2. **Qualified share:** reports with savings above $1,000 a month ÷ all reports. This measures whether the right people are arriving. Target: 15%.
3. **New reports per shared report:** reports started from someone else's public link ÷ links created. This measures the growth loop. Target: 0.2.

The targets are my starting guesses, not benchmarks.

## What I'd instrument first

The product has no analytics yet. Saved reports, leads and the chosen follow-up are already in the database, so the North Star can be counted with one query. The steps before saving are invisible.

I would add five events, in this order:

1. `form_started`
2. `intake_result`, with success, timeout, overloaded or cap reached
3. `report_calculated`, with only a savings band
4. `report_shared`
5. `report_started_from_share`

`intake_result` comes early because Gemini's overload errors showed up in live testing. Without it, I could not tell whether people leave because the form is hard or because the AI failed.

Events would carry no descriptions, workload names or emails. The site promises that descriptions are not saved, and analytics must not break that.

## The number that would make me change direction

**If fewer than 5% of the first 200 completed reports show savings above $1,000 a month, I would change direction.** That is a third of the 15% I planned for, and it would triple the cost of finding each customer.

I would first check whether the wrong people are arriving, by comparing outreach reports with community ones. If hand-picked companies also have little to save, the premise is wrong: teams have already optimised. I would then turn the tool into a price-change alert, because "tell me when my stack gets cheaper" is still useful to a team that is already lean.
