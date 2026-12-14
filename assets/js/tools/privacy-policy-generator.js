/* ==========================================================================
   DevstackIO Tools — Privacy Policy Generator
   GDPR, CCPA, LGPD, PIPEDA compliant privacy policy with modular sections
   and plain English. Generate legal policies for websites and apps.
   ========================================================================== */

(function () {
  "use strict";

  var REGULATIONS = {
    "GDPR": {
      name: "GDPR (EU)",
      regions: ["European Union"],
      requires: ["lawful_basis", "dpo", "breach_notification", "data_subject_rights", "data_transfers"],
      optional: ["age_verification", "automated_decision_making"]
    },
    "CCPA": {
      name: "CCPA/CPRA (California)",
      regions: ["California, USA"],
      requires: ["sale_opt_out", "data_categories", "consumer_rights", "non_discrimination", "verification"],
      optional: ["sensitive_personal_info", "financial_incentives"]
    },
    "LGPD": {
      name: "LGPD (Brazil)",
      regions: ["Brazil"],
      requires: ["legal_basis", "data_subject_rights", "dpo", "breach_notification", "international_transfers"],
      optional: ["legitimate_interest", "anonymization"]
    },
    "PIPEDA": {
      name: "PIPEDA (Canada)",
      regions: ["Canada"],
      requires: ["accountability", "consent", "limiting_collection", "accuracy", "safeguards", "openness", "access", "challenging"],
      optional: ["cross_border_transfers"]
    },
    "UK_GDPR": {
      name: "UK GDPR",
      regions: ["United Kingdom"],
      requires: ["lawful_basis", "dpo", "breach_notification", "data_subject_rights", "data_transfers"],
      optional: ["age_verification", "automated_decision_making"]
    },
    "AU_PRIVACY": {
      name: "Privacy Act 1988 (Australia)",
      regions: ["Australia"],
      requires: ["open_management", "anonymity", "collection", "use_disclosure", "quality", "security", "access", "correction"],
      optional: ["credit_reporting", "tax_file_numbers"]
    }
  };

  var SECTIONS = [
    { id: "intro", title: "Introduction", required: true, default: true },
    { id: "data_controller", title: "Data Controller", required: true, default: true },
    { id: "data_collected", title: "Information We Collect", required: true, default: true },
    { id: "collection_methods", title: "How We Collect Data", required: true, default: true },
    { id: "purposes", title: "Purposes of Processing", required: true, default: true },
    { id: "legal_basis", title: "Legal Basis for Processing", required: true, default: true },
    { id: "sharing", title: "Data Sharing & Disclosure", required: true, default: true },
    { id: "international_transfers", title: "International Data Transfers", required: false, default: true },
    { id: "retention", title: "Data Retention", required: true, default: true },
    { id: "security", title: "Data Security", required: true, default: true },
    { id: "user_rights", title: "Your Rights", required: true, default: true },
    { id: "cookies", title: "Cookies & Tracking", required: false, default: true },
    { id: "children", title: "Children's Privacy", required: false, default: true },
    { id: "changes", title: "Changes to This Policy", required: true, default: true },
    { id: "contact", title: "Contact Us", required: true, default: true }
  ];

  var REGULATION_SECTION_MAP = {
    "GDPR": ["intro", "data_controller", "data_collected", "collection_methods", "purposes", "legal_basis", "sharing", "international_transfers", "retention", "security", "user_rights", "cookies", "children", "changes", "contact"],
    "CCPA": ["intro", "data_controller", "data_collected", "collection_methods", "purposes", "legal_basis", "sharing", "international_transfers", "retention", "security", "user_rights", "cookies", "children", "changes", "contact"],
    "LGPD": ["intro", "data_controller", "data_collected", "collection_methods", "purposes", "legal_basis", "sharing", "international_transfers", "retention", "security", "user_rights", "cookies", "children", "changes", "contact"],
    "PIPEDA": ["intro", "data_controller", "data_collected", "collection_methods", "purposes", "legal_basis", "sharing", "international_transfers", "retention", "security", "user_rights", "cookies", "children", "changes", "contact"],
    "UK_GDPR": ["intro", "data_controller", "data_collected", "collection_methods", "purposes", "legal_basis", "sharing", "international_transfers", "retention", "security", "user_rights", "cookies", "children", "changes", "contact"],
    "AU_PRIVACY": ["intro", "data_controller", "data_collected", "collection_methods", "purposes", "legal_basis", "sharing", "international_transfers", "retention", "security", "user_rights", "cookies", "children", "changes", "contact"]
  };

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function nl2br(s) {
    return String(s).replace(/\n/g, "<br>");
  }

  function getSectionContent(sectionId, formData) {
    var templates = {
      "intro": function(d) {
        return '<h2>1. Introduction</h2>' +
          '<p>Welcome to the privacy policy for <strong>' + esc(d.company_name || "[Company Name]") + '</strong> ("we", "our", "us"). ' +
          'This policy explains how we collect, use, disclose, and protect your personal information when you visit our website ' +
          esc(d.website_url || "[Website URL]") + ' or use our services.</p>' +
          '<p>We are committed to protecting your privacy and complying with applicable data protection laws. ' +
          'Please read this policy carefully to understand our practices regarding your personal information.</p>';
      },
      "data_controller": function(d) {
        return '<h2>2. Data Controller</h2>' +
          '<p>The data controller responsible for your personal information is:</p>' +
          '<ul>' +
          '<li><strong>Company:</strong> ' + esc(d.company_name || "[Company Name]") + '</li>' +
          '<li><strong>Address:</strong> ' + esc(d.company_address || "[Company Address]") + '</li>' +
          '<li><strong>Email:</strong> ' + esc(d.dpo_email || "[privacy@company.com]") + '</li>' +
          (d.dpo_name ? '<li><strong>Data Protection Officer:</strong> ' + esc(d.dpo_name) + '</li>' : '') +
          '</ul>';
      },
      "data_collected": function(d) {
        var cats = [];
        if (d.collect_identity) cats.push("Identity data (name, email, phone, username)");
        if (d.collect_contact) cats.push("Contact data (address, billing/shipping details)");
        if (d.collect_financial) cats.push("Financial data (payment info, billing history)");
        if (d.collect_technical) cats.push("Technical data (IP address, browser type, device info, cookies)");
        if (d.collect_usage) cats.push("Usage data (pages viewed, features used, session duration)");
        if (d.collect_profile) cats.push("Profile data (preferences, interests, account settings)");
        if (d.collect_marketing) cats.push("Marketing data (preferences, campaign interactions)");
        if (d.collect_sensitive) cats.push("Special category data (health, biometric, racial/ethnic origin - only with explicit consent)");

        return '<h2>3. Information We Collect</h2>' +
          '<p>We may collect the following categories of personal information:</p>' +
          '<ul>' + cats.map(function(c) { return '<li>' + c + '</li>'; }).join('') + '</ul>' +
          '<p>We do not collect more information than necessary for the purposes described in this policy.</p>';
      },
      "collection_methods": function(d) {
        var methods = [];
        if (d.method_direct) methods.push("Directly from you (forms, account registration, purchases, support requests)");
        if (d.method_auto) methods.push("Automatically (cookies, analytics, server logs, device fingerprinting)");
        if (d.method_third_party) methods.push("From third parties (advertising partners, social media, data providers)");
        if (d.method_public) methods.push("From publicly available sources");

        return '<h2>4. How We Collect Your Data</h2>' +
          '<p>We collect personal information through the following methods:</p>' +
          '<ul>' + methods.map(function(m) { return '<li>' + m + '</li>'; }).join('') + '</ul>';
      },
      "purposes": function(d) {
        var purposes = [];
        if (d.purpose_service) purposes.push("To provide, maintain, and improve our services");
        if (d.purpose_account) purposes.push("To create and manage your account");
        if (d.purpose_transaction) purposes.push("To process transactions and send confirmations");
        if (d.purpose_support) purposes.push("To provide customer support and respond to inquiries");
        if (d.purpose_marketing) purposes.push("To send marketing communications (with your consent)");
        if (d.purpose_analytics) purposes.push("To analyze usage and improve user experience");
        if (d.purpose_security) purposes.push("To detect and prevent fraud, abuse, and security incidents");
        if (d.purpose_legal) purposes.push("To comply with legal obligations and enforce our terms");

        return '<h2>5. Purposes of Processing</h2>' +
          '<p>We process your personal information for the following purposes:</p>' +
          '<ul>' + purposes.map(function(p) { return '<li>' + p + '</li>'; }).join('') + '</ul>';
      },
      "legal_basis": function(d) {
        var bases = [];
        if (d.basis_consent) bases.push("<strong>Consent:</strong> You have given clear consent for specific purposes");
        if (d.basis_contract) bases.push("<strong>Contract:</strong> Processing is necessary for a contract with you");
        if (d.basis_legal) bases.push("<strong>Legal Obligation:</strong> Required by law");
        if (d.basis_vital) bases.push("<strong>Vital Interests:</strong> To protect someone's life");
        if (d.basis_public) bases.push("<strong>Public Task:</strong> In the public interest or official authority");
        if (d.basis_legitimate) bases.push("<strong>Legitimate Interests:</strong> Our legitimate business interests (where not overridden by your rights)");

        return '<h2>6. Legal Basis for Processing</h2>' +
          '<p>Under applicable data protection laws, we rely on the following legal bases:</p>' +
          '<ul>' + bases.map(function(b) { return '<li>' + b + '</li>'; }).join('') + '</ul>' +
          '<p>Where we rely on legitimate interests, we have conducted a balancing test to ensure your rights are not overridden.</p>';
      },
      "sharing": function(d) {
        var recipients = [];
        if (d.share_processors) recipients.push("Service providers and processors (hosting, analytics, payment, email, CRM)");
        if (d.share_affiliates) recipients.push("Affiliates and subsidiaries within our corporate group");
        if (d.share_partners) recipients.push("Business partners (with your consent for joint promotions)");
        if (d.share_legal) recipients.push("Legal authorities (when required by law, court order, or to protect rights)");
        if (d.share_sale) recipients.push("In connection with a merger, acquisition, or sale of assets");

        return '<h2>7. Data Sharing & Disclosure</h2>' +
          '<p>We may share your personal information with:</p>' +
          '<ul>' + recipients.map(function(r) { return '<li>' + r + '</li>'; }).join('') + '</ul>' +
          '<p>We do not sell your personal information. We only share data as described above or with your consent.</p>';
      },
      "international_transfers": function(d) {
        return '<h2>8. International Data Transfers</h2>' +
          '<p>Your personal information may be transferred to and processed in countries other than your country of residence. ' +
          'These countries may have different data protection laws. We ensure appropriate safeguards are in place, including:</p>' +
          '<ul>' +
          '<li>EU Standard Contractual Clauses (SCCs) for transfers outside the EEA/UK</li>' +
          '<li>Adequacy decisions (where the destination country has adequate protection)</li>' +
          '<li>Binding Corporate Rules (for intra-group transfers)</li>' +
          '<li>Your explicit consent (where required)</li>' +
          '</ul>' +
          '<p>You can request a copy of the safeguards by contacting us.</p>';
      },
      "retention": function(d) {
        return '<h2>9. Data Retention</h2>' +
          '<p>We retain your personal information only as long as necessary for the purposes outlined in this policy, ' +
          'or as required by law. Our retention criteria include:</p>' +
          '<ul>' +
          '<li>Account data: Retained while your account is active, plus ' + esc(d.retention_account || "2") + ' years after closure</li>' +
          '<li>Transaction data: Retained for ' + esc(d.retention_transaction || "7") + ' years for legal/tax compliance</li>' +
          '<li>Marketing data: Retained until you unsubscribe or ' + esc(d.retention_marketing || "2") + ' years of inactivity</li>' +
          '<li>Analytics/technical data: Retained for ' + esc(d.retention_analytics || "26") + ' months</li>' +
          '<li>Support communications: Retained for ' + esc(d.retention_support || "3") + ' years</li>' +
          '</ul>' +
          '<p>When data is no longer needed, we securely delete or anonymize it.</p>';
      },
      "security": function(d) {
        return '<h2>10. Data Security</h2>' +
          '<p>We implement appropriate technical and organizational measures to protect your personal information against ' +
          'unauthorized access, alteration, disclosure, or destruction, including:</p>' +
          '<ul>' +
          '<li>Encryption in transit (TLS 1.2+) and at rest (AES-256)</li>' +
          '<li>Access controls (role-based access, multi-factor authentication)</li>' +
          '<li>Regular security assessments and penetration testing</li>' +
          '<li>Incident response plan and breach notification procedures</li>' +
          '<li>Employee training on data protection and security awareness</li>' +
          '</ul>' +
          '<p>While we strive to protect your data, no method of transmission or storage is 100% secure.</p>';
      },
      "user_rights": function(d) {
        var rights = [];
        if (d.right_access) rights.push("<strong>Access:</strong> Request a copy of your personal data");
        if (d.right_rectify) rights.push("<strong>Rectification:</strong> Correct inaccurate or incomplete data");
        if (d.right_erase) rights.push("<strong>Erasure (Right to be Forgotten):</strong> Request deletion of your data");
        if (d.right_restrict) rights.push("<strong>Restriction:</strong> Limit processing of your data");
        if (d.right_portability) rights.push("<strong>Portability:</strong> Receive your data in a structured, machine-readable format");
        if (d.right_object) rights.push("<strong>Objection:</strong> Object to processing based on legitimate interests or direct marketing");
        if (d.right_withdraw) rights.push("<strong>Withdraw Consent:</strong> Withdraw consent at any time (where consent is the basis)");
        if (d.right_complain) rights.push("<strong>Complaint:</strong> Lodge a complaint with a supervisory authority");

        return '<h2>11. Your Rights</h2>' +
          '<p>Depending on your jurisdiction, you may have the following rights regarding your personal information:</p>' +
          '<ul>' + rights.map(function(r) { return '<li>' + r + '</li>'; }).join('') + '</ul>' +
          '<p>To exercise your rights, contact us at ' + esc(d.dpo_email || "[privacy@company.com]") + '. ' +
          'We will respond within the legally required timeframe (typically 30 days).</p>';
      },
      "cookies": function(d) {
        return '<h2>12. Cookies & Tracking Technologies</h2>' +
          '<p>We use cookies and similar tracking technologies to:</p>' +
          '<ul>' +
          '<li><strong>Essential:</strong> Enable core functionality (security, authentication, session management)</li>' +
          '<li><strong>Analytics:</strong> Understand how visitors use our site (Google Analytics, etc.)</li>' +
          '<li><strong>Functional:</strong> Remember preferences (language, region, consent choices)</li>' +
          '<li><strong>Marketing:</strong> Deliver relevant ads and measure campaign effectiveness</li>' +
          '</ul>' +
          '<p>You can manage cookie preferences through our cookie banner or your browser settings. ' +
          'Disabling essential cookies may impair site functionality.</p>' +
          '<p>For more details, see our <a href="' + esc(d.cookie_policy_url || "[Cookie Policy URL]") + '">Cookie Policy</a>.</p>';
      },
      "children": function(d) {
        return '<h2>13. Children\'s Privacy</h2>' +
          '<p>Our services are not directed to children under ' + esc(d.children_age || "16") + ' years of age. ' +
          'We do not knowingly collect personal information from children. ' +
          'If you believe we have collected data from a child, please contact us immediately ' +
          'and we will delete it promptly.</p>' +
          '<p>If you are a parent or guardian and discover your child has provided us with personal information, ' +
          'please contact us at ' + esc(d.dpo_email || "[privacy@company.com]") + '.</p>';
      },
      "changes": function(d) {
        return '<h2>14. Changes to This Policy</h2>' +
          '<p>We may update this privacy policy from time to time to reflect changes in our practices, ' +
          'technology, or legal requirements. When we make material changes, we will:</p>' +
          '<ul>' +
          '<li>Post the updated policy on this page with a revised effective date</li>' +
          '<li>Notify you via email or prominent notice on our website</li>' +
          '<li>Obtain your consent where required by law</li>' +
          '</ul>' +
          '<p>We encourage you to review this policy periodically. ' +
          'Your continued use of our services after changes constitutes acceptance of the updated policy.</p>';
      },
      "contact": function(d) {
        return '<h2>15. Contact Us</h2>' +
          '<p>If you have questions, concerns, or requests regarding this privacy policy or your personal information, please contact us:</p>' +
          '<ul>' +
          '<li><strong>Email:</strong> ' + esc(d.dpo_email || "[privacy@company.com]") + '</li>' +
          '<li><strong>Postal Address:</strong> ' + esc(d.company_address || "[Company Address]") + '</li>' +
          (d.contact_phone ? '<li><strong>Phone:</strong> ' + esc(d.contact_phone) + '</li>' : '') +
          '</ul>' +
          '<p>We aim to respond to all inquiries within ' + esc(d.response_time || "30") + ' days.</p>';
      }
    };

    return templates[sectionId] ? templates[sectionId](formData) : '';
  }

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Configuration</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="pp-company"><span>company name</span></label>' +
      '<input class="inp" id="pp-company" type="text" placeholder="Acme Inc.">' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="pp-website"><span>website URL</span></label>' +
      '<input class="inp" id="pp-website" type="url" placeholder="https://example.com">' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="pp-address"><span>company address</span></label>' +
      '<textarea class="tinp" id="pp-address" rows="2" placeholder="123 Main St, City, State, ZIP, Country"></textarea>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="pp-dpo-email"><span>privacy contact email</span></label>' +
      '<input class="inp" id="pp-dpo-email" type="email" placeholder="privacy@example.com">' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="pp-dpo-name"><span>DPO name (optional)</span></label>' +
      '<input class="inp" id="pp-dpo-name" type="text" placeholder="Jane Smith">' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="pp-contact-phone"><span>contact phone (optional)</span></label>' +
      '<input class="inp" id="pp-contact-phone" type="tel" placeholder="+1 555 0100">' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="pp-cookie-url"><span>cookie policy URL (optional)</span></label>' +
      '<input class="inp" id="pp-cookie-url" type="url" placeholder="https://example.com/cookie-policy">' +
      '</div>' +

      '<div class="seg">' +
      '<div class="seg-h"><span>regulations</span></div>' +
      '<div class="seg-b">' +
      Object.keys(REGULATIONS).map(function(key) {
        var reg = REGULATIONS[key];
        return '<label class="chk"><input type="checkbox" name="pp-regulation" value="' + key + '" ' + (key === "GDPR" ? "checked" : "") + '> ' + reg.name + ' <span style="color:var(--ink-faint)">(' + reg.regions.join(", ") + ')</span></label>';
      }).join('') +
      '</div>' +
      '</div>' +

      '<div class="seg" style="margin-top:14px">' +
      '<div class="seg-h"><span>sections to include</span></div>' +
      '<div class="seg-b" id="pp-sections-list">' +
      SECTIONS.map(function(s) {
        return '<label class="chk"><input type="checkbox" name="pp-section" value="' + s.id + '" ' + (s.default ? "checked" : "") + ' ' + (s.required ? 'disabled' : '') + '> ' + s.title + (s.required ? ' <span class="tag tag--live">required</span>' : '') + '</label>';
      }).join('') +
      '</div>' +
      '</div>' +

      '<div class="seg" style="margin-top:14px">' +
      '<div class="seg-h"><span>data collection</span></div>' +
      '<div class="seg-b">' +
      '<label class="chk"><input type="checkbox" name="pp-collect" value="identity" checked> Identity (name, email, phone)</label>' +
      '<label class="chk"><input type="checkbox" name="pp-collect" value="contact"> Contact (address, billing)</label>' +
      '<label class="chk"><input type="checkbox" name="pp-collect" value="financial"> Financial (payment, billing)</label>' +
      '<label class="chk"><input type="checkbox" name="pp-collect" value="technical"> Technical (IP, browser, cookies)</label>' +
      '<label class="chk"><input type="checkbox" name="pp-collect" value="usage"> Usage (pages, features, sessions)</label>' +
      '<label class="chk"><input type="checkbox" name="pp-collect" value="profile"> Profile (preferences, interests)</label>' +
      '<label class="chk"><input type="checkbox" name="pp-collect" value="marketing"> Marketing (preferences, campaigns)</label>' +
      '<label class="chk"><input type="checkbox" name="pp-collect" value="sensitive"> Special category (health, biometric)</label>' +
      '</div>' +
      '</div>' +

      '<div class="seg" style="margin-top:14px">' +
      '<div class="seg-h"><span>collection methods</span></div>' +
      '<div class="seg-b">' +
      '<label class="chk"><input type="checkbox" name="pp-method" value="direct" checked> Direct (forms, registration, purchases)</label>' +
      '<label class="chk"><input type="checkbox" name="pp-method" value="auto" checked> Automatic (cookies, analytics, logs)</label>' +
      '<label class="chk"><input type="checkbox" name="pp-method" value="third_party"> Third parties (ads, social, data providers)</label>' +
      '<label class="chk"><input type="checkbox" name="pp-method" value="public"> Public sources</label>' +
      '</div>' +
      '</div>' +

      '<div class="seg" style="margin-top:14px">' +
      '<div class="seg-h"><span>purposes</span></div>' +
      '<div class="seg-b">' +
      '<label class="chk"><input type="checkbox" name="pp-purpose" value="service" checked> Provide & improve services</label>' +
      '<label class="chk"><input type="checkbox" name="pp-purpose" value="account" checked> Account management</label>' +
      '<label class="chk"><input type="checkbox" name="pp-purpose" value="transaction" checked> Process transactions</label>' +
      '<label class="chk"><input type="checkbox" name="pp-purpose" value="support" checked> Customer support</label>' +
      '<label class="chk"><input type="checkbox" name="pp-purpose" value="marketing"> Marketing (with consent)</label>' +
      '<label class="chk"><input type="checkbox" name="pp-purpose" value="analytics" checked> Analytics & UX improvement</label>' +
      '<label class="chk"><input type="checkbox" name="pp-purpose" value="security" checked> Fraud prevention & security</label>' +
      '<label class="chk"><input type="checkbox" name="pp-purpose" value="legal" checked> Legal compliance</label>' +
      '</div>' +
      '</div>' +

      '<div class="seg" style="margin-top:14px">' +
      '<div class="seg-h"><span>legal basis</span></div>' +
      '<div class="seg-b">' +
      '<label class="chk"><input type="checkbox" name="pp-basis" value="consent" checked> Consent</label>' +
      '<label class="chk"><input type="checkbox" name="pp-basis" value="contract" checked> Contract</label>' +
      '<label class="chk"><input type="checkbox" name="pp-basis" value="legal"> Legal obligation</label>' +
      '<label class="chk"><input type="checkbox" name="pp-basis" value="vital"> Vital interests</label>' +
      '<label class="chk"><input type="checkbox" name="pp-basis" value="public"> Public task</label>' +
      '<label class="chk"><input type="checkbox" name="pp-basis" value="legitimate" checked> Legitimate interests</label>' +
      '</div>' +
      '</div>' +

      '<div class="seg" style="margin-top:14px">' +
      '<div class="seg-h"><span>data sharing</span></div>' +
      '<div class="seg-b">' +
      '<label class="chk"><input type="checkbox" name="pp-share" value="processors" checked> Service providers/processors</label>' +
      '<label class="chk"><input type="checkbox" name="pp-share" value="affiliates"> Affiliates/subsidiaries</label>' +
      '<label class="chk"><input type="checkbox" name="pp-share" value="partners"> Business partners (with consent)</label>' +
      '<label class="chk"><input type="checkbox" name="pp-share" value="legal" checked> Legal authorities</label>' +
      '<label class="chk"><input type="checkbox" name="pp-share" value="sale"> Merger/acquisition/sale</label>' +
      '</div>' +
      '</div>' +

      '<div class="seg" style="margin-top:14px">' +
      '<div class="seg-h"><span>retention periods (years)</span></div>' +
      '<div class="seg-b">' +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="pp-ret-account"><span>account data</span></label><input class="inp" id="pp-ret-account" type="number" min="0" value="2"></div>' +
      '<div class="field"><label class="lbl" for="pp-ret-transaction"><span>transaction data</span></label><input class="inp" id="pp-ret-transaction" type="number" min="0" value="7"></div>' +
      '<div class="field"><label class="lbl" for="pp-ret-marketing"><span>marketing data</span></label><input class="inp" id="pp-ret-marketing" type="number" min="0" value="2"></div>' +
      '<div class="field"><label class="lbl" for="pp-ret-analytics"><span>analytics data</span></label><input class="inp" id="pp-ret-analytics" type="number" min="0" value="2"></div>' +
      '<div class="field"><label class="lbl" for="pp-ret-support"><span>support data</span></label><input class="inp" id="pp-ret-support" type="number" min="0" value="3"></div>' +
      '</div>' +
      '</div>' +
      '</div>' +

      '<div class="seg" style="margin-top:14px">' +
      '<div class="seg-h"><span>rights to include</span></div>' +
      '<div class="seg-b">' +
      '<label class="chk"><input type="checkbox" name="pp-right" value="access" checked> Access</label>' +
      '<label class="chk"><input type="checkbox" name="pp-right" value="rectify" checked> Rectification</label>' +
      '<label class="chk"><input type="checkbox" name="pp-right" value="erase" checked> Erasure</label>' +
      '<label class="chk"><input type="checkbox" name="pp-right" value="restrict" checked> Restriction</label>' +
      '<label class="chk"><input type="checkbox" name="pp-right" value="portability" checked> Portability</label>' +
      '<label class="chk"><input type="checkbox" name="pp-right" value="object" checked> Objection</label>' +
      '<label class="chk"><input type="checkbox" name="pp-right" value="withdraw" checked> Withdraw consent</label>' +
      '<label class="chk"><input type="checkbox" name="pp-right" value="complain" checked> Complain to authority</label>' +
      '</div>' +
      '</div>' +

      '<div class="seg" style="margin-top:14px">' +
      '<div class="seg-h"><span>children</span></div>' +
      '<div class="seg-b">' +
      '<label class="chk"><input type="checkbox" name="pp-children" value="enabled" checked> Include children\'s privacy section</label>' +
      '<div class="field" style="margin-top:8px"><label class="lbl" for="pp-children-age"><span>age threshold</span></label><input class="inp" id="pp-children-age" type="number" min="13" max="18" value="16"></div>' +
      '</div>' +
      '</div>' +

      '<div class="seg" style="margin-top:14px">' +
      '<div class="seg-h"><span>cookies</span></div>' +
      '<div class="seg-b">' +
      '<label class="chk"><input type="checkbox" name="pp-cookies" value="enabled" checked> Include cookies section</label>' +
      '</div>' +
      '</div>' +

      '<div class="seg" style="margin-top:14px">' +
       '<div class="seg-h"><label for="pp-response-time">response time (days)</label></div>' +
      '<div class="seg-b">' +
      '<input class="inp" id="pp-response-time" type="number" min="1" max="90" value="30" style="width:80px"> ' +
      '<span class="hint">Timeframe to respond to data subject requests</span>' +
      '</div>' +
      '</div>' +

      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="pp-generate">Generate Policy</button>' +
      '<button class="btn" type="button" id="pp-reset">Reset</button>' +
      '</div>' +

      '</div>' +
      '</div>' +

      '<div class="pane">' +
      '<div class="pane-h"><b>Preview</b></div>' +
      '<div class="pane-b">' +

      '<div class="callout" data-tone="warn" id="pp-disclaimer" hidden>' +
      '<strong>Disclaimer:</strong> This generator creates a privacy policy template based on your inputs. ' +
      'It is not legal advice. Have a qualified attorney review the final policy before publishing. ' +
      'Laws vary by jurisdiction and change over time.' +
      '</div>' +

      '<div class="out" id="pp-output"></div>' +

      '<div class="btn-row" style="margin-top:14px">' +
      '<button class="btn btn--primary" type="button" id="pp-copy-html">Copy HTML</button>' +
      '<button class="btn" type="button" id="pp-copy-text">Copy Text</button>' +
      '<button class="btn" type="button" id="pp-download">Download .html</button>' +
      '</div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      company: root.querySelector("#pp-company"),
      website: root.querySelector("#pp-website"),
      address: root.querySelector("#pp-address"),
      dpoEmail: root.querySelector("#pp-dpo-email"),
      dpoName: root.querySelector("#pp-dpo-name"),
      contactPhone: root.querySelector("#pp-contact-phone"),
      cookieUrl: root.querySelector("#pp-cookie-url"),
      sectionsList: root.querySelector("#pp-sections-list"),
      generate: root.querySelector("#pp-generate"),
      reset: root.querySelector("#pp-reset"),
      disclaimer: root.querySelector("#pp-disclaimer"),
      output: root.querySelector("#pp-output"),
      copyHtml: root.querySelector("#pp-copy-html"),
      copyText: root.querySelector("#pp-copy-text"),
      download: root.querySelector("#pp-download")
    };

    function collectFormData() {
      var data = {
        company_name: el.company.value,
        website_url: el.website.value,
        company_address: el.address.value,
        dpo_email: el.dpoEmail.value,
        dpo_name: el.dpoName.value,
        contact_phone: el.contactPhone.value,
        cookie_policy_url: el.cookieUrl.value,
        regulations: [],
        sections: [],
        collect_identity: false,
        collect_contact: false,
        collect_financial: false,
        collect_technical: false,
        collect_usage: false,
        collect_profile: false,
        collect_marketing: false,
        collect_sensitive: false,
        method_direct: false,
        method_auto: false,
        method_third_party: false,
        method_public: false,
        purpose_service: false,
        purpose_account: false,
        purpose_transaction: false,
        purpose_support: false,
        purpose_marketing: false,
        purpose_analytics: false,
        purpose_security: false,
        purpose_legal: false,
        basis_consent: false,
        basis_contract: false,
        basis_legal: false,
        basis_vital: false,
        basis_public: false,
        basis_legitimate: false,
        share_processors: false,
        share_affiliates: false,
        share_partners: false,
        share_legal: false,
        share_sale: false,
        retention_account: 2,
        retention_transaction: 7,
        retention_marketing: 2,
        retention_analytics: 2,
        retention_support: 3,
        right_access: false,
        right_rectify: false,
        right_erase: false,
        right_restrict: false,
        right_portability: false,
        right_object: false,
        right_withdraw: false,
        right_complain: false,
        children_enabled: false,
        children_age: 16,
        cookies_enabled: false,
        cookie_policy_url: "",
        response_time: 30
      };

      // Regulations
      root.querySelectorAll('input[name="pp-regulation"]:checked').forEach(function(cb) {
        data.regulations.push(cb.value);
      });

      // Sections
      root.querySelectorAll('input[name="pp-section"]:checked').forEach(function(cb) {
        data.sections.push(cb.value);
      });

      // Collection
      root.querySelectorAll('input[name="pp-collect"]:checked').forEach(function(cb) {
        data["collect_" + cb.value] = true;
      });

      // Methods
      root.querySelectorAll('input[name="pp-method"]:checked').forEach(function(cb) {
        data["method_" + cb.value] = true;
      });

      // Purposes
      root.querySelectorAll('input[name="pp-purpose"]:checked').forEach(function(cb) {
        data["purpose_" + cb.value] = true;
      });

      // Legal basis
      root.querySelectorAll('input[name="pp-basis"]:checked').forEach(function(cb) {
        data["basis_" + cb.value] = true;
      });

      // Sharing
      root.querySelectorAll('input[name="pp-share"]:checked').forEach(function(cb) {
        data["share_" + cb.value] = true;
      });

      // Retention
      data.retention_account = parseInt(root.querySelector("#pp-ret-account").value) || 2;
      data.retention_transaction = parseInt(root.querySelector("#pp-ret-transaction").value) || 7;
      data.retention_marketing = parseInt(root.querySelector("#pp-ret-marketing").value) || 2;
      data.retention_analytics = parseInt(root.querySelector("#pp-ret-analytics").value) || 2;
      data.retention_support = parseInt(root.querySelector("#pp-ret-support").value) || 3;

      // Rights
      root.querySelectorAll('input[name="pp-right"]:checked').forEach(function(cb) {
        data["right_" + cb.value] = true;
      });

      // Children
      data.children_enabled = root.querySelector("#pp-children-enabled").checked;
      data.children_age = parseInt(root.querySelector("#pp-children-age").value) || 16;

      // Cookies
      data.cookies_enabled = root.querySelector("#pp-cookies-enabled").checked;
      data.cookie_policy_url = root.querySelector("#pp-cookie-url").value;

      // Response time
      data.response_time = parseInt(root.querySelector("#pp-response-time").value) || 30;

      return data;
    }

    function generate() {
      var data = collectFormData();

      if (!data.company_name) {
        TK.toast("Enter a company name");
        el.company.focus();
        return;
      }
      if (!data.dpo_email) {
        TK.toast("Enter a privacy contact email");
        el.dpoEmail.focus();
        return;
      }

      var html = '<!DOCTYPE html>\n<html lang="en">\n<head>\n' +
        '<meta charset="utf-8">\n' +
        '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
        '<title>Privacy Policy — ' + esc(data.company_name) + '</title>\n' +
        '<style>\n' +
        'body { font-family: system-ui, sans-serif; line-height: 1.6; max-width: 800px; margin: 0 auto; padding: 2rem; color: #111; }\n' +
        'h1 { color: #111; border-bottom: 2px solid #333; padding-bottom: 0.5rem; }\n' +
        'h2 { color: #333; margin-top: 2rem; }\n' +
        'ul { margin: 1rem 0; padding-left: 1.5rem; }\n' +
        'li { margin: 0.5rem 0; }\n' +
        'strong { color: #111; }\n' +
        'a { color: #0066cc; }\n' +
        '.meta { color: #666; font-size: 0.9rem; margin-bottom: 2rem; }\n' +
        '</style>\n' +
        '</head>\n<body>\n' +
        '<h1>Privacy Policy</h1>\n' +
        '<p class="meta">Effective Date: ' + new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) + '<br>' +
        'Company: ' + esc(data.company_name) + '<br>' +
        'Last Updated: ' + new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) + '</p>\n';

      // Generate each selected section
      var orderedSections = data.sections.length ? data.sections : SECTIONS.map(function(s) { return s.id; });
      orderedSections.forEach(function(sectionId) {
        html += getSectionContent(sectionId, data);
      });

      html += '</body>\n</html>';

      el.output.textContent = html;
      el.disclaimer.hidden = false;
      TK.toast("Policy generated");
    }

    function copyHtml() {
      if (el.output.textContent) TK.copyFrom(el.copyHtml, el.output.textContent);
    }

    function copyText() {
      if (el.output.textContent) {
        // Strip HTML tags for plain text
        var text = el.output.textContent
          .replace(/<[^>]+>/g, "")
          .replace(/&nbsp;/g, " ")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'")
          .replace(/&amp;/g, "&");
        TK.copyFrom(el.copyText, text);
      }
    }

    function downloadHtml() {
      if (!el.output.textContent) return;
      var blob = new Blob([el.output.textContent], { type: "text/html" });
      TK.download("privacy-policy.html", blob, "text/html");
    }

    function reset() {
      el.company.value = "";
      el.website.value = "";
      el.address.value = "";
      el.dpoEmail.value = "";
      el.dpoName.value = "";
      el.contactPhone.value = "";
      el.cookieUrl.value = "";
      // Reset all checkboxes to defaults
      root.querySelectorAll('input[type="checkbox"]').forEach(function(cb) {
        if (cb.hasAttribute("checked") || cb.defaultChecked) cb.checked = true;
        else cb.checked = false;
      });
      // Reset retention fields
      root.querySelector("#pp-ret-account").value = "2";
      root.querySelector("#pp-ret-transaction").value = "7";
      root.querySelector("#pp-ret-marketing").value = "2";
      root.querySelector("#pp-ret-analytics").value = "2";
      root.querySelector("#pp-ret-support").value = "3";
      root.querySelector("#pp-children-age").value = "16";
      root.querySelector("#pp-response-time").value = "30";

      el.output.textContent = "";
      el.disclaimer.hidden = true;
    }

    el.generate.addEventListener("click", generate);
    el.reset.addEventListener("click", reset);
    el.copyHtml.addEventListener("click", copyHtml);
    el.copyText.addEventListener("click", copyText);
    el.download.addEventListener("click", downloadHtml);

    el.disclaimer.hidden = true;
  }

  TK.mount("privacy-policy-generator", render);
})();
