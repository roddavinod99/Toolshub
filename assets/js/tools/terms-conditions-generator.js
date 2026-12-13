/* ==========================================================================
   Devstackio Tools — Terms & Conditions Generator
   Terms of service for SaaS, e-commerce, marketplaces, and apps with
   customizable clauses. Generate TOS for your business.
   ========================================================================== */

(function () {
  "use strict";

  var BUSINESS_TYPES = {
    "saas": { name: "SaaS / Software Service", description: "Subscription software, APIs, platforms" },
    "ecommerce": { name: "E-commerce / Retail", description: "Online stores, physical/digital goods" },
    "marketplace": { name: "Marketplace / Platform", description: "Two-sided platforms, connecting buyers/sellers" },
    "app": { name: "Mobile / Desktop App", description: "Downloadable applications" },
    "content": { name: "Content / Media", description: "Blogs, news, streaming, courses" },
    "service": { name: "Professional Services", description: "Consulting, agencies, freelancers" },
    "other": { name: "Other", description: "Custom business type" }
  };

  var JURISDICTIONS = {
    "US": { name: "United States (Federal)", courts: "Federal/State courts" },
    "CA": { name: "California", courts: "California courts" },
    "NY": { name: "New York", courts: "New York courts" },
    "UK": { name: "United Kingdom", courts: "English courts" },
    "EU": { name: "European Union", courts: "Member state courts" },
    "CA_CA": { name: "Canada", courts: "Canadian courts" },
    "AU": { name: "Australia", courts: "Australian courts" },
    "OTHER": { name: "Other / Custom", courts: "Specify below" }
  };

  var SECTIONS = [
    { id: "acceptance", title: "Acceptance of Terms", required: true, default: true },
    { id: "definitions", title: "Definitions", required: true, default: true },
    { id: "account", title: "Account Registration", required: false, default: true },
    { id: "license", title: "License & Access", required: true, default: true },
    { id: "user_obligations", title: "User Obligations", required: true, default: true },
    { id: "content", title: "User Content", required: false, default: true },
    { id: "ip", title: "Intellectual Property", required: true, default: true },
    { id: "payments", title: "Payments & Billing", required: false, default: true },
    { id: "subscriptions", title: "Subscriptions & Renewals", required: false, default: true },
    { id: "refunds", title: "Refunds & Cancellations", required: false, default: true },
    { id: "warranty", title: "Warranties & Disclaimers", required: true, default: true },
    { id: "limitation", title: "Limitation of Liability", required: true, default: true },
    { id: "indemnification", title: "Indemnification", required: true, default: true },
    { id: "termination", title: "Termination", required: true, default: true },
    { id: "governing_law", title: "Governing Law & Disputes", required: true, default: true },
    { id: "changes", title: "Changes to Terms", required: true, default: true },
    { id: "contact", title: "Contact Information", required: true, default: true }
  ];

  var SECTION_REQUIRED_BY_TYPE = {
    "saas": ["account", "subscriptions", "payments", "refunds", "content"],
    "ecommerce": ["payments", "refunds", "shipping"],
    "marketplace": ["account", "content", "payments", "seller_terms"],
    "app": ["account", "license", "content"],
    "content": ["license", "content", "subscriptions"],
    "service": ["payments", "content", "termination"],
    "other": []
  };

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function nl2br(s) {
    return String(s).replace(/\n/g, "<br>");
  }

  function getSectionContent(sectionId, formData) {
    var templates = {
      "acceptance": function(d) {
        return '<h2>1. Acceptance of Terms</h2>' +
          '<p>By accessing or using ' + esc(d.service_name || "[Service Name]") + ' (the "Service"), operated by ' +
          esc(d.company_name || "[Company Name]") + ' ("Company", "we", "our", "us"), you agree to be bound by these Terms of Service ("Terms"). ' +
          'If you do not agree to all terms, you may not use the Service.</p>' +
          '<p>These Terms constitute a legally binding agreement between you ("User", "you", "your") and the Company. ' +
          'If you are using the Service on behalf of an organization, you represent that you have authority to bind that organization to these Terms.</p>' +
          '<p>We may modify these Terms at any time. Your continued use after changes constitutes acceptance.</p>';
      },
      "definitions": function(d) {
        return '<h2>2. Definitions</h2>' +
          '<ul>' +
          '<li><strong>"Service":</strong> ' + esc(d.service_name || "[Service Name]") + ' and all related websites, applications, APIs, and services</li>' +
          '<li><strong>"User/You":</strong> The individual or entity accessing or using the Service</li>' +
          '<li><strong>"Account":</strong> Your registered account for accessing the Service</li>' +
          '<li><strong>"Content":</strong> All text, images, audio, video, code, data, and materials on or through the Service</li>' +
          '<li><strong>"User Content":</strong> Content submitted, uploaded, or generated by you</li>' +
          '<li><strong>"Fees":</strong> All charges for use of the Service, including subscriptions, transactions, and add-ons</li>' +
          '</ul>';
      },
      "account": function(d) {
        return '<h2>3. Account Registration</h2>' +
          '<p><strong>Eligibility:</strong> You must be at least ' + esc(d.min_age || "18") + ' years old. By registering, you represent that you meet this requirement.</p>' +
          '<p><strong>Registration:</strong> You must provide accurate, complete, and current information. You may not use another\'s identity or a false identity.</p>' +
          '<p><strong>Credentials:</strong> You are responsible for maintaining the confidentiality of your login credentials. You are responsible for all activity under your Account.</p>' +
          '<p><strong>Security:</strong> Notify us immediately of any unauthorized use. We are not liable for losses from unauthorized access due to your failure to secure credentials.</p>' +
          '<p><strong>One Account:</strong> You may only create one Account per person/entity unless otherwise permitted.</p>';
      },
      "license": function(d) {
        return '<h2>4. License & Access</h2>' +
          '<p><strong>Grant:</strong> Subject to these Terms, we grant you a limited, non-exclusive, non-transferable, revocable license to access and use the Service for your personal or internal business purposes.</p>' +
          '<p><strong>Restrictions:</strong> You may not:</p>' +
          '<ul>' +
          '<li>Copy, modify, distribute, sell, or lease any part of the Service</li>' +
          '<li>Reverse engineer, decompile, or attempt to derive source code</li>' +
          '<li>Remove or alter any proprietary notices</li>' +
          '<li>Use the Service for any unlawful or unauthorized purpose</li>' +
          '<li>Interfere with or disrupt the Service\'s integrity or performance</li>' +
          '<li>Access the Service through automated means (scraping, bots) without permission</li>' +
          '</ul>' +
          '<p><strong>Reservation:</strong> We reserve all rights not expressly granted. The Service is protected by copyright, trademark, and other laws.</p>';
      },
      "user_obligations": function(d) {
        return '<h2>5. User Obligations</h2>' +
          '<p>You agree to:</p>' +
          '<ul>' +
          '<li>Comply with all applicable laws and regulations</li>' +
          '<li>Provide accurate and current information</li>' +
          '<li>Not use the Service to harm others or violate rights</li>' +
          '<li>Not transmit viruses, malware, or harmful code</li>' +
          '<li>Not attempt to gain unauthorized access to any systems</li>' +
          '<li>Not interfere with other users\' enjoyment of the Service</li>' +
          '</ul>' +
          '<p>Violation may result in immediate termination of your access.</p>';
      },
      "content": function(d) {
        return '<h2>6. User Content</h2>' +
          '<p><strong>Ownership:</strong> You retain ownership of your User Content. By submitting Content, you grant us a worldwide, non-exclusive, royalty-free, sublicensable license to use, reproduce, modify, adapt, publish, translate, distribute, and display it in connection with the Service.</p>' +
          '<p><strong>Responsibility:</strong> You are solely responsible for your Content. You represent that you own or have rights to all Content you submit, and that it does not violate any rights or laws.</p>' +
          '<p><strong>Moderation:</strong> We may (but are not obligated to) monitor, review, edit, or remove Content that violates these Terms or is otherwise objectionable.</p>' +
          '<p><strong>Removal:</strong> You may delete your Content, but cached copies may persist. Other users may have copied your Content before removal.</p>';
      },
      "ip": function(d) {
        return '<h2>7. Intellectual Property</h2>' +
          '<p>The Service and all Content (excluding User Content), including text, graphics, logos, trademarks, software, algorithms, and design, are owned by or licensed to the Company and protected by intellectual property laws.</p>' +
          '<p>These Terms do not grant you any rights to the Company\'s trademarks, service marks, or logos. You may not use them without prior written consent.</p>' +
          '<p>Feedback you provide (suggestions, bug reports, ideas) may be used by us without restriction or compensation.</p>';
      },
      "payments": function(d) {
        return '<h2>8. Payments & Billing</h2>' +
          '<p><strong>Fees:</strong> You agree to pay all Fees for your use of the Service. Fees are stated at purchase and may include taxes.</p>' +
          '<p><strong>Payment Methods:</strong> We accept ' + esc(d.payment_methods || "major credit cards, PayPal, bank transfer") + '. You authorize us to charge your chosen method.</p>' +
          '<p><strong>Failed Payments:</strong> If payment fails, we may suspend access until payment is received. You are responsible for any collection costs.</p>' +
          '<p><strong>Price Changes:</strong> We may change Fees with ' + esc(d.price_change_notice || "30") + ' days\' notice. Continued use constitutes acceptance.</p>' +
          '<p><strong>Taxes:</strong> You are responsible for all applicable taxes. We may withhold taxes as required by law.</p>';
      },
      "subscriptions": function(d) {
        return '<h2>9. Subscriptions & Renewals</h2>' +
          '<p><strong>Auto-Renewal:</strong> Subscriptions automatically renew unless cancelled at least ' + esc(d.renewal_notice || "24 hours") + ' before the end of the current period.</p>' +
          '<p><strong>Cancellation:</strong> You may cancel at any time. Access continues until the end of the paid period. No refunds for partial periods unless required by law.</p>' +
          '<p><strong>Free Trials:</strong> Trials convert to paid subscriptions automatically unless cancelled before trial ends. We may require payment info upfront.</p>' +
          '<p><strong>Plan Changes:</strong> Upgrades take effect immediately; downgrades take effect at next renewal. Prorated charges/credits apply.</p>';
      },
      "refunds": function(d) {
        var policy = d.refund_policy || "Refunds are provided at our discretion. Generally, we offer refunds within " + esc(d.refund_days || "14") + " days of purchase for unused services. Contact support to request a refund.";
        return '<h2>10. Refunds & Cancellations</h2>' +
          '<p>' + policy + '</p>' +
          '<p>Refunds are issued to the original payment method. Processing may take 5-10 business days.</p>' +
          '<p>We reserve the right to refuse refunds for: violation of Terms, fraud, or services substantially used.</p>';
      },
      "warranty": function(d) {
        return '<h2>11. Warranties & Disclaimers</h2>' +
          '<p><strong>No Warranties:</strong> The Service is provided "AS IS" and "AS AVAILABLE" without warranties of any kind, either express or implied, including but not limited to:</p>' +
          '<ul>' +
          '<li>Merchantability, fitness for a particular purpose, or non-infringement</li>' +
          '<li>Accuracy, reliability, or completeness of Content</li>' +
          '<li>Uninterrupted, timely, secure, or error-free access</li>' +
          '<li>Correction of defects</li>' +
          '</ul>' +
          '<p>We do not warrant that the Service will meet your requirements or operate without interruption.</p>';
      },
      "limitation": function(d) {
        return '<h2>12. Limitation of Liability</h2>' +
          '<p>To the maximum extent permitted by law:</p>' +
          '<ul>' +
          '<li>The Company shall not be liable for any indirect, incidental, special, consequential, or punitive damages (including lost profits, data, or business opportunities)</li>' +
          '<li>Total liability shall not exceed the greater of (a) Fees paid in the 12 months preceding the claim, or (b) ' + esc(d.liability_cap || "100 USD") + '</li>' +
          '<li>This limitation applies regardless of legal theory (contract, tort, negligence, strict liability)</li>' +
          '</ul>' +
          '<p>Some jurisdictions do not allow limitation of certain damages, so some limitations may not apply to you.</p>';
      },
      "indemnification": function(d) {
        return '<h2>13. Indemnification</h2>' +
          '<p>You agree to indemnify, defend, and hold harmless the Company and its officers, directors, employees, and agents from and against any claims, damages, losses, liabilities, costs, and expenses (including reasonable attorneys\' fees) arising from:</p>' +
          '<ul>' +
          '<li>Your use of the Service in violation of these Terms</li>' +
          '<li>Your User Content</li>' +
          '<li>Your violation of any third-party rights (IP, privacy, etc.)</li>' +
          '<li>Your breach of these Terms</li>' +
          '</ul>' +
          '<p>We reserve the right to assume exclusive defense of any claim at your expense.</p>';
      },
      "termination": function(d) {
        return '<h2>14. Termination</h2>' +
          '<p><strong>By You:</strong> You may terminate your Account at any time by contacting us or using the account deletion feature.</p>' +
          '<p><strong>By Us:</strong> We may suspend or terminate your access immediately, with or without notice, for:</p>' +
          '<ul>' +
          '<li>Breach of these Terms</li>' +
          '<li>Fraud, abuse, or illegal activity</li>' +
          '<li>Non-payment of Fees</li>' +
          '<li>Extended inactivity (' + esc(d.inactivity_period || "12 months") + ' or more)</li>' +
          '<li>Legal or regulatory requirements</li>' +
          '</ul>' +
          '<p><strong>Effect:</strong> Upon termination, your license ends immediately. Provisions that should survive (IP, liability, indemnification) remain in effect.</p>';
      },
      "governing_law": function(d) {
        return '<h2>15. Governing Law & Dispute Resolution</h2>' +
          '<p><strong>Governing Law:</strong> These Terms are governed by the laws of ' + esc(d.governing_law || "Delaware, United States") + ', without regard to conflict of laws principles.</p>' +
          '<p><strong>Dispute Resolution:</strong> Any dispute shall be resolved by ' + esc(d.dispute_method || "binding arbitration") + ' in ' + esc(d.arbitration_location || "the user's county") + ', administered by ' + esc(d.arbitration_provider || "JAMS") + ' under its rules. The language shall be English.</p>' +
          '<p><strong>Class Action Waiver:</strong> Disputes shall be resolved individually, not as a class action or representative proceeding.</p>' +
          '<p><strong>Jurisdiction:</strong> If arbitration is unenforceable, disputes shall be brought in the courts of ' + esc(d.court_location || "Delaware") + '. You consent to personal jurisdiction there.</p>';
      },
      "changes": function(d) {
        return '<h2>16. Changes to Terms</h2>' +
          '<p>We may modify these Terms at any time. Material changes will be communicated via:</p>' +
          '<ul>' +
          '<li>Email to your registered address</li>' +
          '<li>Prominent notice on the Service</li>' +
          '<li>In-app notification</li>' +
          '</ul>' +
          '<p>Changes take effect ' + esc(d.changes_effective || "immediately upon posting") + '. Your continued use constitutes acceptance. If you disagree, you must stop using the Service and may terminate your Account.</p>';
      },
      "contact": function(d) {
        return '<h2>17. Contact Information</h2>' +
          '<p>Questions about these Terms? Contact us:</p>' +
          '<ul>' +
          '<li><strong>Company:</strong> ' + esc(d.company_name || "[Company Name]") + '</li>' +
          '<li><strong>Email:</strong> ' + esc(d.legal_email || "[legal@company.com]") + '</li>' +
          '<li><strong>Address:</strong> ' + esc(d.company_address || "[Company Address]") + '</li>' +
          '</ul>' +
          '<p>We aim to respond within ' + esc(d.response_time || "30") + ' days.</p>';
      }
    };

    return templates[sectionId] ? templates[sectionId](formData) : '';
  }

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Configuration</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="tc-company"><span>company name</span></label>' +
      '<input class="inp" id="tc-company" type="text" placeholder="Acme Inc.">' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="tc-service"><span>service name</span></label>' +
      '<input class="inp" id="tc-service" type="text" placeholder="Acme Platform">' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="tc-type"><span>business type</span></label>' +
      '<select class="sel" id="tc-type">' +
      Object.keys(BUSINESS_TYPES).map(function(k) {
        var bt = BUSINESS_TYPES[k];
        return '<option value="' + k + '">' + bt.name + ' — ' + bt.description + '</option>';
      }).join('') +
      '</select>' +
      '<p class="hint">Affects which sections are recommended.</p>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="tc-email"><span>legal email</span></label>' +
      '<input class="inp" id="tc-email" type="email" placeholder="legal@example.com">' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="tc-address"><span>company address</span></label>' +
      '<textarea class="tinp" id="tc-address" rows="2" placeholder="123 Main St, City, State, ZIP, Country"></textarea>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="tc-jurisdiction"><span>governing jurisdiction</span></label>' +
      '<select class="sel" id="tc-jurisdiction">' +
      Object.keys(JURISDICTIONS).map(function(k) {
        var j = JURISDICTIONS[k];
        return '<option value="' + k + '">' + j.name + ' (' + j.courts + ')</option>';
      }).join('') +
      '</select>' +
      '</div>' +

      '<div class="field" id="tc-custom-jurisdiction" hidden>' +
      '<label class="lbl" for="tc-custom-law"><span>custom governing law</span></label>' +
      '<input class="inp" id="tc-custom-law" type="text" placeholder="e.g., State of New York, United States">' +
      '</div>' +

      '<div class="seg">' +
      '<div class="seg-h"><span>sections to include</span></div>' +
      '<div class="seg-b" id="tc-sections-list">' +
      SECTIONS.map(function(s) {
        return '<label class="chk"><input type="checkbox" name="tc-section" value="' + s.id + '" ' + (s.default ? "checked" : "") + ' ' + (s.required ? 'disabled' : '') + '> ' + s.title + (s.required ? ' <span class="tag tag--live">required</span>' : '') + '</label>';
      }).join('') +
      '</div>' +
      '</div>' +

      '<div class="seg" style="margin-top:14px">' +
      '<div class="seg-h"><span>key settings</span></div>' +
      '<div class="seg-b">' +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="tc-min-age"><span>min age</span></label><input class="inp" id="tc-min-age" type="number" min="13" max="21" value="18"></div>' +
      '<div class="field"><label class="lbl" for="tc-inactivity"><span>inactivity period (months)</span></label><input class="inp" id="tc-inactivity" type="number" min="1" max="60" value="12"></div>' +
      '</div>' +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="tc-liability-cap"><span>liability cap</span></label><input class="inp" id="tc-liability-cap" type="text" value="100 USD"></div>' +
      '<div class="field"><label class="lbl" for="tc-price-notice"><span>price change notice (days)</span></label><input class="inp" id="tc-price-notice" type="number" min="0" max="90" value="30"></div>' +
      '</div>' +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="tc-renewal-notice"><span>renewal notice (hours)</span></label><input class="inp" id="tc-renewal-notice" type="number" min="1" max="168" value="24"></div>' +
      '<div class="field"><label class="lbl" for="tc-refund-days"><span>refund window (days)</span></label><input class="inp" id="tc-refund-days" type="number" min="0" max="365" value="14"></div>' +
      '</div>' +
      '<div class="field"><label class="lbl" for="tc-payment-methods"><span>accepted payment methods</span></label><input class="inp" id="tc-payment-methods" type="text" value="Credit cards, PayPal, Bank transfer" style="width:100%"></div>' +
      '</div>' +
      '</div>' +

      '<div class="seg" style="margin-top:14px">' +
      '<div class="seg-h"><span>dispute resolution</span></div>' +
      '<div class="seg-b">' +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="tc-dispute-method"><span>method</span></label><select class="sel" id="tc-dispute-method"><option value="binding arbitration">Binding Arbitration</option><option value="mediation then arbitration">Mediation then Arbitration</option><option value="court">Court Litigation</option></select></div>' +
      '<div class="field"><label class="lbl" for="tc-arbitration-provider"><span>provider</span></label><input class="inp" id="tc-arbitration-provider" type="text" value="JAMS"></div>' +
      '</div>' +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="tc-arbitration-location"><span>location</span></label><input class="inp" id="tc-arbitration-location" type="text" value="User\'s county"></div>' +
      '<div class="field"><label class="lbl" for="tc-court-location"><span>fallback court</span></label><input class="inp" id="tc-court-location" type="text" value="Delaware"></div>' +
      '</div>' +
      '<label class="chk"><input type="checkbox" id="tc-class-action-waiver" checked> Class action waiver</label>' +
      '</div>' +
      '</div>' +

      '<div class="seg" style="margin-top:14px">' +
      '<div class="seg-h"><span>additional clauses</span></div>' +
      '<div class="seg-b">' +
      '<label class="chk"><input type="checkbox" id="tc-force-majeure" checked> Force majeure</label>' +
      '<label class="chk"><input type="checkbox" id="tc-severability" checked> Severability</label>' +
      '<label class="chk"><input type="checkbox" id="tc-entire-agreement" checked> Entire agreement</label>' +
      '<label class="chk"><input type="checkbox" id="tc-assignment" checked> Assignment restrictions</label>' +
      '<label class="chk"><input type="checkbox" id="tc-no-waiver" checked> No waiver</label>' +
      '<label class="chk"><input type="checkbox" id="tc-notices" checked> Notices provision</label>' +
      '</div>' +
      '</div>' +

      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="tc-generate">Generate Terms</button>' +
      '<button class="btn" type="button" id="tc-reset">Reset</button>' +
      '</div>' +

      '</div>' +
      '</div>' +

      '<div class="pane">' +
      '<div class="pane-h"><b>Preview</b></div>' +
      '<div class="pane-b">' +

      '<div class="callout" data-tone="warn" id="tc-disclaimer" hidden>' +
      '<strong>Disclaimer:</strong> This generator creates a Terms of Service template based on your inputs. ' +
      'It is not legal advice. Have a qualified attorney review the final terms before publishing. ' +
      'Laws vary by jurisdiction and business model.' +
      '</div>' +

      '<div class="out" id="tc-output"></div>' +

      '<div class="btn-row" style="margin-top:14px">' +
      '<button class="btn btn--primary" type="button" id="tc-copy-html">Copy HTML</button>' +
      '<button class="btn" type="button" id="tc-copy-text">Copy Text</button>' +
      '<button class="btn" type="button" id="tc-download">Download .html</button>' +
      '</div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      company: root.querySelector("#tc-company"),
      service: root.querySelector("#tc-service"),
      type: root.querySelector("#tc-type"),
      email: root.querySelector("#tc-email"),
      address: root.querySelector("#tc-address"),
      jurisdiction: root.querySelector("#tc-jurisdiction"),
      customJurisdiction: root.querySelector("#tc-custom-jurisdiction"),
      customLaw: root.querySelector("#tc-custom-law"),
      generate: root.querySelector("#tc-generate"),
      reset: root.querySelector("#tc-reset"),
      disclaimer: root.querySelector("#tc-disclaimer"),
      output: root.querySelector("#tc-output"),
      copyHtml: root.querySelector("#tc-copy-html"),
      copyText: root.querySelector("#tc-copy-text"),
      download: root.querySelector("#tc-download")
    };

    function collectFormData() {
      var data = {
        company_name: el.company.value,
        service_name: el.service.value,
        business_type: el.type.value,
        legal_email: el.email.value,
        company_address: el.address.value,
        jurisdiction: el.jurisdiction.value,
        custom_law: el.customLaw.value,
        sections: [],
        min_age: parseInt(root.querySelector("#tc-min-age").value) || 18,
        inactivity_period: parseInt(root.querySelector("#tc-inactivity").value) || 12,
        liability_cap: root.querySelector("#tc-liability-cap").value || "100 USD",
        price_change_notice: parseInt(root.querySelector("#tc-price-notice").value) || 30,
        renewal_notice: parseInt(root.querySelector("#tc-renewal-notice").value) || 24,
        refund_days: parseInt(root.querySelector("#tc-refund-days").value) || 14,
        payment_methods: root.querySelector("#tc-payment-methods").value || "Credit cards, PayPal, Bank transfer",
        dispute_method: root.querySelector("#tc-dispute-method").value,
        arbitration_provider: root.querySelector("#tc-arbitration-provider").value || "JAMS",
        arbitration_location: root.querySelector("#tc-arbitration-location").value || "User's county",
        court_location: root.querySelector("#tc-court-location").value || "Delaware",
        class_action_waiver: root.querySelector("#tc-class-action-waiver").checked,
        force_majeure: root.querySelector("#tc-force-majeure").checked,
        severability: root.querySelector("#tc-severability").checked,
        entire_agreement: root.querySelector("#tc-entire-agreement").checked,
        assignment: root.querySelector("#tc-assignment").checked,
        no_waiver: root.querySelector("#tc-no-waiver").checked,
        notices: root.querySelector("#tc-notices").checked,
        response_time: 30
      };

      // Collect sections
      root.querySelectorAll('input[name="tc-section"]:checked').forEach(function(cb) {
        data.sections.push(cb.value);
      });

      // Determine governing law
      if (data.jurisdiction === "OTHER") {
        data.governing_law = data.custom_law || "Custom jurisdiction";
      } else {
        data.governing_law = JURISDICTIONS[data.jurisdiction].name;
      }

      return data;
    }

    function generate() {
      var data = collectFormData();

      if (!data.company_name) {
        TK.toast("Enter a company name");
        el.company.focus();
        return;
      }
      if (!data.service_name) {
        TK.toast("Enter a service name");
        el.service.focus();
        return;
      }
      if (!data.legal_email) {
        TK.toast("Enter a legal email");
        el.email.focus();
        return;
      }

      var html = '<!DOCTYPE html>\n<html lang="en">\n<head>\n' +
        '<meta charset="utf-8">\n' +
        '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
        '<title>Terms of Service — ' + esc(data.company_name) + '</title>\n' +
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
        '<h1>Terms of Service</h1>\n' +
        '<p class="meta">Effective Date: ' + new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) + '<br>' +
        'Company: ' + esc(data.company_name) + '<br>' +
        'Service: ' + esc(data.service_name) + '<br>' +
        'Last Updated: ' + new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) + '</p>\n';

      var orderedSections = data.sections.length ? data.sections : SECTIONS.map(function(s) { return s.id; });
      orderedSections.forEach(function(sectionId) {
        html += getSectionContent(sectionId, data);
      });

      // Add additional clauses
      if (data.force_majeure) {
        html += '<h2>18. Force Majeure</h2>' +
          '<p>Neither party is liable for failure or delay due to events beyond reasonable control (natural disasters, war, terrorism, pandemics, government actions, etc.). The affected party shall notify the other promptly.</p>';
      }
      if (data.severability) {
        html += '<h2>19. Severability</h2>' +
          '<p>If any provision is held invalid or unenforceable, the remaining provisions continue in full force. The invalid provision shall be modified to the minimum extent necessary to make it valid and enforceable.</p>';
      }
      if (data.entire_agreement) {
        html += '<h2>20. Entire Agreement</h2>' +
          '<p>These Terms constitute the entire agreement between you and the Company regarding the Service, superseding all prior agreements, whether written or oral.</p>';
      }
      if (data.assignment) {
        html += '<h2>21. Assignment</h2>' +
          '<p>You may not assign these Terms without our prior written consent. We may assign freely. Any unauthorized assignment is void.</p>';
      }
      if (data.no_waiver) {
        html += '<h2>22. No Waiver</h2>' +
          '<p>Failure to enforce any right does not waive that right. Waivers must be in writing and signed by the party against whom enforcement is sought.</p>';
      }
      if (data.notices) {
        html += '<h2>23. Notices</h2>' +
          '<p>All notices must be in writing and delivered by email, certified mail, or courier to the addresses provided. Notices are effective upon receipt.</p>';
      }

      html += '</body>\n</html>';

      el.output.textContent = html;
      el.disclaimer.hidden = false;
      TK.toast("Terms generated");
    }

    function copyHtml() {
      if (el.output.textContent) TK.copyFrom(el.copyHtml, el.output.textContent);
    }

    function copyText() {
      if (el.output.textContent) {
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
      TK.download("terms-of-service.html", blob, "text/html");
    }

    function reset() {
      el.company.value = "";
      el.service.value = "";
      el.type.value = "saas";
      el.email.value = "";
      el.address.value = "";
      el.jurisdiction.value = "US";
      el.customLaw.value = "";
      // Reset checkboxes
      root.querySelectorAll('input[type="checkbox"]').forEach(function(cb) {
        if (cb.defaultChecked) cb.checked = true;
        else cb.checked = false;
      });
      // Reset numeric fields
      root.querySelector("#tc-min-age").value = "18";
      root.querySelector("#tc-inactivity").value = "12";
      root.querySelector("#tc-liability-cap").value = "100 USD";
      root.querySelector("#tc-price-notice").value = "30";
      root.querySelector("#tc-renewal-notice").value = "24";
      root.querySelector("#tc-refund-days").value = "14";
      root.querySelector("#tc-payment-methods").value = "Credit cards, PayPal, Bank transfer";
      root.querySelector("#tc-dispute-method").value = "binding arbitration";
      root.querySelector("#tc-arbitration-provider").value = "JAMS";
      root.querySelector("#tc-arbitration-location").value = "User's county";
      root.querySelector("#tc-court-location").value = "Delaware";

      el.output.textContent = "";
      el.disclaimer.hidden = true;
    }

    el.jurisdiction.addEventListener("change", function() {
      el.customJurisdiction.hidden = (el.jurisdiction.value !== "OTHER");
    });

    el.generate.addEventListener("click", generate);
    el.reset.addEventListener("click", reset);
    el.copyHtml.addEventListener("click", copyHtml);
    el.copyText.addEventListener("click", copyText);
    el.download.addEventListener("click", downloadHtml);

    el.disclaimer.hidden = true;
  }

  TK.mount("terms-conditions-generator", render);
})();
