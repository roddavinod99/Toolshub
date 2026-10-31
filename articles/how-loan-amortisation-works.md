# How Loan Amortisation Actually Works

The direct answer: every loan payment you make is split between **interest** and **principal**, and that split changes every single month. At the start of your loan, most of your payment goes to interest. By the end, most of it goes to principal. Extra payments go straight to principal and can knock years off your loan.

## What amortisation means

Amortisation is the process of paying off a loan with regular, fixed payments over a set period. Each payment covers two things:

- **Interest** — the cost of borrowing, calculated on your remaining balance.
- **Principal** — the part that reduces the actual amount you owe.

Your monthly payment stays the same, but the mix shifts over time. Interest is highest at the beginning because your balance is highest. As the balance drops, the interest charge drops, and more of each payment becomes available to reduce the principal.

## Why early payments are mostly interest

Interest is calculated on your *current outstanding balance*, not the original amount you borrowed. On day one, the balance is at its peak, so the interest charge is at its peak. As you pay down the principal, the balance shrinks, the next month's interest charge is smaller, and more of your fixed payment becomes available to attack the principal.

Here is what that looks like on a typical 25-year mortgage of £200,000 at 5% annual interest:

| Payment number | Monthly payment | Interest portion | Principal portion | Remaining balance |
|---|---|---|---|---|
| 1 | £1,169 | £833 | £336 | £199,664 |
| 12 (end of year 1) | £1,169 | £815 | £354 | £195,800 |
| 60 (end of year 5) | £1,169 | £740 | £429 | £176,400 |
| 180 (end of year 15) | £1,169 | £520 | £649 | £112,000 |
| 300 (final payment) | £1,169 | £5 | £1,164 | £0 |

*Figures are approximate and for illustration only. Your actual schedule depends on your lender's rounding, payment date, and day-count convention.*

It takes longer than most people expect for the split to flip. On a standard 25-year mortgage, it is often around year 14 or 15 before the principal portion of your payment exceeds the interest portion. Until then, you are mostly renting money from the bank. This is why selling or remortgaging early can feel like you have made barely any progress on the debt, even after years of payments.

## What extra payments actually do

Any extra payment you make goes straight to the principal (assuming your lender applies it that way — check your terms). Because interest is calculated on the balance, lowering the balance lowers every future interest charge. A small extra payment early in the loan has a disproportionate effect because it prevents interest from compounding on that amount for the rest of the term.

On that same £200,000 mortgage at 5%, adding just £100 extra per month could shorten the term by several years and save tens of thousands in interest. Adding £500 per month could cut the term by roughly a decade. The earlier you start, the bigger the effect.

Our [EMI calculator](tools/emi.html) includes an extra-payments mode so you can model exactly what additional principal does to your payoff date and total interest.

## From experience

I have seen people remortgage after five years, shocked to discover they had only reduced their balance by a small fraction. They had been paying on time for 60 months, but because they never looked at the amortisation schedule, they did not realise most of those payments were interest. When they saw the actual split, they started overpaying immediately. The lesson: look at the schedule before you sign, and revisit it every year.

One reader wrote in after using our calculator and realising their "fixed" payment was still 70% interest in year three. They switched to biweekly payments and knocked four years off their term. Small changes, compounded by the amortisation maths, add up fast.

## Common mistakes

- **Thinking your payment reduces the loan evenly.** It does not. The principal portion grows slowly at first.
- **Assuming extra payments go to next month's bill.** They should reduce principal immediately. Confirm with your lender.
- **Refinancing to lower the monthly payment without checking total interest.** A longer term can lower the payment but raise the total cost.
- **Ignoring day-count conventions.** Some lenders calculate interest daily, others monthly. This changes the exact numbers slightly.

## Reference links

- [Investopedia — Amortization](https://www.investopedia.com/terms/a/amortization.asp)
- [Consumer Financial Protection Bureau — Mortgages](https://www.consumerfinance.gov/)
- [MoneySavingExpert — Mortgage guides](https://www.moneysavingexpert.com/mortgages/)
- [Bank of England — Interest rates](https://www.bankofengland.co.uk/)

Try it yourself: [Open the EMI calculator](tools/emi.html) · [Percentage calculator](tools/percentage.html)

---

Written by **Vinod Kumar Rodda** — Operator of Toolbench. All calculators run entirely in your browser; nothing you type is uploaded.

Published 29 October 2026
