# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: pages\homepage.test.js >> homepage renders all category cards
- Location: tests\e2e\pages\homepage.test.js:18:1

# Error details

```
Error: expect(locator).toHaveAttribute() failed

Locator: locator('.cat-row').first().locator('a')
Expected: have attribute
Timeout: 10000ms
Error: element(s) not found

Call log:
  - Expect "toHaveAttribute" locator('.cat-row').first().locator('a') with timeout 10000ms
  - waiting for locator('.cat-row').first().locator('a')

```

```yaml
- heading "All tools" [level=2]
- button "Close tools list": ×
- list:
  - listitem: Calculators 30
  - listitem:
    - link "BMI Calculator":
      - /url: tools/bmi.html
  - listitem:
    - link "Loan & EMI Calculator":
      - /url: tools/emi.html
  - listitem:
    - link "Percentage Calculator":
      - /url: tools/percentage.html
  - listitem:
    - link "Percentage Change":
      - /url: tools/pct-change.html
  - listitem:
    - link "Age Calculator":
      - /url: tools/age.html
  - listitem:
    - link "Date Difference":
      - /url: tools/date-diff.html
  - listitem:
    - link "Compound Interest":
      - /url: tools/compound.html
  - listitem:
    - link "Discount & Tax":
      - /url: tools/discount.html
  - listitem:
    - link "Tip Calculator":
      - /url: tools/tip.html
  - listitem:
    - link "Unit Converter":
      - /url: tools/units.html
  - listitem:
    - link "BMR & Macro Calculator":
      - /url: tools/bmr.html
  - listitem:
    - link "Fuel Cost Calculator":
      - /url: tools/fuel.html
  - listitem:
    - link "Simple Interest Calculator":
      - /url: tools/simple-interest.html
  - listitem:
    - link "Profit Margin Calculator":
      - /url: tools/profit-margin.html
  - listitem:
    - link "Salary to Hourly Calculator":
      - /url: tools/salary.html
  - listitem:
    - link "PayPal Fee Calculator":
      - /url: tools/fees.html
  - listitem:
    - link "Break-Even Calculator":
      - /url: tools/break-even.html
  - listitem:
    - link "Time Duration Calculator":
      - /url: tools/time-duration.html
  - listitem:
    - link "Electricity Cost Calculator":
      - /url: tools/electricity.html
  - listitem:
    - link "Calorie Calculator":
      - /url: tools/calorie.html
  - listitem:
    - link "File Download Time":
      - /url: tools/file-download-time.html
  - listitem:
    - link "GST Calculator":
      - /url: tools/gst-calculator.html
  - listitem:
    - link "VAT Calculator":
      - /url: tools/vat-calculator.html
  - listitem:
    - link "US Sales Tax Calculator":
      - /url: tools/sales-tax-calculator.html
  - listitem:
    - link "Stripe Fee Calculator":
      - /url: tools/stripe-fee-calculator.html
  - listitem:
    - link "Shopify Fee Calculator":
      - /url: tools/shopify-fee-calculator.html
  - listitem:
    - link "Loan Calculator":
      - /url: tools/loan-calculator.html
  - listitem:
    - link "Income Tax Calculator":
      - /url: tools/income-tax-calculator.html
  - listitem:
    - link "Carbon Footprint Calculator":
      - /url: tools/carbon-footprint.html
  - listitem:
    - link "Hourly to Annual Salary":
      - /url: tools/hourly-to-annual.html
  - listitem: Networking 13
  - listitem:
    - link "Subnet & CIDR Calculator":
      - /url: tools/subnet.html
  - listitem:
    - link "IP Address Validator":
      - /url: tools/ip-check.html
  - listitem:
    - link "Open Port Checker":
      - /url: tools/port-check.html
  - listitem:
    - link "MAC Address Info":
      - /url: tools/mac.html
  - listitem:
    - link "DNS Lookup":
      - /url: tools/dns.html
  - listitem:
    - link "WHOIS Lookup":
      - /url: tools/whois.html
  - listitem:
    - link "Data Transfer Time Calculator":
      - /url: tools/bandwidth.html
  - listitem:
    - link "Visual Traceroute":
      - /url: tools/traceroute.html
  - listitem:
    - link "Wi-Fi Signal Strength dBm":
      - /url: tools/rssi.html
  - listitem:
    - link "IPv6 Calculator":
      - /url: tools/ipv6.html
  - listitem:
    - link "IP Address Converter":
      - /url: tools/ip-convert.html
  - listitem:
    - link "IP Lookup (Offline)":
      - /url: tools/ip-lookup-offline.html
  - listitem:
    - link "Subnet Visualizer":
      - /url: tools/subnet-visualizer.html
  - listitem: Security 16
  - listitem:
    - link "EU VAT Number Validator":
      - /url: tools/vat-validator.html
  - listitem:
    - link "IBAN Validator":
      - /url: tools/iban-validator.html
  - listitem:
    - link "JWT Debugger":
      - /url: tools/jwt-debugger.html
  - listitem:
    - link "SSL Certificate Viewer":
      - /url: tools/ssl-certificate-viewer.html
  - listitem:
    - link "Password Generator":
      - /url: tools/pw-gen.html
  - listitem:
    - link "Password Strength Tester":
      - /url: tools/pw-strength.html
  - listitem:
    - link "MD5 Hash Generator":
      - /url: tools/md5.html
  - listitem:
    - link "SHA-256 Hash Generator":
      - /url: tools/sha256.html
  - listitem:
    - link "Base64 Encode & Decode":
      - /url: tools/b64.html
  - listitem:
    - link "UUID & ULID Generator":
      - /url: tools/uuid.html
  - listitem:
    - link "JWT Decoder":
      - /url: tools/jwt.html
  - listitem:
    - link "Hash Identifier":
      - /url: tools/hash-id.html
  - listitem:
    - link "Entropy & Randomness Meter":
      - /url: tools/entropy.html
  - listitem:
    - link "TOTP Code Generator":
      - /url: tools/totp.html
  - listitem:
    - link "Password Policy Builder":
      - /url: tools/auth-check.html
  - listitem:
    - link "Argon2 & bcrypt Hash Generator":
      - /url: tools/argon2-generator.html
  - listitem: Text 20
  - listitem:
    - link "Word Counter":
      - /url: tools/word-count.html
  - listitem:
    - link "Case Converter":
      - /url: tools/case.html
  - listitem:
    - link "JSON Formatter":
      - /url: tools/json-fmt.html
  - listitem:
    - link "JSON Tree Viewer":
      - /url: tools/json-formatter-enhanced.html
  - listitem:
    - link "Text Diff":
      - /url: tools/diff.html
  - listitem:
    - link "Sort and Remove Duplicate Lines":
      - /url: tools/sort-dedupe.html
  - listitem:
    - link "CSV ↔ JSON":
      - /url: tools/csv-json.html
  - listitem:
    - link "Lorem Ipsum Generator":
      - /url: tools/lorem.html
  - listitem:
    - link "URL Encode & Decode":
      - /url: tools/url-encode.html
  - listitem:
    - link "Reading Time Calculator":
      - /url: tools/text-stats.html
  - listitem:
    - link "Find & Replace":
      - /url: tools/find-replace.html
  - listitem:
    - link "Remove Whitespace Online":
      - /url: tools/whitespace.html
  - listitem:
    - link "Reverse Text Generator":
      - /url: tools/text-reverse.html
  - listitem:
    - link "CSV Viewer":
      - /url: tools/csv-viewer.html
  - listitem:
    - link "Email Extractor from Text":
      - /url: tools/extract.html
  - listitem:
    - link "Text & Binary":
      - /url: tools/text-binary.html
  - listitem:
    - link "HTML Table Generator":
      - /url: tools/html-table-generator.html
  - listitem:
    - link "Markdown Preview":
      - /url: tools/markdown-preview.html
  - listitem:
    - link "HTML Preview":
      - /url: tools/html-preview.html
  - listitem:
    - link "Multi-Format Structured Diff":
      - /url: tools/json-csv-yaml-diff.html
  - listitem: Character 8
  - listitem:
    - link "Unicode Character Inspector":
      - /url: tools/unicode.html
  - listitem:
    - link "ASCII Table":
      - /url: tools/ascii.html
  - listitem:
    - link "Emoji & Symbol Picker":
      - /url: tools/emoji.html
  - listitem:
    - link "HTML Entity Encoder":
      - /url: tools/entities.html
  - listitem:
    - link "Invisible Character Detector":
      - /url: tools/invisible.html
  - listitem:
    - link "Morse Code Translator":
      - /url: tools/morse.html
  - listitem:
    - link "Font & Glyph Tester":
      - /url: tools/fonts.html
  - listitem:
    - link "ASCII Art Generator":
      - /url: tools/ascii-art-generator.html
  - listitem: Image 12
  - listitem:
    - link "Image Compressor":
      - /url: tools/compress.html
  - listitem:
    - link "Image Resizer":
      - /url: tools/resize.html
  - listitem:
    - link "Image Format Converter":
      - /url: tools/convert.html
  - listitem:
    - link "EXIF Viewer & Stripper":
      - /url: tools/exif.html
  - listitem:
    - link "Colour Picker from Image":
      - /url: tools/picker.html
  - listitem:
    - link "Image Color Palette Extractor":
      - /url: tools/palette.html
  - listitem:
    - link "Favicon Generator":
      - /url: tools/favicon.html
  - listitem:
    - link "Placeholder Image Generator":
      - /url: tools/placeholder.html
  - listitem:
    - link "SVG to PNG":
      - /url: tools/svg-png.html
  - listitem:
    - link "PNG to ICO":
      - /url: tools/png-ico.html
  - listitem:
    - link "Image to PDF":
      - /url: tools/image-pdf.html
  - listitem:
    - link "PDF to Images":
      - /url: tools/pdf-images.html
  - listitem: Developer 16
  - listitem:
    - link "JSONPath Tester":
      - /url: tools/jsonpath-tester.html
  - listitem:
    - link "Regex Debugger":
      - /url: tools/regex-debugger.html
  - listitem:
    - link "Cron Schedule Reader":
      - /url: tools/cron-schedule-reader.html
  - listitem:
    - link "QR Code Generator & Reader":
      - /url: tools/qr.html
  - listitem:
    - link "Unix Timestamp Converter":
      - /url: tools/timestamp.html
  - listitem:
    - link "Regex Tester":
      - /url: tools/regex.html
  - listitem:
    - link "Code Formatter":
      - /url: tools/code-format.html
  - listitem:
    - link "Cron Expression Parser":
      - /url: tools/cron.html
  - listitem:
    - link "JSON ↔ XML & YAML":
      - /url: tools/json-xml.html
  - listitem:
    - link "Slug & Title Generator":
      - /url: tools/slug.html
  - listitem:
    - link "gitignore Generator":
      - /url: tools/gitignore.html
  - listitem:
    - link "HTTP Status Codes":
      - /url: tools/http-status.html
  - listitem:
    - link "Markdown Table Builder":
      - /url: tools/markdown-table.html
  - listitem:
    - link "JSON to TypeScript":
      - /url: tools/json-ts.html
  - listitem:
    - link "JSON to JSON Schema":
      - /url: tools/json-schema.html
  - listitem:
    - link "MIME Type Lookup":
      - /url: tools/mime.html
  - listitem: Color 10
  - listitem:
    - link "HEX / RGB / HSL Converter":
      - /url: tools/hex-rgb.html
  - listitem:
    - link "WCAG Contrast Checker":
      - /url: tools/contrast.html
  - listitem:
    - link "Color Palette Generator":
      - /url: tools/palette-gen.html
  - listitem:
    - link "CSS Gradient Generator":
      - /url: tools/gradient.html
  - listitem:
    - link "Colour Blindness Simulator":
      - /url: tools/cb-sim.html
  - listitem:
    - link "Tints & Shades":
      - /url: tools/tints.html
  - listitem:
    - link "Colour Mixer":
      - /url: tools/mix.html
  - listitem:
    - link "Color Contrast Audit":
      - /url: tools/color-contrast-audit.html
  - listitem:
    - link "Design Token Exporter":
      - /url: tools/design-token-exporter.html
  - listitem:
    - link "Accessible Palette Audit":
      - /url: tools/accessible-palette-audit.html
  - listitem: Converters 15
  - listitem:
    - link "Currency Converter":
      - /url: tools/currency-converter.html
  - listitem:
    - link "CSV Validator":
      - /url: tools/csv-validator.html
  - listitem:
    - link "Country Information":
      - /url: tools/country-info.html
  - listitem:
    - link "Coordinate Converter":
      - /url: tools/coordinate-converter.html
  - listitem:
    - link "Holiday Calendar":
      - /url: tools/holiday-calendar.html
  - listitem:
    - link "Number Base Converter":
      - /url: tools/number-base.html
  - listitem:
    - link "Roman Numeral Converter":
      - /url: tools/roman.html
  - listitem:
    - link "Fraction and Decimal":
      - /url: tools/fraction.html
  - listitem:
    - link "Scientific Notation":
      - /url: tools/scientific.html
  - listitem:
    - link "Date Format Converter":
      - /url: tools/date-format.html
  - listitem:
    - link "Time Zone Converter":
      - /url: tools/timezone.html
  - listitem:
    - link "Image and Base64":
      - /url: tools/image-base64.html
  - listitem:
    - link "Markdown and HTML":
      - /url: tools/markdown-html.html
  - listitem:
    - link "PDF to Text":
      - /url: tools/pdf-text.html
  - listitem:
    - link "CSV & Excel":
      - /url: tools/csv-excel.html
  - listitem: Generators 14
  - listitem:
    - link "Privacy Policy Generator":
      - /url: tools/privacy-policy-generator.html
  - listitem:
    - link "Terms & Conditions Generator":
      - /url: tools/terms-conditions-generator.html
  - listitem:
    - link "Heading Tag Generator":
      - /url: tools/heading-generator.html
  - listitem:
    - link "SQL Seed Data Generator":
      - /url: tools/sql-seed-generator.html
  - listitem:
    - link "CSV Sample Data Generator":
      - /url: tools/csv-sample-generator.html
  - listitem:
    - link "CSV Report Generator":
      - /url: tools/csv-report-generator.html
  - listitem:
    - link "Random Number Generator":
      - /url: tools/random.html
  - listitem:
    - link "Dummy JSON Generator":
      - /url: tools/dummy-json.html
  - listitem:
    - link "vCard Generator":
      - /url: tools/vcard.html
  - listitem:
    - link "Wi-Fi QR Code":
      - /url: tools/wifi-qr.html
  - listitem:
    - link "Barcode Generator":
      - /url: tools/barcode.html
  - listitem:
    - link "CSS Box Shadow":
      - /url: tools/css-shadow.html
  - listitem:
    - link "CSS Border Radius":
      - /url: tools/css-radius.html
  - listitem:
    - link "HTML Boilerplate":
      - /url: tools/html-boilerplate.html
  - listitem: Web and SEO 12
  - listitem:
    - link "robots.txt Tester":
      - /url: tools/robots-txt-tester.html
  - listitem:
    - link "SERP Snippet Preview":
      - /url: tools/serp-preview.html
  - listitem:
    - link "Meta Tag Generator":
      - /url: tools/meta-tags.html
  - listitem:
    - link "Open Graph Preview":
      - /url: tools/open-graph.html
  - listitem:
    - link "robots.txt Generator":
      - /url: tools/robots-gen.html
  - listitem:
    - link "Sitemap Generator":
      - /url: tools/sitemap-gen.html
  - listitem:
    - link "Schema Markup Generator":
      - /url: tools/schema-markup.html
  - listitem:
    - link "UTM Link Builder":
      - /url: tools/utm-builder.html
  - listitem:
    - link "Content Security Policy Generator":
      - /url: tools/csp-gen.html
  - listitem:
    - link "CSP Evaluator":
      - /url: tools/csp-evaluator.html
  - listitem:
    - link "Sitemap Validator":
      - /url: tools/sitemap-validator.html
  - listitem:
    - link "Schema.org Validator":
      - /url: tools/schema-validator.html
  - listitem: Productivity 8
  - listitem:
    - link "Pomodoro Timer":
      - /url: tools/pomodoro.html
  - listitem:
    - link "Meeting Planner across Time Zones":
      - /url: tools/meeting-planner.html
  - listitem:
    - link "Invoice Generator":
      - /url: tools/invoice.html
  - listitem:
    - link "Timesheet Calculator":
      - /url: tools/timesheet.html
  - listitem:
    - link "Checklist Generator":
      - /url: tools/checklist.html
  - listitem:
    - link "Random Team Maker":
      - /url: tools/random-team.html
  - listitem:
    - link "Typing Speed Test":
      - /url: tools/typing-speed.html
  - listitem:
    - link "Wheel of Names":
      - /url: tools/wheel-of-names.html
- region "Analytics choices":
  - heading "Analytics choices" [level=2]
  - paragraph: With your permission, Google Analytics helps us understand which pages are used. The tools work without analytics. You can change your choice at any time.
  - button "Reject analytics"
  - button "Accept analytics"
  - paragraph:
    - link "Cookie Notice":
      - /url: cookies.html
    - text: ·
    - link "Privacy Policy":
      - /url: privacy.html
- link "Skip to content":
  - /url: "#main"
- banner:
  - button "Browse all tools": ☰
  - link "Devstackio Tools / 174":
    - /url: index.html
    - text: Devstackio Tools
    - emphasis: / 174
  - navigation "Main navigation":
    - list:
      - listitem:
        - link "Home":
          - /url: index.html
      - listitem:
        - link "All tools":
          - /url: all-tools.html
      - listitem:
        - link "About":
          - /url: about.html
      - listitem:
        - link "Contact":
          - /url: contact.html
      - listitem:
        - link "devstackio.com":
          - /url: https://www.devstackio.com
  - button "Turn on high contrast": contrast
  - button "Switch to the light theme": theme
- main:
  - paragraph: 174 tools 12 categories 174 live 0 in build 0 queued
  - img "174 tools live, 0 in build, 0 queued"
  - heading "Every tool you reach for, on one bench." [level=1]:
    - text: Every tool you reach for,
    - emphasis: on one bench.
  - paragraph: Calculators, network lookups, hashes, text cleanup, unicode inspection, image work. Nothing to install or sign up for. Most inputs stay in this tab; network-enabled lookups contact other services when you run them.
  - search:
    - combobox "Search tools"
    - text: /
  - group "Live bench": Live bench Win32 / en-US local time 04:24:33 utc time 22:54:33 zone offset UTC+05:30 connection online viewport 1280×900 pixel ratio 1.00× ui language en-US fnv-1a digest 0xa7de5d32
  - region "Categories":
    - heading "Categories" [level=2]
    - paragraph: Pick a bench to see everything filed under it.
    - link "Browse all 174 live tools":
      - /url: all-tools.html
    - text: 174 tools total
    - link "CAL-01 Calculators Numbers you would otherwise open a spreadsheet for. 30 tools 30 live":
      - /url: tools/calculators.html
      - text: CAL-01
      - heading "Calculators" [level=3]
      - paragraph: Numbers you would otherwise open a spreadsheet for.
      - text: 30 tools 30 live
    - link "NET-02 Networking Addressing, subnets, ports and packet-level lookups. 13 tools 13 live":
      - /url: tools/networking.html
      - text: NET-02
      - heading "Networking" [level=3]
      - paragraph: Addressing, subnets, ports and packet-level lookups.
      - text: 13 tools 13 live
    - link "SEC-01 Security Hashes, secrets and credential hygiene, entirely on-device. 16 tools 16 live":
      - /url: tools/security.html
      - text: SEC-01
      - heading "Security" [level=3]
      - paragraph: Hashes, secrets and credential hygiene, entirely on-device.
      - text: 16 tools 16 live
    - link "TXT-02 Text Count, clean, convert and reshape blocks of text and data. 20 tools 20 live":
      - /url: tools/text.html
      - text: TXT-02
      - heading "Text" [level=3]
      - paragraph: Count, clean, convert and reshape blocks of text and data.
      - text: 20 tools 20 live
    - link "CHR-03 Character Unicode, code points, glyphs, blocks and invisible marks. 8 tools 8 live":
      - /url: tools/character.html
      - text: CHR-03
      - heading "Character" [level=3]
      - paragraph: Unicode, code points, glyphs, blocks and invisible marks.
      - text: 8 tools 8 live
    - link "IMG-04 Image Resize, compress, strip and convert without uploading. 12 tools 12 live":
      - /url: tools/image.html
      - text: IMG-04
      - heading "Image" [level=3]
      - paragraph: Resize, compress, strip and convert without uploading.
      - text: 12 tools 12 live
    - link "DEV-05 Developer Regex, timestamps, tokens, queries and reference tables. 16 tools 16 live":
      - /url: tools/developer.html
      - text: DEV-05
      - heading "Developer" [level=3]
      - paragraph: Regex, timestamps, tokens, queries and reference tables.
      - text: 16 tools 16 live
    - link "CLR-06 Color Conversions, WCAG contrast checks and palette work. 10 tools 10 live":
      - /url: tools/color.html
      - text: CLR-06
      - heading "Color" [level=3]
      - paragraph: Conversions, WCAG contrast checks and palette work.
      - text: 10 tools 10 live
    - link "CNV-07 Converters Numbers, dates, units and formats, converted both ways. 15 tools 15 live":
      - /url: tools/converters.html
      - text: CNV-07
      - heading "Converters" [level=3]
      - paragraph: Numbers, dates, units and formats, converted both ways.
      - text: 15 tools 15 live
    - link "GEN-08 Generators Data, codes, cards, CSS and page skeletons, built on demand. 14 tools 14 live":
      - /url: tools/generators.html
      - text: GEN-08
      - heading "Generators" [level=3]
      - paragraph: Data, codes, cards, CSS and page skeletons, built on demand.
      - text: 14 tools 14 live
    - link "WEB-09 Web and SEO Search snippets, meta tags, robots, sitemaps, schema and UTM links. 12 tools 12 live":
      - /url: tools/web.html
      - text: WEB-09
      - heading "Web and SEO" [level=3]
      - paragraph: Search snippets, meta tags, robots, sitemaps, schema and UTM links.
      - text: 12 tools 12 live
    - link "PRO-10 Productivity Timers, planners, invoices and focus tools for getting work done. 8 tools 8 live":
      - /url: tools/productivity.html
      - text: PRO-10
      - heading "Productivity" [level=3]
      - paragraph: Timers, planners, invoices and focus tools for getting work done.
      - text: 8 tools 8 live
  - region "Everything out of the drawer":
    - heading "Everything out of the drawer" [level=2]
    - paragraph: Every tool on the bench is built, tested and working. Pick a category above.
    - text: 174 of 174 live 01 Age Calculator CAL-01 Calculators live 02 BMI Calculator CAL-01 Calculators live 03 BMR & Macro Calculator CAL-01 Calculators live 04 Break-Even Calculator CAL-01 Calculators live 05 Calorie Calculator CAL-01 Calculators live 06 Carbon Footprint Calculator CAL-01 Calculators live 07 Compound Interest CAL-01 Calculators live 08 Date Difference CAL-01 Calculators live 09 Discount & Tax CAL-01 Calculators live 10 Electricity Cost Calculator CAL-01 Calculators live 11 File Download Time CAL-01 Calculators live 12 Fuel Cost Calculator CAL-01 Calculators live 13 GST Calculator CAL-01 Calculators live 14 Hourly to Annual Salary CAL-01 Calculators live 15 Income Tax Calculator CAL-01 Calculators live 16 Loan & EMI Calculator CAL-01 Calculators live 17 Loan Calculator CAL-01 Calculators live 18 PayPal Fee Calculator CAL-01 Calculators live 19 Percentage Calculator CAL-01 Calculators live 20 Percentage Change CAL-01 Calculators live 21 Profit Margin Calculator CAL-01 Calculators live 22 Salary to Hourly Calculator CAL-01 Calculators live 23 Shopify Fee Calculator CAL-01 Calculators live 24 Simple Interest Calculator CAL-01 Calculators live 25 Stripe Fee Calculator CAL-01 Calculators live 26 Time Duration Calculator CAL-01 Calculators live 27 Tip Calculator CAL-01 Calculators live 28 Unit Converter CAL-01 Calculators live 29 US Sales Tax Calculator CAL-01 Calculators live 30 VAT Calculator CAL-01 Calculators live 31 ASCII Art Generator CHR-03 Character live 32 ASCII Table CHR-03 Character live 33 Emoji & Symbol Picker CHR-03 Character live 34 Font & Glyph Tester CHR-03 Character live 35 HTML Entity Encoder CHR-03 Character live 36 Invisible Character Detector CHR-03 Character live 37 Morse Code Translator CHR-03 Character live 38 Unicode Character Inspector CHR-03 Character live 39 Accessible Palette Audit CLR-06 Color live 40 Color Contrast Audit CLR-06 Color live 41 Color Palette Generator CLR-06 Color live 42 Colour Blindness Simulator CLR-06 Color live 43 Colour Mixer CLR-06 Color live 44 CSS Gradient Generator CLR-06 Color live 45 Design Token Exporter CLR-06 Color live 46 HEX / RGB / HSL Converter CLR-06 Color live 47 Tints & Shades CLR-06 Color live 48 WCAG Contrast Checker CLR-06 Color live 49 Coordinate Converter CNV-07 Converters live 50 Country Information CNV-07 Converters live 51 CSV & Excel CNV-07 Converters live 52 CSV Validator CNV-07 Converters live 53 Currency Converter CNV-07 Converters live 54 Date Format Converter CNV-07 Converters live 55 Fraction and Decimal CNV-07 Converters live 56 Holiday Calendar CNV-07 Converters live 57 Image and Base64 CNV-07 Converters live 58 Markdown and HTML CNV-07 Converters live 59 Number Base Converter CNV-07 Converters live 60 PDF to Text CNV-07 Converters live 61 Roman Numeral Converter CNV-07 Converters live 62 Scientific Notation CNV-07 Converters live 63 Time Zone Converter CNV-07 Converters live 64 Code Formatter DEV-05 Developer live 65 Cron Expression Parser DEV-05 Developer live 66 Cron Schedule Reader DEV-05 Developer live 67 gitignore Generator DEV-05 Developer live 68 HTTP Status Codes DEV-05 Developer live 69 JSON ↔ XML & YAML DEV-05 Developer live 70 JSON to JSON Schema DEV-05 Developer live 71 JSON to TypeScript DEV-05 Developer live 72 JSONPath Tester DEV-05 Developer live 73 Markdown Table Builder DEV-05 Developer live 74 MIME Type Lookup DEV-05 Developer live 75 QR Code Generator & Reader DEV-05 Developer live 76 Regex Debugger DEV-05 Developer live 77 Regex Tester DEV-05 Developer live 78 Slug & Title Generator DEV-05 Developer live 79 Unix Timestamp Converter DEV-05 Developer live 80 Barcode Generator GEN-08 Generators live 81 CSS Border Radius GEN-08 Generators live 82 CSS Box Shadow GEN-08 Generators live 83 CSV Report Generator GEN-08 Generators live 84 CSV Sample Data Generator GEN-08 Generators live 85 Dummy JSON Generator GEN-08 Generators live 86 Heading Tag Generator GEN-08 Generators live 87 HTML Boilerplate GEN-08 Generators live 88 Privacy Policy Generator GEN-08 Generators live 89 Random Number Generator GEN-08 Generators live 90 SQL Seed Data Generator GEN-08 Generators live 91 Terms & Conditions Generator GEN-08 Generators live 92 vCard Generator GEN-08 Generators live 93 Wi-Fi QR Code GEN-08 Generators live 94 Colour Picker from Image IMG-04 Image live 95 EXIF Viewer & Stripper IMG-04 Image live 96 Favicon Generator IMG-04 Image live 97 Image Color Palette Extractor IMG-04 Image live 98 Image Compressor IMG-04 Image live 99 Image Format Converter IMG-04 Image live 100 Image Resizer IMG-04 Image live 101 Image to PDF IMG-04 Image live 102 PDF to Images IMG-04 Image live 103 Placeholder Image Generator IMG-04 Image live 104 PNG to ICO IMG-04 Image live 105 SVG to PNG IMG-04 Image live 106 Data Transfer Time Calculator NET-02 Networking live 107 DNS Lookup NET-02 Networking live 108 IP Address Converter NET-02 Networking live 109 IP Address Validator NET-02 Networking live 110 IP Lookup (Offline) NET-02 Networking live 111 IPv6 Calculator NET-02 Networking live 112 MAC Address Info NET-02 Networking live 113 Open Port Checker NET-02 Networking live 114 Subnet & CIDR Calculator NET-02 Networking live 115 Subnet Visualizer NET-02 Networking live 116 Visual Traceroute NET-02 Networking live 117 WHOIS Lookup NET-02 Networking live 118 Wi-Fi Signal Strength dBm NET-02 Networking live 119 Checklist Generator PRO-10 Productivity live 120 Invoice Generator PRO-10 Productivity live 121 Meeting Planner across Time Zones PRO-10 Productivity live 122 Pomodoro Timer PRO-10 Productivity live 123 Random Team Maker PRO-10 Productivity live 124 Timesheet Calculator PRO-10 Productivity live 125 Typing Speed Test PRO-10 Productivity live 126 Wheel of Names PRO-10 Productivity live 127 Argon2 & bcrypt Hash Generator SEC-01 Security live 128 Base64 Encode & Decode SEC-01 Security live 129 Entropy & Randomness Meter SEC-01 Security live 130 EU VAT Number Validator SEC-01 Security live 131 Hash Identifier SEC-01 Security live 132 IBAN Validator SEC-01 Security live 133 JWT Debugger SEC-01 Security live 134 JWT Decoder SEC-01 Security live 135 MD5 Hash Generator SEC-01 Security live 136 Password Generator SEC-01 Security live 137 Password Policy Builder SEC-01 Security live 138 Password Strength Tester SEC-01 Security live 139 SHA-256 Hash Generator SEC-01 Security live 140 SSL Certificate Viewer SEC-01 Security live 141 TOTP Code Generator SEC-01 Security live 142 UUID & ULID Generator SEC-01 Security live 143 Case Converter TXT-02 Text live 144 CSV ↔ JSON TXT-02 Text live 145 CSV Viewer TXT-02 Text live 146 Email Extractor from Text TXT-02 Text live 147 Find & Replace TXT-02 Text live 148 HTML Preview TXT-02 Text live 149 HTML Table Generator TXT-02 Text live 150 JSON Formatter TXT-02 Text live 151 JSON Tree Viewer TXT-02 Text live 152 Lorem Ipsum Generator TXT-02 Text live 153 Markdown Preview TXT-02 Text live 154 Multi-Format Structured Diff TXT-02 Text live 155 Reading Time Calculator TXT-02 Text live 156 Remove Whitespace Online TXT-02 Text live 157 Reverse Text Generator TXT-02 Text live 158 Sort and Remove Duplicate Lines TXT-02 Text live 159 Text & Binary TXT-02 Text live 160 Text Diff TXT-02 Text live 161 URL Encode & Decode TXT-02 Text live 162 Word Counter TXT-02 Text live 163 Content Security Policy Generator WEB-09 Web and SEO live 164 CSP Evaluator WEB-09 Web and SEO live 165 Meta Tag Generator WEB-09 Web and SEO live 166 Open Graph Preview WEB-09 Web and SEO live 167 robots.txt Generator WEB-09 Web and SEO live 168 robots.txt Tester WEB-09 Web and SEO live 169 Schema Markup Generator WEB-09 Web and SEO live 170 Schema.org Validator WEB-09 Web and SEO live 171 SERP Snippet Preview WEB-09 Web and SEO live 172 Sitemap Generator WEB-09 Web and SEO live 173 Sitemap Validator WEB-09 Web and SEO live 174 UTM Link Builder WEB-09 Web and SEO live
  - heading "Stays on your machine" [level=3]
  - paragraph: Hashing, encoding and most text work happen in the page itself. We do not deliberately send tool inputs to analytics.
  - heading "Honest about limits" [level=3]
  - paragraph:
    - text: Some lookups and URL tests contact third parties when you run them. The
    - link "Privacy Policy":
      - /url: privacy.html
    - text: explains which ones.
  - heading "Keyboard ready" [level=3]
  - paragraph: Press / to jump to search, Ctrl+K from anywhere, then ↑ ↓ and Enter to pick a result.
- contentinfo:
  - heading "Devstackio Tools" [level=2]
  - paragraph: Most tools process inputs in this browser tab. Network-enabled lookups are described in our Privacy Policy.
  - navigation "Benches":
    - heading "Benches" [level=2]
    - list:
      - listitem:
        - link "Calculators 30":
          - /url: tools/calculators.html
      - listitem:
        - link "Networking 13":
          - /url: tools/networking.html
      - listitem:
        - link "Security 16":
          - /url: tools/security.html
      - listitem:
        - link "Text 20":
          - /url: tools/text.html
      - listitem:
        - link "Character 8":
          - /url: tools/character.html
      - listitem:
        - link "Image 12":
          - /url: tools/image.html
      - listitem:
        - link "Developer 16":
          - /url: tools/developer.html
      - listitem:
        - link "Color 10":
          - /url: tools/color.html
      - listitem:
        - link "Converters 15":
          - /url: tools/converters.html
      - listitem:
        - link "Generators 14":
          - /url: tools/generators.html
      - listitem:
        - link "Web and SEO 12":
          - /url: tools/web.html
      - listitem:
        - link "Productivity 8":
          - /url: tools/productivity.html
  - heading "Keys" [level=2]
  - list:
    - listitem: / jump to search
    - listitem: Ctrl K search anywhere
    - listitem: f filter a bench
    - listitem: esc close results
  - navigation "Site":
    - heading "Site" [level=2]
    - list:
      - listitem:
        - link "All tools":
          - /url: all-tools.html
      - listitem:
        - link "Search":
          - /url: search.html
      - listitem:
        - link "About":
          - /url: about.html
      - listitem:
        - link "Contact":
          - /url: contact.html
      - listitem:
        - link "devstackio.com":
          - /url: https://www.devstackio.com
  - navigation "Legal":
    - heading "Legal" [level=2]
    - list:
      - listitem:
        - link "Privacy Policy":
          - /url: privacy.html
      - listitem:
        - link "Cookie Notice":
          - /url: cookies.html
      - listitem:
        - link "Terms of Use":
          - /url: terms.html
      - listitem:
        - link "Disclosures":
          - /url: disclosures.html
      - listitem:
        - link "Accessibility":
          - /url: accessibility.html
      - listitem:
        - link "Do Not Sell or Share My Personal Information":
          - /url: do-not-sell.html
  - text: 174 tools · 12 categories · 174 live · 0 in build · 0 queued most tool inputs stay on your device network lookups may contact third parties when requested GA4 requires your analytics choice on the production host
  - button "Change analytics choices"
```

# Test source

```ts
  1  | /* ==========================================================================
  2  |    Devstackio Tools — E2E tests: Homepage
  3  |    Enterprise-grade: validates the entry point renders correctly, is
  4  |    accessible, and has working navigation to all categories.
  5  |    ========================================================================== */
  6  | 
  7  | const { test, expect } = require("@playwright/test");
  8  | 
  9  | const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";
  10 | 
  11 | test("homepage loads with correct title and masthead", async ({ page }) => {
  12 |   await page.goto(BASE_URL + "/");
  13 |   await expect(page).toHaveTitle(/devstackio/i);
  14 |   await expect(page.locator("h1")).toBeVisible();
  15 |   await expect(page.locator(".masthead, header")).toBeVisible();
  16 | });
  17 | 
  18 | test("homepage renders all category cards", async ({ page }) => {
  19 |   await page.goto(BASE_URL + "/");
  20 |   const categoryCards = page.locator(".cat-row");
  21 |   const count = await categoryCards.count();
  22 |   if (count === 0) {
  23 |     // Fallback: look for any category listing
  24 |     const fallback = page.locator("[data-category], .category, .cat-card");
  25 |     const fcount = await fallback.count();
  26 |     if (fcount > 0) {
  27 |       await expect(fallback.first().locator("a")).toHaveAttribute(
  28 |         /href.*tools\/.*\.html/
  29 |       );
  30 |       return;
  31 |     }
  32 |     throw new Error("homepage should render at least one category card");
  33 |   }
  34 |   const firstCard = categoryCards.first();
> 35 |   await expect(firstCard.locator("a")).toHaveAttribute(
     |                                        ^ Error: expect(locator).toHaveAttribute() failed
  36 |     /href.*tools\/.*\.html/
  37 |   );
  38 | });
  39 | 
  40 | test("homepage has a working search input", async ({ page }) => {
  41 |   await page.goto(BASE_URL + "/");
  42 |   const search = page.locator("#q, input[type=search]");
  43 |   await expect(search).toBeVisible();
  44 |   await search.fill("age");
  45 |   await expect(search).toHaveValue("age");
  46 | });
  47 | 
  48 | test("homepage internal links resolve without 404", async ({ page }) => {
  49 |   await page.goto(BASE_URL + "/");
  50 |   const links = page.locator("a[href]");
  51 |   const count = await links.count();
  52 |   if (count === 0) return;
  53 | 
  54 |   const broken = [];
  55 |   for (let i = 0; i < count; i++) {
  56 |     const href = await links.nth(i).getAttribute("href");
  57 |     if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("http")) {
  58 |       continue;
  59 |     }
  60 |     const res = await page.request.get(new URL(href, page.url()).href);
  61 |     if (res.status() !== 200) broken.push(`${href} (${res.status()})`);
  62 |   }
  63 |   if (broken.length > 0) {
  64 |     throw new Error(`broken links on homepage: ${broken.join(", ")}`);
  65 |   }
  66 | });
  67 | 
  68 | test("homepage has exactly one h1", async ({ page }) => {
  69 |   await page.goto(BASE_URL + "/");
  70 |   const h1s = page.locator("h1");
  71 |   const count = await h1s.count();
  72 |   expect(count).toBeGreaterThanOrEqual(1);
  73 | });
  74 | 
```