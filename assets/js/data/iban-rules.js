/* ==========================================================================
   IBAN Validation Rules
   Based on iban-ts (https://github.com/altrim/iban.js) - MIT license
   Official SWIFT IBAN Registry data (release 103, September 2026)
   ========================================================================== */

(function () {
  "use strict";

  // Character classes for BBAN structure
  var FORMATS = {
    A: '0-9A-Za-z',
    B: '0-9A-Z',
    C: 'A-Za-z',
    F: '0-9',
    L: 'a-z',
    U: 'A-Z',
    W: '0-9a-z'
  };

  var CHAR_0 = 48, CHAR_9 = 57, CHAR_A = 65, CHAR_Z = 90, CHAR_a = 97, CHAR_z = 122;
  var isDigit = function (code) { return code >= CHAR_0 && code <= CHAR_9; };

  // MOD 97-10 algorithm (ISO 7064 / ISO 13616)
  function mod97(iban) {
    var remainder = 0;
    var length = iban.length;
    // Process BBAN (from index 4) first, then country code + check digits (indexes 0..3)
    for (var i = 0; i < length; i++) {
      var idx = i < length - 4 ? i + 4 : i - (length - 4);
      var code = iban.charCodeAt(idx);
      if (isDigit(code)) {
        remainder = (remainder * 10 + (code - CHAR_0)) % 97;
      } else if (code >= CHAR_A && code <= CHAR_Z) {
        remainder = (remainder * 100 + (code - CHAR_A + 10)) % 97;
      } else if (code >= CHAR_a && code <= CHAR_z) {
        remainder = (remainder * 100 + (code - CHAR_a + 10)) % 97;
      } else {
        throw new TypeError("Invalid character in IBAN at position " + i);
      }
    }
    return remainder;
  }

  // Parse BBAN structure string into regex
  function parseStructure(structure) {
    if (structure.length === 0 || structure.length % 3 !== 0) {
      throw new Error("Invalid structure format: " + structure);
    }
    var parts = [];
    for (var i = 0; i < structure.length; i += 3) {
      var pattern = structure.charAt(i);
      var repeats = parseInt(structure.slice(i + 1, i + 3), 10);
      var format = FORMATS[pattern];
      if (!format) throw new Error("Invalid pattern: " + pattern);
      if (!Number.isInteger(repeats) || repeats < 1) {
        throw new Error("Invalid structure format: " + structure);
      }
      parts.push("([" + format + "]{" + repeats + "})");
    }
    return new RegExp("^" + parts.join("") + "$");
  }

  // IBAN specifications from SWIFT IBAN Registry (release 103, Sept 2026)
  var IBAN_COUNTRIES = {};

  // Official countries from SWIFT IBAN Registry
  var OFFICIAL = [
    ["AD", 24, "F04F04A12", "AD1200012030200359100100", true],
    ["AE", 23, "F03F16", "AE070331234567890123456", false],
    ["AL", 28, "F08A16", "AL47212110090000000235698741", false],
    ["AT", 20, "F05F11", "AT611904300234573201", true],
    ["AZ", 28, "U04A20", "AZ21NABZ00000000137010001944", false],
    ["BA", 20, "F03F03F08F02", "BA391290079401028494", false],
    ["BE", 16, "F03F07F02", "BE68539007547034", true],
    ["BG", 22, "U04F04F02A08", "BG80BNBG96611020345678", true],
    ["BH", 22, "U04A14", "BH67BMAG00001299123456", false],
    ["BI", 27, "F05F05F11F02", "BI4210000100010000332045181", false],
    ["BR", 29, "A08F05F10A01A01", "BR1800360305000010009795493C1", false],
    ["BY", 28, "A04F04A16", "BY13NBRB3600900000002Z00AB00", false],
    ["CH", 21, "F05A12", "CH9300762011623852957", true],
    ["CR", 22, "F04F14", "CR72012300000171549015", false],
    ["CY", 28, "F03F05A16", "CY17002001280000001200527600", true],
    ["CZ", 24, "F04F06F10", "CZ6508000000192000145399", true],
    ["DE", 22, "F08F10", "DE89370400440532013000", true],
    ["DJ", 27, "F05F05F11F02", "DJ2100010000000154000100186", false],
    ["DK", 18, "F04F09F01", "DK5000400440116243", true],
    ["DO", 28, "A04F20", "DO28BAGR00000001212453611324", false],
    ["EE", 20, "F02F02F11F01", "EE382200221020145685", true],
    ["EG", 29, "F04F04F17", "EG800002000156789012345180002", false],
    ["ES", 24, "F04F04F01F01F10", "ES9121000418450200051332", true],
    ["FI", 18, "F06F07F01", "FI2112345600000785", true],
    ["FK", 18, "U02F12", "FK88SC123456789012", false],
    ["FO", 18, "F04F09F01", "FO6264600001631634", false],
    ["FR", 27, "F05F05A11F02", "FR1420041010050500013M02606", true],
    ["GB", 22, "U04F06F08", "GB29NWBK60161331926819", true],
    ["GE", 22, "U02F16", "GE29NB0000000101904917", false],
    ["GI", 23, "U04A15", "GI75NWBK000000007099453", true],
    ["GL", 18, "F04F09F01", "GL8964710001000206", false],
    ["GR", 27, "F03F04A16", "GR1601101250000000012300695", true],
    ["GT", 28, "A04A20", "GT82TRAJ01020000001210029690", false],
    ["HN", 28, "U04F20", "HN88CABF00000000000250005469", false],
    ["HR", 21, "F07F10", "HR1210010051863000160", true],
    ["HU", 28, "F03F04F01F15F01", "HU42117730161111101800000000", true],
    ["IE", 22, "U04F06F08", "IE29AIBK93115212345678", true],
    ["IL", 23, "F03F03F13", "IL620108000000099999999", false],
    ["IQ", 23, "U04F03F12", "IQ98NBIQ850123456789012", false],
    ["IS", 26, "F04F02F06F10", "IS140159260076545510730339", true],
    ["IT", 27, "U01F05F05A12", "IT60X0542811101000000123456", true],
    ["JO", 30, "U04F04A18", "JO15AAAA1234567890123456789012", false],
    ["KW", 30, "U04A22", "KW81CBKU0000000000001234560101", false],
    ["KZ", 20, "F03A13", "KZ86125KZT5004100100", false],
    ["LB", 28, "F04A20", "LB62099900000001001901229114", false],
    ["LC", 32, "U04A24", "LC07HEMM000100010012001200013015", false],
    ["LI", 21, "F05A12", "LI21088100002324013AA", true],
    ["LT", 20, "F05F11", "LT121000011101001000", true],
    ["LU", 20, "F03A13", "LU280019400644750000", true],
    ["LV", 21, "U04A13", "LV80BANK0000435195001", true],
    ["LY", 25, "F03F03F15", "LY83002048000020100120361", false],
    ["MC", 27, "F05F05A11F02", "MC5811222000010123456789030", true],
    ["MD", 24, "A02A18", "MD24AG000225100013104168", false],
    ["ME", 22, "F03F13F02", "ME25505000012345678951", false],
    ["MK", 19, "F03A10F02", "MK07250120000058984", false],
    ["MN", 20, "F04F12", "MN121234123456789123", false],
    ["MR", 27, "F05F05F11F02", "MR1300020001010000123456753", false],
    ["MT", 31, "U04F05A18", "MT84MALT011000012345MTLCAST001S", true],
    ["MU", 30, "U04F02F02F12F03U03", "MU17BOMM0101101030300200000MUR", false],
    ["NI", 28, "U04F20", "NI45BAPR00000013000003558124", false],
    ["NL", 18, "U04F10", "NL91ABNA0417164300", true],
    ["NO", 15, "F04F06F01", "NO9386011117947", true],
    ["OM", 23, "F03A16", "OM810180000001299123456", false],
    ["PK", 24, "U04A16", "PK36SCBL0000001123456702", false],
    ["PL", 28, "F08F16", "PL61109010140000071219812874", true],
    ["PS", 29, "U04A21", "PS92PALS000000000400123456702", false],
    ["PT", 25, "F04F04F11F02", "PT50000201231234567890154", true],
    ["QA", 29, "U04A21", "QA30AAAA123456789012345678901", false],
    ["RO", 24, "U04A16", "RO49AAAA1B31007593840000", true],
    ["RS", 22, "F03F13F02", "RS35260005601001611379", false],
    ["RU", 33, "F09F05A15", "RU0204452560040702810412345678901", false],
    ["SA", 24, "F02A18", "SA0380000000608010167519", false],
    ["SC", 31, "U04F04F16U03", "SC18SSCB11010000000000001497USD", false],
    ["SD", 18, "F02F12", "SD2129010501234001", false],
    ["SE", 24, "F03F16F01", "SE4550000000058398257466", true],
    ["SI", 19, "F05F08F02", "SI56263300012039086", true],
    ["SK", 24, "F04F06F10", "SK3112000000198742637541", true],
    ["SM", 27, "U01F05F05A12", "SM86U0322509800000000270100", true],
    ["SO", 23, "F04F03F12", "SO211000001001000100141", false],
    ["ST", 25, "F08F11F02", "ST68000100010051845310112", false],
    ["SV", 28, "U04F20", "SV62CENR00000000000000700025", false],
    ["TL", 23, "F03F14F02", "TL380080012345678910157", false],
    ["TN", 24, "F02F03F13F02", "TN5910006035183598478831", false],
    ["TR", 26, "F05F01A16", "TR330006100519786457841326", false],
    ["UA", 29, "F06A19", "UA511234567890123456789012345", false],
    ["VA", 22, "F03F15", "VA59001123000012345678", true],
    ["VG", 24, "U04F16", "VG96VPVG0000012345678901", false],
    ["XK", 20, "F04F10F02", "XK051212012345678906", false],
    ["YE", 30, "U04F04A18", "YE15CBYE0001018861234567891234", false],
    // Territories under parent countries
    ["AX", 18, "F06F07F01", "AX0312312345678901", true],
    ["GG", 22, "U04F06F08", "GG27ABCD12345612345678", true],
    ["IM", 22, "U04F06F08", "IM88ABCD12345612345678", true],
    ["JE", 22, "U04F06F08", "JE06ABCD12345612345678", true],
    ["BL", 27, "F05F05A11F02", "BL391234512345123456789AB13", true],
    ["GF", 27, "F05F05A11F02", "GF121234512345123456789AB13", true],
    ["GP", 27, "F05F05A11F02", "GP791234512345123456789AB13", true],
    ["MF", 27, "F05F05A11F02", "MF551234512345123456789AB13", true],
    ["MQ", 27, "F05F05A11F02", "MQ221234512345123456789AB13", true],
    ["NC", 27, "F05F05A11F02", "NC551234512345123456789AB13", false],
    ["PF", 27, "F05F05A11F02", "PF281234512345123456789AB13", false],
    ["PM", 27, "F05F05A11F02", "PM071234512345123456789AB13", true],
    ["RE", 27, "F05F05A11F02", "RE131234512345123456789AB13", true],
    ["TF", 27, "F05F05A11F02", "TF891234512345123456789AB13", false],
    ["WF", 27, "F05F05A11F02", "WF621234512345123456789AB13", false],
    ["YT", 27, "F05F05A11F02", "YT021234512345123456789AB13", true],
    // Additional territories (SWIFT IBAN Registry)
    ["BQ", 27, "F05F05A11F02", "BQ121234512345123456789AB13", false],
    ["CW", 27, "F05F05A11F02", "CW121234512345123456789AB13", false],
    ["SX", 27, "F05F05A11F02", "SX121234512345123456789AB13", false],
    ["SJ", 15, "F04F06F01", "SJ9386011117947", false],
    ["VA", 22, "F03F15", "VA59001123000012345678", true],
    ["SM", 27, "U01F05F05A12", "SM86U0322509800000000270100", true],
    ["MC", 27, "F05F05A11F02", "MC5811222000010123456789030", true],
    ["AD", 24, "F04F04A12", "AD1200012030200359100100", true],
    ["LI", 21, "F05A12", "LI21088100002324013AA", true],
    ["FO", 18, "F04F09F01", "FO6264600001631634", false],
    ["GL", 18, "F04F09F01", "GL8964710001000206", false]
  ];

  // Unofficial countries (not in SWIFT IBAN Registry)
  var UNOFFICIAL = [
    ["AO", 25, "F21", "AO69123456789012345678901"],
    ["BF", 28, "A02F22", "BF17121234567890123456789012"],
    ["BJ", 28, "A02F22", "BJ05121234567890123456789012"],
    ["CF", 27, "F23", "CF1412345678901234567890123"],
    ["CG", 27, "F23", "CG1112345678901234567890123"],
    ["CI", 28, "U02F22", "CI70CI1234567890123456789012"],
    ["CM", 27, "F23", "CM9012345678901234567890123"],
    ["CV", 25, "F21", "CV30123456789012345678901"],
    ["DZ", 26, "F22", "DZ851234567890123456789012"],
    ["GA", 27, "F23", "GA9012345678901234567890123"],
    ["GQ", 27, "F23", "GQ4212345678901234567890123"],
    ["GW", 25, "A02F19", "GW94121234567890123456789"],
    ["IR", 26, "F22", "IR861234568790123456789012"],
    ["KM", 27, "F23", "KM1812345678901234567890123"],
    ["MA", 28, "F24", "MA64123456789012345678901234"],
    ["MG", 27, "F23", "MG1812345678901234567890123"],
    ["ML", 28, "A02F22", "ML15A12345678901234567890123"],
    ["MZ", 25, "F21", "MZ25123456789012345678901"],
    ["NE", 28, "U02F22", "NE28AB1234567890123456789012"],
    ["SN", 28, "U02F22", "SN53AB1234567890123456789012"],
    ["TD", 27, "F23", "TD6112345678901234567890123"],
    ["TG", 28, "U02F22", "TG65AB1234567890123456789012"]
  ];

  // Build country specifications
  function buildCountries() {
    var countries = {};
    var all = OFFICIAL.concat(UNOFFICIAL);

    for (var i = 0; i < all.length; i++) {
      var row = all[i];
      var code = row[0];
      var length = row[1];
      var structure = row[2];
      var example = row[3];
      var official = row.length > 4 && row[4] === true;
      var sepa = row.length > 4 && row[4] === true;

      try {
        var spec = new Specification(code, length, structure, example, official, sepa);
        countries[code] = spec;
      } catch (e) {
        console.warn("Failed to create spec for " + code + ": " + e.message);
      }
    }

    return countries;
  }

  function Specification(countryCode, length, structure, example, official, sepa) {
    this.countryCode = countryCode;
    this.length = length;
    this.structure = structure;
    this.example = example;
    this.official = official;
    this.sepa = sepa;
    this.regex = parseStructure(structure);

    if (example.length !== length) {
      throw new Error("Invalid example for " + countryCode + ": expected length " + length + ", got " + example.length);
    }
  }

  Specification.prototype.isValid = function (iban) {
    return (
      this.length === iban.length &&
      this.countryCode === iban.slice(0, 2) &&
      isDigit(iban.charCodeAt(2)) &&
      isDigit(iban.charCodeAt(3)) &&
      this.regex.test(iban.slice(4)) &&
      mod97(iban) === 1
    );
  };

  Specification.prototype.toBBAN = function (iban, separator) {
    var match = this.regex.exec(iban.slice(4));
    return match ? match.slice(1).join(separator || " ") : undefined;
  };

  Specification.prototype.fromBBAN = function (bban) {
    if (!this.isValidBBAN(bban)) throw new Error("Invalid BBAN");
    var remainder = mod97(this.countryCode + "00" + bban);
    var checkDigit = String(98 - remainder).padStart(2, "0");
    return this.countryCode + checkDigit + bban;
  };

  Specification.prototype.isValidBBAN = function (bban) {
    return this.length - 4 === bban.length && this.regex.test(bban);
  };

  // Initialize
  IBAN_COUNTRIES = buildCountries();

  // Export
  window.TB_IBAN_COUNTRIES = IBAN_COUNTRIES;
  window.TB_IBAN_MOD97 = mod97;
})();