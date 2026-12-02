# Devstackio Tools keyword research

Generated 2026-10-26 from live Google results in `research/raw/` and `research/autocomplete/`.

## Coverage

| Signal | Tools covered | Total items |
|---|---:|---:|
| Primary query | 132/132 | 132 |
| People also ask | 62/132 | 249 questions |
| People also search for | 131/132 | 1038 phrases |
| Google autocomplete | 132/132 | 1287 variants |

Google does not return a People also ask block for every query. Empty cells below are real gaps, not missing research. The raw rows, including the Google country front door used for each query, are in `research/raw/`.

## How to use this

- **Primary query** is the one phrase the page should own. It is already tied to the tool ID and URL.
- **People also search for** are the closest commercial variants and the best source of secondary H2s, sample labels and internal-link anchors.
- **People also ask** are question-led sections and FAQ candidates. Only add a question if the tool can answer it accurately.
- **Autocomplete** is demand at the query box. Use it for wording, not as a promise that the page should target every variant.
- **Suggested title** is only filled where the current title or description misses a distinctive word from the primary query. The rest are marked `keep`.

## Cannibalisation watchlist

These pairs share a head term. Keep one primary query per page and link across rather than repeating the same phrase in both titles.

| Keep separate | Why |
|---|---|
| `bmi` / `bmr` | Body mass index vs basal metabolic rate. Do not use "calorie calculator" on the BMI page. |
| `percentage` / `pct-change` | A percentage of a number vs the change between two values. |
| `ip-check` / `ip-convert` | Validate an address vs convert its representation. |
| `pw-gen` / `pw-strength` / `auth-check` | Generate a password vs test one vs write a policy. |
| `md5` / `sha256` / `hash-id` | Named digests vs identifying an unknown digest. |
| `json-fmt` / `json-formatter-enhanced` | General formatter vs tree viewer. The enhanced page already targets `json tree viewer`. |
| `json-ts` / `json-schema` / `json-xml` / `csv-json` | Four different conversions out of JSON or CSV. |
| `qr` / `wifi-qr` | A general QR builder vs a Wi-Fi join payload. |
| `compress` / `resize` / `convert` | Three different image jobs; keep the query in each title specific. |
| `palette` / `palette-gen` | Extract colours from an image vs generate a palette from a seed. |
| `markdown-html` / `markdown-preview` | Convert Markdown vs preview it. |
| `html-preview` / `html-boilerplate` | Render an existing page vs start a new one. |

## Title gaps

The current title is `Tool name — Devstackio Tools`. These tools have a distinctive primary-query word that is missing from the title. The suggested title puts the query first and stays within 65 characters.

| Tool | Primary query | Current title | Suggested title | Missing words |
|---|---|---|---|---|
| `salary` | salary to hourly calculator | Salary Converter — Devstackio Tools | Salary to Hourly Calculator | Devstackio Tools | hourly |
| `fees` | paypal fee calculator | Payment Fee Calculator — Devstackio Tools | PayPal Fee Calculator | Devstackio Tools | paypal |
| `port-check` | open port checker | Port Checker — Devstackio Tools | Open Port Checker | Devstackio Tools | open |
| `bandwidth` | data transfer time calculator | Data Transfer Calculator — Devstackio Tools | Data Transfer Time Calculator | Devstackio Tools | time |
| `traceroute` | visual traceroute | Traceroute Visualiser — Devstackio Tools | Visual Traceroute | Devstackio Tools | visual |
| `rssi` | wifi signal strength dbm | Signal Strength Guide — Devstackio Tools | Wi-Fi Signal Strength dBm | Devstackio Tools | wifi, dbm |
| `md5` | md5 hash generator | MD5 Hasher — Devstackio Tools | MD5 Hash Generator | Devstackio Tools | hash |
| `sha256` | sha256 hash generator | SHA-256 Hasher — Devstackio Tools | SHA-256 Hash Generator | Devstackio Tools | sha256, hash |
| `json-formatter-enhanced` | json tree viewer | JSON Formatter Pro — Devstackio Tools | JSON Tree Viewer | Devstackio Tools | tree |
| `sort-dedupe` | sort and remove duplicate lines | Sort & Deduplicate Lines — Devstackio Tools | Sort and Remove Duplicate Lines | Devstackio Tools | remove, duplicate |
| `text-stats` | reading time calculator | Reading & Write Stats — Devstackio Tools | Reading Time Calculator | Devstackio Tools | time |
| `whitespace` | remove whitespace online | Whitespace Cleaner — Devstackio Tools | Remove Whitespace Online | Devstackio Tools | remove |
| `text-reverse` | reverse text generator | Text Reverser — Devstackio Tools | Reverse Text Generator | Devstackio Tools | reverse |
| `extract` | extract emails from text | Email & URL Extractor — Devstackio Tools | Email Extractor from Text | Devstackio Tools | extract, text |
| `unicode` | unicode character inspector | Unicode Inspector — Devstackio Tools | Unicode Character Inspector | Devstackio Tools | character |
| `resize` | image resizer | Resize & Crop — Devstackio Tools | Image Resizer | Devstackio Tools | image, resizer |
| `palette` | color palette extractor from image | Palette Extractor — Devstackio Tools | Image Color Palette Extractor | Devstackio Tools | color, image |
| `timestamp` | unix timestamp converter | Timestamp Converter — Devstackio Tools | Unix Timestamp Converter | Devstackio Tools | unix |
| `http-status` | http status codes | HTTP Status Reference — Devstackio Tools | HTTP Status Codes | Devstackio Tools | code |
| `palette-gen` | color palette generator | Palette Generator — Devstackio Tools | Color Palette Generator | Devstackio Tools | color |
| `gradient` | css gradient generator | Gradient Maker — Devstackio Tools | CSS Gradient Generator | Devstackio Tools | css |
| `random` | random number generator | Random Generator — Devstackio Tools | Random Number Generator | Devstackio Tools | number |
| `csp-gen` | content security policy generator | CSP Header Generator — Devstackio Tools | Content Security Policy Generator | Devstackio Tools | content, security, policy |
| `meeting-planner` | meeting planner across time zones | Meeting Time Planner — Devstackio Tools | Meeting Planner across Time Zones | Devstackio Tools | across, zone |

## Meta descriptions to extend

These are the ten descriptions under the 50-character floor used by this keyword audit. The replacements keep the existing claim and add the missing detail.

| Tool | Current | Suggested | Length |
|---|---|---|---:|
| `discount` | Stacked discounts and sales tax on a price. | Stacked discounts and sales tax on a price, with the final price and the saving shown. | 86 |
| `tip` | Split a bill by head count with a tip percentage. | Split a bill by head count with a tip percentage, rounding and the per-person total. | 84 |
| `dns` | A, AAAA, MX, TXT and NS records for any hostname. | A, AAAA, MX, TXT and NS records for any hostname, with the resolver answer shown. | 81 |
| `ip-convert` | Convert between IPv4 and IPv6 representations. | Convert between IPv4 and IPv6 representations, including mapped, compatible and 6to4 forms. | 91 |
| `sha256` | SHA-256 and SHA-512 digests for text and files. | SHA-256 and SHA-512 digests for text and files, with a copy-ready hex output. | 77 |
| `convert` | Convert between PNG, JPEG, WebP, AVIF and GIF. | Convert between PNG, JPEG, WebP, AVIF and GIF, with quality and transparency controls. | 86 |
| `pdf-text` | Extract text from a PDF file, one page at a time. | Extract text from a PDF file, one page at a time, and copy or download the result. | 82 |
| `csv-excel` | Convert CSV text to an Excel (.xlsx) spreadsheet. | Convert CSV text to an Excel (.xlsx) spreadsheet with correct columns and types. | 80 |
| `markdown-preview` | Markdown to HTML with a sandboxed iframe preview. | Markdown to HTML with a sandboxed iframe preview, live as you type. | 67 |
| `html-preview` | Render HTML in a sandboxed iframe preview. | Render HTML in a sandboxed iframe preview, with the source and output side by side. | 83 |

## Calculators

| Tool | Primary query | People also search for | People also ask |
|---|---|---|---|
| `bmi` | bmi calculator | BMI calculator female; BMI calculator kg; BMI calculator male | Is 140 pounds fat for a 5'4" female?; What is a good BMI for a 70 year old? |
| `emi` | emi calculator | EMI calculator car; EMI calculator in months; Personal loan EMI calculator | — |
| `percentage` | percentage calculator | Percentage calculator of marks; Percentage calculator money; Percentage increase calculator | How do I calculate my percentage?; How to calculate the%? |
| `pct-change` | percentage change calculator | Percentage calculator; Percentage change formula Excel; Percentage change calculator between two numbers | How do you calculate the percentage change?; How do you find the percentage difference between two numbers? |
| `age` | age calculator | Age calculator by date of birth; Age calculator year; Date of birth calculator | — |
| `date-diff` | date difference calculator | Date difference calculator in Excel; Date difference calculator year; Date difference calculator 2022 | — |
| `compound` | compound interest calculator | Compound interest calculator SBI; Daily compound interest calculator; Monthly compound interest calculator | — |
| `discount` | discount calculator with tax | Free discount calculator with tax; Percentage discount calculator; How to calculate discount percentage formula | — |
| `tip` | tip calculator | Tip calculator free; Tip calculator Google; Restaurant tip calculator | — |
| `units` | unit converter | Unit converter money; Unit Converter download; Unit converter list | — |
| `bmr` | bmr calculator | BMR calculator to lose weight; BMR calculator kg; TDEE BMR calculator | Should I just eat my BMR to lose weight?; What should be the BMR to lose weight? |
| `fuel` | fuel cost calculator | Fuel cost calculator Google; Fuel cost calculator km; Gas cost calculator trip | — |
| `simple-interest` | simple interest calculator | Simple interest calculator in rupees; Simple interest calculator by date; Simple interest calculator monthly | How do I calculate simple interest?; What is 4% interest on $100,000? |
| `profit-margin` | profit margin calculator | Profit margin formula; Profit margin calculator Excel; Profit margin calculator forex | How do you calculate profit margin?; How do you calculate gross profit margin? |
| `salary` | salary to hourly calculator | Monthly salary to hourly calculator; Salary to hourly calculator Indeed; Salary to hourly calculator after taxes | How do I calculate my salary into hourly?; What is a $40,000 salary hourly? |
| `fees` | paypal fee calculator | PayPal fee calculator: international; PayPal fee calculator euro; PayPal fee calculator 2026 | Is the PayPal fee 3%?; What is the PayPal fee for $1200? |
| `break-even` | break even calculator | Break even calculator online; Break-even calculation; Break-even calculator Excel | How do you calculate break-even?; How much will $50,000 be worth in 20 years? |
| `time-duration` | time duration calculator | Time calculator; Time duration calculator - add; Time duration calculator hours | — |
| `electricity` | electricity cost calculator | Electricity cost calculator kWh; 1 unit kWh calculator; Monthly electric bill calculator | How can I calculate the cost of electricity?; Is $400 for electricity a lot? |

## Networking

| Tool | Primary query | People also search for | People also ask |
|---|---|---|---|
| `subnet` | subnet calculator | Subnet calculator CIDR; Subnet calculator VLSM; Subnet calculator 24x7 | — |
| `ip-check` | ip address validator | Ip address validator google; Free ip address validator; Ip address validator pv4 | How can I validate an IP address?; Can I check someone's IP address? |
| `port-check` | open port checker | Open port checker online; All open port checker; Open port checker UDP | — |
| `mac` | mac address lookup | MAC address lookup Windows 10; MAC address lookup database; MAC address lookup command | Can I identify a device by its MAC address?; How do I lookup my MAC address? |
| `dns` | dns lookup | DNS lookup cmd; DNS lookup IP; DNS lookup WHOIS | What is the DNS lookup?; How to lookup DNS servers? |
| `whois` | whois lookup | WHOIS lookup IP; WHOIS domain; Whois lookup domain tools | — |
| `bandwidth` | data transfer time calculator | File transfer time calculator with latency; Data transfer time formula; Data transfer speed | How long will a data transfer take?; How long does it take to transfer 100 GB of data? |
| `traceroute` | visual traceroute | Visual traceroute online; Visual traceroute online free; Visual traceroute free download | — |
| `rssi` | wifi signal strength dbm | Wifi dBm signal strength chart; WiFi dBm signal strength app; dBm signal strength test | What is a good dBm level for Wi-Fi?; How many dBm is a good signal? |
| `ipv6` | ipv6 calculator | IPv6 subnet calculator; Ipv6 calculator online; Ipv6 calculator excel | — |
| `ip-convert` | ip address converter | Decimal to IP address converter; Free ip address converter; IP address Converter to binary | How to convert an IP to an address?; Is IP tracing illegal? |

## Security

| Tool | Primary query | People also search for | People also ask |
|---|---|---|---|
| `pw-gen` | password generator | Password generator with name; Password generator free; Google password Generator | — |
| `pw-strength` | password strength tester | Best password strength checker; Password checker online free; Password monster | — |
| `md5` | md5 hash generator | MD5 hash generator decrypt; MD5 hash generator for file; MD5 hash generator image | Why is MD5 no longer recommended for use?; Is it possible to decode MD5? |
| `sha256` | sha256 hash generator | SHA256 hash generator for file; SHA256 hash generator online; SHA256 hash calculator | — |
| `b64` | base64 encoder decoder | Base64 encoder decoder online; Base64 decode; Base64 image decoder | What is a Base64 encoder decoder?; Can chatgpt decode Base64? |
| `uuid` | uuid generator | UUID generator java; UUID generator Python; UUID generator from string | What is a UUID generator?; How can I create a UUID? |
| `jwt` | jwt decoder | JWT online decoder; JWT encode; JWT Decoder Flutter | What is a JWT decoder?; How can I decode a JWT token? |
| `hash-id` | hash identifier | Hash identifier online; Hash identifier decode; Hash-identifier Kali | How to identify a hash?; How to find the hash id? |
| `entropy` | entropy calculator | Password entropy calculator; Entropy calculator decision tree; Entropy calculation | — |
| `totp` | totp generator | Free totp generator; TOTP Authenticator; Totp generator google | How to generate TOTP?; What is the TOTP generation? |
| `auth-check` | password policy generator | Password policy generator free; Strong password examples; Password generator | What are some good password policies?; What is a good password generator? |

## Text

| Tool | Primary query | People also search for | People also ask |
|---|---|---|---|
| `word-count` | word counter | Word counter online; Word counter PDF; Word count in word | — |
| `case` | case converter | Convert small letter to capital in Excel; Case Converter extension; Case Converter app | — |
| `json-fmt` | json formatter | JSON Formatter extension; JSON Formatter online; JSON compare | What is a JSON formatter?; How do I format a JSON file? |
| `json-formatter-enhanced` | json tree viewer | JSON Viewer; JSON Formatter; Json tree viewer online | What is the best tool for viewing JSON files?; What is a JSON tree? |
| `diff` | text diff checker | Text diff checker online; Text Compare; Diff checker online | — |
| `sort-dedupe` | sort and remove duplicate lines | Sort and remove duplicate lines javascript; Sort and remove duplicate lines mac | — |
| `csv-json` | csv to json converter | — | — |
| `lorem` | lorem ipsum generator | Lorem Ipsum text copy; Lorem Ipsum full text; Lorem ipsum generator Word | What is the full Lorem Ipsum text?; How to generate Lorem Ipsum text? |
| `url-encode` | url encoder decoder | Url encoder decoder online; URL decoder; Url encoder decoder online free | What is %27 encoded?; How can I convert text to URL encoding? |
| `text-stats` | reading time calculator | Reading time calculator online; Reading time calculator words; Reading time calculator math | — |
| `find-replace` | find and replace online | Find and replace online free; Find and replace online text; Find and replace online google | How to find and replace in browser?; How can I replace \n with a new line online? |
| `whitespace` | remove whitespace online | Remove whitespace from image online; Remove whitespace online free; Remove whitespace Python | How do I remove white space in my website?; How to get rid of whitespace? |
| `text-reverse` | reverse text generator | Mirror text generator; Mirror flip text; Reverse text generator copy and paste | — |
| `csv-viewer` | csv viewer online | CSV viewer download; CSV viewer online free; CSV viewer free | How to view a CSV file online?; What is the best free CSV viewer? |
| `extract` | extract emails from text | Extract emails from text free; Email extract; Free email address Extractor | What is the best email extractor tool in 2026?; Is there a free email extractor available? |
| `text-binary` | text to binary converter | Text to binary converter online; Text to binary converter free; Text to binary converter pdf | — |
| `markdown-preview` | markdown preview online | Markdown editor online; Markdown to PDF; Markdown Viewer | How to preview an md file online?; Can you view Markdown in a browser? |
| `html-preview` | html preview online | HTML Viewer; HTML, CSS viewer online; HTML viewer online free | How to preview HTML in browser?; How to preview HTML in Safari? |

## Character

| Tool | Primary query | People also search for | People also ask |
|---|---|---|---|
| `unicode` | unicode character inspector | Unicode character inspector online; Unicode character inspector generator; Unicode character inspector app | — |
| `ascii` | ascii table | ASCII table binary; ASCII table C++; ASCII table pdf | What is an ASCII table?; What is the ASCII code A to Z? |
| `emoji` | emoji picker | Emoji-picker-react; Emoji picker iphone; Emoji picker wheel | Where is the emoji picker?; What does ⛏ mean? |
| `entities` | html entity encoder | HTML entity decode; Html entity encoder online; HTML entity Decode online | What is HTML entity encoding?; What is &#8226 in HTML? |
| `invisible` | invisible character detector | Invisible character detector online; Invisible character AI; Invisible character detector AI | How to detect invisible characters?; What character is this █? |
| `morse` | morse code translator | Morse code alphabet; Morse code translator google; Morse code translator picture | — |
| `fonts` | font preview tool | Font preview online; Font preview online free; Font preview tool free | — |

## Image

| Tool | Primary query | People also search for | People also ask |
|---|---|---|---|
| `compress` | image compressor | Image compressor to 20KB; Image compressor to 100KB; Image compressor to 200KB | — |
| `resize` | image resizer | Image resizer cm; Resize image to 20KB; Image resizer online | — |
| `convert` | image format converter | Image Converter size; Image converter to JPG; Image format converter free | — |
| `exif` | exif viewer | Exif viewer online; EXIF Viewer download; EXIF location viewer | How can I view EXIF data?; What is the best free EXIF viewer? |
| `picker` | color picker from image | Color picker from screen; Color picker from image with name; Color Picker from image extension | — |
| `palette` | color palette extractor from image | Color palette generator from photo free; Extract all colors from image; Color palette extractor from image online | — |
| `favicon` | favicon generator | Favicon generator free; Favicon generator from image; Favicon size | How do I create my own favicon?; What exactly is a favicon? |
| `placeholder` | placeholder image generator | Placeholder image generator free; Placeholder image generator ai; Placeholder image generator online | — |
| `svg-png` | svg to png converter | SVG to JPG; SVG to PNG converter free; SVG to PNG converter with size | — |
| `png-ico` | png to ico converter | JPG to ICO; PNG to ICO converter free; PNG to ICO converter software | Can I turn a PNG into an ICO?; How can I convert a PNG file to an ICO file online? |
| `image-pdf` | image to pdf converter | Image to pdf converter free; Image to pdf converter free download; Image to pdf converter i love pdf | — |
| `pdf-images` | pdf to images converter | JPG to PDF; PDF to image converter free; PDF to JPG Converter download | Can I convert PDFs to images?; How can I convert a PDF to a photo? |

## Developer

| Tool | Primary query | People also search for | People also ask |
|---|---|---|---|
| `qr` | qr code generator | QR Code Generator Google; QR Code generator text; QR code generator with logo | — |
| `timestamp` | unix timestamp converter | Unix timestamp converter Excel; Unix timestamp converter milliseconds; Unix timestamp converter Discord | — |
| `regex` | regex tester | Regex generator; Regex tester online; Java regex tester | What is a RegEx tester?; How to check if a RegEx pattern is valid? |
| `code-format` | code formatter | Code formatter online; Code formatter extension; Code formatter online free | — |
| `cron` | cron expression parser | Cron expression parser python; Cron expression parser github; Cron expression generator | — |
| `json-xml` | json to xml converter | JSON to XML converter online; XML to XSD converter; JSON to XML converter Java | How can I convert a JSON file to an XML file online?; Why use JSON over XML? |
| `slug` | slug generator | Slug generator url; Random slug generator; Slug generator npm | What is a slug generator?; How to generate a slug? |
| `gitignore` | gitignore generator | Gitignore generator free; Gitignore generator github; Gitignore example | — |
| `http-status` | http status codes | HTTP status codes list; Http-status-codes - npm; HTTP status codes 200 | — |
| `markdown-table` | markdown table generator | Markdown table generator online; Markdown table generator vscode; Markdown table merge cells | — |
| `json-ts` | json to typescript | Json to typescript converter online; Json to typescript python; JSON to TypeScript interface | — |
| `json-schema` | json to json schema | Json to json schema online; Json to json schema python; JSON Schema validator | — |
| `mime` | mime type lookup | MIME type list; MIME type pdf; Mime type lookup php | How to check the MIME type?; Can you provide a list of all MIME types? |

## Color

| Tool | Primary query | People also search for | People also ask |
|---|---|---|---|
| `hex-rgb` | hex to rgb converter | Hex to rgb converter online; Hex to RGB formula; Hex to rgb converter software | — |
| `contrast` | wcag contrast checker | WCAG contrast checker - Chrome extension; WCAG contrast Checker image; Wcag contrast checker online | How to check WCAG contrast?; What is the best tool for checking color contrast? |
| `palette-gen` | color palette generator | Color palette generator from photo; Color palette generator from hex; Color palette generator from name | — |
| `gradient` | css gradient generator | Css gradient generator free; CSS gradient generator from image; Css gradient generator transparent | — |
| `cb-sim` | color blindness simulator | Color blindness simulator online; Color blind image converter; Color blindness simulator app | Is there a way to simulate color BLIndness?; What app can I use to simulate color BLIndness? |
| `tints` | tints and shades generator | Tints and shades generator free; Tints and shades generator online; Color shades generator | — |
| `mix` | color mixer | Color mixer online; Color Mixer game; Color mixer online from image | — |

## Converters

| Tool | Primary query | People also search for | People also ask |
|---|---|---|---|
| `number-base` | number base converter | Number base converter math; Number base conversion formula; How to convert base 10 to other bases | — |
| `roman` | roman numeral converter | Roman numerals converter date; Roman numerals tattoo; Roman numeral date tattoo | — |
| `fraction` | fraction to decimal calculator | Simple fraction to decimal calculator; Fraction to decimal calculator multiplication | How do I convert a fraction to a decimal?; What is a terminating decimal? |
| `scientific` | scientific notation converter | Scientific notation converter online; Scientific notation converter with steps; E notation converter | How do you convert scientific notation?; What is 127.5 in scientific notation? |
| `date-format` | date format converter | Date format converter online; Date format converter excel; Online date format Converter in Excel | How to convert date in dd mm yyyy format?; How to convert a date format? |
| `timezone` | time zone converter | Time zone converter chart; Time zone Converter google; Time Converter calculator | What is EST, CST, and MST?; Is there a time zone calculator? |
| `image-base64` | image to base64 converter | Image to base64 converter free; Convert image to base64 JavaScript; Image URL to Base64 | — |
| `markdown-html` | markdown to html converter | Markdown to html converter online; Markdown to html converter github; Markdown to html converter pdf | How to turn Markdown into HTML?; How to export Markdown as HTML? |
| `pdf-text` | pdf to text converter | PDF to text converter free; PDF to text converter Word; PDF to text converter iLovePDF | — |
| `csv-excel` | csv to excel converter | CSV to XLSX; Free CSV to Excel Converter; How to convert CSV to Excel with columns | How do I convert a .CSV file to Excel?; How do I make a CSV file readable in Excel? |

## Generators

| Tool | Primary query | People also search for | People also ask |
|---|---|---|---|
| `random` | random number generator | Random number generator wheel; Random number generator no repeats; Google spinner | — |
| `dummy-json` | dummy json generator | Dummy json generator free; Dummy json generator github; Dummy json generator javascript | — |
| `vcard` | vcard generator | vCard generator free; Vcard generator qr code; Vcard generator online | How do I create a vCard for myself?; Is there a free vCard QR code generator available? |
| `wifi-qr` | wifi qr code generator | WiFi QR Code Scanner; Create WiFi QR code free; WiFi QR code generator with text | — |
| `barcode` | barcode generator | Barcode generator AI; Online barcode generator; Free barcode generator | — |
| `css-shadow` | css box shadow generator | CSS box-shadow examples; Text shadow generator; Css box shadow generator online | — |
| `css-radius` | border radius generator | Border radius generator css; Border radius generator tailwind; Free border radius generator | — |
| `html-boilerplate` | html boilerplate generator | HTML boilerplate vscode; HTML boilerplate vscode shortcut key; Html boilerplate generator online | — |

## Web and SEO

| Tool | Primary query | People also search for | People also ask |
|---|---|---|---|
| `serp-preview` | serp preview tool | Serp preview tool extension; Serp preview tool online; Serp preview tool download | What is a SERP preview?; How to analyze SERP? |
| `meta-tags` | meta tag generator | Meta tag generator ai; Meta tag Generator from URL; Meta tag generator free | — |
| `open-graph` | open graph preview | Open graph preview online; Open Graph checker; Open Graph image | — |
| `robots-gen` | robots.txt generator | Robots txt generator for Blogger; Robots Txt generator WordPress; Free robots txt generator | Is robots.txt legal?; How do I create a robots.txt file? |
| `sitemap-gen` | sitemap generator | Sitemap generator for Blogger; XML sitemap generator; Sitemap generator free | How do I generate a sitemap?; What is the best tool for generating a sitemap? |
| `schema-markup` | schema markup generator | Schema markup Validator; Google Schema markup generator; Schema markup generator free | What is a schema markup generator?; What is a markup schema? |
| `utm-builder` | utm builder | UTM builder Google; GA4 UTM builder; UTM builder Bitly | What is the UTM builder?; How do I create an UTM builder? |
| `csp-gen` | content security policy generator | Free content security policy generator; Best content security policy generator; Automatic csp generator | How to create a Content-Security-Policy?; Can you give me an example of a security policy? |

## Productivity

| Tool | Primary query | People also search for | People also ask |
|---|---|---|---|
| `pomodoro` | pomodoro timer | Pomodoro Timer Amazon; Pomodoro timer aesthetic; Pomodoro timer online | What is the pomodoro timer?; Is pomodoro good for ADHD? |
| `meeting-planner` | meeting planner across time zones | Meeting Planner time and date; Scheduling meetings in different time zones Outlook; Meeting planner across time zones online | What is a good tool to schedule meetings across different time zones?; How to schedule a meeting with multiple time zones? |
| `invoice` | invoice generator | Invoice generator software; Free invoice generator; Invoice generator english | — |
| `timesheet` | timesheet calculator | Monthly timesheet calculator; Timesheet calculator with lunch; Timesheet calculator hours and minutes | — |
| `checklist` | checklist generator | Checklist generator AI; Free checklist generator; Checklist generator pdf | — |
| `random-team` | random team generator | Random team generator FIFA 23; Random team generator NBA; Random team generator football | — |
| `typing-speed` | typing speed test | Typing Master; Typing test; Typing practice | — |
| `wheel-of-names` | wheel of names | Wheel spinner; Spin the wheel of names; Wheel of names group | — |

## Data notes

- Queries were run in Google web search with `hl=en&gl=us`, using google.com for batches 01–04 and rotating google.com.au, google.ca, google.de and google.co.in for the retries after google.com and google.co.uk started returning the IP CAPTCHA.
- `People also search for` was read from the rendered block, not from a keyword API. `Related searches` was not returned for these queries, so it is not reported.
- Autocomplete came from `suggestqueries.google.com/complete/search?client=firefox`, which is a separate endpoint and stayed available while search was blocked.
- No CAPTCHA was bypassed. Captcha rows are retained in `research/raw/` as evidence and excluded from the map.
