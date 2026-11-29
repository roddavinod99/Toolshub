# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: pages\tools.test.js >> tool page units loads without console errors
- Location: tests\e2e\pages\tools.test.js:40:3

# Error details

```
Error: expect(page).toHaveTitle(expected) failed

Expected pattern: /units/i
Received string:  "Unit Converter — Devstackio Tools"
Timeout: 10000ms

Call log:
  - Expect "toHaveTitle" with timeout 10000ms
    19 × locator resolved to <html lang="en" data-theme="dark" data-tb-ready="true">…</html>
       - unexpected value "Unit Converter — Devstackio Tools"

```

```yaml
- heading "All tools" [level=2]
- button "Close tools list": ×
- list:
  - listitem: Calculators 30
  - listitem:
    - link "BMI Calculator":
      - /url: ../tools/bmi.html
  - listitem:
    - link "Loan & EMI Calculator":
      - /url: ../tools/emi.html
  - listitem:
    - link "Percentage Calculator":
      - /url: ../tools/percentage.html
  - listitem:
    - link "Percentage Change":
      - /url: ../tools/pct-change.html
  - listitem:
    - link "Age Calculator":
      - /url: ../tools/age.html
  - listitem:
    - link "Date Difference":
      - /url: ../tools/date-diff.html
  - listitem:
    - link "Compound Interest":
      - /url: ../tools/compound.html
  - listitem:
    - link "Discount & Tax":
      - /url: ../tools/discount.html
  - listitem:
    - link "Tip Calculator":
      - /url: ../tools/tip.html
  - listitem:
    - link "Unit Converter":
      - /url: ../tools/units.html
  - listitem:
    - link "BMR & Macro Calculator":
      - /url: ../tools/bmr.html
  - listitem:
    - link "Fuel Cost Calculator":
      - /url: ../tools/fuel.html
  - listitem:
    - link "Simple Interest Calculator":
      - /url: ../tools/simple-interest.html
  - listitem:
    - link "Profit Margin Calculator":
      - /url: ../tools/profit-margin.html
  - listitem:
    - link "Salary to Hourly Calculator":
      - /url: ../tools/salary.html
  - listitem:
    - link "PayPal Fee Calculator":
      - /url: ../tools/fees.html
  - listitem:
    - link "Break-Even Calculator":
      - /url: ../tools/break-even.html
  - listitem:
    - link "Time Duration Calculator":
      - /url: ../tools/time-duration.html
  - listitem:
    - link "Electricity Cost Calculator":
      - /url: ../tools/electricity.html
  - listitem:
    - link "Calorie Calculator":
      - /url: ../tools/calorie.html
  - listitem:
    - link "File Download Time":
      - /url: ../tools/file-download-time.html
  - listitem:
    - link "GST Calculator":
      - /url: ../tools/gst-calculator.html
  - listitem:
    - link "VAT Calculator":
      - /url: ../tools/vat-calculator.html
  - listitem:
    - link "US Sales Tax Calculator":
      - /url: ../tools/sales-tax-calculator.html
  - listitem:
    - link "Stripe Fee Calculator":
      - /url: ../tools/stripe-fee-calculator.html
  - listitem:
    - link "Shopify Fee Calculator":
      - /url: ../tools/shopify-fee-calculator.html
  - listitem:
    - link "Loan Calculator":
      - /url: ../tools/loan-calculator.html
  - listitem:
    - link "Income Tax Calculator":
      - /url: ../tools/income-tax-calculator.html
  - listitem:
    - link "Carbon Footprint Calculator":
      - /url: ../tools/carbon-footprint.html
  - listitem:
    - link "Hourly to Annual Salary":
      - /url: ../tools/hourly-to-annual.html
  - listitem: Networking 13
  - listitem:
    - link "Subnet & CIDR Calculator":
      - /url: ../tools/subnet.html
  - listitem:
    - link "IP Address Validator":
      - /url: ../tools/ip-check.html
  - listitem:
    - link "Open Port Checker":
      - /url: ../tools/port-check.html
  - listitem:
    - link "MAC Address Info":
      - /url: ../tools/mac.html
  - listitem:
    - link "DNS Lookup":
      - /url: ../tools/dns.html
  - listitem:
    - link "WHOIS Lookup":
      - /url: ../tools/whois.html
  - listitem:
    - link "Data Transfer Time Calculator":
      - /url: ../tools/bandwidth.html
  - listitem:
    - link "Visual Traceroute":
      - /url: ../tools/traceroute.html
  - listitem:
    - link "Wi-Fi Signal Strength dBm":
      - /url: ../tools/rssi.html
  - listitem:
    - link "IPv6 Calculator":
      - /url: ../tools/ipv6.html
  - listitem:
    - link "IP Address Converter":
      - /url: ../tools/ip-convert.html
  - listitem:
    - link "IP Lookup (Offline)":
      - /url: ../tools/ip-lookup-offline.html
  - listitem:
    - link "Subnet Visualizer":
      - /url: ../tools/subnet-visualizer.html
  - listitem: Security 16
  - listitem:
    - link "EU VAT Number Validator":
      - /url: ../tools/vat-validator.html
  - listitem:
    - link "IBAN Validator":
      - /url: ../tools/iban-validator.html
  - listitem:
    - link "JWT Debugger":
      - /url: ../tools/jwt-debugger.html
  - listitem:
    - link "SSL Certificate Viewer":
      - /url: ../tools/ssl-certificate-viewer.html
  - listitem:
    - link "Password Generator":
      - /url: ../tools/pw-gen.html
  - listitem:
    - link "Password Strength Tester":
      - /url: ../tools/pw-strength.html
  - listitem:
    - link "MD5 Hash Generator":
      - /url: ../tools/md5.html
  - listitem:
    - link "SHA-256 Hash Generator":
      - /url: ../tools/sha256.html
  - listitem:
    - link "Base64 Encode & Decode":
      - /url: ../tools/b64.html
  - listitem:
    - link "UUID & ULID Generator":
      - /url: ../tools/uuid.html
  - listitem:
    - link "JWT Decoder":
      - /url: ../tools/jwt.html
  - listitem:
    - link "Hash Identifier":
      - /url: ../tools/hash-id.html
  - listitem:
    - link "Entropy & Randomness Meter":
      - /url: ../tools/entropy.html
  - listitem:
    - link "TOTP Code Generator":
      - /url: ../tools/totp.html
  - listitem:
    - link "Password Policy Builder":
      - /url: ../tools/auth-check.html
  - listitem:
    - link "Argon2 & bcrypt Hash Generator":
      - /url: ../tools/argon2-generator.html
  - listitem: Text 20
  - listitem:
    - link "Word Counter":
      - /url: ../tools/word-count.html
  - listitem:
    - link "Case Converter":
      - /url: ../tools/case.html
  - listitem:
    - link "JSON Formatter":
      - /url: ../tools/json-fmt.html
  - listitem:
    - link "JSON Tree Viewer":
      - /url: ../tools/json-formatter-enhanced.html
  - listitem:
    - link "Text Diff":
      - /url: ../tools/diff.html
  - listitem:
    - link "Sort and Remove Duplicate Lines":
      - /url: ../tools/sort-dedupe.html
  - listitem:
    - link "CSV ↔ JSON":
      - /url: ../tools/csv-json.html
  - listitem:
    - link "Lorem Ipsum Generator":
      - /url: ../tools/lorem.html
  - listitem:
    - link "URL Encode & Decode":
      - /url: ../tools/url-encode.html
  - listitem:
    - link "Reading Time Calculator":
      - /url: ../tools/text-stats.html
  - listitem:
    - link "Find & Replace":
      - /url: ../tools/find-replace.html
  - listitem:
    - link "Remove Whitespace Online":
      - /url: ../tools/whitespace.html
  - listitem:
    - link "Reverse Text Generator":
      - /url: ../tools/text-reverse.html
  - listitem:
    - link "CSV Viewer":
      - /url: ../tools/csv-viewer.html
  - listitem:
    - link "Email Extractor from Text":
      - /url: ../tools/extract.html
  - listitem:
    - link "Text & Binary":
      - /url: ../tools/text-binary.html
  - listitem:
    - link "HTML Table Generator":
      - /url: ../tools/html-table-generator.html
  - listitem:
    - link "Markdown Preview":
      - /url: ../tools/markdown-preview.html
  - listitem:
    - link "HTML Preview":
      - /url: ../tools/html-preview.html
  - listitem:
    - link "Multi-Format Structured Diff":
      - /url: ../tools/json-csv-yaml-diff.html
  - listitem: Character 8
  - listitem:
    - link "Unicode Character Inspector":
      - /url: ../tools/unicode.html
  - listitem:
    - link "ASCII Table":
      - /url: ../tools/ascii.html
  - listitem:
    - link "Emoji & Symbol Picker":
      - /url: ../tools/emoji.html
  - listitem:
    - link "HTML Entity Encoder":
      - /url: ../tools/entities.html
  - listitem:
    - link "Invisible Character Detector":
      - /url: ../tools/invisible.html
  - listitem:
    - link "Morse Code Translator":
      - /url: ../tools/morse.html
  - listitem:
    - link "Font & Glyph Tester":
      - /url: ../tools/fonts.html
  - listitem:
    - link "ASCII Art Generator":
      - /url: ../tools/ascii-art-generator.html
  - listitem: Image 12
  - listitem:
    - link "Image Compressor":
      - /url: ../tools/compress.html
  - listitem:
    - link "Image Resizer":
      - /url: ../tools/resize.html
  - listitem:
    - link "Image Format Converter":
      - /url: ../tools/convert.html
  - listitem:
    - link "EXIF Viewer & Stripper":
      - /url: ../tools/exif.html
  - listitem:
    - link "Colour Picker from Image":
      - /url: ../tools/picker.html
  - listitem:
    - link "Image Color Palette Extractor":
      - /url: ../tools/palette.html
  - listitem:
    - link "Favicon Generator":
      - /url: ../tools/favicon.html
  - listitem:
    - link "Placeholder Image Generator":
      - /url: ../tools/placeholder.html
  - listitem:
    - link "SVG to PNG":
      - /url: ../tools/svg-png.html
  - listitem:
    - link "PNG to ICO":
      - /url: ../tools/png-ico.html
  - listitem:
    - link "Image to PDF":
      - /url: ../tools/image-pdf.html
  - listitem:
    - link "PDF to Images":
      - /url: ../tools/pdf-images.html
  - listitem: Developer 16
  - listitem:
    - link "JSONPath Tester":
      - /url: ../tools/jsonpath-tester.html
  - listitem:
    - link "Regex Debugger":
      - /url: ../tools/regex-debugger.html
  - listitem:
    - link "Cron Schedule Reader":
      - /url: ../tools/cron-schedule-reader.html
  - listitem:
    - link "QR Code Generator & Reader":
      - /url: ../tools/qr.html
  - listitem:
    - link "Unix Timestamp Converter":
      - /url: ../tools/timestamp.html
  - listitem:
    - link "Regex Tester":
      - /url: ../tools/regex.html
  - listitem:
    - link "Code Formatter":
      - /url: ../tools/code-format.html
  - listitem:
    - link "Cron Expression Parser":
      - /url: ../tools/cron.html
  - listitem:
    - link "JSON ↔ XML & YAML":
      - /url: ../tools/json-xml.html
  - listitem:
    - link "Slug & Title Generator":
      - /url: ../tools/slug.html
  - listitem:
    - link "gitignore Generator":
      - /url: ../tools/gitignore.html
  - listitem:
    - link "HTTP Status Codes":
      - /url: ../tools/http-status.html
  - listitem:
    - link "Markdown Table Builder":
      - /url: ../tools/markdown-table.html
  - listitem:
    - link "JSON to TypeScript":
      - /url: ../tools/json-ts.html
  - listitem:
    - link "JSON to JSON Schema":
      - /url: ../tools/json-schema.html
  - listitem:
    - link "MIME Type Lookup":
      - /url: ../tools/mime.html
  - listitem: Color 10
  - listitem:
    - link "HEX / RGB / HSL Converter":
      - /url: ../tools/hex-rgb.html
  - listitem:
    - link "WCAG Contrast Checker":
      - /url: ../tools/contrast.html
  - listitem:
    - link "Color Palette Generator":
      - /url: ../tools/palette-gen.html
  - listitem:
    - link "CSS Gradient Generator":
      - /url: ../tools/gradient.html
  - listitem:
    - link "Colour Blindness Simulator":
      - /url: ../tools/cb-sim.html
  - listitem:
    - link "Tints & Shades":
      - /url: ../tools/tints.html
  - listitem:
    - link "Colour Mixer":
      - /url: ../tools/mix.html
  - listitem:
    - link "Color Contrast Audit":
      - /url: ../tools/color-contrast-audit.html
  - listitem:
    - link "Design Token Exporter":
      - /url: ../tools/design-token-exporter.html
  - listitem:
    - link "Accessible Palette Audit":
      - /url: ../tools/accessible-palette-audit.html
  - listitem: Converters 15
  - listitem:
    - link "Currency Converter":
      - /url: ../tools/currency-converter.html
  - listitem:
    - link "CSV Validator":
      - /url: ../tools/csv-validator.html
  - listitem:
    - link "Country Information":
      - /url: ../tools/country-info.html
  - listitem:
    - link "Coordinate Converter":
      - /url: ../tools/coordinate-converter.html
  - listitem:
    - link "Holiday Calendar":
      - /url: ../tools/holiday-calendar.html
  - listitem:
    - link "Number Base Converter":
      - /url: ../tools/number-base.html
  - listitem:
    - link "Roman Numeral Converter":
      - /url: ../tools/roman.html
  - listitem:
    - link "Fraction and Decimal":
      - /url: ../tools/fraction.html
  - listitem:
    - link "Scientific Notation":
      - /url: ../tools/scientific.html
  - listitem:
    - link "Date Format Converter":
      - /url: ../tools/date-format.html
  - listitem:
    - link "Time Zone Converter":
      - /url: ../tools/timezone.html
  - listitem:
    - link "Image and Base64":
      - /url: ../tools/image-base64.html
  - listitem:
    - link "Markdown and HTML":
      - /url: ../tools/markdown-html.html
  - listitem:
    - link "PDF to Text":
      - /url: ../tools/pdf-text.html
  - listitem:
    - link "CSV & Excel":
      - /url: ../tools/csv-excel.html
  - listitem: Generators 14
  - listitem:
    - link "Privacy Policy Generator":
      - /url: ../tools/privacy-policy-generator.html
  - listitem:
    - link "Terms & Conditions Generator":
      - /url: ../tools/terms-conditions-generator.html
  - listitem:
    - link "Heading Tag Generator":
      - /url: ../tools/heading-generator.html
  - listitem:
    - link "SQL Seed Data Generator":
      - /url: ../tools/sql-seed-generator.html
  - listitem:
    - link "CSV Sample Data Generator":
      - /url: ../tools/csv-sample-generator.html
  - listitem:
    - link "CSV Report Generator":
      - /url: ../tools/csv-report-generator.html
  - listitem:
    - link "Random Number Generator":
      - /url: ../tools/random.html
  - listitem:
    - link "Dummy JSON Generator":
      - /url: ../tools/dummy-json.html
  - listitem:
    - link "vCard Generator":
      - /url: ../tools/vcard.html
  - listitem:
    - link "Wi-Fi QR Code":
      - /url: ../tools/wifi-qr.html
  - listitem:
    - link "Barcode Generator":
      - /url: ../tools/barcode.html
  - listitem:
    - link "CSS Box Shadow":
      - /url: ../tools/css-shadow.html
  - listitem:
    - link "CSS Border Radius":
      - /url: ../tools/css-radius.html
  - listitem:
    - link "HTML Boilerplate":
      - /url: ../tools/html-boilerplate.html
  - listitem: Web and SEO 12
  - listitem:
    - link "robots.txt Tester":
      - /url: ../tools/robots-txt-tester.html
  - listitem:
    - link "SERP Snippet Preview":
      - /url: ../tools/serp-preview.html
  - listitem:
    - link "Meta Tag Generator":
      - /url: ../tools/meta-tags.html
  - listitem:
    - link "Open Graph Preview":
      - /url: ../tools/open-graph.html
  - listitem:
    - link "robots.txt Generator":
      - /url: ../tools/robots-gen.html
  - listitem:
    - link "Sitemap Generator":
      - /url: ../tools/sitemap-gen.html
  - listitem:
    - link "Schema Markup Generator":
      - /url: ../tools/schema-markup.html
  - listitem:
    - link "UTM Link Builder":
      - /url: ../tools/utm-builder.html
  - listitem:
    - link "Content Security Policy Generator":
      - /url: ../tools/csp-gen.html
  - listitem:
    - link "CSP Evaluator":
      - /url: ../tools/csp-evaluator.html
  - listitem:
    - link "Sitemap Validator":
      - /url: ../tools/sitemap-validator.html
  - listitem:
    - link "Schema.org Validator":
      - /url: ../tools/schema-validator.html
  - listitem: Productivity 8
  - listitem:
    - link "Pomodoro Timer":
      - /url: ../tools/pomodoro.html
  - listitem:
    - link "Meeting Planner across Time Zones":
      - /url: ../tools/meeting-planner.html
  - listitem:
    - link "Invoice Generator":
      - /url: ../tools/invoice.html
  - listitem:
    - link "Timesheet Calculator":
      - /url: ../tools/timesheet.html
  - listitem:
    - link "Checklist Generator":
      - /url: ../tools/checklist.html
  - listitem:
    - link "Random Team Maker":
      - /url: ../tools/random-team.html
  - listitem:
    - link "Typing Speed Test":
      - /url: ../tools/typing-speed.html
  - listitem:
    - link "Wheel of Names":
      - /url: ../tools/wheel-of-names.html
- region "Analytics choices":
  - heading "Analytics choices" [level=2]
  - paragraph: With your permission, Google Analytics helps us understand which pages are used. The tools work without analytics. You can change your choice at any time.
  - button "Reject analytics"
  - button "Accept analytics"
  - paragraph:
    - link "Cookie Notice":
      - /url: ../cookies.html
    - text: ·
    - link "Privacy Policy":
      - /url: ../privacy.html
- link "Skip to tool":
  - /url: "#tool-root"
- banner:
  - button "Browse all tools": ☰
  - link "Devstackio Tools / 174":
    - /url: ../index.html
    - text: Devstackio Tools
    - emphasis: / 174
  - navigation "Main navigation":
    - list:
      - listitem:
        - link "Home":
          - /url: ../index.html
      - listitem:
        - link "All tools":
          - /url: ../all-tools.html
      - listitem:
        - link "About":
          - /url: ../about.html
      - listitem:
        - link "Contact":
          - /url: ../contact.html
      - listitem:
        - link "devstackio.com":
          - /url: https://www.devstackio.com
  - search:
    - combobox "Search tools"
    - text: /
  - button "Turn on high contrast": contrast
  - button "Switch to the light theme": theme
- main:
  - heading "Unit Converter" [level=1]
  - paragraph: Length, mass, temperature, area, volume, speed and data size.
  - paragraph: "How it works: fill in the fields below and the result updates live in this tab. Nothing you enter is uploaded or sent to a server."
  - link "All tools":
    - /url: ../index.html
  - text: /
  - link "Calculators":
    - /url: calculators.html
  - text: / units calculators · units live
  - link "All calculators tools":
    - /url: calculators.html
  - text: Convert category
  - combobox "category":
    - option "Length" [selected]
    - option "Mass"
    - option "Temperature"
    - option "Area"
    - option "Volume"
    - option "Speed"
    - option "Data size"
    - option "Time"
    - option "Pressure"
    - option "Energy"
    - option "Power"
    - option "Frequency"
    - option "Angle"
    - option "Fuel economy"
    - option "Data rate"
  - text: from
  - combobox "from":
    - option "millimetre (mm)"
    - option "centimetre (cm)"
    - option "metre (m)" [selected]
    - option "kilometre (km)"
    - option "inch (in)"
    - option "foot (ft)"
    - option "yard (yd)"
    - option "mile (mi)"
    - option "nautical mile"
  - text: to
  - combobox "to":
    - option "millimetre (mm)"
    - option "centimetre (cm)"
    - option "metre (m)"
    - option "kilometre (km)"
    - option "inch (in)"
    - option "foot (ft)" [selected]
    - option "yard (yd)"
    - option "mile (mi)"
    - option "nautical mile"
  - text: value
  - spinbutton "value": "1"
  - text: swap
  - button "swap units"
  - button "reset"
  - text: Result
  - button "copy"
  - text: 1 metre (m) = 3.2808399 foot (ft) one unit is 1 metre (m) = 3.2808399 foot (ft) every unit in this category
  - table:
    - rowgroup:
      - row "unit value":
        - columnheader "unit"
        - columnheader "value"
    - rowgroup:
      - row "millimetre (mm) 1000":
        - cell "millimetre (mm)"
        - cell "1000"
      - row "centimetre (cm) 100":
        - cell "centimetre (cm)"
        - cell "100"
      - row "metre (m) 1":
        - cell "metre (m)"
        - cell "1"
      - row "kilometre (km) 0.001":
        - cell "kilometre (km)"
        - cell "0.001"
      - row "inch (in) 39.370079":
        - cell "inch (in)"
        - cell "39.370079"
      - row "foot (ft) 3.2808399":
        - cell "foot (ft)"
        - cell "3.2808399"
      - row "yard (yd) 1.0936133":
        - cell "yard (yd)"
        - cell "1.0936133"
      - row "mile (mi) 0.00062137119":
        - cell "mile (mi)"
        - cell "0.00062137119"
      - row "nautical mile 0.0005399568":
        - cell "nautical mile"
        - cell "0.0005399568"
  - heading "About this tool" [level=2]
  - paragraph: "Factors, not guesses. Every unit is defined by an exact factor against a base unit, so a conversion is one multiplication and one division. The imperial factors are the international ones: a foot is exactly 0.3048 metres, a pound is exactly 0.45359237 kilograms and a mechanical horsepower is 745.6998715822702 watts. The tables also keep decimal and binary data sizes apart, because a kilobyte of 1000 bytes and a kibibyte of 1024 bytes are different things that share a prefix. The same split appears in data rate, where Mbit/s and MiB/s are both listed."
  - paragraph: "The awkward ones. Temperature and fuel economy do not scale linearly, so they have their own formulas rather than a factor. Litres per 100 km is the reciprocal of distance per volume: 5 L/100km is 20 km/L, and zero consumption is shown as infinity rather than as a division by zero. The US liquid measures use the federal pint of 473.176 millilitres, not the imperial 568 millilitres. A year is taken as 365.25 days and a month as a twelfth of that, which is an average, not a calendar."
  - paragraph: Privacy. Everything is computed in the page. Nothing is uploaded or stored.
  - heading "More in calculators" [level=2]
  - link "Age Calculator":
    - /url: age.html
  - link "BMI Calculator":
    - /url: bmi.html
  - link "BMR & Macro Calculator":
    - /url: bmr.html
  - link "Break-Even Calculator":
    - /url: break-even.html
  - link "Calorie Calculator":
    - /url: calorie.html
  - link "Carbon Footprint Calculator":
    - /url: carbon-footprint.html
  - link "Compound Interest":
    - /url: compound.html
  - link "Date Difference":
    - /url: date-diff.html
  - link "Discount & Tax":
    - /url: discount.html
  - link "Electricity Cost Calculator":
    - /url: electricity.html
  - link "File Download Time":
    - /url: file-download-time.html
  - link "Fuel Cost Calculator":
    - /url: fuel.html
  - link "GST Calculator":
    - /url: gst-calculator.html
  - link "Hourly to Annual Salary":
    - /url: hourly-to-annual.html
  - link "Income Tax Calculator":
    - /url: income-tax-calculator.html
  - link "Loan & EMI Calculator":
    - /url: emi.html
  - link "Loan Calculator":
    - /url: loan-calculator.html
  - link "PayPal Fee Calculator":
    - /url: fees.html
  - link "Percentage Calculator":
    - /url: percentage.html
  - link "Percentage Change":
    - /url: pct-change.html
  - link "Profit Margin Calculator":
    - /url: profit-margin.html
  - link "Salary to Hourly Calculator":
    - /url: salary.html
  - link "Shopify Fee Calculator":
    - /url: shopify-fee-calculator.html
  - link "Simple Interest Calculator":
    - /url: simple-interest.html
  - link "Stripe Fee Calculator":
    - /url: stripe-fee-calculator.html
  - link "Time Duration Calculator":
    - /url: time-duration.html
  - link "Tip Calculator":
    - /url: tip.html
  - link "US Sales Tax Calculator":
    - /url: sales-tax-calculator.html
  - link "VAT Calculator":
    - /url: vat-calculator.html
- contentinfo:
  - heading "Devstackio Tools" [level=2]
  - paragraph: Most tools process inputs in this browser tab. Network-enabled lookups are described in our Privacy Policy.
  - navigation "Benches":
    - heading "Benches" [level=2]
    - list:
      - listitem:
        - link "Calculators 30":
          - /url: ../tools/calculators.html
      - listitem:
        - link "Networking 13":
          - /url: ../tools/networking.html
      - listitem:
        - link "Security 16":
          - /url: ../tools/security.html
      - listitem:
        - link "Text 20":
          - /url: ../tools/text.html
      - listitem:
        - link "Character 8":
          - /url: ../tools/character.html
      - listitem:
        - link "Image 12":
          - /url: ../tools/image.html
      - listitem:
        - link "Developer 16":
          - /url: ../tools/developer.html
      - listitem:
        - link "Color 10":
          - /url: ../tools/color.html
      - listitem:
        - link "Converters 15":
          - /url: ../tools/converters.html
      - listitem:
        - link "Generators 14":
          - /url: ../tools/generators.html
      - listitem:
        - link "Web and SEO 12":
          - /url: ../tools/web.html
      - listitem:
        - link "Productivity 8":
          - /url: ../tools/productivity.html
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
          - /url: ../all-tools.html
      - listitem:
        - link "Search":
          - /url: ../search.html
      - listitem:
        - link "About":
          - /url: ../about.html
      - listitem:
        - link "Contact":
          - /url: ../contact.html
      - listitem:
        - link "devstackio.com":
          - /url: https://www.devstackio.com
  - navigation "Legal":
    - heading "Legal" [level=2]
    - list:
      - listitem:
        - link "Privacy Policy":
          - /url: ../privacy.html
      - listitem:
        - link "Cookie Notice":
          - /url: ../cookies.html
      - listitem:
        - link "Terms of Use":
          - /url: ../terms.html
      - listitem:
        - link "Disclosures":
          - /url: ../disclosures.html
      - listitem:
        - link "Accessibility":
          - /url: ../accessibility.html
      - listitem:
        - link "Do Not Sell or Share My Personal Information":
          - /url: ../do-not-sell.html
  - text: 174 tools · 12 categories · 174 live · 0 in build · 0 queued most tool inputs stay on your device network lookups may contact third parties when requested GA4 requires your analytics choice on the production host
  - button "Change analytics choices"
```

# Test source

```ts
  1  | /* ==========================================================================
  2  |    Devstackio Tools — E2E tests: Tool pages
  3  |    Enterprise-grade: validates representative live tools render, execute,
  4  |    and expose correct metadata. Tests are parameterised so adding a new tool
  5  |    only requires adding its id to the list below.
  6  |    ========================================================================== */
  7  | 
  8  | const { test, expect } = require("@playwright/test");
  9  | 
  10 | const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";
  11 | 
  12 | const REPRESENTATIVE_TOOLS = [
  13 |   { id: "age", cat: "calculators" },
  14 |   { id: "bmi", cat: "calculators" },
  15 |   { id: "emi", cat: "calculators" },
  16 |   { id: "md5", cat: "security" },
  17 |   { id: "sha256", cat: "security" },
  18 |   { id: "jwt", cat: "security" },
  19 |   { id: "word-count", cat: "text" },
  20 |   { id: "case", cat: "text" },
  21 |   { id: "ascii", cat: "character" },
  22 |   { id: "unicode", cat: "character" },
  23 |   { id: "image-base64", cat: "image" },
  24 |   { id: "contrast", cat: "color" },
  25 |   { id: "hex-rgb", cat: "color" },
  26 |   { id: "regex", cat: "developer" },
  27 |   { id: "timestamp", cat: "developer" },
  28 |   { id: "url-encode", cat: "developer" },
  29 |   { id: "ip-check", cat: "networking" },
  30 |   { id: "subnet", cat: "networking" },
  31 |   { id: "currency-converter", cat: "converters" },
  32 |   { id: "units", cat: "converters" },
  33 |   { id: "pw-gen", cat: "generators" },
  34 |   { id: "uuid", cat: "generators" },
  35 |   { id: "barcode", cat: "generators" },
  36 |   { id: "qr", cat: "generators" }
  37 | ];
  38 | 
  39 | for (const tool of REPRESENTATIVE_TOOLS) {
  40 |   test(`tool page ${tool.id} loads without console errors`, async ({ page }) => {
  41 |     const errors = [];
  42 |     page.on("console", (msg) => {
  43 |       if (msg.type() === "error") errors.push(msg.text());
  44 |     });
  45 |     page.on("pageerror", (err) => errors.push(err.message));
  46 | 
  47 |     await page.goto(BASE_URL + `/tools/${tool.id}.html`);
> 48 |     await expect(page).toHaveTitle(new RegExp(tool.name || tool.id, "i"));
     |                        ^ Error: expect(page).toHaveTitle(expected) failed
  49 | 
  50 |     const canonical = page.locator('link[rel="canonical"]');
  51 |     if ((await canonical.count()) > 0) {
  52 |       await expect(canonical).toHaveAttribute(
  53 |         "href",
  54 |         `https://www.devstackio.com/tools/${tool.id}.html`
  55 |       );
  56 |     }
  57 | 
  58 |     // Tool should render its main container
  59 |     const root = page.locator("#tool-root, main, .tool-page");
  60 |     await expect(root.first()).toBeVisible();
  61 | 
  62 |     // No unhandled script errors
  63 |     if (errors.length > 0) {
  64 |       throw new Error(`console errors on ${tool.id}: ${errors.join(" | ")}`);
  65 |     }
  66 |   });
  67 | 
  68 |   test(`tool page ${tool.id} has working interactive controls`, async ({ page }) => {
  69 |     await page.goto(BASE_URL + `/tools/${tool.id}.html`);
  70 | 
  71 |     const buttons = page.locator("button");
  72 |     const inputs = page.locator("input, select, textarea");
  73 |     const hasControls = (await buttons.count()) > 0 || (await inputs.count()) > 0;
  74 | 
  75 |     if (!hasControls) {
  76 |       // Some tools are read-only viewers; skip control check
  77 |       return;
  78 |     }
  79 | 
  80 |     // Clicking any primary button must not throw an unhandled error
  81 |     const primary = page.locator("button.btn--primary, button[type=button]").first();
  82 |     if ((await primary.count()) > 0) {
  83 |       const errors = [];
  84 |       page.on("pageerror", (err) => errors.push(err.message));
  85 |       await primary.click();
  86 |       await page.waitForTimeout(300);
  87 |       if (errors.length > 0) {
  88 |         throw new Error(`unhandled error after clicking on ${tool.id}: ${errors.join(" | ")}`);
  89 |       }
  90 |     }
  91 |   });
  92 | }
  93 | 
```