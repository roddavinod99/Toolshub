/* ==========================================================================
   Toolbench — tool registry
   Single source of truth. Drives the homepage category grid, the build-queue
   list, every category page, and the search index. Adding a tool means
   adding one entry here.

   status: "live"   — built and working
          "wip"    — actively being built
          "planned"— queued, not yet built
   ========================================================================== */

(function () {
  "use strict";

  var CATEGORIES = [
    {
      id: "calculators",
      code: "CAL-01",
      name: "Calculators",
      blurb: "Numbers you would otherwise open a spreadsheet for.",
      icon: "calc"
    },
    {
      id: "networking",
      code: "NET-02",
      name: "Networking",
      blurb: "Addressing, subnets, ports and packet-level lookups.",
      icon: "net"
    },
    {
      id: "security",
      code: "SEC-01",
      name: "Security",
      blurb: "Hashes, secrets and credential hygiene, entirely on-device.",
      icon: "shield"
    },
    {
      id: "text",
      code: "TXT-02",
      name: "Text",
      blurb: "Count, clean, convert and reshape blocks of text and data.",
      icon: "text"
    },
    {
      id: "character",
      code: "CHR-03",
      name: "Character",
      blurb: "Unicode, code points, glyphs, blocks and invisible marks.",
      icon: "char"
    },
    {
      id: "image",
      code: "IMG-04",
      name: "Image",
      blurb: "Resize, compress, strip and convert without uploading.",
      icon: "image"
    },
    {
      id: "developer",
      code: "DEV-05",
      name: "Developer",
      blurb: "Regex, timestamps, tokens, queries and reference tables.",
      icon: "code"
    },
    {
      id: "color",
      code: "CLR-06",
      name: "Color",
      blurb: "Conversions, WCAG contrast checks and palette work.",
      icon: "palette"
    },
    {
      id: "converters",
      code: "CNV-07",
      name: "Converters",
      blurb: "Numbers, dates, units and formats, converted both ways.",
      icon: "convert"
    },
    {
      id: "generators",
      code: "GEN-08",
      name: "Generators",
      blurb: "Data, codes, cards, CSS and page skeletons, built on demand.",
      icon: "generate"
    },
    {
      id: "web",
      code: "WEB-09",
      name: "Web and SEO",
      blurb: "Search snippets, meta tags, robots, sitemaps, schema and UTM links.",
      icon: "web"
    },
    {
      id: "productivity",
      code: "PRO-10",
      name: "Productivity",
      blurb: "Timers, planners, invoices and focus tools for getting work done.",
      icon: "clock"
    }
  ];

  var TOOLS = [
    /* ---------------------------------------------------------- calculators */
    { id: "bmi", cat: "calculators", name: "BMI Calculator", status: "live",
      desc: "Body mass index in metric or imperial, with the healthy range for your height.",
      keys: ["health", "body", "mass", "weight", "fitness"] },
    { id: "emi", cat: "calculators", name: "Loan & EMI Calculator", status: "live",
      desc: "Monthly payment, total interest and full amortisation schedule.",
      keys: ["finance", "mortgage", "interest", "rate", "bank"] },
    { id: "percentage", cat: "calculators", name: "Percentage Calculator", status: "live",
      desc: "What is 15% of a number, what percentage is A of B, and the rest.",
      keys: ["percent", "math", "of"] },
    { id: "pct-change", cat: "calculators", name: "Percentage Change", status: "live",
      desc: "Growth or drop between two values, in either direction.",
      keys: ["percent", "growth", "delta", "increase", "decrease"] },
    { id: "age", cat: "calculators", name: "Age Calculator", status: "live",
      libs: ["dates"],
      desc: "Exact age in years, months and days, plus the next birthday.",
      keys: ["date", "birthday", "years"] },
    { id: "date-diff", cat: "calculators", name: "Date Difference", status: "live",
      libs: ["dates"],
      desc: "Days, weeks and working days between any two dates.",
      keys: ["date", "duration", "between"] },
    { id: "compound", cat: "calculators", name: "Compound Interest", status: "live",
      desc: "Projected balance with monthly or annual compounding.",
      keys: ["finance", "interest", "savings", "invest"] },
    { id: "discount", cat: "calculators", name: "Discount & Tax", status: "live",
      desc: "Stacked discounts and sales tax on a price, with the final price and the saving shown.",
      keys: ["sale", "tax", "vat", "gst", "price"] },
    { id: "tip", cat: "calculators", name: "Tip Calculator", status: "live",
      desc: "Split a bill by head count with a tip percentage, rounding and the per-person total.",
      keys: ["restaurant", "split", "bill", "gratuity"] },
    { id: "units", cat: "calculators", name: "Unit Converter", status: "live",
      desc: "Length, mass, temperature, area, volume, speed and data size.",
      keys: ["convert", "measurement", "metric", "imperial"] },
    { id: "bmr", cat: "calculators", name: "BMR & Macro Calculator", status: "live",
      desc: "Basal metabolic rate, activity multiplier and daily macro targets.",
      keys: ["health", "calories", "protein", "fitness", "diet"] },
    { id: "fuel", cat: "calculators", name: "Fuel Cost Calculator", status: "live",
      desc: "Cost per trip across several vehicles against real-world economy.",
      keys: ["petrol", "diesel", "mileage", "car"] },
    { id: "simple-interest", cat: "calculators", name: "Simple Interest Calculator", status: "live",
      desc: "Interest and total from principal, annual rate and time, with a year-by-year breakdown.",
      keys: ["interest", "principal", "loan", "savings", "simple"] },
    { id: "profit-margin", cat: "calculators", name: "Profit Margin Calculator", status: "live",
      desc: "Margin, markup, profit and the price that hits a target margin.",
      keys: ["margin", "markup", "profit", "price", "cost"] },
    { id: "salary", cat: "calculators", name: "Salary to Hourly Calculator", status: "live",
      desc: "Annual, monthly, weekly, daily and hourly pay in one view.",
      keys: ["salary", "hourly", "annual", "pay", "wage"] },
    { id: "fees", cat: "calculators", name: "PayPal Fee Calculator", status: "live",
      desc: "Work out the fee on a payment, the net amount, or the gross needed to net a target.",
      keys: ["paypal", "stripe", "fee", "net", "gross"] },
    { id: "break-even", cat: "calculators", name: "Break-Even Calculator", status: "live",
      desc: "Units and revenue needed to cover fixed costs, with profit at any volume.",
      keys: ["break even", "fixed cost", "margin", "units", "revenue"] },
    { id: "time-duration", cat: "calculators", name: "Time Duration Calculator", status: "live",
      desc: "Hours and minutes between two times, across midnight, with a break deducted.",
      keys: ["time", "hours", "duration", "timesheet", "overnight"] },
    { id: "electricity", cat: "calculators", name: "Electricity Cost Calculator", status: "live",
      desc: "Daily, monthly and yearly kWh and cost for any appliance.",
      keys: ["electricity", "kwh", "watt", "energy", "bill"] },
    { id: "calorie", cat: "calculators", name: "Calorie Calculator", status: "live",
      desc: "Daily calorie needs from BMR and activity level, with targets for weight loss, maintenance and gain.",
      keys: ["calorie", "calories", "bmr", "tdee", "diet", "nutrition", "weight", "metabolism"] },
    { id: "file-download-time", cat: "calculators", name: "File Download Time", status: "live",
      desc: "Work out how long a download takes at a given connection speed, with bits/bytes conversion.",
      keys: ["download", "time", "file size", "bandwidth", "mbps", "gbit", "transfer"] },
    { id: "gst-calculator", cat: "calculators", name: "GST Calculator", status: "live",
      desc: "Goods and Services Tax inclusive and exclusive prices, with presets for common GST rates.",
      keys: ["gst", "vat", "tax", "sales tax", "inclusive", "exclusive", "percentage"] },
    { id: "csv-validator", cat: "converters", name: "CSV Validator", status: "live",
      desc: "Parse CSV and report structural issues: mismatched columns, unbalanced quotes, empty rows.",
      keys: ["csv", "validate", "validator", "check", "columns", "quotes"] },

    /* ----------------------------------------------------------- networking */
    { id: "subnet", cat: "networking", name: "Subnet & CIDR Calculator", status: "live",
      desc: "Network, broadcast, host range and usable count from any prefix.",
      keys: ["ip", "cidr", "mask", "vlan", "255.255.255.0"] },
    { id: "ip-check", cat: "networking", name: "IP Address Validator", status: "live",
      desc: "IPv4 and IPv6 syntax check, class, scope and reserved range.",
      keys: ["ip", "address", "valid", "ipv6"] },
    { id: "port-check", cat: "networking", name: "Open Port Checker", status: "live",
      desc: "Test whether a TCP port on a host is reachable from your browser.",
      keys: ["tcp", "open", "closed", "socket", "firewall"] },
    { id: "mac", cat: "networking", name: "MAC Address Info", status: "live",
      desc: "Vendor lookup, OUI split and oui.link for any hardware address.",
      keys: ["hardware", "vendor", "oui", "ethernet"] },
    { id: "dns", cat: "networking", name: "DNS Lookup", status: "live",
      desc: "A, AAAA, MX, TXT and NS records for any hostname, with the resolver answer shown.",
      keys: ["records", "nameserver", "mx", "domain"] },
    { id: "whois", cat: "networking", name: "WHOIS Lookup", status: "live",
      desc: "Registrar, creation date and contacts for any domain.",
      keys: ["domain", "registrar", "owner", "nameserver"] },
    { id: "bandwidth", cat: "networking", name: "Data Transfer Time Calculator", status: "live",
      desc: "Time to move a given volume at a given throughput.",
      keys: ["speed", "throughput", "mbps", "download", "upload"] },
    { id: "traceroute", cat: "networking", name: "Visual Traceroute", status: "live",
      desc: "Hop-by-hop path to a host, drawn as an ascending ladder of hops.",
      keys: ["hops", "path", "latency", "ping", "ttl"] },
    { id: "rssi", cat: "networking", name: "Wi-Fi Signal Strength dBm", status: "live",
      desc: "Convert dBm and RSSI to a quality score and expected throughput.",
      keys: ["wifi", "dbm", "rssi", "signal", "wireless", "5ghz"] },
    { id: "ipv6", cat: "networking", name: "IPv6 Calculator", status: "live",
      desc: "Parse and manipulate IPv6 addresses with exact 128-bit BigInt maths.",
      keys: ["ipv6", "ip", "address", "network", "prefix"] },
    { id: "ip-convert", cat: "networking", name: "IP Address Converter", status: "live",
      desc: "Convert between IPv4 and IPv6 representations, including mapped, compatible and 6to4 forms.",
      keys: ["ipv4", "ipv6", "convert", "address", "mapped"] },

    /* ------------------------------------------------------------ security */
    { id: "pw-gen", cat: "security", name: "Password Generator", status: "live",
      desc: "Random passwords with rules you control and entropy shown per character.",
      keys: ["random", "generate", "passphrase", "secret"] },
    { id: "pw-strength", cat: "security", name: "Password Strength Tester", status: "live",
      desc: "Crack-time estimate from a real strength model, not a rule-of-thumb score.",
      keys: ["weak", "leaked", "breach", "score", "check"] },
    { id: "md5", cat: "security", name: "MD5 Hash Generator", status: "live",
      libs: ["sha"],
      desc: "MD5 digest of text or a file. Unsuitable for new systems.",
      keys: ["hash", "checksum", "digest", "legacy"] },
    { id: "sha256", cat: "security", name: "SHA-256 Hash Generator", status: "live",
      libs: ["sha"],
      desc: "SHA-256 and SHA-512 digests for text and files, with a copy-ready hex output.",
      keys: ["hash", "digest", "sha", "integrity"] },
    { id: "b64", cat: "security", name: "Base64 Encode & Decode", status: "live",
      desc: "Base64 and Base64URL in both directions, with URL-safe output.",
      keys: ["encode", "decode", "atob", "btoa", "urlsafe"] },
    { id: "uuid", cat: "security", name: "UUID & ULID Generator", status: "live",
      desc: "Random UUIDs, ULIDs and nanoid-style identifiers in bulk.",
      keys: ["guid", "ulid", "nanoid", "random", "id"] },
    { id: "jwt", cat: "security", name: "JWT Decoder", status: "live",
      libs: ["sha"],
      desc: "Read header and payload of a token, check expiry, and spot alg:none.",
      keys: ["token", "bearer", "claims", "auth", "session"] },
    { id: "hash-id", cat: "security", name: "Hash Identifier", status: "live",
      libs: ["sha"],
      desc: "Name the algorithm behind an unknown-looking digest.",
      keys: ["identify", "which", "algorithm", "fingerprint"] },
    { id: "entropy", cat: "security", name: "Entropy & Randomness Meter", status: "live",
      desc: "Shannon entropy and charset analysis of any string.",
      keys: ["random", "quality", "shannon", "pattern"] },
    { id: "totp", cat: "security", name: "TOTP Code Generator", status: "live",
      libs: ["sha"],
      desc: "Six-digit codes from your own secret. The secret never leaves this tab.",
      keys: ["2fa", "mfa", "otp", "authenticator", "google"] },
    { id: "auth-check", cat: "security", name: "Password Policy Builder", status: "live",
      desc: "Turn a policy into something you can paste into your user-facing copy.",
      keys: ["policy", "requirements", "signup", "rules"] },

    /* ---------------------------------------------------------------- text */
    { id: "word-count", cat: "text", name: "Word Counter", status: "live",
      desc: "Words, characters, sentences, paragraphs and reading time.",
      keys: ["words", "letters", "reading time", "essay", "blog"] },
    { id: "case", cat: "text", name: "Case Converter", status: "live",
      desc: "Upper, lower, title, camel, snake, kebab and sentence case.",
      keys: ["uppercase", "lowercase", "title", "camelcase", "snake"] },
    { id: "json-fmt", cat: "text", name: "JSON Formatter", status: "live",
      desc: "Pretty-print, minify and validate JSON with the error line number.",
      keys: ["validate", "pretty", "minify", "parse", "beautify"] },
    { id: "json-formatter-enhanced", cat: "text", name: "JSON Tree Viewer", status: "live",
      desc: "Tree view, JSONPath, diff, repair, schema validation, CSV export.",
      keys: ["jsonpath", "diff", "repair", "schema", "tree", "csv"] },
    { id: "diff", cat: "text", name: "Text Diff", status: "live",
      libs: ["diff"],
      desc: "Line-by-line difference between two blocks of text.",
      keys: ["compare", "changes", "patch", "difference"] },
    { id: "sort-dedupe", cat: "text", name: "Sort and Remove Duplicate Lines", status: "live",
      desc: "Clean up a list: sort, trim, drop blanks and remove duplicates.",
      keys: ["unique", "duplicate", "list", "sort", "cleanup"] },
    { id: "csv-json", cat: "text", name: "CSV ↔ JSON", status: "live",
      desc: "Convert both ways with delimiter and quoting controls.",
      keys: ["spreadsheet", "table", "convert", "excel"] },
    { id: "lorem", cat: "text", name: "Lorem Ipsum Generator", status: "live",
      desc: "Placeholder paragraphs by sentence, word or paragraph count.",
      keys: ["placeholder", "dummy", "filler", "mockup"] },
    { id: "url-encode", cat: "text", name: "URL Encode & Decode", status: "live",
      desc: "Percent-encoding plus query-string parsing into readable pairs.",
      keys: ["percent", "uri", "query", "escape", "params"] },
    { id: "text-stats", cat: "text", name: "Reading Time Calculator", status: "live",
      desc: "Longest and shortest lines, average length and slowest-reading words.",
      keys: ["statistics", "average", "lines", "longest"] },
    { id: "find-replace", cat: "text", name: "Find & Replace", status: "live",
      desc: "Replace text with literal or regex matches, case and whole-word controls.",
      keys: ["replace", "find", "regex", "search", "bulk"] },
    { id: "whitespace", cat: "text", name: "Remove Whitespace Online", status: "live",
      desc: "Trim lines, collapse spaces, remove blank lines and strip invisible whitespace.",
      keys: ["whitespace", "spaces", "tabs", "trim", "clean"] },
    { id: "text-reverse", cat: "text", name: "Reverse Text Generator", status: "live",
      desc: "Reverse text by grapheme, word order, line order, or per word.",
      keys: ["reverse", "text", "unicode", "emoji", "grapheme"] },
    { id: "csv-viewer", cat: "text", name: "CSV Viewer", status: "live",
      desc: "Parse CSV into a table with delimiter and quoting controls.",
      keys: ["csv", "table", "parse", "delimiter", "tsv"] },
    { id: "extract", cat: "text", name: "Email Extractor from Text", status: "live",
      desc: "Extract email addresses and URLs from pasted text.",
      keys: ["extract", "email", "url", "regex", "find"] },
    { id: "text-binary", cat: "text", name: "Text & Binary", status: "live",
      desc: "Encode/decode text as hex, Base64, Base64URL or binary digits.",
      keys: ["binary", "hex", "base64", "bits", "encode", "decode"] },
    { id: "html-table-generator", cat: "text", name: "HTML Table Generator", status: "live",
      desc: "Convert tabular or delimited text into a formatted HTML table, with optional header row.",
      keys: ["html", "table", "generator", "csv", "delimited", "tabular"] },

    /* ----------------------------------------------------------- character */
    { id: "unicode", cat: "character", name: "Unicode Character Inspector", status: "live",
      libs: ["uni"],
      desc: "Code point, block, decimal and UTF-16 pair for any character.",
      keys: ["codepoint", "hex", "emoji", "utf", "inspector"] },
    { id: "ascii", cat: "character", name: "ASCII Table", status: "live",
      desc: "Printable and control characters, decimal, hex and octal.",
      keys: ["table", "codes", "control", "octal", "reference"] },
    { id: "emoji", cat: "character", name: "Emoji & Symbol Picker", status: "live",
      libs: ["emoji"],
      desc: "Search by name across emoji, punctuation, arrows and symbols.",
      keys: ["picker", "search", "symbols", "arrows", "copy"] },
    { id: "entities", cat: "character", name: "HTML Entity Encoder", status: "live",
      desc: "Escape text for HTML, XML, JS or a URL and back again.",
      keys: ["escape", "ampersand", "nbsp", "entities", "encode"] },
    { id: "invisible", cat: "character", name: "Invisible Character Detector", status: "live",
      desc: "Find zero-width and direction marks hiding in pasted text.",
      keys: ["zero width", "homoglyph", "hidden", "bom", "rtl", "spoof"] },
    { id: "morse", cat: "character", name: "Morse Code Translator", status: "live",
      desc: "Encode and decode Morse, with sound playback on each symbol.",
      keys: ["dots", "dashes", "sos", "radio", "telegraph"] },
    { id: "fonts", cat: "character", name: "Font & Glyph Tester", status: "live",
      desc: "Preview a string across installed fonts and check glyph coverage.",
      keys: ["typography", "coverage", "preview", "typeface"] },
    { id: "ascii-art-generator", cat: "character", name: "ASCII Art Generator", status: "live",
      desc: "Convert text into ASCII art using a built-in block font.",
      keys: ["ascii", "art", "text", "generator", "font", "banner"] },

    /* --------------------------------------------------------------- image */
    { id: "compress", cat: "image", name: "Image Compressor", status: "live",
      desc: "Shrink a photo with a visible size and quality trade-off.",
      keys: ["shrink", "optimise", "kb", "size", "quality"] },
    { id: "resize", cat: "image", name: "Image Resizer", status: "live",
      desc: "Set exact dimensions, lock the aspect ratio or crop to a shape.",
      keys: ["scale", "dimensions", "aspect", "crop"] },
    { id: "convert", cat: "image", name: "Image Format Converter", status: "live",
      desc: "Convert between PNG, JPEG, WebP, AVIF and GIF, with quality and transparency controls.",
      keys: ["png", "jpeg", "webp", "avif", "gif"] },
    { id: "exif", cat: "image", name: "EXIF Viewer & Stripper", status: "live",
      desc: "Read camera, GPS and timestamp data, then remove it from a file.",
      keys: ["metadata", "gps", "privacy", "camera", "remove"] },
    { id: "picker", cat: "image", name: "Colour Picker from Image", status: "live",
      desc: "Click any pixel to read its exact hex, RGB and HSL value.",
      keys: ["eyedropper", "pixel", "hex", "sample"] },
    { id: "palette", cat: "image", name: "Image Color Palette Extractor", status: "live",
      desc: "Pull a dominant palette from a photo and export it as CSS.",
      keys: ["colours", "dominant", "extract", "theme", "swatch"] },
    { id: "favicon", cat: "image", name: "Favicon Generator", status: "live",
      desc: "Every icon size plus the manifest snippet to paste in.",
      keys: ["icon", "apple-touch", "pwa", "manifest", "site"] },
    { id: "placeholder", cat: "image", name: "Placeholder Image Generator", status: "live",
      desc: "Sized SVG or base64 placeholders with your own text and colour.",
      keys: ["dummy", "mockup", "svg", "skeleton"] },
    { id: "svg-png", cat: "image", name: "SVG to PNG", status: "live",
      desc: "Rasterize an SVG file to PNG at any scale, with background colour.",
      keys: ["svg", "png", "rasterize", "vector", "export"] },
    { id: "png-ico", cat: "image", name: "PNG to ICO", status: "live",
      desc: "Convert a PNG to a multi-resolution Windows icon (.ico).",
      keys: ["png", "ico", "icon", "favicon", "windows"] },
    { id: "image-pdf", cat: "image", name: "Image to PDF", status: "live",
      desc: "Combine images into one PDF with page size, orientation and margins.",
      keys: ["image", "pdf", "combine", "pages", "convert"] },
    { id: "pdf-images", cat: "image", name: "PDF to Images", status: "live",
      desc: "Extract embedded images from a PDF file, one per image.",
      keys: ["pdf", "image", "extract", "png", "jpg"] },

    /* ----------------------------------------------------------- developer */
    { id: "qr", cat: "developer", name: "QR Code Generator & Reader", status: "live",
      libs: ["qr"],
      desc: "Create QR codes from text, URLs, contacts, Wi-Fi, email and SMS. Read QR codes from images. Static codes that never expire — no account, no watermark, nothing uploaded.",
      keys: ["barcode", "scan", "decode", "qrcode", "qr code generator", "qr code reader", "wifi qr", "vcard qr", "static qr code"] },
    { id: "timestamp", cat: "developer", name: "Unix Timestamp Converter", status: "live",
      libs: ["dates"],
      desc: "Unix epoch, milliseconds and ISO 8601 in both directions, live by default and fixed when you type a value.",
      keys: ["epoch", "unix", "iso", "date", "time"] },
    { id: "regex", cat: "developer", name: "Regex Tester", status: "live",
      desc: "Test a pattern with capture groups and named groups explained.",
      keys: ["regexp", "pattern", "match", "capture", "pcre"] },
    { id: "code-format", cat: "developer", name: "Code Formatter", status: "live",
      desc: "Format JavaScript, CSS and HTML with consistent indentation.",
      keys: ["format", "beautify", "code", "javascript", "css", "html"] },

    { id: "cron", cat: "developer", name: "Cron Expression Parser", status: "live",
      desc: "Plain-English reading of a cron string plus the next ten run times.",
      keys: ["schedule", "crontab", "job", "next run", "quartz"] },
    { id: "json-xml", cat: "developer", name: "JSON ↔ XML & YAML", status: "live",
      libs: ["yaml"],
      desc: "Convert between structured formats without losing the key order.",
      keys: ["convert", "yaml", "xml", "tree", "structure"] },
    { id: "slug", cat: "developer", name: "Slug & Title Generator", status: "live",
      desc: "Clean URL slugs, permalinks and title-case headings.",
      keys: ["url", "permalink", "seo", "friendly"] },
    { id: "gitignore", cat: "developer", name: "gitignore Generator", status: "live",
      desc: "A sane ignore file for the language and stack you pick.",
      keys: ["ignore", "git", "node", "python", "repository"] },
    { id: "http-status", cat: "developer", name: "HTTP Status Codes", status: "live",
      desc: "Every status code with what to actually do about it.",
      keys: ["404", "status", "rest", "api", "codes"] },
    { id: "markdown-table", cat: "developer", name: "Markdown Table Builder", status: "live",
      desc: "Turn tab-separated data into a formatted Markdown table.",
      keys: ["table", "spreadsheet", "gtd", "docs"] },
    { id: "json-ts", cat: "developer", name: "JSON to TypeScript", status: "live",
      desc: "Turn a JSON sample into TypeScript interfaces, with optional and readonly fields.",
      keys: ["typescript", "interface", "json", "types", "codegen"] },
    { id: "json-schema", cat: "developer", name: "JSON to JSON Schema", status: "live",
      desc: "Generate a draft 2020-12 schema from a JSON sample.",
      keys: ["schema", "json schema", "validate", "draft", "codegen"] },
    { id: "mime", cat: "developer", name: "MIME Type Lookup", status: "live",
      libs: ["mime"],
      desc: "Find the MIME type for an extension, or the extensions for a MIME type.",
      keys: ["mime", "content type", "extension", "file type", "media type"] },

    /* --------------------------------------------------------------- color */
    { id: "hex-rgb", cat: "color", name: "HEX / RGB / HSL Converter", status: "live",
      desc: "Convert between HEX, RGB, HSL, HSV and OKLCH in either direction.",
      libs: ["color"],
      keys: ["convert", "hex", "rgb", "hsl", "oklch", "picker"] },
    { id: "contrast", cat: "color", name: "WCAG Contrast Checker", status: "live",
      libs: ["color"],
      desc: "Contrast ratio and AA/AAA pass marks for text on any background.",
      keys: ["accessibility", "a11y", "ratio", "aa", "aaa"] },
    { id: "palette-gen", cat: "color", name: "Color Palette Generator", status: "live",
      libs: ["ramp"],
      desc: "Build a balanced palette from one seed colour, export as CSS.",
      keys: ["harmony", "analogous", "complementary", "shades", "tokens"] },
    { id: "gradient", cat: "color", name: "CSS Gradient Generator", status: "live",
      libs: ["color"],
      desc: "Linear, radial and conic gradients with the CSS to copy.",
      keys: ["css", "linear", "radial", "mesh", "background"] },
    { id: "cb-sim", cat: "color", name: "Colour Blindness Simulator", status: "live",
      libs: ["color"],
      desc: "Preview a design through protanopia, deuteranopia and tritanopia.",
      keys: ["accessible", "protanopia", "deuteranopia", "simulate"] },
    { id: "tints", cat: "color", name: "Tints & Shades", status: "live",
      libs: ["color"],
      desc: "A ladder of lighter and darker steps from one colour.",
      keys: ["scale", "steps", "material", "design system", "tokens"] },
    { id: "mix", cat: "color", name: "Colour Mixer", status: "live",
      libs: ["color"],
      desc: "Blend two colours and read the result in every notation.",
      keys: ["blend", "mix", "average", "overlay", "merge"] },

    /* ----------------------------------------------------------- converters */
    { id: "number-base", cat: "converters", name: "Number Base Converter", status: "live",
      desc: "Convert integers and fractions between binary, octal, decimal, hex and any base from 2 to 36.",
      keys: ["binary", "hex", "octal", "base", "radix", "bigint"] },
    { id: "roman", cat: "converters", name: "Roman Numeral Converter", status: "live",
      desc: "Read and write Roman numerals from 1 to 3999, with the symbol breakdown.",
      keys: ["roman", "numeral", "latin", "convert"] },
    { id: "fraction", cat: "converters", name: "Fraction and Decimal", status: "live",
      desc: "Turn decimals into exact fractions and fractions into decimals, including repeating cycles.",
      keys: ["fraction", "decimal", "ratio", "simplify", "repeating"] },
    { id: "scientific", cat: "converters", name: "Scientific Notation", status: "live",
      desc: "Scientific, engineering and plain notation with significant figures and SI prefixes.",
      keys: ["exponent", "engineering", "sig fig", "si prefix", "notation"] },
    { id: "date-format", cat: "converters", name: "Date Format Converter", status: "live",
      libs: ["dates"],
      desc: "Parse a date or the live clock as ISO, RFC, US, long, custom tokens and Unix time.",
      keys: ["date", "time", "iso", "rfc", "format", "epoch"] },
    { id: "timezone", cat: "converters", name: "Time Zone Converter", status: "live",
      libs: ["tz"],
      desc: "Compare one moment across time zones, with live clocks, offsets, abbreviations and day changes.",
      keys: ["timezone", "utc", "gmt", "dst", "offset", "world clock"] },
    { id: "image-base64", cat: "converters", name: "Image and Base64", status: "live",
      desc: "Turn an image into a data URL or decode Base64 back into a downloadable image.",
      keys: ["base64", "data url", "image", "encode", "decode"] },
    { id: "markdown-html", cat: "converters", name: "Markdown and HTML", status: "live",
      libs: ["markdown"],
      desc: "Convert Markdown to HTML and back, with a live preview and a sanitised output.",
      keys: ["markdown", "html", "md", "preview", "convert"] },
    { id: "pdf-text", cat: "converters", name: "PDF to Text", status: "live",
      desc: "Extract text from a PDF file, one page at a time, and copy or download the result.",
      keys: ["pdf", "text", "extract", "document"] },
    { id: "csv-excel", cat: "converters", name: "CSV & Excel", status: "live",
      desc: "Convert CSV text to an Excel (.xlsx) spreadsheet with correct columns and types.",
      keys: ["csv", "excel", "xlsx", "spreadsheet", "convert"] },
    { id: "markdown-preview", cat: "text", name: "Markdown Preview", status: "live",
      libs: ["markdown"],
      desc: "Markdown to HTML with a sandboxed iframe preview, live as you type.",
      keys: ["markdown", "preview", "html", "md", "render"] },
    { id: "html-preview", cat: "text", name: "HTML Preview", status: "live",
      desc: "Render HTML in a sandboxed iframe preview, with the source and output side by side.",
      keys: ["html", "preview", "sandbox", "render"] },
    { id: "sql-seed-generator", cat: "generators", name: "SQL Seed Data Generator", status: "live",
      desc: "Generate INSERT statements for seeding a database table, with configurable columns, rows and types.",
      keys: ["sql", "seed", "insert", "database", "generator", "dummy data"] },
    { id: "csv-sample-generator", cat: "generators", name: "CSV Sample Data Generator", status: "live",
      desc: "Generate sample CSV data with configurable columns, rows and data types.",
      keys: ["csv", "sample", "dummy data", "generator", "test data", "mock"] },
    { id: "csv-report-generator", cat: "generators", name: "CSV Report Generator", status: "live",
      desc: "Summarize CSV data with column statistics: count, sum, average, min, max.",
      keys: ["csv", "report", "summary", "statistics", "aggregate", "analysis"] },

    /* ----------------------------------------------------------- generators */
    { id: "random", cat: "generators", name: "Random Number Generator", status: "live",
      desc: "Cryptographic random numbers, strings and bytes, with exact ranges and unbiased sampling.",
      keys: ["random", "rng", "number", "string", "bytes", "dice", "entropy"] },
    { id: "dummy-json", cat: "generators", name: "Dummy JSON Generator", status: "live",
      desc: "Realistic fake records as JSON, CSV or NDJSON, repeatable from a seed.",
      keys: ["dummy", "fake", "json", "csv", "seed", "test data", "mock"] },
    { id: "vcard", cat: "generators", name: "vCard Generator", status: "live",
      desc: "A vCard 4.0 or 3.0 contact card with correct escaping, folding and a .vcf download.",
      keys: ["vcard", "vcf", "contact", "address book", "business card"] },
    { id: "wifi-qr", cat: "generators", name: "Wi-Fi QR Code", status: "live",
      libs: ["qr"],
      desc: "A QR code that joins a Wi-Fi network, with the escaped payload shown.",
      keys: ["wifi", "wi-fi", "qr", "network", "ssid", "password", "join"] },
    { id: "barcode", cat: "generators", name: "Barcode Generator", status: "live",
      libs: ["barcode"],
      desc: "EAN, UPC, Code 128, Code 39, ITF-14, MSI and Pharmacode, as SVG or PNG.",
      keys: ["barcode", "ean", "upc", "code128", "code39", "itf", "msi", "label"] },
    { id: "css-shadow", cat: "generators", name: "CSS Box Shadow", status: "live",
      desc: "Stack box shadows, tune every layer and copy the CSS.",
      keys: ["css", "box-shadow", "shadow", "layer", "inset", "design"] },
    { id: "css-radius", cat: "generators", name: "CSS Border Radius", status: "live",
      desc: "Round any corner, with elliptical radii and the CSS to copy.",
      keys: ["css", "border-radius", "rounded", "corner", "ellipse", "pill"] },
    { id: "html-boilerplate", cat: "generators", name: "HTML Boilerplate", status: "live",
      desc: "A complete HTML5 starting page with meta, Open Graph, landmarks and starter styles.",
      keys: ["html", "boilerplate", "template", "starter", "meta", "open graph", "doctype"] },

    /* --------------------------------------------------------------- web and seo */
    { id: "serp-preview", cat: "web", name: "SERP Snippet Preview", status: "live",
      desc: "See how a page title, URL and description will appear in search results.",
      keys: ["serp", "search", "snippet", "google", "seo", "title", "description"] },
    { id: "meta-tags", cat: "web", name: "Meta Tag Generator", status: "live",
      desc: "Build standard HTML meta tags: charset, viewport, robots, description, author and more.",
      keys: ["meta", "tags", "html", "head", "seo", "robots", "viewport"] },
    { id: "open-graph", cat: "web", name: "Open Graph Preview", status: "live",
      desc: "Generate Open Graph and Twitter card tags, with a preview of the shared link card.",
      keys: ["open graph", "og", "twitter", "facebook", "linkedin", "social", "seo"] },
    { id: "robots-gen", cat: "web", name: "robots.txt Generator", status: "live",
      desc: "Write a robots.txt file: allow or disallow paths, set crawl delay and add sitemap links.",
      keys: ["robots", "crawler", "spider", "disallow", "allow", "sitemap"] },
    { id: "sitemap-gen", cat: "web", name: "Sitemap Generator", status: "live",
      desc: "Build an XML sitemap from a list of URLs, with change frequency and priority.",
      keys: ["sitemap", "xml", "crawler", "indexing", "urls"] },
    { id: "schema-markup", cat: "web", name: "Schema Markup Generator", status: "live",
      desc: "Generate JSON-LD structured data: organisation, person, product, article and breadcrumb.",
      keys: ["schema", "json-ld", "structured data", "rich snippet", "seo"] },
    { id: "utm-builder", cat: "web", name: "UTM Link Builder", status: "live",
      desc: "Build campaign tracking URLs with source, medium, campaign, term and content parameters.",
      keys: ["utm", "campaign", "tracking", "google analytics", "url", "parameters"] },
    { id: "csp-gen", cat: "web", name: "Content Security Policy Generator", status: "live",
      desc: "Build a Content Security Policy header with script, style, image and connect sources.",
      keys: ["csp", "content security policy", "header", "xss", "security", "http"] },

    /* --------------------------------------------------------------- productivity */
    { id: "pomodoro", cat: "productivity", name: "Pomodoro Timer", status: "live",
      desc: "Work and break timer with configurable intervals, session tracking and optional audio.",
      keys: ["pomodoro", "timer", "focus", "work", "break", "productivity"] },
    { id: "meeting-planner", cat: "productivity", name: "Meeting Planner across Time Zones", status: "live",
      libs: ["tz"],
      desc: "Find the hours that work for a team across every time zone, with the full country list.",
      keys: ["meeting", "timezone", "schedule", "overlap", "world clock", "team"] },
    { id: "invoice", cat: "productivity", name: "Invoice Generator", status: "live",
      desc: "Build invoices, quotes and receipts with per-line tax, multi-currency totals and a print-ready page.",
      keys: ["invoice", "billing", "receipt", "quote", "payment", "tax", "vat", "gst", "pdf", "currency", "total"],
      libs: ["qr"] },
    { id: "timesheet", cat: "productivity", name: "Timesheet Calculator", status: "live",
      desc: "Track hours worked across days and projects, with totals and overtime.",
      keys: ["timesheet", "hours", "timesheet", "payroll", "work", "overtime"] },
    { id: "checklist", cat: "productivity", name: "Checklist Generator", status: "live",
      desc: "Build checklists with items, status tracking and progress percentage.",
      keys: ["checklist", "checklist", "todo", "tasks", "tracking"] },
    { id: "random-team", cat: "productivity", name: "Random Team Maker", status: "live",
      desc: "Split a list of names into random teams of a chosen size.",
      keys: ["random", "team", "split", "groups", "names", "picker"] },
    { id: "typing-speed", cat: "productivity", name: "Typing Speed Test", status: "live",
      desc: "Measure your typing speed in words per minute with accuracy tracking.",
      keys: ["typing", "speed", "wpm", "test", "keyboard"] },
    { id: "wheel-of-names", cat: "productivity", name: "Wheel of Names", status: "live",
      desc: "Spin a wheel to pick a random name from a list. Great for giveaways and decisions.",
      keys: ["wheel", "random", "picker", "names", "giveaway", "decision"] },
  ];

  /* --------------------------------------------------------------- helpers */

  var byCat = {};
  CATEGORIES.forEach(function (c) {
    byCat[c.id] = [];
  });

  var counts = {};
  TOOLS.forEach(function (t) {
    if (byCat[t.cat]) byCat[t.cat].push(t);
    counts[t.cat] = (counts[t.cat] || 0) + 1;
  });

  var byId = {};
  TOOLS.forEach(function (t) {
    byId[t.id] = t;
  });

  var catMap = {};
  CATEGORIES.forEach(function (c) {
    catMap[c.id] = c;
    c.count = counts[c.id] || 0;
    c.wip = byCat[c.id].filter(function (t) {
      return t.status === "wip";
    }).length;
    c.live = byCat[c.id].filter(function (t) {
      return t.status === "live";
    }).length;
  });

  /* The build queue is drawn round-robin across categories, so the next ten
     are never ten calculators in a row. Work in progress first, then queued. */
  function roundRobin(list) {
    var pools = CATEGORIES.map(function (c) {
      return list.filter(function (t) {
        return t.cat === c.id;
      });
    });
    var out = [];
    var added = true;
    while (added) {
      added = false;
      for (var i = 0; i < pools.length; i++) {
        if (pools[i].length) {
          out.push(pools[i].shift());
          added = true;
        }
      }
    }
    return out;
  }

  var queue = roundRobin(
    TOOLS.filter(function (t) {
      return t.status === "wip";
    })
  ).concat(
    roundRobin(
      TOOLS.filter(function (t) {
        return t.status === "planned";
      })
    )
  );

  window.TB = {
    categories: CATEGORIES,
    tools: TOOLS,
    catMap: catMap,
    byCat: byCat,
    byId: byId,
    queue: queue,
    totals: {
      tools: TOOLS.length,
      categories: CATEGORIES.length,
      live: TOOLS.filter(function (t) {
        return t.status === "live";
      }).length,
      wip: TOOLS.filter(function (t) {
        return t.status === "wip";
      }).length,
      planned: TOOLS.filter(function (t) {
        return t.status === "planned";
      }).length
    }
  };
})();