# Pre-launch legal and privacy design

## Intent

Prepare devstackio tools for a truthful, ad-free launch. The operator plans to apply for Google AdSense; if that is unavailable, another ad provider may be chosen later. Neither provider nor production hosting is confirmed. This document is an implementation brief, not a legal opinion or certification for every jurisdiction.

## Goals

- Preserve the current URLs for privacy, cookies, terms, disclosures, accessibility, contact, and California choices; correct their claims in place.
- Make analytics opt-in and reversible in code, including after navigating among generated pages. Never load an ad SDK at this stage.
- Describe actual browser storage, optional network requests, contact communications, and the known GA4 integration; distinguish current behavior from future plans.
- Cover rights and choices in plain language without claiming every law applies to this operator; identify decisions requiring counsel and verified production configuration.
- Prevent generators and automated QA from silently undoing these safeguards.

## Non-goals and anti-goals

- No invented deployment, access-log retention, Google contract, transfer safeguard, ad vendor list, or accessibility conformance claim.
- No ad SDK, ads.txt publisher record, or homemade claim of Google-certified TCF compliance.
- No deletion of legal URLs, new account system, geolocation-based consent, or promise of global compliance.
- No changes to unrelated work already in this dirty working tree.

## Approaches

- **Selected: truthful pre-launch content and controls, followed by a separate ad-launch gate.** The pages describe only verified present behavior; future ad vendors must be reviewed when chosen.
- **Rejected: write prospective ad terms now.** It would rely on an unknown provider, unknown cookies and regions, and become stale before launch.
- **Rejected: delete and replace every legal URL.** It risks existing links and provides no benefit over correcting inaccurate sections in place.

## Design

1. Inventory outbound requests and local storage. Tool input is normally processed locally, but some user-initiated tools fetch third-party APIs or a supplied URL. A `fetch(data:)` used to export a canvas is not a third-party network call. Review the exact callers before naming them in the policy.
2. Repair the current consent integration: `consent.js` runs in the head before `analytics.js`, but `registry.js` replaces `window.TB` and loses `TB.consent`/`TB.showConsent`. Store consent behind a separate stable global or preserve it explicitly, and avoid accessing `document.body` before it exists. Persist only an affirmative analytics choice or a refusal; validate stored values and GPC before loading GA4. Provide accessible initial choice, reopening and withdrawal, and verify the analytics loader stays off before consent. The prelaunch UI must not offer an advertising choice that does nothing.
3. Update the page generators (`.shots/gen-pages.js`, `.shots/gen-categories.js`, `.shots/gen-programmatic.js`) so regenerated pages retain the consent-before-analytics order. Keep the live pages in sync.
4. Rewrite the legal text at current paths. `privacy.html` identifies Vinod Kumar Rodda and contact@devstackio.com as presented in the repository, with confirmation needed before publication; explains purposes, categories, rights requests, and unverified production details without asserting facts. `cookies.html` describes actual localStorage and GA4 cookies contingent on consent, and a real withdrawal route. `do-not-sell.html` does not suggest active ad sharing or promise downstream GPC propagation. `disclosures.html` states no ads, sponsors or affiliate links now; ads are only intended later. `terms.html` uses proportionate disclaimers without suggesting mandatory consumer rights can be waived. Align `about.html`, `contact.html`, and `accessibility.html` with the same facts.
5. A separate ad-launch checklist blocks enabling any ad provider until the provider, cookies, consent platform, vendor disclosures, opt-outs, and regional obligations are reviewed. For Google personalized ads in EEA/UK/Switzerland, check the current certified TCF CMP rules; alternative networks require their own review. Confirm hosting, log retention, data transfers, legal operator, GA4 property settings, and applicable US/state or other-country thresholds before public claims.

## Evidence and jurisdiction notes (checked 2026-11-30)

- EDPB [Cookie Banner Taskforce report](https://www.edpb.europa.eu/system/files/documents/2023-01/edpb_20230118_report_cookie_banner_taskforce_en.pdf): consent before non-exempt storage/access, meaningful rejection, easy withdrawal; national implementation still matters.
- UK ICO [storage/access exceptions](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-the-use-of-storage-and-access-technologies/what-are-the-exceptions/): narrow statistical/appearance exceptions with objection routes; do not assume the existing GA4 configuration qualifies.
- India MeitY [DPDP Act commencement notification](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf) and [2025 Rules](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf): phased dates; do not claim use of the site alone constitutes consent.
- California CPPA [FAQ](https://cppa.ca.gov/faq.html) and [opt-out preference signals](https://cppa.ca.gov/pdf/oops.pdf): applicability thresholds and GPC duties depend on the business and any sale/sharing; do not assume present ad sharing.
- Google [publisher consent requirements](https://support.google.com/adsense/answer/13554116): certified TCF CMP requirements apply to personalized ad serving in EEA/UK/Switzerland. Current local checkbox is not such a CMP.

## Open sign-off items

- Operator's legal identity, mailing address if required, active support mailbox, actual host and logging/retention settings, international transfer terms, GA4 retention/property configuration and processor arrangements.
- Whether and where the service targets minors, and which jurisdictions will be actively targeted. Counsel to assess local applicability, consumer terms and accessibility obligations.
- Ad-network approval, final vendor list, CMP, per-region choices, ads.txt, and revised notices must be separately reviewed **before** any ad script is enabled.
