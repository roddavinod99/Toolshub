# Password Entropy Explained

The direct answer: password entropy measures how hard a password is to guess, calculated from **character set size** and **length**. The formula is log₂(character set size) × length. A long passphrase of common words can have more entropy than a short, complex password of random symbols — and it is easier to remember.

## The short answer

Entropy is measured in bits. Each bit doubles the number of possible passwords an attacker must try. 28 bits means about 268 million combinations; 80 bits means about 1.2 quintillion. Higher entropy means exponentially more guessing work.

## How to calculate entropy

Entropy = log₂(character set size) × password length

| Character set | Size | Examples |
|---|---|---|
| Digits only | 10 | 0-9 |
| Lowercase letters | 26 | a-z |
| Uppercase + lowercase | 52 | a-z, A-Z |
| Alphanumeric | 62 | a-z, A-Z, 0-9 |
| All printable ASCII | 94 | Letters, digits, symbols |

*Larger character sets add entropy per character.*

Example: an 8-character password using all printable ASCII (94 characters):

log₂(94) × 8 ≈ 6.55 × 8 ≈ **52.4 bits**

Example: a 4-word passphrase from a 2,048-word list:

log₂(2048) × 4 = 11 × 4 = **44 bits**

## Why length beats complexity

Adding one character to a password multiplies the search space by the character set size. Adding one special character to the allowed set only adds a little. This is why a long passphrase of common words beats a short, complex password:

| Password | Character set | Length | Approximate entropy |
|---|---|---|---|
| Tr0ub4dor&3 | All printable ASCII | 11 | ~72 bits |
| correcthorsebatterystaple | Lowercase letters | 25 | ~117 bits |

*The passphrase is far stronger and easier to type.*

*Based on the classic xkcd entropy comparison.*

## What entropy does not measure

Entropy assumes the password is chosen randomly. Humans are bad at random. "Password123!" looks complex but appears in every breach database, so its real-world entropy is near zero. Dictionary words, keyboard patterns (qwerty), and personal info all reduce effective entropy even if the maths says otherwise.

## From experience

I have seen companies enforce "must contain uppercase, lowercase, digit, symbol" policies that produced passwords like "Spring2024!" — high entropy on paper, trivial to guess in practice. The better approach is to encourage length and screen passwords against known breached lists. Our [password strength tester](tools/pw-strength.html) estimates crack time from a real model, not just a rule-of-thumb score.

## Reference links

- [NIST — Digital Identity Guidelines](https://www.nist.gov/)
- [OWASP — Authentication cheat sheet](https://www.owasp.org/)
- [xkcd — Password strength](https://xkcd.com/936/)

Test your passwords: [Open the password strength tester](tools/pw-strength.html) · [Password generator](tools/pw-gen.html)

---

Written by **Vinod Kumar Rodda** — Operator of Toolbench. All calculators run entirely in your browser; nothing you type is uploaded.

Published 29 October 2026
