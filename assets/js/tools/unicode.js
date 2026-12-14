/* ==========================================================================
   DevstackIO Tools — Unicode Inspector
   Code point, block, UTF-8 bytes, UTF-16 units, escapes and normalisation
   for one character or for every character in a pasted string.
   ========================================================================== */

(function () {
  "use strict";

  var BLOCKS = window.TB_UNICODE_BLOCKS || [];

  /* ------------------------------------------------------ general category */

  var CATS = [
    [0x0000, 0x0009, "Cc"], [0x000a, 0x000a, "Cc"], [0x000b, 0x000c, "Cc"],
    [0x000d, 0x001f, "Cc"], [0x0020, 0x0020, "Zs"], [0x0021, 0x0023, "Po"],
    [0x0024, 0x0024, "Sc"], [0x0025, 0x0027, "Po"], [0x0028, 0x0029, "Ps"],
    [0x002a, 0x002a, "Po"], [0x002b, 0x002b, "Sm"], [0x002c, 0x002c, "Po"],
    [0x002d, 0x002d, "Pd"], [0x002e, 0x002f, "Po"], [0x0030, 0x0039, "Nd"],
    [0x003a, 0x003b, "Po"], [0x003c, 0x003e, "Sm"], [0x003f, 0x0040, "Po"],
    [0x0041, 0x005a, "Lu"], [0x005b, 0x005b, "Ps"], [0x005c, 0x005c, "Po"],
    [0x005d, 0x005d, "Pe"], [0x005e, 0x005e, "Sk"], [0x005f, 0x005f, "Pc"],
    [0x0060, 0x0060, "Po"], [0x0061, 0x007a, "Ll"], [0x007b, 0x007b, "Ps"],
    [0x007c, 0x007c, "Sm"], [0x007d, 0x007d, "Pe"], [0x007e, 0x007e, "Sm"],
    [0x007f, 0x009f, "Cc"], [0x00a0, 0x00a0, "Zs"], [0x00a1, 0x00a1, "Po"],
    [0x00a2, 0x00a5, "Sc"], [0x00a6, 0x00a6, "So"], [0x00a7, 0x00a7, "Po"],
    [0x00a8, 0x00a8, "Sk"], [0x00a9, 0x00a9, "So"], [0x00aa, 0x00aa, "Lo"],
    [0x00ab, 0x00ab, "Pi"], [0x00ac, 0x00ac, "Sm"], [0x00ad, 0x00ad, "Cf"],
    [0x00ae, 0x00ae, "So"], [0x00af, 0x00af, "Sk"], [0x00b0, 0x00b0, "So"],
    [0x00b1, 0x00b1, "Sm"], [0x00b2, 0x00b3, "No"], [0x00b4, 0x00b4, "Sk"],
    [0x00b5, 0x00b5, "Ll"], [0x00b6, 0x00b6, "Po"], [0x00b7, 0x00b7, "Po"],
    [0x00b8, 0x00b8, "Sk"], [0x00b9, 0x00b9, "No"], [0x00ba, 0x00ba, "Lo"],
    [0x00bb, 0x00bb, "Pf"], [0x00bc, 0x00be, "No"], [0x00bf, 0x00bf, "Po"],
    [0x00c0, 0x00d6, "Lu"], [0x00d7, 0x00d7, "Sm"], [0x00d8, 0x00f6, "Lu"],
    [0x00f7, 0x00f7, "Sm"], [0x00f8, 0x00ff, "Ll"], [0x0100, 0x0137, "Lu"],
    [0x0138, 0x0138, "Ll"], [0x0139, 0x0148, "Lu"], [0x0149, 0x0149, "Ll"],
    [0x014a, 0x017e, "Lu"], [0x017f, 0x017f, "Ll"], [0x0180, 0x024f, "Ll"],
    [0x0250, 0x02af, "Ll"], [0x02b0, 0x02b8, "Lm"], [0x02b9, 0x02bb, "Sk"],
    [0x02bc, 0x02c1, "Lm"], [0x02c2, 0x02cf, "Lm"], [0x02d0, 0x02d1, "Lm"],
    [0x02d8, 0x02db, "Sk"], [0x02dc, 0x02de, "Lm"], [0x02df, 0x02df, "Sk"],
    [0x02e0, 0x02ff, "Lm"], [0x0300, 0x036f, "Mn"], [0x0370, 0x0373, "Ll"],
    [0x0374, 0x0375, "Sk"], [0x0376, 0x0377, "Lu"], [0x037a, 0x037d, "Ll"],
    [0x037e, 0x037f, "Lu"], [0x0384, 0x0385, "Sk"], [0x0386, 0x0386, "Lu"],
    [0x0387, 0x0387, "Po"], [0x0388, 0x038a, "Lu"], [0x038b, 0x038b, "Po"],
    [0x038c, 0x038c, "Lu"], [0x038d, 0x038f, "Po"], [0x0390, 0x03a1, "Lu"],
    [0x03a3, 0x03ab, "Lu"], [0x03ac, 0x03af, "Ll"], [0x03b0, 0x03c1, "Ll"],
    [0x03c2, 0x03cb, "Ll"], [0x03cc, 0x03cd, "Ll"], [0x03ce, 0x03ce, "Lu"],
    [0x03cf, 0x03d1, "Ll"], [0x03d2, 0x03d7, "Ll"], [0x03d8, 0x03ef, "Lu"],
    [0x03f0, 0x03ff, "Ll"], [0x0400, 0x042f, "Lu"], [0x0430, 0x045f, "Ll"],
    [0x0460, 0x0481, "Lu"], [0x0482, 0x0489, "Lm"], [0x048a, 0x052f, "Lu"],
    [0x0531, 0x0556, "Lu"], [0x0559, 0x055f, "Po"], [0x0560, 0x0588, "Lu"],
    [0x0589, 0x0589, "Po"], [0x058a, 0x058f, "Cf"], [0x0591, 0x05bd, "Mn"],
    [0x05be, 0x05be, "Po"], [0x05bf, 0x05bf, "Mn"], [0x05c0, 0x05c0, "Po"],
    [0x05c1, 0x05c2, "Mn"], [0x05c3, 0x05c3, "Po"], [0x05c4, 0x05c5, "Mn"],
    [0x05c6, 0x05c6, "Po"], [0x05c7, 0x05c7, "Mn"], [0x05c8, 0x05cf, "Po"],
    [0x05d0, 0x05ea, "Lo"], [0x05ef, 0x05f2, "Cf"], [0x05f3, 0x05f4, "Po"],
    [0x0600, 0x0605, "Cf"], [0x0606, 0x060b, "Po"], [0x060c, 0x060c, "Po"],
    [0x060d, 0x061a, "Po"], [0x061b, 0x061c, "Po"], [0x061d, 0x061f, "Po"],
    [0x0620, 0x063f, "Lo"], [0x0640, 0x0640, "Lm"], [0x0641, 0x064a, "Lo"],
    [0x064b, 0x065f, "Mn"], [0x0660, 0x0669, "Nd"], [0x066a, 0x066d, "Po"],
    [0x066e, 0x06d5, "Lo"], [0x06d6, 0x06dc, "Lo"], [0x06dd, 0x06dd, "Cf"],
    [0x06de, 0x06e4, "Po"], [0x06e5, 0x06e6, "Lo"], [0x06e7, 0x06e9, "Mn"],
    [0x06ea, 0x06ed, "Cf"], [0x06ee, 0x06ef, "Lo"], [0x06f0, 0x06f9, "Nd"],
    [0x06fa, 0x06fc, "Lo"], [0x06ff, 0x06ff, "Po"], [0x0700, 0x074f, "Po"],
    [0x0750, 0x077f, "Lo"], [0x07c0, 0x07fa, "Lo"], [0x0900, 0x0903, "Mn"],
    [0x0904, 0x0939, "Lo"], [0x093a, 0x094f, "Mn"], [0x0950, 0x0950, "Po"],
    [0x0951, 0x0957, "Mn"], [0x0958, 0x0963, "Po"], [0x0964, 0x0965, "Po"],
    [0x0966, 0x096f, "Nd"], [0x0970, 0x097f, "Lo"], [0x0980, 0x09fe, "Lo"],
    [0x0a01, 0x0a76, "Lo"], [0x0a81, 0x0af9, "Lo"], [0x0b01, 0x0b77, "Lo"],
    [0x0b82, 0x0bfa, "Lo"], [0x0c00, 0x0c7f, "Lo"], [0x0c80, 0x0cf2, "Lo"],
    [0x0d00, 0x0d7f, "Lo"], [0x0d81, 0x0df4, "Lo"], [0x0e01, 0x0e3a, "Lo"],
    [0x0e40, 0x0e5b, "Lo"], [0x0e81, 0x0ed0, "Lo"], [0x0f20, 0x0f34, "Lo"],
    [0x0f40, 0x0f7d, "Lo"], [0x0f80, 0x0fbd, "Lo"], [0x1000, 0x109f, "Lo"],
    [0x10a0, 0x10c5, "Lu"], [0x10d0, 0x10fb, "Lo"], [0x1100, 0x11ff, "Lo"],
    [0x1200, 0x139f, "Lo"], [0x13a0, 0x13fd, "Lo"], [0x1400, 0x167f, "Lo"],
    [0x1680, 0x169c, "Lo"], [0x16a0, 0x16ea, "Lo"], [0x1700, 0x171f, "Lo"],
    [0x1780, 0x17dd, "Lo"], [0x17e0, 0x17ff, "Lo"], [0x1800, 0x180d, "Mn"],
    [0x180e, 0x180e, "Cf"], [0x180f, 0x180f, "Mn"], [0x1810, 0x1819, "Mn"],
    [0x1820, 0x1877, "Lo"], [0x1880, 0x18a8, "Lm"], [0x1e00, 0x1e95, "Lu"],
    [0x1e96, 0x1e9a, "Ll"], [0x1e9b, 0x1eff, "Lu"], [0x1f00, 0x1f15, "Ll"],
    [0x1f18, 0x1f1d, "Ll"], [0x1f20, 0x1f45, "Ll"], [0x1f48, 0x1f4d, "Ll"],
    [0x1f50, 0x1f7d, "Ll"], [0x1f80, 0x1f87, "Ll"], [0x1f90, 0x1f97, "Ll"],
    [0x1f99, 0x1fbc, "Ll"], [0x1fbe, 0x1fbf, "Ll"], [0x1fc2, 0x1fc4, "Ll"],
    [0x1fc6, 0x1fcc, "Ll"], [0x1fd0, 0x1fd3, "Ll"], [0x1fd6, 0x1fdb, "Ll"],
    [0x1fe0, 0x1fec, "Ll"], [0x1ff2, 0x1ff4, "Ll"], [0x1ff6, 0x1ffc, "Ll"],
    [0x1ffe, 0x1ffe, "Ll"], [0x2000, 0x200a, "Zs"], [0x200b, 0x200f, "Cf"],
    [0x2010, 0x2027, "Po"], [0x2028, 0x2028, "Zl"], [0x2029, 0x2029, "Zp"],
    [0x202a, 0x202e, "Cf"], [0x202f, 0x202f, "Zs"], [0x2030, 0x203e, "Po"],
    [0x203f, 0x2040, "Cf"], [0x2041, 0x205e, "Po"], [0x205f, 0x205f, "Zs"],
    [0x2060, 0x2064, "Cf"], [0x2066, 0x206f, "Cf"], [0x2070, 0x2070, "No"],
    [0x2071, 0x2071, "Lm"], [0x2074, 0x2079, "No"], [0x207a, 0x207b, "Sc"],
    [0x207c, 0x207e, "Po"], [0x2080, 0x2089, "No"], [0x208a, 0x208b, "Sc"],
    [0x208c, 0x208e, "Po"], [0x20a0, 0x20c0, "Sc"], [0x20d0, 0x20f0, "Mn"],
    [0x2100, 0x2101, "So"], [0x2102, 0x2102, "Lu"], [0x2103, 0x2106, "So"],
    [0x2107, 0x2107, "Lu"], [0x2108, 0x2109, "So"], [0x210a, 0x2113, "So"],
    [0x2114, 0x2114, "Lu"], [0x2115, 0x2115, "So"], [0x2116, 0x2116, "No"],
    [0x2117, 0x2117, "So"], [0x2118, 0x2118, "Ps"], [0x2119, 0x2119, "Po"],
    [0x211a, 0x211d, "So"], [0x211e, 0x2123, "So"], [0x2124, 0x2124, "Lu"],
    [0x2125, 0x2125, "Ll"], [0x2126, 0x2128, "So"], [0x2129, 0x2129, "So"],
    [0x212a, 0x212d, "So"], [0x212e, 0x212e, "Sc"], [0x2130, 0x2139, "So"],
    [0x213a, 0x213b, "So"], [0x213c, 0x213f, "Ll"], [0x2140, 0x2144, "So"],
    [0x2145, 0x2149, "So"], [0x214a, 0x214d, "So"], [0x214e, 0x214f, "Ll"],
    [0x2150, 0x215f, "No"], [0x2160, 0x216f, "Lu"], [0x2170, 0x217f, "Ll"],
    [0x2180, 0x2188, "No"], [0x2189, 0x218b, "So"], [0x2190, 0x21ff, "So"],
    [0x2200, 0x22ff, "Sm"], [0x2300, 0x23ff, "So"], [0x2400, 0x2426, "So"],
    [0x2440, 0x244a, "So"], [0x2460, 0x24ff, "So"], [0x2500, 0x257f, "So"],
    [0x2580, 0x259f, "So"], [0x25a0, 0x25ff, "So"], [0x2600, 0x26ff, "So"],
    [0x2700, 0x27bf, "So"], [0x27c0, 0x27ef, "Sm"], [0x27f0, 0x27ff, "Sm"],
    [0x2800, 0x28ff, "So"], [0x2900, 0x297f, "Sm"], [0x2980, 0x29ff, "Sm"],
    [0x2a00, 0x2aff, "Sm"], [0x2b00, 0x2bff, "So"], [0x2c00, 0x2c5f, "Lo"],
    [0x2c60, 0x2c7f, "Lo"], [0x2c80, 0x2cff, "Lo"], [0x2d00, 0x2d2f, "Lo"],
    [0x2d30, 0x2d7f, "Lo"], [0x2d80, 0x2ddf, "Lo"], [0x2de0, 0x2dff, "Lo"],
    [0x2e00, 0x2e7f, "Po"], [0x2e80, 0x2ef3, "So"], [0x2f00, 0x2fd5, "So"],
    [0x2ff0, 0x2ffb, "Zs"], [0x3000, 0x3000, "Zs"], [0x3001, 0x3020, "Po"],
    [0x3021, 0x3029, "So"], [0x302a, 0x302d, "Mn"], [0x302e, 0x302f, "Mc"],
    [0x3030, 0x3037, "Po"], [0x3038, 0x303b, "So"], [0x303c, 0x303f, "Po"],
    [0x3041, 0x3096, "Lo"], [0x3099, 0x309a, "Po"], [0x309b, 0x309c, "Sk"],
    [0x309d, 0x309f, "Lm"], [0x30a0, 0x30a0, "Po"], [0x30a1, 0x30fa, "Lo"],
    [0x30fb, 0x30fb, "Po"], [0x30fc, 0x30fc, "Lm"], [0x30fd, 0x30ff, "Lo"],
    [0x3105, 0x312f, "Lo"], [0x3131, 0x318e, "Lo"], [0x3190, 0x31e3, "So"],
    [0x31f0, 0x321e, "Lo"], [0x3220, 0x3247, "So"], [0x3248, 0x324f, "No"],
    [0x3250, 0x325f, "So"], [0x3260, 0x327e, "So"], [0x327f, 0x32cf, "So"],
    [0x3300, 0x33ff, "So"], [0x3400, 0x4dbf, "Lo"], [0x4dc0, 0x4dff, "So"],
    [0x4e00, 0x9fff, "Lo"], [0xa000, 0xa48c, "Lo"], [0xa48d, 0xa48f, "Cf"],
    [0xa490, 0xa4c6, "Lo"], [0xa4d0, 0xa4ff, "Lo"], [0xa500, 0xa62b, "Lo"],
    [0xa700, 0xa721, "So"], [0xa722, 0xa7ff, "Lo"], [0xa800, 0xa82f, "Lo"],
    [0xa840, 0xa877, "Lo"], [0xa880, 0xa8df, "Lo"], [0xa8e0, 0xa8ff, "Mn"],
    [0xa900, 0xa92f, "Lo"], [0xa930, 0xa95f, "Lo"], [0xa960, 0xa97c, "Lo"],
    [0xac00, 0xd7a3, "Lo"], [0xd7b0, 0xd7c6, "Lo"], [0xd7cb, 0xd7fb, "Lo"],
    [0xf900, 0xfaff, "Lo"], [0xfb00, 0xfb06, "Ll"], [0xfb13, 0xfb17, "Ll"],
    [0xfb1d, 0xfb4f, "Ll"], [0xfb50, 0xfdff, "Lo"], [0xfe00, 0xfe0f, "Mn"],
    [0xfe10, 0xfe19, "Po"], [0xfe20, 0xfe2f, "Mn"], [0xfe30, 0xfe66, "Po"],
    [0xfe68, 0xfe6b, "Po"], [0xfe70, 0xfeff, "Lo"], [0xff01, 0xff0f, "Po"],
    [0xff10, 0xff19, "Nd"], [0xff1a, 0xff20, "Po"], [0xff21, 0xff3a, "Lu"],
    [0xff3b, 0xff40, "Po"], [0xff41, 0xff5a, "Ll"], [0xff5b, 0xff65, "Po"],
    [0xff66, 0xff9f, "Lo"], [0xffa0, 0xffdc, "Lo"], [0xffe0, 0xffe1, "Sc"],
    [0xffe2, 0xffe4, "So"], [0xffe5, 0xffe6, "Sc"], [0xffe8, 0xffee, "So"],
    [0xfff9, 0xfffb, "Cf"], [0xfffc, 0xfffd, "So"], [0x10000, 0x100fb, "Lo"],
    [0x10100, 0x10102, "Po"], [0x10140, 0x10174, "Nd"], [0x10190, 0x1019c, "So"],
    [0x101d0, 0x101fc, "So"], [0x1d000, 0x1d1ff, "So"], [0x1d300, 0x1d35f, "So"],
    [0x1d360, 0x1d37f, "So"], [0x1d400, 0x1d7cb, "Lu"], [0x1d7ce, 0x1d7ff, "Nd"],
    [0x1d800, 0x1daaf, "So"], [0x1df00, 0x1df1e, "Lo"], [0x1e000, 0x1e02a, "Mn"],
    [0x1e030, 0x1e08f, "Mn"], [0x1e100, 0x1e14f, "Lo"], [0x1e290, 0x1e2ae, "Lo"],
    [0x1e2c0, 0x1e2f9, "Lo"], [0x1e4d0, 0x1e4f9, "Nl"], [0x1e800, 0x1e8d6, "Lo"],
    [0x1e900, 0x1e95f, "Lo"], [0x1f000, 0x1f0ff, "So"], [0x1f100, 0x1f1ff, "So"],
    [0x1f200, 0x1f2ff, "So"], [0x1f300, 0x1f5ff, "So"], [0x1f600, 0x1f64f, "So"],
    [0x1f650, 0x1f6ff, "So"], [0x1f700, 0x1f77f, "So"], [0x1f780, 0x1f7ff, "So"],
    [0x1f800, 0x1f8ff, "So"], [0x1f900, 0x1f9ff, "So"], [0x1fa00, 0x1faff, "So"],
    [0x1fb00, 0x1fbff, "So"], [0x20000, 0x2a6df, "Lo"], [0x2a700, 0x2b73f, "Lo"],
    [0x2b740, 0x2b81f, "Lo"], [0x2b820, 0x2ceaf, "Lo"], [0x2ceb0, 0x2ebef, "Lo"],
    [0x2f800, 0x2fa1f, "Lo"], [0x30000, 0x3134f, "Lo"], [0xe0000, 0xe0001, "Cf"],
    [0xe0002, 0xe007f, "Cf"], [0xe0100, 0xe01ef, "Mn"], [0xf0000, 0xffffd, "Co"],
    [0x100000, 0x10fffd, "Co"]
  ];

  var CAT_NAMES = {
    Cc: "Control",
    Cf: "Format",
    Cn: "Unassigned",
    Co: "Private use",
    Cs: "Surrogate",
    Ll: "Lowercase letter",
    Lm: "Modifier letter",
    Lo: "Other letter",
    Lt: "Titlecase letter",
    Lu: "Uppercase letter",
    Mc: "Spacing combining mark",
    Me: "Enclosing mark",
    Mn: "Nonspacing mark",
    Pc: "Connector punctuation",
    Pd: "Dash punctuation",
    Pe: "Close punctuation",
    Pf: "Final punctuation",
    Pi: "Initial punctuation",
    Po: "Other punctuation",
    Ps: "Open punctuation",
    Sc: "Currency symbol",
    Sk: "Modifier symbol",
    Sm: "Math symbol",
    So: "Other symbol",
    Zl: "Line separator",
    Zp: "Paragraph separator",
    Zs: "Space separator"
  };

  var NAMED = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
    " ": "&nbsp;",
    "©": "&copy;",
    "®": "&reg;",
    "°": "&deg;",
    "±": "&plusmn;",
    "×": "&times;",
    "÷": "&divide;",
    "£": "&pound;",
    "¥": "&yen;",
    "€": "&euro;",
    "¢": "&cent;",
    "§": "&sect;",
    "¶": "&para;",
    "«": "&laquo;",
    "»": "&raquo;",
    "…": "&hellip;",
    "–": "&ndash;",
    "—": "&mdash;",
    "‘": "&lsquo;",
    "’": "&rsquo;",
    "“": "&ldquo;",
    "”": "&rdquo;",
    "•": "&bull;",
    "™": "&trade;",
    "†": "&dagger;",
    "‡": "&Dagger;",
    "‰": "&permil;",
    "‹": "&lsaquo;",
    "›": "&rsaquo;",
    "←": "&larr;",
    "→": "&rarr;",
    "↔": "&harr;",
    "⇒": "&rArr;",
    "⇐": "&lArr;",
    "⇔": "&hArr;",
    "∑": "&sum;",
    "√": "&radic;",
    "∫": "&int;",
    "≈": "&asymp;",
    "≠": "&ne;",
    "≤": "&le;",
    "≥": "&ge;",
    "∞": "&infin;",
    "¼": "&frac14;",
    "½": "&frac12;",
    "¾": "&frac34;",
    "¿": "&iquest;",
    "¡": "&iexcl;",
    "¬": "&not;",
    "¦": "&brvbar;",
    "µ": "&micro;",
    "·": "&middot;"
  };

  var SAMPLES = ["A", "é", "€", "→", "漢", "\u{1F600}", "\u{1D11E}", "\u0301", "\u200B"];

  /* --------------------------------------------------------------- helpers */

  function hex4(n) {
    var s = n.toString(16).toUpperCase();
    while (s.length < 4) s = "0" + s;
    return s;
  }

  function hex6(n) {
    var s = n.toString(16).toUpperCase();
    while (s.length < 6) s = "0" + s;
    return s;
  }

  function hex2(n) {
    var s = n.toString(16).toUpperCase();
    while (s.length < 2) s = "0" + s;
    return s;
  }

  function blockFor(cp) {
    for (var i = 0; i < BLOCKS.length; i++) {
      if (cp >= BLOCKS[i][0] && cp <= BLOCKS[i][1]) return BLOCKS[i];
    }
    return null;
  }

  function guessBlockCat(name) {
    var n = String(name).toLowerCase();
    if (/private use/.test(n)) return "Co";
    if (/variation selector/.test(n)) return "Mn";
    if (/combining|diacritical/.test(n)) return "Mn";
    if (/punctuation/.test(n)) return "Po";
    if (/superscript|subscript|number form|circled|parenthesized|alphanumeric/.test(n)) return "No";
    if (/currency/.test(n)) return "Sc";
    if (/mathematical operator/.test(n)) return "Sm";
    if (/letterlike/.test(n)) return "Lu";
    if (/arrow|symbol|pictograph|ornament|braille|chess|domino|mahjong|technical|picture|dingbat/.test(n)) return "So";
    return "Lo";
  }

  function categoryOf(cp) {
    for (var i = 0; i < CATS.length; i++) {
      if (cp >= CATS[i][0] && cp <= CATS[i][1]) return CATS[i][2];
    }
    if (cp >= 0xd800 && cp <= 0xdfff) return "Cs";
    if (cp >= 0xfdd0 && cp <= 0xfdef) return "Cn";
    if (cp === 0xfffe || cp === 0xffff) return "Cn";
    var b = blockFor(cp);
    if (b) return guessBlockCat(b[2]);
    return "Cn";
  }

  function utf8Bytes(cp) {
    if (cp < 0x80) return [cp];
    if (cp < 0x800) return [0xc0 | (cp >> 6), 0x80 | (cp & 0x3f)];
    if (cp < 0x10000) return [0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f)];
    return [
      0xf0 | (cp >> 18),
      0x80 | ((cp >> 12) & 0x3f),
      0x80 | ((cp >> 6) & 0x3f),
      0x80 | (cp & 0x3f)
    ];
  }

  function utf16Units(cp) {
    if (cp < 0x10000) return [cp];
    var v = cp - 0x10000;
    return [0xd800 + (v >> 10), 0xdc00 + (v & 0x3ff)];
  }

  function codePoints(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff) {
        var d = str.charCodeAt(i + 1);
        if (d >= 0xdc00 && d <= 0xdfff) {
          out.push({ cp: (c - 0xd800) * 0x400 + (d - 0xdc00) + 0x10000, index: i, units: 2 });
          i++;
          continue;
        }
      }
      out.push({ cp: c, index: i, units: 1 });
    }
    return out;
  }

  function fromCp(cp) {
    if (cp > 0x10ffff) return "";
    return String.fromCodePoint(cp);
  }

  function entityFor(ch, cp) {
    if (NAMED[ch]) return NAMED[ch];
    return "&#" + cp + ";";
  }

  function cssEscape(cp) {
    var digits = cp > 0xffff ? hex6(cp) : hex4(cp);
    return "\\" + digits + " ";
  }

  function jsEscape(cp) {
    if (cp > 0xffff) {
      var u = utf16Units(cp);
      return "\\u" + hex4(u[0]) + "\\u" + hex4(u[1]);
    }
    return "\\u" + hex4(cp);
  }

  function jsonEscape(ch) {
    var s = JSON.stringify(ch);
    return s;
  }

  function parseCodePoint(text) {
    var s = String(text).trim().replace(/^u\+/i, "").replace(/^0x/i, "");
    if (!s) return null;
    if (/^[0-9a-f]+$/i.test(s)) {
      var h = parseInt(s, 16);
      if (h <= 0x10ffff) return h;
    }
    if (/^[0-9]+$/.test(s)) {
      var d = parseInt(s, 10);
      if (d <= 0x10ffff) return d;
    }
    return null;
  }

  function outLine(label, value, copyValue) {
    var v = copyValue == null ? value : copyValue;
    return (
      '<div class="out-line"><span>' +
      TK.esc(label) +
      '</span><b class="mono" style="color:var(--ink)">' +
      TK.esc(value) +
      '</b><button class="copy" type="button" data-copy="' +
      TK.esc(v) +
      '">copy</button></div>'
    );
  }

  /* ---------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Input</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="uni-clear">clear</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="uni-in"><span>pasted text</span>' +
      '<b id="uni-count">0 characters</b></label>' +
      '<textarea class="tinp" id="uni-in" spellcheck="false" autocomplete="off" ' +
      'placeholder="Paste or type any text">A</textarea>' +
      '<p class="hint">Every character is inspected. Astral characters are shown ' +
      "with their UTF-16 surrogate pair.</p>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="uni-cp-in"><span>code point</span>' +
      '<b id="uni-cp-state">—</b></label>' +
      '<input class="inp" id="uni-cp-in" type="text" autocomplete="off" ' +
      'spellcheck="false" placeholder="U+1F600, 1F600 or 128512">' +
      '<p class="hint">Hex or decimal. Typing a code point here selects that ' +
      "character even when it is not in the text above.</p>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="uni-samples"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Character</b><span id="uni-sel">nothing selected</span></div>' +
      '<div class="pane-b">' +
      '<div id="uni-big" style="font-size:64px;line-height:1.1;min-height:76px;' +
      'display:grid;place-items:center;border:1px solid var(--rule);' +
      'border-radius:var(--radius);background:var(--panel);overflow:hidden">—</div>' +
      '<div class="statgrid" id="uni-stats" style="margin-top:14px">' +
      '<div class="stat"><span>code point</span><b id="uni-s-cp">—</b></div>' +
      '<div class="stat"><span>decimal</span><b id="uni-s-dec">—</b></div>' +
      '<div class="stat"><span>utf-8 bytes</span><b id="uni-s-u8">—</b></div>' +
      '<div class="stat"><span>utf-16 units</span><b id="uni-s-u16">—</b></div>' +
      "</div>" +
      '<div id="uni-rows" style="margin-top:14px"></div>' +
      "</div>" +
      '<div class="pane-h"><b>Every character</b><span id="uni-total">—</span></div>' +
      '<div class="pane-b pane-b--flush">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th class="num">#</th><th>char</th><th>code point</th><th class="num">dec</th>' +
      '<th>utf-8</th><th>utf-16</th><th>block</th><th>cat</th>' +
      "</tr></thead><tbody id=\"uni-table\"></tbody></table></div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#uni-in"),
      count: root.querySelector("#uni-count"),
      cpIn: root.querySelector("#uni-cp-in"),
      cpState: root.querySelector("#uni-cp-state"),
      samples: root.querySelector("#uni-samples"),
      sel: root.querySelector("#uni-sel"),
      big: root.querySelector("#uni-big"),
      rows: root.querySelector("#uni-rows"),
      table: root.querySelector("#uni-table"),
      total: root.querySelector("#uni-total"),
      sCp: root.querySelector("#uni-s-cp"),
      sDec: root.querySelector("#uni-s-dec"),
      sU8: root.querySelector("#uni-s-u8"),
      sU16: root.querySelector("#uni-s-u16")
    };

    var selected = null;
    var lastPoints = [];

    el.samples.innerHTML = SAMPLES.map(function (s) {
      return (
        '<button type="button" data-cp="' +
        s.codePointAt(0) +
        '">' +
        TK.esc(s.length > 1 ? s : s + "  U+" + hex4(s.codePointAt(0))) +
        "</button>"
      );
    }).join("");

    function paintDetail(cp, label) {
      selected = cp;
      if (cp == null) {
        el.sel.textContent = "nothing selected";
        el.big.textContent = "—";
        el.big.style.color = "var(--ink-faint)";
        el.rows.innerHTML =
          '<p class="hint">Type or paste text on the left, or give a code point.</p>';
        el.sCp.textContent = "—";
        el.sDec.textContent = "—";
        el.sU8.textContent = "—";
        el.sU16.textContent = "—";
        return;
      }

      var ch = fromCp(cp);
      var b = blockFor(cp);
      var cat = categoryOf(cp);
      var u8 = utf8Bytes(cp);
      var u16 = utf16Units(cp);
      var lone = cp >= 0xd800 && cp <= 0xdfff;

      el.sel.textContent = label || "U+" + hex4(cp);
      el.big.textContent = ch;
      el.big.style.color = "var(--ink)";

      el.sCp.textContent = "U+" + hex4(cp);
      el.sDec.textContent = String(cp);
      el.sU8.textContent = u8.length + (u8.length === 1 ? " byte" : " bytes");
      el.sU16.textContent =
        u16.length === 1
          ? hex4(u16[0])
          : hex4(u16[0]) + " " + hex4(u16[1]);

      var rows = [];

      rows.push(
        outLine(
          "Block",
          b ? b[2] + " (U+" + hex4(b[0]) + " to U+" + hex4(b[1]) + ")" : "no block",
          b ? b[2] : ""
        )
      );

      if (b) {
        var off = cp - b[0];
        var size = b[1] - b[0] + 1;
        var pct = Math.round((off / size) * 100);
        rows.push(
          outLine(
            "Position in block",
            off + " of " + size + " (" + pct + "% into " + b[2] + ")"
          )
        );
      }

      rows.push(
        outLine(
          "General category",
          cat + " — " + (CAT_NAMES[cat] || "unknown"),
          cat
        )
      );

      rows.push(outLine("Decimal", String(cp)));

      rows.push(
        outLine(
          "UTF-8 bytes",
          u8
            .map(function (x) {
              return hex2(x);
            })
            .join(" ") + "  (" + u8.length + " bytes)",
          u8
            .map(function (x) {
              return hex2(x);
            })
            .join(" ")
        )
      );

      rows.push(
        outLine(
          "UTF-16 code units",
          u16.length === 2
            ? hex4(u16[0]) + " " + hex4(u16[1]) +
              "  (surrogate pair: high " +
              hex4(u16[0]) +
              ", low " +
              hex4(u16[1]) +
              ")"
            : hex4(u16[0]) + "  (one unit)",
          u16
            .map(function (x) {
              return hex4(x);
            })
            .join(" ")
        )
      );

      rows.push(outLine("HTML entity", entityFor(ch, cp)));
      rows.push(outLine("CSS escape", cssEscape(cp)));
      rows.push(
        outLine(
          "JavaScript escape",
          jsEscape(cp) +
            (cp > 0xffff ? "  or \\u{" + hex6(cp) + "}" : "")
        )
      );
      rows.push(outLine("JSON string", jsonEscape(ch)));
      rows.push(outLine("UTF-8 byte length", String(u8.length)));

      if (lone) {
        rows.push(
          outLine(
            "Note",
            "Lone surrogate. A valid UTF-16 pair would combine it with the " +
              "unit next to it; on its own it has no Unicode meaning."
          )
        );
      }

      var nfc = ch.normalize ? ch.normalize("NFC") : ch;
      var nfd = ch.normalize ? ch.normalize("NFD") : ch;
      var norm;
      if (nfc !== ch) {
        norm =
          "Not stable under NFC. NFC composes it to " +
          (nfc.length > 1
            ? nfc.length + " characters"
            : "U+" + hex4(nfc.codePointAt(0)));
      } else if (nfd !== ch) {
        norm =
          "Stable under NFC. NFD decomposes it into " +
          nfd.length +
          " characters" +
          (nfd.length > 1
            ? " (base U+" + hex4(nfd.codePointAt(0)) + " plus U+" + hex4(nfd.codePointAt(1)) + ")"
            : "");
      } else {
        norm = "Stable under NFC and NFD.";
      }
      rows.push(outLine("Normalisation", norm));

      var pasted = el.input.value;
      if (pasted) {
        var nfcT = pasted.normalize ? pasted.normalize("NFC") : pasted;
        var nfdT = pasted.normalize ? pasted.normalize("NFD") : pasted;
        rows.push(
          outLine(
            "Pasted text",
            pasted.length +
              " UTF-16 units · NFC " +
              (nfcT === pasted ? "unchanged" : "differs (not in NFC form)") +
              " · NFD " +
              (nfdT === pasted ? "unchanged" : "differs (not in NFD form)")
          )
        );
      }

      el.rows.innerHTML = rows.join("");
    }

    function paintTable() {
      var text = el.input.value;
      var pts = codePoints(text);
      lastPoints = pts;
      el.count.textContent =
        pts.length + (pts.length === 1 ? " character" : " characters");

      if (!pts.length) {
        el.table.innerHTML =
          '<tr><td colspan="8" class="dim">Nothing pasted yet.</td></tr>';
        el.total.textContent = "—";
        return;
      }

      var cap = Math.min(pts.length, 400);
      var html = "";
      for (var i = 0; i < cap; i++) {
        var p = pts[i];
        var cp = p.cp;
        var b = blockFor(cp);
        var u8 = utf8Bytes(cp);
        var u16 = utf16Units(cp);
        html +=
          '<tr><td class="num">' +
          p.index +
          '</td><td><button type="button" class="copy" data-pick="' +
          cp +
          '" style="font-size:17px;padding:1px 5px">' +
          TK.esc(fromCp(cp)) +
          "</button></td>" +
          '<td>U+' +
          hex4(cp) +
          "</td>" +
          '<td class="num">' +
          cp +
          "</td>" +
          "<td>" +
          u8.length +
          " B</td>" +
          "<td>" +
          (u16.length === 1 ? hex4(u16[0]) : hex4(u16[0]) + " " + hex4(u16[1])) +
          "</td>" +
          "<td>" +
          TK.esc(b ? b[2] : "—") +
          "</td>" +
          "<td>" +
          categoryOf(cp) +
          "</td></tr>";
      }
      el.table.innerHTML = html;
      el.total.textContent =
        pts.length +
        (pts.length === 1 ? " character" : " characters") +
        (cap < pts.length ? " (showing first " + cap + ")" : "");
    }

    function paint() {
      paintTable();
      var typed = el.cpIn.value.trim();
      if (typed) {
        var cp = parseCodePoint(typed);
        if (cp == null) {
          el.cpState.textContent = "not a code point";
          el.cpState.style.color = "var(--bad)";
          paintDetail(null);
          return;
        }
        el.cpState.textContent = "U+" + hex4(cp);
        el.cpState.style.color = "var(--ok)";
        paintDetail(cp, "U+" + hex4(cp) + " · from the code point field");
        return;
      }
      el.cpState.textContent = "—";
      el.cpState.style.color = "";
      if (lastPoints.length) {
        paintDetail(lastPoints[0].cp, "first character of the text");
      } else {
        paintDetail(null);
      }
    }

    el.input.addEventListener(
      "input",
      TK.debounce(function () {
        paint();
      }, 90)
    );

    el.cpIn.addEventListener(
      "input",
      TK.debounce(function () {
        paint();
      }, 90)
    );

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-cp]");
      if (!btn) return;
      var cp = parseInt(btn.getAttribute("data-cp"), 10);
      el.cpIn.value = "U+" + hex4(cp);
      paint();
    });

    root.querySelector("#uni-clear").addEventListener("click", function () {
      el.input.value = "";
      el.cpIn.value = "";
      paint();
      el.input.focus();
    });

    root.addEventListener("click", function (e) {
      var copy = e.target.closest("[data-copy]");
      if (copy) {
        TK.copyFrom(copy, copy.getAttribute("data-copy"));
        return;
      }
      var pick = e.target.closest("[data-pick]");
      if (pick) {
        var cp = parseInt(pick.getAttribute("data-pick"), 10);
        el.cpIn.value = "U+" + hex4(cp);
        paint();
      }
    });

    paint();
  }

  render.about =
    "<p><b>What the numbers mean.</b> A code point is the number Unicode gives a " +
    "character. UTF-8 stores it in one to four bytes, UTF-16 in one or two 16-bit " +
    "code units, and everything above U+FFFF needs a surrogate pair in UTF-16 " +
    "(a high unit from D800 to DBFF followed by a low unit from DC00 to DFFF). " +
    "The block is the range the character lives in, so you can see where it sits " +
    "in the plane.</p>" +
    "<p><b>Normalisation.</b> The same text can have several byte sequences. " +
    "NFC composes a base letter and its accent into one code point, NFD takes " +
    "them apart again. The two forms look identical and compare equal in most " +
    "languages, but they are different bytes, which breaks passwords, search " +
    "indexes and hashes. The normalisation row shows whether a character is " +
    "stable under each form.</p>" +
    "<p><b>Privacy.</b> Everything is computed in the browser from the pasted " +
    "text and the Unicode block table shipped with the page. Nothing is uploaded " +
    "and nothing is stored.</p>";

  TK.mount("unicode", render);
})();
