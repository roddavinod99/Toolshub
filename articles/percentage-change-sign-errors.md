# Percentage Change Without Sign Errors

The direct answer: percentage change is **(new − old) ÷ old × 100**. You always divide by the starting value, not the new one. A positive result is an increase, a negative result is a decrease. The most common error is dividing by the wrong number, and it is the reason a 50% drop followed by a 50% rise leaves you 25% below where you began.

## The short answer

Percentage change measures how much a value moved relative to where it started. Subtract the old value from the new value, divide by the old value, and multiply by 100. That is it. The sign tells you direction: positive is growth, negative is decline. Everything else is detail about which number goes in the denominator.

## Why the denominator matters so much

Percentages are always relative to something. "20%" on its own is meaningless until you know 20% *of what*. In percentage change, the reference point is the starting value. If you swap the starting value for the ending value, you get a different answer — often a very different one — and that is the sign trap.

Consider a share price that falls from £100 to £50. That is a 50% drop: (50 − 100) ÷ 100 = −50%. Now it recovers from £50 back to £100. That is a 100% rise: (100 − 50) ÷ 50 = +100%. The fall and the rise look symmetric in pounds, but they are not symmetric in percent, because the base changed.

## The symmetry trap in full

A 50% drop followed by a 50% rise does not return you to the start. Start at 100, drop 50% to 50, then rise 50% to 75. You are at 75, not 100. To recover from a 50% loss you need a 100% gain, not a 50% gain. This trips up investors, shopkeepers, and anyone reading "sales are down 30%" headlines without asking "down 30% from what?"

## Worked examples

| Old value | New value | Change | Percentage change |
|---|---|---|---|
| 80 | 100 | +20 | (100−80)÷80 = +25% |
| 100 | 80 | −20 | (80−100)÷100 = −20% |
| 200 | 150 | −50 | (150−200)÷200 = −25% |
| 50 | 75 | +25 | (75−50)÷50 = +50% |
| 100 | 50 | −50 | (50−100)÷100 = −50% |
| 50 | 100 | +50 | (100−50)÷50 = +100% |

*Always divide by the old (starting) value, never the new one.*

## Percentage points vs percent

This is a separate trap that catches even experienced people. If an interest rate goes from 3% to 4%, that is a **1 percentage point** increase, but a **33% relative** increase. Both statements are true and they describe different things. News reports often blur them, which makes small changes sound dramatic or large changes sound trivial. When someone says "rates rose 1%," ask whether they mean one percentage point or one percent of the rate.

## From experience

I once watched a colleague build a spreadsheet that reported a product line as "up 200%" when it had actually tripled, which is +200% and is technically correct but reads as confusing to a non-technical audience. Worse, another cell divided by the new value instead of the old, so a small decline showed up as a smaller percentage than it really was. The fix was not more formulas; it was agreeing on one definition and putting it in a comment at the top of the sheet. Most percentage errors I have seen are not arithmetic errors. They are definition errors.

## Common mistakes

- **Dividing by the new value.** Always divide by the old value.
- **Swapping old and new.** This flips the sign and changes the magnitude.
- **Treating percent and percentage points as the same.** They are not.
- **Chaining percentages by adding them.** A 10% rise then a 10% fall is not 0%; it is −1%.
- **Forgetting the base is zero.** If the old value is 0, percentage change is undefined, not infinite.

## When percentage change is the wrong tool

If you are comparing small counts, a percentage can exaggerate. Going from 1 to 2 is +100%, which sounds huge but is one extra unit. In those cases, report the absolute change alongside the percentage, and say which base you used. Good analysis shows both.

## Reference links

- [Maths Is Fun — Percentage Change](https://www.mathsisfun.com/numbers/percentage-change.html)
- [Investopedia — Percentage Change](https://www.investopedia.com/terms/p/percentage-change.asp)
- [Khan Academy — Ratios and rates](https://www.khanacademy.org/math/pre-algebra/pre-algebra-ratios-rates)

Calculate it yourself: [Open the percentage change calculator](tools/pct-change.html) · [Percentage calculator](tools/percentage.html)

---

Written by **Vinod Kumar Rodda** — Operator of Toolbench. All calculators run entirely in your browser; nothing you type is uploaded.

Published 29 October 2026
