# Hash Lengths and What They Tell You

The direct answer: hash length is fixed output size — MD5 is 128 bits, SHA-256 is 256 bits, SHA-512 is 512 bits — and longer does not automatically mean better. Here is what each length means, why MD5 and SHA-1 are broken, and what you should use instead.

## The short answer

A cryptographic hash always produces the same length output, no matter the input size. Whether you hash a single character or a 50 GB file, MD5 always produces 128 bits, SHA-256 always produces 256 bits, and SHA-512 always produces 512 bits. The length does not change with input size.

## Common hash lengths

| Algorithm | Output length | Hex characters | Status |
|---|---|---|---|
| MD5 | 128 bits | 32 | Broken — do not use for security |
| SHA-1 | 160 bits | 40 | Broken — do not use for security |
| SHA-224 | 224 bits | 56 | Acceptable, but uncommon |
| SHA-256 | 256 bits | 64 | Widely used, secure |
| SHA-384 | 384 bits | 96 | Secure, part of SHA-2 |
| SHA-512 | 512 bits | 128 | Secure, part of SHA-2 |
| SHA3-256 | 256 bits | 64 | Secure, different design from SHA-2 |
| SHA3-512 | 512 bits | 128 | Secure, different design from SHA-2 |

*Output length is fixed for each algorithm, regardless of input size.*

## Why longer is not always better

A longer hash gives more possible outputs, which makes brute-force collision attacks harder in theory. But length alone does not make a hash secure:

- **MD5 is 128 bits** but is cryptographically broken. Collisions can be generated in seconds on a laptop.
- **SHA-1 is 160 bits** but is also broken. Collision attacks are practical.
- **SHA-256 is 256 bits** and remains secure despite being shorter than SHA-512.

The algorithm design matters more than the output length. SHA-256 is trusted not because it is long, but because no practical attack against it is known.

## What you should not use hashes for

- **Password storage.** Do not hash passwords with plain MD5, SHA-256, or SHA-512. They are too fast, which makes brute-force guessing cheap. Use a dedicated password hashing function like Argon2id, bcrypt, or scrypt.
- **Encryption.** A hash is one-way. You cannot decrypt it back to the original input.

## From experience

I have seen teams store password hashes using SHA-256 because it sounded "secure." An attacker who stole the database could crack most passwords in hours because SHA-256 is designed to be fast. Switching to Argon2id made cracking infeasible. Speed is a feature for file integrity checks; it is a bug for password storage.

## What the length is good for

Output length matters when you need a specific-size fingerprint — for example, fitting a hash into a fixed database column, embedding it in a UUID, or comparing file integrity where both sides agree on the algorithm.

## Reference links

- [RFC 6234 — Secure Hash Algorithms](https://datatracker.ietf.org/doc/html/rfc6234)
- [NIST FIPS 180-4 — Secure Hash Standard](https://csrc.nist.gov/publications/detail/fips/180/4/final)
- [OWASP — Password storage guidance](https://www.owasp.org/)

Generate hashes yourself: [Open the SHA-256 hasher](tools/sha256.html) · [Hash identifier](tools/hash-id.html)

---

Written by **Vinod Kumar Rodda** — Operator of Toolbench. All calculators run entirely in your browser; nothing you type is uploaded.

Published 29 October 2026
