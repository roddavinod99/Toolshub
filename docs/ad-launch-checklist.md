# Advertising launch gate — NOT COMPLETE

No advertising tag is currently enabled. Do not turn one on until all applicable items below are verified against the chosen provider and the deployed site. A visitor's analytics choice does **not** authorize advertising.

- [ ] Confirm legal operator, verified contact route, production host, actual access-log data/retention, GA4 property retention, provider agreements and transfer mechanism; update public notices with actual values.
- [ ] Select and approve an ad network. Review its publisher terms, vendor list, cookies/storage, data transfers, ad review controls, placement policies and children-related rules. Repeat if the network changes.
- [ ] For Google personalized ads in EEA/UK/Switzerland, integrate a current Google-certified IAB TCF CMP (or Google Privacy & Messaging where suitable); confirm the current TCF version, consent signals, rejection and withdrawal. The site-local analytics dialog is **not** a certified CMP.
- [ ] For US states, determine applicable thresholds and whether the provider's tracking is sale, sharing or targeted advertising; implement any required browser/device opt-out and Global Privacy Control processing **before** ad requests.
- [ ] Assess India DPDP commencement dates, child-directed availability, consent/notice requirements, and active markets with qualified local counsel.
- [ ] Update `privacy.html`, `cookies.html`, `disclosures.html`, `do-not-sell.html`, `terms.html` and accessibility information to describe the actual selected provider and choices. Label ads distinctly from tool controls.
- [ ] Publish only the provider's real authorised seller record in `/ads.txt`, after approval. No placeholder publisher IDs.
- [ ] Browser-test first visit, accept, reject, withdrawal, GPC, direct tool links and region-specific flows. Verify no prohibited tag/network request occurs before required choices.
- [ ] Confirm the live site matches its notices; have qualified counsel review jurisdiction-specific claims before launch.

Reference guidance: [EDPB cookie banners](https://www.edpb.europa.eu/system/files/documents/2023-01/edpb_20230118_report_cookie_banner_taskforce_en.pdf), [UK ICO storage/access](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-the-use-of-storage-and-access-technologies/what-are-the-exceptions/), [CPPA](https://cppa.ca.gov/faq.html), [India MeitY](https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-rules-2025-gDOxUjMtQWa), [Google publisher CMP requirements](https://support.google.com/adsense/answer/13554116).
