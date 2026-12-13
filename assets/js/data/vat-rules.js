/* ==========================================================================
   EU VAT Validation Rules
   Based on stdnum-js (https://github.com/koblas/stdnum-js) - MIT license
   and official EU VIES specifications.
   ========================================================================== */

(function () {
  "use strict";

  window.TB_VAT_RULES = {
    // Country code -> { name, localName, abbreviation, format, pattern, validate }
    AT: {
      name: "Austria",
      localName: "Umsatzsteuer-Identifikationsnummer",
      abbreviation: "UID",
      format: "ATU99999999",
      pattern: /^ATU\d{8}$/,
      validate: function (value) {
        var num = value.slice(3);
        if (!/^\d{8}$/.test(num)) return false;
        var check = parseInt(num.slice(7), 10);
        var sum = 0;
        for (var i = 0; i < 7; i++) {
          sum += parseInt(num[i], 10) * (8 - i);
        }
        var expected = (97 - (sum % 97)) % 97;
        return check === expected;
      }
    },
    BE: {
      name: "Belgium",
      localName: "BTW-nummer / Numéro de TVA",
      abbreviation: "BTW/TVA",
      format: "BE0999999999",
      pattern: /^BE[01]\d{9}$/,
      validate: function (value) {
        var num = value.slice(2);
        if (!/^[01]\d{9}$/.test(num)) return false;
        var front = parseInt(num.slice(0, 8), 10);
        var check = parseInt(num.slice(8), 10);
        var expected = (97 - (front % 97)) % 97;
        if (expected === 0) expected = 97;
        return check === expected;
      }
    },
    BG: {
      name: "Bulgaria",
      localName: "Идентификационен номер по ДДС",
      abbreviation: "ДДС",
      format: "BG999999999",
      pattern: /^BG\d{9,10}$/,
      validate: function (value) {
        var num = value.slice(2);
        if (num.length === 9) {
          return /^\d{9}$/.test(num);
        } else if (num.length === 10) {
          return /^\d{10}$/.test(num);
        }
        return false;
      }
    },
    CY: {
      name: "Cyprus",
      localName: "Αριθμός Εγγραφής Φ.Π.Α.",
      abbreviation: "ΦΠΑ",
      format: "CY99999999L",
      pattern: /^CY\d{8}[A-Z]$/,
      validate: function (value) {
        var num = value.slice(2);
        if (!/^\d{8}[A-Z]$/.test(num)) return false;
        var letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
        var checkChar = num[8];
        var sum = 0;
        for (var i = 0; i < 8; i++) {
          var digit = parseInt(num[i], 10);
          if (i % 2 === 0) {
            var doubled = digit * 2;
            sum += doubled > 9 ? doubled - 9 : doubled;
          } else {
            sum += digit;
          }
        }
        var expected = letters[(sum % 26)];
        return checkChar === expected;
      }
    },
    CZ: {
      name: "Czech Republic",
      localName: "DIČ (Daňové identifikační číslo)",
      abbreviation: "DIČ",
      format: "CZ99999999 or CZ999999999 or CZ9999999999",
      pattern: /^CZ\d{8,10}$/,
      validate: function (value) {
        var num = value.slice(2);
        if (num.length === 8) {
          var weights = [8, 7, 6, 5, 4, 3, 2];
          var sum = 0;
          for (var i = 0; i < 7; i++) {
            sum += parseInt(num[i], 10) * weights[i];
          }
          var remainder = sum % 11;
          var check = remainder === 10 ? 0 : remainder === 11 ? 1 : remainder;
          return parseInt(num[7], 10) === check;
        } else if (num.length === 9) {
          var weights9 = [6, 7, 8, 9, 4, 5, 6, 7];
          var sum9 = 0;
          for (var i9 = 0; i9 < 8; i9++) {
            sum9 += parseInt(num[i9], 10) * weights9[i9];
          }
          var remainder9 = sum9 % 11;
          var check9 = remainder9 === 10 ? 0 : remainder9 === 11 ? 1 : remainder9;
          return parseInt(num[8], 10) === check9;
        } else if (num.length === 10) {
          var weights10 = [2, 4, 8, 5, 10, 9, 7, 3, 6];
          var sum10 = 0;
          for (var i10 = 0; i10 < 9; i10++) {
            sum10 += parseInt(num[i10], 10) * weights10[i10];
          }
          var remainder10 = sum10 % 11;
          var check10 = remainder10 === 10 ? 0 : remainder10 === 11 ? 1 : remainder10;
          return parseInt(num[9], 10) === check10;
        }
        return false;
      }
    },
    DE: {
      name: "Germany",
      localName: "Umsatzsteuer-Identifikationsnummer",
      abbreviation: "USt-IdNr",
      format: "DE999999999",
      pattern: /^DE\d{9}$/,
      validate: function (value) {
        var num = value.slice(2);
        if (!/^\d{9}$/.test(num)) return false;
        var product = 10;
        var sum = 0;
        for (var i = 0; i < 8; i++) {
          var digit = parseInt(num[i], 10);
          var temp = (digit + product) % 10;
          if (temp === 0) temp = 10;
          product = (2 * temp) % 11;
          sum += temp;
        }
        var check = (11 - product) % 11;
        if (check === 10) check = 0;
        return parseInt(num[8], 10) === check;
      }
    },
    DK: {
      name: "Denmark",
      localName: "Momsregistreringsnummer",
      abbreviation: "CVR",
      format: "DK99999999",
      pattern: /^DK\d{8}$/,
      validate: function (value) {
        var num = value.slice(2);
        if (!/^\d{8}$/.test(num)) return false;
        var weights = [2, 7, 6, 5, 4, 3, 2, 1];
        var sum = 0;
        for (var i = 0; i < 8; i++) {
          sum += parseInt(num[i], 10) * weights[i];
        }
        return sum % 11 === 0;
      }
    },
    EE: {
      name: "Estonia",
      localName: "Käibemaksukohustuslase number",
      abbreviation: "KMKR",
      format: "EE999999999",
      pattern: /^EE\d{9}$/,
      validate: function (value) {
        var num = value.slice(2);
        if (!/^\d{9}$/.test(num)) return false;
        var weights = [3, 7, 1, 3, 7, 1, 3, 7];
        var sum = 0;
        for (var i = 0; i < 8; i++) {
          sum += parseInt(num[i], 10) * weights[i];
        }
        var check = (10 - (sum % 10)) % 10;
        return parseInt(num[8], 10) === check;
      }
    },
    ES: {
      name: "Spain",
      localName: "Número de Identificación Fiscal",
      abbreviation: "NIF",
      format: "ESX9999999X",
      pattern: /^ES[A-Z]\d{8}[A-Z0-9]$/,
      validate: function (value) {
        var num = value.slice(2);
        if (!/^[A-Z]\d{8}[A-Z0-9]$/.test(num)) return false;
        var first = num[0];
        var digits = num.slice(1, 9);
        var check = num[9];
        var sum = 0;
        for (var i = 0; i < 8; i++) {
          var digit = parseInt(digits[i], 10);
          if (i % 2 === 0) {
            var doubled = digit * 2;
            sum += doubled > 9 ? doubled - 9 : doubled;
          } else {
            sum += digit;
          }
        }
        var expected = (10 - (sum % 10)) % 10;
        var expectedChar = expected === 10 ? 'A' : expected === 11 ? 'B' : expected === 12 ? 'C' :
                           expected === 13 ? 'D' : expected === 14 ? 'E' : expected === 15 ? 'F' :
                           expected === 16 ? 'G' : expected === 17 ? 'H' : expected === 18 ? 'I' :
                           expected === 19 ? 'J' : expected === 20 ? 'K' : expected === 21 ? 'L' :
                           expected === 22 ? 'M' : expected === 23 ? 'N' : expected === 24 ? 'O' :
                           expected === 25 ? 'P' : expected === 26 ? 'Q' : expected === 27 ? 'R' :
                           expected === 28 ? 'S' : expected === 29 ? 'T' : expected === 30 ? 'U' :
                           expected === 31 ? 'V' : expected === 32 ? 'W' : expected === 33 ? 'X' :
                           expected === 34 ? 'Y' : 'Z';
        return check === expectedChar;
      }
    },
    FI: {
      name: "Finland",
      localName: "Arvonlisäveronumerot",
      abbreviation: "ALV",
      format: "FI99999999",
      pattern: /^FI\d{8}$/,
      validate: function (value) {
        var num = value.slice(2);
        if (!/^\d{8}$/.test(num)) return false;
        var weights = [7, 9, 10, 5, 8, 4, 2];
        var sum = 0;
        for (var i = 0; i < 7; i++) {
          sum += parseInt(num[i], 10) * weights[i];
        }
        var check = (11 - (sum % 11)) % 11;
        return parseInt(num[7], 10) === check;
      }
    },
    FR: {
      name: "France",
      localName: "Numéro de TVA intracommunautaire",
      abbreviation: "TVA",
      format: "FRXX999999999",
      pattern: /^FR[A-Z0-9]{2}\d{9}$/,
      validate: function (value) {
        var num = value.slice(2);
        if (!/^[A-Z0-9]{2}\d{9}$/.test(num)) return false;
        return true;
      }
    },
    GR: {
      name: "Greece",
      localName: "Αριθμός Μητρώου ΦΠΑ",
      abbreviation: "ΑΦΜ",
      format: "EL999999999",
      pattern: /^EL\d{9}$/,
      validate: function (value) {
        var num = value.slice(2);
        if (!/^\d{9}$/.test(num)) return false;
        var weights = [256, 128, 64, 32, 16, 8, 4, 2];
        var sum = 0;
        for (var i = 0; i < 8; i++) {
          sum += parseInt(num[i], 10) * weights[i];
        }
        var check = sum % 11;
        if (check === 10) check = 0;
        return parseInt(num[8], 10) === check;
      }
    },
    HR: {
      name: "Croatia",
      localName: "PDV identifikacijski broj",
      abbreviation: "OIB",
      format: "HR99999999999",
      pattern: /^HR\d{11}$/,
      validate: function (value) {
        var num = value.slice(2);
        if (!/^\d{11}$/.test(num)) return false;
        var weights = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
        var sum = 0;
        for (var i = 0; i < 10; i++) {
          sum += parseInt(num[i], 10) * weights[i];
        }
        var check = (11 - (sum % 11)) % 11;
        if (check === 10) check = 0;
        return parseInt(num[10], 10) === check;
      }
    },
    HU: {
      name: "Hungary",
      localName: "Közösségi adószám",
      abbreviation: "ANUM",
      format: "HU99999999",
      pattern: /^HU\d{8}$/,
      validate: function (value) {
        var num = value.slice(2);
        if (!/^\d{8}$/.test(num)) return false;
        var weights = [9, 7, 3, 1, 9, 7, 3];
        var sum = 0;
        for (var i = 0; i < 7; i++) {
          sum += parseInt(num[i], 10) * weights[i];
        }
        var check = (10 - (sum % 10)) % 10;
        return parseInt(num[7], 10) === check;
      }
    },
    IE: {
      name: "Ireland",
      localName: "Value Added Tax Number",
      abbreviation: "VAT",
      format: "IE9X99999X or IE9999999XX",
      pattern: /^IE\d[A-Z0-9]\d{6}[A-Z]$/,
      validate: function (value) {
        var num = value.slice(2);
        if (!/^\d[A-Z0-9]\d{6}[A-Z]$/.test(num)) return false;
        return true;
      }
    },
    IT: {
      name: "Italy",
      localName: "Partita IVA",
      abbreviation: "P.IVA",
      format: "IT99999999999",
      pattern: /^IT\d{11}$/,
      validate: function (value) {
        var num = value.slice(2);
        if (!/^\d{11}$/.test(num)) return false;
        var sum = 0;
        for (var i = 0; i < 10; i++) {
          var digit = parseInt(num[i], 10);
          if (i % 2 === 0) {
            var doubled = digit * 2;
            sum += doubled > 9 ? doubled - 9 : doubled;
          } else {
            sum += digit;
          }
        }
        var check = (10 - (sum % 10)) % 10;
        return parseInt(num[10], 10) === check;
      }
    },
    LT: {
      name: "Lithuania",
      localName: "PVM mokėtojo kodas",
      abbreviation: "PVM",
      format: "LT999999999 or LT999999999999",
      pattern: /^LT\d{9,12}$/,
      validate: function (value) {
        var num = value.slice(2);
        if (num.length === 9) {
          var weights = [1, 2, 3, 4, 5, 6, 7, 8];
          var sum = 0;
          for (var i = 0; i < 8; i++) {
            sum += parseInt(num[i], 10) * weights[i];
          }
          var check = sum % 11;
          if (check === 10) check = 0;
          return parseInt(num[8], 10) === check;
        } else if (num.length === 12) {
          return /^\d{12}$/.test(num);
        }
        return false;
      }
    },
    LU: {
      name: "Luxembourg",
      localName: "Numéro d'identification TVA",
      abbreviation: "TVA",
      format: "LU99999999",
      pattern: /^LU\d{8}$/,
      validate: function (value) {
        var num = value.slice(2);
        if (!/^\d{8}$/.test(num)) return false;
        var front = parseInt(num.slice(0, 6), 10);
        var check = parseInt(num.slice(6), 10);
        return check === front % 89;
      }
    },
    LV: {
      name: "Latvia",
      localName: "PVN reģistrācijas numurs",
      abbreviation: "PVN",
      format: "LV99999999999",
      pattern: /^LV\d{11}$/,
      validate: function (value) {
        var num = value.slice(2);
        if (!/^\d{11}$/.test(num)) return false;
        var weights = [9, 1, 4, 8, 3, 10, 2, 5, 7, 6];
        var sum = 0;
        for (var i = 0; i < 10; i++) {
          sum += parseInt(num[i], 10) * weights[i];
        }
        var check = (11 - (sum % 11)) % 11;
        if (check === 10) check = 0;
        return parseInt(num[10], 10) === check;
      }
    },
    MT: {
      name: "Malta",
      localName: "VAT Registration Number",
      abbreviation: "VAT",
      format: "MT99999999",
      pattern: /^MT\d{8}$/,
      validate: function (value) {
        var num = value.slice(2);
        if (!/^\d{8}$/.test(num)) return false;
        var weights = [3, 4, 6, 7, 8, 9];
        var sum = 0;
        for (var i = 0; i < 6; i++) {
          sum += parseInt(num[i], 10) * weights[i];
        }
        var check = sum % 37;
        return parseInt(num.slice(6), 10) === check;
      }
    },
    NL: {
      name: "Netherlands",
      localName: "BTW-nummer",
      abbreviation: "BTW",
      format: "NL999999999B99",
      pattern: /^NL\d{9}B\d{2}$/,
      validate: function (value) {
        var num = value.slice(2);
        if (!/^\d{9}B\d{2}$/.test(num)) return false;
        var digits = num.slice(0, 9);
        var weights = [9, 8, 7, 6, 5, 4, 3, 2];
        var sum = 0;
        for (var i = 0; i < 8; i++) {
          sum += parseInt(digits[i], 10) * weights[i];
        }
        var check = sum % 11;
        if (check === 10) check = 0;
        return parseInt(digits[8], 10) === check;
      }
    },
    PL: {
      name: "Poland",
      localName: "Numer Identyfikacji Podatkowej",
      abbreviation: "NIP",
      format: "PL9999999999",
      pattern: /^PL\d{10}$/,
      validate: function (value) {
        var num = value.slice(2);
        if (!/^\d{10}$/.test(num)) return false;
        var weights = [6, 5, 7, 2, 3, 4, 5, 6, 7];
        var sum = 0;
        for (var i = 0; i < 9; i++) {
          sum += parseInt(num[i], 10) * weights[i];
        }
        var check = sum % 11;
        if (check === 10) check = 0;
        return parseInt(num[9], 10) === check;
      }
    },
    PT: {
      name: "Portugal",
      localName: "Número de Identificação Fiscal",
      abbreviation: "NIF",
      format: "PT999999999",
      pattern: /^PT\d{9}$/,
      validate: function (value) {
        var num = value.slice(2);
        if (!/^\d{9}$/.test(num)) return false;
        var weights = [9, 8, 7, 6, 5, 4, 3, 2];
        var sum = 0;
        for (var i = 0; i < 8; i++) {
          sum += parseInt(num[i], 10) * weights[i];
        }
        var check = sum % 11;
        if (check === 10 || check === 11) check = 0;
        return parseInt(num[8], 10) === check;
      }
    },
    RO: {
      name: "Romania",
      localName: "Cod de înregistrare pentru scopuri de TVA",
      abbreviation: "CIF",
      format: "RO9999999999999",
      pattern: /^RO\d{2,10}$/,
      validate: function (value) {
        var num = value.slice(2);
        if (!/^\d{2,10}$/.test(num)) return false;
        return true;
      }
    },
    SE: {
      name: "Sweden",
      localName: "Momsregistreringsnummer",
      abbreviation: "Moms",
      format: "SE999999999999",
      pattern: /^SE\d{12}$/,
      validate: function (value) {
        var num = value.slice(2);
        if (!/^\d{12}$/.test(num)) return false;
        var weights = [2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2];
        var sum = 0;
        for (var i = 0; i < 11; i++) {
          var digit = parseInt(num[i], 10);
          var prod = digit * weights[i];
          sum += prod > 9 ? prod - 9 : prod;
        }
        var check = (10 - (sum % 10)) % 10;
        return parseInt(num[11], 10) === check;
      }
    },
    SI: {
      name: "Slovenia",
      localName: "Identifikacijska številka za DDV",
      abbreviation: "DDV",
      format: "SI99999999",
      pattern: /^SI\d{8}$/,
      validate: function (value) {
        var num = value.slice(2);
        if (!/^\d{8}$/.test(num)) return false;
        var weights = [8, 7, 6, 5, 4, 3, 2];
        var sum = 0;
        for (var i = 0; i < 7; i++) {
          sum += parseInt(num[i], 10) * weights[i];
        }
        var check = 11 - (sum % 11);
        if (check === 10) check = 0;
        if (check === 11) check = 1;
        return parseInt(num[7], 10) === check;
      }
    },
    SK: {
      name: "Slovakia",
      localName: "IČ DPH",
      abbreviation: "DIČ",
      format: "SK9999999999",
      pattern: /^SK\d{10}$/,
      validate: function (value) {
        var num = value.slice(2);
        if (!/^\d{10}$/.test(num)) return false;
        var weights = [9, 8, 7, 6, 5, 4, 3, 2];
        var sum = 0;
        for (var i = 0; i < 8; i++) {
          sum += parseInt(num[i], 10) * weights[i];
        }
        var check = sum % 11;
        if (check === 10) check = 0;
        return parseInt(num[9], 10) === check;
      }
    }
  };

  // Non-EU European countries with VAT
  var NON_EU_VAT = {
    NO: {
      name: "Norway",
      localName: "Merverdiavgiftsregisteret",
      abbreviation: "MVA",
      format: "NO999999999MVA",
      pattern: /^NO\d{9}MVA$/,
      validate: function (value) {
        var num = value.slice(2, 11);
        if (!/^\d{9}$/.test(num)) return false;
        var weights = [3, 2, 7, 6, 5, 4, 3, 2];
        var sum = 0;
        for (var i = 0; i < 8; i++) {
          sum += parseInt(num[i], 10) * weights[i];
        }
        var check = 11 - (sum % 11);
        if (check === 11) check = 0;
        if (check === 10) return false;
        return parseInt(num[8], 10) === check;
      }
    },
    CH: {
      name: "Switzerland",
      localName: "Mehrwertsteuernummer / Numéro TVA / Numero IVA",
      abbreviation: "MWST/TVA/IVA",
      format: "CHE-999.999.999 MWST",
      pattern: /^CHE-\d{3}\.\d{3}\.\d{3}\s?(MWST|TVA|IVA)$/i,
      validate: function (value) {
        var match = /^CHE-(\d{3})\.(\d{3})\.(\d{3})\s?(MWST|TVA|IVA)$/i.exec(value);
        if (!match) return false;
        var num = match[1] + match[2] + match[3];
        var weights = [5, 4, 3, 2, 7, 6, 5, 4];
        var sum = 0;
        for (var i = 0; i < 8; i++) {
          sum += parseInt(num[i], 10) * weights[i];
        }
        var check = 11 - (sum % 11);
        if (check === 11) check = 0;
        if (check === 10) return false;
        return parseInt(num[8], 10) === check;
      }
    },
    GB: {
      name: "United Kingdom",
      localName: "VAT Registration Number",
      abbreviation: "VAT",
      format: "GB999999999 or GB999999999999 or GBGD999 or GBHA999",
      pattern: /^GB(\d{9}|\d{12}|GD\d{3}|HA\d{3})$/,
      validate: function (value) {
        var num = value.slice(2);
        // Standard 9-digit
        if (/^\d{9}$/.test(num)) {
          var weights = [8, 7, 6, 5, 4, 3, 2];
          var sum = 0;
          for (var i = 0; i < 7; i++) {
            sum += parseInt(num[i], 10) * weights[i];
          }
          var check = sum % 97;
          return parseInt(num.slice(7), 10) === check;
        }
        // 12-digit (branches)
        if (/^\d{12}$/.test(num)) {
          var weights12 = [8, 7, 6, 5, 4, 3, 2, 10, 9, 8, 7];
          var sum12 = 0;
          for (var i12 = 0; i12 < 11; i12++) {
            sum12 += parseInt(num[i12], 10) * weights12[i12];
          }
          var check12 = sum12 % 97;
          return parseInt(num.slice(10), 10) === check12;
        }
        // Government departments (GD) and Health Authorities (HA)
        if (/^(GD|HA)\d{3}$/.test(num)) {
          return true;
        }
        return false;
      }
    },
    XI: {
      name: "Northern Ireland (UK)",
      localName: "VAT Registration Number (NI)",
      abbreviation: "VAT",
      format: "XI999999999",
      pattern: /^XI\d{9}$/,
      validate: function (value) {
        var num = value.slice(2);
        if (!/^\d{9}$/.test(num)) return false;
        var weights = [8, 7, 6, 5, 4, 3, 2];
        var sum = 0;
        for (var i = 0; i < 7; i++) {
          sum += parseInt(num[i], 10) * weights[i];
        }
        var check = sum % 97;
        return parseInt(num.slice(7), 10) === check;
      }
    }
  };

  // Merge non-EU countries
  Object.assign(window.TB_VAT_RULES, NON_EU_VAT);
})();