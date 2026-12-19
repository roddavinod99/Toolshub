/* ==========================================================================
   DevstackIO Tools — QR Code Generator & Reader (rebuild)
   Generate QR codes from text, URLs, contacts, Wi-Fi, email, SMS, phone,
   location, events, social profiles and crypto addresses. Read QR codes from
   uploaded images. Bulk generation, eye shapes, frames, templates and EPS
   export. All processing is client-side; nothing leaves this tab.
   ========================================================================== */

(function () {
  "use strict";

  /* ---------------------------------------------------------------- preset encoders */

  function encodeVCard(opts) {
    var lines = ["BEGIN:VCARD", "VERSION:4.0"];
    if (opts.name) lines.push("FN:" + escVcf(opts.name));
    if (opts.org) lines.push("ORG:" + escVcf(opts.org));
    if (opts.tel) lines.push("TEL;type=voice:" + opts.tel);
    if (opts.email) lines.push("EMAIL:" + opts.email);
    if (opts.url) lines.push("URL:" + opts.url);
    if (opts.address) lines.push("ADR;type=work:;;;" + escVcf(opts.address));
    lines.push("END:VCARD");
    return lines.join("\n");
  }

  function escVcf(s) {
    return String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,");
  }

  function encodeWifi(opts) {
    var auth = opts.auth || "WPA";
    var hidden = opts.hidden === true ? ";H:true" : "";
    return "WIFI:T:" + auth + ";S:" + escWifi(opts.ssid) + ";P:" + escWifi(opts.password) + hidden + ";";
  }

  function escWifi(s) {
    return String(s).replace(/\\/g, "\\\\").replace(/:/g, "\\:").replace(/;/g, "\\;");
  }

  function encodeEmail(opts) {
    var parts = ["mailto:" + opts.to];
    var query = [];
    if (opts.subject) query.push("subject=" + encodeURIComponent(opts.subject));
    if (opts.body) query.push("body=" + encodeURIComponent(opts.body));
    if (query.length) parts.push("?" + query.join("&"));
    return parts.join("");
  }

  function encodeSms(opts) {
    var parts = ["sms:" + opts.to];
    if (opts.body) parts.push("?body=" + encodeURIComponent(opts.body));
    return parts.join("");
  }

  function encodePhone(opts) {
    return "tel:" + opts.to;
  }

  function encodeLocation(opts) {
    var lat = Number(opts.lat);
    var lon = Number(opts.lon);
    if (!isFinite(lat) || !isFinite(lon)) return "";
    var q = "geo:" + lat.toFixed(6) + "," + lon.toFixed(6);
    if (opts.query) q += "?q=" + encodeURIComponent(opts.query);
    return q;
  }

  function encodeEvent(opts) {
    var lines = ["BEGIN:VEVENT", "VERSION:2.0"];
    if (opts.title) lines.push("SUMMARY:" + escVcf(opts.title));
    if (opts.desc) lines.push("DESCRIPTION:" + escVcf(opts.desc));
    if (opts.start) lines.push("DTSTART:" + opts.start.replace(/-/g, ""));
    if (opts.end) lines.push("DTEND:" + opts.end.replace(/-/g, ""));
    if (opts.location) lines.push("LOCATION:" + escVcf(opts.location));
    lines.push("END:VEVENT");
    return lines.join("\n");
  }

  function encodeSocial(opts) {
    return opts.url || "";
  }

  function encodeCrypto(opts) {
    var coin = opts.coin || "bitcoin";
    var addr = opts.addr || "";
    var amount = opts.amount ? "?amount=" + encodeURIComponent(opts.amount) : "";
    var label = opts.label ? "&label=" + encodeURIComponent(opts.label) : "";
    var message = opts.message ? "&message=" + encodeURIComponent(opts.message) : "";
    return coin + ":" + addr + amount + label + message;
  }

  function presetFor(kind) {
    var map = {
      text:   { label: "Text / URL", placeholder: "https://example.com", value: "", multiline: true },
      vcard:  { label: "Contact (vCard)", placeholder: "", value: "", multiline: false },
      wifi:   { label: "Wi-Fi network", placeholder: "", value: "", multiline: false },
      email:  { label: "Email", placeholder: "", value: "", multiline: false },
      sms:    { label: "SMS", placeholder: "", value: "", multiline: false },
      phone:  { label: "Phone call", placeholder: "", value: "", multiline: false },
      location: { label: "Location / Map", placeholder: "", value: "", multiline: false },
      event:  { label: "Calendar event", placeholder: "", value: "", multiline: false },
      social: { label: "Social profile", placeholder: "", value: "", multiline: false },
      crypto: { label: "Crypto address", placeholder: "", value: "", multiline: false }
    };
    return map[kind] || map.text;
  }

  /* ---------------------------------------------------------------- utilities */

  function utf8Length(s) {
    var n = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c < 0x80) n += 1;
      else if (c < 0x800) n += 2;
      else if (c >= 0xd800 && c <= 0xdbff) { n += 4; i++; }
      else n += 3;
    }
    return n;
  }

  function escHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function debounce(fn, ms) {
    var t;
    return function () {
      var args = arguments;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(null, args); }, ms);
    };
  }

  function readFileAsDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = function () { reject(new Error("File could not be read.")); };
      r.readAsDataURL(file);
    });
  }

  function downloadBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function zipBlob(files) {
    /* Minimal ZIP writer: stores each file uncompressed with valid local
       file headers, central directory records and an EOCD record. All
       lengths and offsets are byte counts, and file bytes are copied as
       bytes, never through a text encoding. Good enough for bulk QR
       downloads (each PNG is well under 4 GiB). */
    function u16(value) { return [value & 0xff, (value >> 8) & 0xff]; }
    function u32(value) {
      return [value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff, (value >>> 24) & 0xff];
    }
    function concatBytes(parts) {
      var length = 0;
      var i;
      for (i = 0; i < parts.length; i++) length += parts[i].length;
      var out = new Uint8Array(length);
      var at = 0;
      for (i = 0; i < parts.length; i++) {
        out.set(parts[i], at);
        at += parts[i].length;
      }
      return out;
    }

    var localParts = [];
    var centralParts = [];
    var centralSize = 0;
    var localSize = 0;

    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      var data = f.data;
      var nameBytes = [];
      for (var j = 0; j < f.name.length; j++) nameBytes.push(f.name.charCodeAt(j) & 0xff);
      nameBytes = new Uint8Array(nameBytes);
      var nameLen = nameBytes.length;
      var crc = crc32(data);

      var header = new Uint8Array([].concat(
        [0x50, 0x4b, 0x03, 0x04], /* local file header signature */
        u16(20),                  /* version needed to extract (2.0) */
        u16(0),                   /* general purpose flags */
        u16(0),                   /* compression method: stored */
        u16(0), u16(0),           /* last mod time, date */
        u32(crc),
        u32(data.length),         /* compressed size */
        u32(data.length),         /* uncompressed size */
        u16(nameLen),
        u16(0)                    /* extra field length */
      ));
      localParts.push(header, nameBytes, data);

      var central = new Uint8Array([].concat(
        [0x50, 0x4b, 0x01, 0x02], /* central directory signature */
        u16(20),                  /* version made by (2.0) */
        u16(20),                  /* version needed to extract (2.0) */
        u16(0),                   /* general purpose flags */
        u16(0),                   /* compression method: stored */
        u16(0), u16(0),           /* last mod time, date */
        u32(crc),
        u32(data.length),         /* compressed size */
        u32(data.length),         /* uncompressed size */
        u16(nameLen),
        u16(0),                   /* extra field length */
        u16(0),                   /* file comment length */
        u16(0),                   /* disk number start */
        u16(0),                   /* internal file attributes */
        u32(0),                   /* external file attributes */
        u32(localSize)            /* offset of local header */
      ));
      centralParts.push(central, nameBytes);
      centralSize += central.length + nameLen;
      localSize += header.length + nameLen + data.length;
    }

    var centralOffset = localSize;
    var eocd = new Uint8Array([].concat(
      [0x50, 0x4b, 0x05, 0x06],  /* end of central directory signature */
      u16(0), u16(0),             /* number of this disk, disk with CD */
      u16(files.length), u16(files.length), /* entries on disk, total entries */
      u32(centralSize),
      u32(centralOffset),
      u16(0)                      /* comment length */
    ));
    centralParts.push(eocd);
    return concatBytes(localParts.concat(centralParts));
  }

  function crc32(data) {
    var crc = 0xFFFFFFFF;
    var table = crc32.table;
    if (!table) {
      table = crc32.table = new Uint32Array(256);
      for (var i = 0; i < 256; i++) {
        var c = i;
        for (var j = 0; j < 8; j++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        table[i] = c;
      }
    }
    for (var i = 0; i < data.length; i++) crc = table[(crc ^ data[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  /* ---------------------------------------------------------------- QR tables (ISO/IEC 18004) */

  var RS_BLOCKS = [
  [1,26,19],[1,26,16],[1,26,13],[1,26,9],
  [1,44,34],[1,44,28],[1,44,22],[1,44,16],
  [1,70,55],[1,70,44],[2,35,17],[2,35,13],
  [1,100,80],[2,50,32],[2,50,24],[4,25,9],
  [1,134,108],[2,67,43],[2,33,15,2,34,16],[2,33,11,2,34,12],
  [2,86,68],[4,43,27],[4,43,19],[4,43,15],
  [2,98,78],[4,49,31],[2,32,14,4,33,15],[4,39,13,1,40,14],
  [2,121,97],[2,60,38,2,61,39],[4,40,18,2,41,19],[4,40,14,2,41,15],
  [2,146,116],[3,58,36,2,59,37],[4,36,16,4,37,17],[4,36,12,4,37,13],
  [2,86,68,2,87,69],[4,69,43,1,70,44],[6,43,19,2,44,20],[6,43,15,2,44,16],
  [4,101,81],[1,80,50,4,81,51],[4,50,22,4,51,23],[3,36,12,8,37,13],
  [2,116,92,2,117,93],[6,58,36,2,59,37],[4,46,20,6,47,21],[7,42,14,4,43,15],
  [4,133,107],[8,59,37,1,60,38],[8,44,20,4,45,21],[12,33,11,4,34,12],
  [3,145,115,1,146,116],[4,64,40,5,65,41],[11,36,16,5,37,17],[11,36,12,5,37,13],
  [5,109,87,1,110,88],[5,65,41,5,66,42],[5,54,24,7,55,25],[11,36,12,7,37,13],
  [5,122,98,1,123,99],[7,73,45,3,74,46],[15,43,19,2,44,20],[3,45,15,13,46,16],
  [1,135,107,5,136,108],[10,74,46,1,75,47],[1,50,22,15,51,23],[2,42,14,17,43,15],
  [5,150,120,1,151,121],[9,69,43,4,70,44],[17,50,22,1,51,23],[2,42,14,19,43,15],
  [3,141,113,4,142,114],[3,70,44,11,71,45],[17,47,21,4,48,22],[9,39,13,16,40,14],
  [3,135,107,5,136,108],[3,67,41,13,68,42],[15,54,24,5,55,25],[15,43,15,10,44,16],
  [4,144,116,4,145,117],[17,68,42],[17,50,22,6,51,23],[19,46,16,6,47,17],
  [2,139,111,7,140,112],[17,74,46],[7,54,24,16,55,25],[34,37,13],
  [4,151,121,5,152,122],[4,75,47,14,76,48],[11,54,24,14,55,25],[16,45,15,14,46,16],
  [6,147,117,4,148,118],[6,73,45,14,74,46],[11,54,24,16,55,25],[30,46,16,2,47,17],
  [8,132,106,4,133,107],[8,75,47,13,76,48],[7,54,24,22,55,25],[22,45,15,13,46,16],
  [10,142,114,2,143,115],[19,74,46,4,75,47],[28,50,22,6,51,23],[33,46,16,4,47,17],
  [8,152,122,4,153,123],[22,73,45,3,74,46],[8,53,23,26,54,24],[12,45,15,28,46,16],
  [3,147,117,10,148,118],[3,73,45,23,74,46],[4,54,24,31,55,25],[11,45,15,31,46,16],
  [7,146,116,7,147,117],[21,73,45,7,74,46],[1,53,23,37,54,24],[19,45,15,26,46,16],
  [5,145,115,10,146,116],[19,75,47,10,76,48],[15,54,24,25,55,25],[23,45,15,25,46,16],
  [13,145,115,3,146,116],[2,74,46,29,75,47],[42,54,24,1,55,25],[23,45,15,28,46,16],
  [17,145,115],[10,74,46,23,75,47],[10,54,24,35,55,25],[19,45,15,35,46,16],
  [17,145,115,1,146,116],[14,74,46,21,75,47],[29,54,24,19,55,25],[11,45,15,46,46,16],
  [13,145,115,6,146,116],[14,74,46,23,75,47],[44,54,24,7,55,25],[59,46,16,1,47,17],
  [12,151,121,7,152,122],[12,75,47,26,76,48],[39,54,24,14,55,25],[22,45,15,41,46,16],
  [6,151,121,14,152,122],[6,75,47,34,76,48],[46,54,24,10,55,25],[2,45,15,64,46,16],
  [17,152,122,4,153,123],[29,74,46,14,75,47],[49,54,24,10,55,25],[24,45,15,46,46,16],
  [4,152,122,18,153,123],[13,74,46,32,75,47],[48,54,24,14,55,25],[42,45,15,32,46,16],
  [20,147,117,4,148,118],[40,75,47,7,76,48],[43,54,24,22,55,25],[10,45,15,67,46,16],
  [19,148,118,6,149,119],[18,75,47,31,76,48],[34,54,24,34,55,25],[20,45,15,61,46,16]
  ];

  var ALIGN_POSITIONS = [
  [],
  [6,18],
  [6,22],
  [6,26],
  [6,30],
  [6,34],
  [6,22,38],
  [6,24,42],
  [6,26,46],
  [6,28,50],
  [6,30,54],
  [6,32,58],
  [6,34,62],
  [6,26,46,66],
  [6,26,48,70],
  [6,26,50,74],
  [6,30,54,78],
  [6,30,56,82],
  [6,30,58,86],
  [6,34,62,90],
  [6,28,50,72,94],
  [6,26,50,74,98],
  [6,30,54,78,102],
  [6,28,54,80,106],
  [6,32,58,84,110],
  [6,30,58,86,114],
  [6,34,62,90,118],
  [6,26,50,74,98,122],
  [6,30,54,78,102,126],
  [6,26,52,78,104,130],
  [6,30,56,82,108,134],
  [6,34,60,86,112,138],
  [6,30,58,86,114,142],
  [6,34,62,90,118,146],
  [6,30,54,78,102,126,150],
  [6,24,50,76,102,128,154],
  [6,28,54,80,106,132,158],
  [6,32,58,84,110,136,162],
  [6,26,54,82,110,138,166],
  [6,30,58,86,114,142,170]
  ];

  var EC_ORDER = ["L", "M", "Q", "H"];
  var EC_RECOVERY = { L: "7%", M: "15%", Q: "25%", H: "30%" };
  var ALNUM = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";

  var GF_EXP = new Array(512);
  var GF_LOG = new Array(256);
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (var j = 255; j < 512; j++) GF_EXP[j] = GF_EXP[j - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function gfDiv(a, b) {
    if (b === 0) throw new Error("division by zero in GF(256)");
    if (a === 0) return 0;
    return GF_EXP[GF_LOG[a] + 255 - GF_LOG[b]];
  }

  function gfInv(a) {
    if (a === 0) throw new Error("zero has no inverse in GF(256)");
    return GF_EXP[255 - GF_LOG[a]];
  }

  function gfPow(a, n) {
    if (a === 0) return n === 0 ? 1 : 0;
    n = ((n % 255) + 255) % 255;
    return GF_EXP[(GF_LOG[a] * n) % 255];
  }

  function polyMul(p, q) {
    var out = new Array(p.length + q.length - 1);
    var i, j;
    for (i = 0; i < out.length; i++) out[i] = 0;
    for (i = 0; i < p.length; i++) {
      for (j = 0; j < q.length; j++) {
        out[i + j] ^= gfMul(p[i], q[j]);
      }
    }
    return out;
  }

  function polyAdd(p, q) {
    var n = Math.max(p.length, q.length);
    var out = new Array(n);
    var i;
    for (i = 0; i < n; i++) out[i] = 0;
    for (i = 0; i < p.length; i++) out[i + n - p.length] = p[i];
    for (i = 0; i < q.length; i++) out[i + n - q.length] ^= q[i];
    return out;
  }

  function polyScale(p, x) {
    var out = [];
    for (var i = 0; i < p.length; i++) out.push(gfMul(p[i], x));
    return out;
  }

  function polyEval(p, x) {
    var y = p[0];
    for (var i = 1; i < p.length; i++) y = gfMul(y, x) ^ p[i];
    return y;
  }

  function polyTrim(p) {
    var i = 0;
    while (i < p.length - 1 && p[i] === 0) i++;
    return p.slice(i);
  }

  function syndromes(msg, nsym) {
    var out = [0];
    for (var i = 0; i < nsym; i++) {
      out.push(polyEval(msg, GF_EXP[i]));
    }
    return out;
  }

  function findErrorLocator(synd, nsym) {
    var errLoc = [1];
    var oldLoc = [1];
    var shift = synd.length - nsym;
    for (var i = 0; i < nsym; i++) {
      var k = i + shift;
      var delta = synd[k];
      for (var j = 1; j < errLoc.length; j++) {
        delta ^= gfMul(errLoc[errLoc.length - 1 - j], synd[k - j]);
      }
      oldLoc = oldLoc.concat([0]);
      if (delta !== 0) {
        if (oldLoc.length > errLoc.length) {
          var newLoc = polyScale(oldLoc, delta);
          oldLoc = polyScale(errLoc, gfInv(delta));
          errLoc = newLoc;
        }
        errLoc = polyAdd(errLoc, polyScale(oldLoc, delta));
      }
    }
    errLoc = polyTrim(errLoc);
    if ((errLoc.length - 1) * 2 > nsym) throw new Error("too many errors to correct");
    return errLoc;
  }

  function findErrorPositions(errLoc, nmsg) {
    var errs = errLoc.length - 1;
    var rev = errLoc.slice(0).reverse();
    var pos = [];
    for (var i = 0; i < nmsg; i++) {
      if (polyEval(rev, GF_EXP[i]) === 0) pos.push(nmsg - 1 - i);
    }
    if (pos.length !== errs) throw new Error("error locator does not match the syndromes");
    return pos;
  }

  function errataLocator(positions) {
    var loc = [1];
    for (var i = 0; i < positions.length; i++) {
      loc = polyMul(loc, polyAdd([1], [GF_EXP[positions[i]], 0]));
    }
    return loc;
  }

  function errorEvaluator(synd, errLoc, nsym) {
    var rem = polyMul(synd, errLoc);
    return rem.slice(Math.max(0, rem.length - (nsym + 1)));
  }

  function correctErrors(msg, synd, positions) {
    var coefPos = [];
    var i;
    for (i = 0; i < positions.length; i++) coefPos.push(msg.length - 1 - positions[i]);
    var errLoc = errataLocator(coefPos);
    var errEval = errorEvaluator(synd.slice(0).reverse(), errLoc, errLoc.length - 1);
    errEval = errEval.slice(0).reverse();

    var xs = [];
    for (i = 0; i < coefPos.length; i++) xs.push(gfPow(2, coefPos[i]));

    var magnitudes = new Array(msg.length);
    for (i = 0; i < msg.length; i++) magnitudes[i] = 0;

    for (i = 0; i < xs.length; i++) {
      var xi = xs[i];
      var xiInv = gfInv(xi);
      var prime = 1;
      for (var j = 0; j < xs.length; j++) {
        if (j !== i) prime = gfMul(prime, 1 ^ gfMul(xiInv, xs[j]));
      }
      var y = polyEval(errEval.slice(0).reverse(), xiInv);
      y = gfMul(gfPow(xi, 1), y);
      magnitudes[positions[i]] = gfDiv(y, prime);
    }

    var out = msg.slice(0);
    for (i = 0; i < out.length; i++) out[i] ^= magnitudes[i];
    return out;
  }

  function rsDecodeBlock(block, ecLen) {
    var synd = syndromes(block, ecLen);
    var i;
    var clean = true;
    for (i = 1; i < synd.length; i++) {
      if (synd[i] !== 0) clean = false;
    }
    if (clean) return { block: block.slice(0), errors: 0 };
    var loc = findErrorLocator(synd, ecLen);
    var pos = findErrorPositions(loc, block.length);
    var fixed = correctErrors(block, synd, pos);
    var check = syndromes(fixed, ecLen);
    for (i = 1; i < check.length; i++) {
      if (check[i] !== 0) throw new Error("the block could not be corrected");
    }
    return { block: fixed, errors: pos.length };
  }

  function buildQr(text, level) {
    var qr = qrcode(0, level);
    qr.addData(text);
    qr.make();
    return qr;
  }

  function rsGroups(version, li) {
    var flat = RS_BLOCKS[(version - 1) * 4 + li];
    var groups = [];
    for (var i = 0; i < flat.length; i += 3) {
      groups.push({ count: flat[i], total: flat[i + 1], data: flat[i + 2] });
    }
    return groups;
  }

  function dataCodewords(version, li) {
    var groups = rsGroups(version, li);
    var n = 0;
    for (var i = 0; i < groups.length; i++) n += groups[i].count * groups[i].data;
    return n;
  }

  function byteCapacity(version, li) {
    return dataCodewords(version, li) - (version < 10 ? 2 : 3);
  }

  /* ---------------------------------------------------------------- paint canvas */

  function paintCanvas(canvas, qr, size, quiet, fg, bg, logo, frame, frameText) {
    var n = qr.getModuleCount();
    var total = n + quiet * 2;
    var px = total * size;
    canvas.width = px;
    canvas.height = px;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, px, px);
    ctx.fillStyle = fg;
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (qr.isDark(r, c)) ctx.fillRect((c + quiet) * size, (r + quiet) * size, size, size);
      }
    }
    if (logo && logo.img) {
      var area = n * size;
      var side = (area * logo.pct) / 100;
      var x = quiet * size + (area - side) / 2;
      var y = x;
      if (logo.plate) {
        var pad = Math.max(1, side * 0.12);
        roundedRect(ctx, x - pad, y - pad, side + pad * 2, side + pad * 2, side * 0.15, bg);
      }
      var ratio = Math.min(side / logo.img.width, side / logo.img.height);
      var w = logo.img.width * ratio;
      var h = logo.img.height * ratio;
      ctx.drawImage(logo.img, x + (side - w) / 2, y + (side - h) / 2, w, h);
    }
    if (frame && frame !== "none") {
      paintFrame(canvas, qr, size, quiet, frame, frameText || "SCAN ME");
    }
    return px;
  }

  function paintFrame(canvas, qr, size, quiet, frame, text) {
    var n = qr.getModuleCount();
    var total = n + quiet * 2;
    var px = total * size;
    var ctx = canvas.getContext("2d");
    ctx.strokeStyle = "#111111";
    ctx.lineWidth = Math.max(2, Math.round(size * 0.15));
    var pad = size * 2;
    var x = quiet * size - pad;
    var y = quiet * size - pad;
    var w = total * size + pad * 2;
    var h = total * size + pad * 2;
    var r = size * 1.5;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.stroke();
    if (text) {
      ctx.fillStyle = "#111111";
      ctx.font = (size * 1.4) + "px " + getComputedStyle(document.documentElement).fontFamily;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, px / 2, quiet * size - pad / 2);
    }
  }

  function roundedRect(ctx, x, y, w, h, r, fill) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function svgAttr(s) {
    return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  }

  function round3(n) {
    return Math.round(n * 1000) / 1000;
  }

  function buildSvg(qr, size, quiet, fg, bg, logo, frame, frameText) {
    var n = qr.getModuleCount();
    var total = n + quiet * 2;
    var d = "";
    for (var r = 0; r < n; r++) {
      var c = 0;
      while (c < n) {
        if (qr.isDark(r, c)) {
          var start = c;
          while (c < n && qr.isDark(r, c)) c++;
          d += "M" + (start + quiet) + " " + (r + quiet) + "h" + (c - start) + "v1h-" + (c - start) + "z";
        } else {
          c++;
        }
      }
    }
    var overlay = "";
    if (logo && logo.href) {
      var side = (n * logo.pct) / 100;
      var pad = logo.plate ? Math.max(0.6, side * 0.12) : 0;
      var plate = side + pad * 2;
      var x = quiet + (n - side) / 2;
      var y = x;
      if (logo.plate) {
        overlay += '<rect x="' + round3(x - pad) + '" y="' + round3(y - pad) +
          '" width="' + round3(plate) + '" height="' + round3(plate) +
          '" rx="' + round3(side * 0.15) + '" fill="' + svgAttr(bg) + '"/>';
      }
      overlay += '<image x="' + round3(x) + '" y="' + round3(y) +
        '" width="' + round3(side) + '" height="' + round3(side) +
        '" href="' + svgAttr(logo.href) + '" preserveAspectRatio="xMidYMid meet"/>';
    }
    var frameMarkup = "";
    if (frame && frame !== "none") {
      var pad = 2;
      var x = quiet - pad;
      var y = quiet - pad;
      var w = total + pad * 2;
      var h = total + pad * 2;
      var r = 1.5;
      frameMarkup += '<path fill="none" stroke="' + svgAttr(fg) +
        '" stroke-width="' + round3(size * 0.15 / size) + '"' +
        ' d="M' + round3(x + r) + ' ' + round3(y) +
        'h' + round3(w - 2 * r) +
        'a' + round3(r) + ' ' + round3(r) + ' 0 0 1 ' + round3(r) + ' ' + round3(r) +
        'v' + round3(h - 2 * r) +
        'a' + round3(r) + ' ' + round3(r) + ' 0 0 1 ' + round3(-r) + ' ' + round3(r) +
        'h' + round3(-(w - 2 * r)) +
        'a' + round3(r) + ' ' + round3(r) + ' 0 0 1 ' + round3(-r) + ' ' + round3(-r) +
        'v' + round3(-(h - 2 * r)) +
        'a' + round3(r) + ' ' + round3(r) + ' 0 0 1 ' + round3(r) + ' ' + round3(-r) +
        'z"/>';
      if (frameText) {
        frameMarkup += '<text x="' + round3(total / 2) + '" y="' + round3(quiet - pad / 2) +
          '" text-anchor="middle" dominant-baseline="middle" fill="' + svgAttr(fg) +
          '" font-size="' + round3(size * 1.4 / size) + '" font-family="' + svgAttr(getFontFamily()) + '">' +
          svgAttr(frameText) + '</text>';
      }
    }
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + total * size +
      '" height="' + total * size + '" viewBox="0 0 ' + total + " " + total +
      '" shape-rendering="crispEdges" role="img" aria-label="QR code">' +
      '<rect width="' + total + '" height="' + total + '" fill="' + bg + '"/>' +
      '<path fill="' + fg + '" d="' + d + '"/>' + overlay + frameMarkup + '</svg>'
    );
  }

  function getFontFamily() {
    return getComputedStyle(document.documentElement).fontFamily;
  }

  function buildEps(qr, size, quiet, fg, bg, frame, frameText) {
    /* Encapsulated PostScript — vector, print-ready, no external library. */
    var n = qr.getModuleCount();
    var total = n + quiet * 2;
    var px = total * size;
    var fgNum = hexToRgb(fg);
    var bgNum = hexToRgb(bg);
    var lines = [];
    lines.push("%!PS-Adobe-3.0 EPSF-3.0");
    lines.push("%%BoundingBox: 0 0 " + px + " " + px);
    lines.push("%%EndComments");
    lines.push("/DeviceRGB setcolorspace");
    lines.push(bgNum[0] + " " + bgNum[1] + " " + bgNum[2] + " setrgbcolor");
    lines.push("0 0 " + px + " " + px + " rectfill");
    lines.push(fgNum[0] + " " + fgNum[1] + " " + fgNum[2] + " setrgbcolor");
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (qr.isDark(r, c)) {
          var x = (c + quiet) * size;
          var y = px - (r + quiet) * size - size;
          lines.push(x + " " + y + " " + size + " " + size + " rectfill");
        }
      }
    }
    if (frame && frame !== "none") {
      var fw = size * 0.15;
      var pad = 2 * size;
      var fx = quiet * size - pad;
      var fy = px - (quiet * size - pad) - total * size;
      lines.push(fw + " setlinewidth");
      lines.push(round3(fx + fw * 1.5) + " " + round3(fy) + " moveto");
      lines.push(round3(fx + total * size + pad * 2 - fw * 1.5) + " " + round3(fy) + " lineto");
      lines.push(round3(fx + total * size + pad * 2) + " " + round3(fy + fw * 1.5) + " " +
        round3(fx + total * size + pad * 2) + " " + round3(fy + total * size + pad * 2 - fw * 1.5) +
        " " + round3(fx + total * size + pad * 2 - fw * 1.5) + " " + round3(fy + total * size + pad * 2) +
        " curveto");
      lines.push(round3(fx + fw * 1.5) + " " + round3(fy + total * size + pad * 2) + " lineto");
      lines.push(round3(fx) + " " + round3(fy + total * size + pad * 2 - fw * 1.5) + " " +
        round3(fx) + " " + round3(fy + fw * 1.5) + " " +
        round3(fx + fw * 1.5) + " " + round3(fy) + " curveto");
      lines.push("closepath stroke");
      if (frameText) {
        lines.push("/Helvetica findfont " + round3(size * 1.4) + " scalefont setfont");
        lines.push(round3(fx + total * size / 2) + " " + round3(fy + total * size + pad * 2 - fw * 0.4) +
          " moveto (" + escEps(frameText) + ") show");
      }
    }
    lines.push("showpage");
    lines.push("%%EOF");
    return lines.join("\n");
  }

  function escEps(s) {
    return String(s).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  }

  function hexToRgb(hex) {
    var m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    if (!m) return [0, 0, 0];
    return [parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255];
  }

  /* ------------------------------------------------------- the reader: bits */

  function luminance(r, g, b) {
    return 0.299 * r + 0.587 * g + 0.114 * b;
  }

  function otsu(hist, total) {
    var sum = 0;
    var i;
    for (i = 0; i < 256; i++) sum += i * hist[i];
    var sumB = 0;
    var wB = 0;
    var best = 0;
    var thr = 127;
    for (i = 0; i < 256; i++) {
      wB += hist[i];
      if (wB === 0) continue;
      var wF = total - wB;
      if (wF === 0) break;
      sumB += i * hist[i];
      var mB = sumB / wB;
      var mF = (sum - sumB) / wF;
      var between = wB * wF * (mB - mF) * (mB - mF);
      if (between > best) {
        best = between;
        thr = i;
      }
    }
    return thr;
  }

  function binarise(img) {
    var w = img.width;
    var h = img.height;
    var data = img.data;

    var br = 0, bg = 0, bb = 0, n = 0;
    var corners = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]];
    for (var p = 0; p < corners.length; p++) {
      for (var dy = -3; dy <= 3; dy++) {
        for (var dx = -3; dx <= 3; dx++) {
          var x = corners[p][0] + dx;
          var y = corners[p][1] + dy;
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          var o = (y * w + x) * 4;
          br += data[o];
          bg += data[o + 1];
          bb += data[o + 2];
          n++;
        }
      }
    }
    if (!n) n = 1;
    br /= n; bg /= n; bb /= n;

    var distHist = new Int32Array(256);
    var lumaHist = new Int32Array(256);
    var dist = new Float32Array(w * h);
    var luma = new Float32Array(w * h);
    for (i = 0; i < w * h; i++) {
      var o2 = i * 4;
      var dr = data[o2] - br;
      var dg = data[o2 + 1] - bg;
      var db = data[o2 + 2] - bb;
      var d = Math.sqrt(dr * dr + dg * dg + db * db);
      dist[i] = d;
      distHist[Math.min(255, Math.round(d))]++;
      var l = luminance(data[o2], data[o2 + 1], data[o2 + 2]);
      luma[i] = l;
      lumaHist[Math.min(255, Math.round(l))]++;
    }

    var dThr = otsu(distHist, w * h);
    var lThr = otsu(lumaHist, w * h);
    var total = w * h;

    var byDistance = new Uint8Array(total);
    var byLuma = new Uint8Array(total);
    for (i = 0; i < total; i++) {
      byDistance[i] = dist[i] > dThr ? 1 : 0;
      byLuma[i] = luma[i] > lThr ? 1 : 0;
    }
    return { w: w, h: h, byDistance: byDistance, byLuma: byLuma };
  }

  function invertArray(src) {
    var out = new Uint8Array(src.length);
    for (var i = 0; i < src.length; i++) out[i] = src[i] ? 0 : 1;
    return out;
  }

  function darkAt(bin, x, y) {
    return bin.dark[y * bin.w + x] === 1;
  }

  function matchPattern(counts) {
    var total = 0;
    var i;
    for (i = 0; i < 5; i++) {
      if (!counts[i]) return false;
      total += counts[i];
    }
    if (total < 7) return false;
    var m = total / 7;
    var varTol = m / 2;
    return (
      Math.abs(m - counts[0]) < varTol &&
      Math.abs(m - counts[1]) < varTol &&
      Math.abs(3 * m - counts[2]) < 3 * varTol &&
      Math.abs(m - counts[3]) < varTol &&
      Math.abs(m - counts[4]) < varTol
    );
  }

  function rowRuns(bin, y) {
    var runs = [];
    var x = 0;
    var w = bin.w;
    while (x < w) {
      var v = darkAt(bin, x, y);
      var start = x;
      while (x < w && darkAt(bin, x, y) === v) x++;
      runs.push({ dark: v, start: start, len: x - start });
    }
    return runs;
  }

  function crossCheckVertical(bin, x, y, maxCount, originalTotal) {
    var h = bin.h;
    var counts = [0, 0, 0, 0, 0];
    var i = y;
    var upStart = y;
    while (i >= 0 && darkAt(bin, x, i)) { counts[2]++; i--; }
    upStart = i + 1;
    if (i < 0) return null;
    while (i >= 0 && !darkAt(bin, x, i) && counts[1] <= maxCount) { counts[1]++; i--; }
    if (i < 0 || counts[1] > maxCount) return null;
    while (i >= 0 && darkAt(bin, x, i) && counts[0] <= maxCount) { counts[0]++; i--; }
    if (counts[0] > maxCount) return null;

    i = y + 1;
    while (i < h && darkAt(bin, x, i)) { counts[2]++; i++; }
    var downEnd = i - 1;
    if (i === h) return null;
    while (i < h && !darkAt(bin, x, i) && counts[3] < maxCount) { counts[3]++; i++; }
    if (i === h || counts[3] >= maxCount) return null;
    while (i < h && darkAt(bin, x, i) && counts[4] < maxCount) { counts[4]++; i++; }
    if (counts[4] >= maxCount) return null;

    var total = counts[0] + counts[1] + counts[2] + counts[3] + counts[4];
    if (5 * Math.abs(total - originalTotal) >= 2 * originalTotal) return null;
    if (!matchPattern(counts)) return null;
    return { y: (upStart + downEnd) / 2, m: total / 7, counts: counts };
  }

  function findFinders(bin) {
    var hits = [];
    var y, i;
    for (y = 0; y < bin.h; y++) {
      var runs = rowRuns(bin, y);
      for (i = 0; i + 4 < runs.length; i++) {
        if (!runs[i].dark) continue;
        var counts = [runs[i].len, runs[i + 1].len, runs[i + 2].len, runs[i + 3].len, runs[i + 4].len];
        if (!matchPattern(counts)) continue;
        var total = counts[0] + counts[1] + counts[2] + counts[3] + counts[4];
        var cx = runs[i + 2].start + runs[i + 2].len / 2;
        var maxCount = counts[2] * 2;
        var cross = crossCheckVertical(bin, Math.round(cx), y, maxCount, total);
        if (!cross) continue;
        hits.push({ x: cx, y: cross.y, m: cross.m });
      }
    }
    var merged = [];
    for (i = 0; i < hits.length; i++) {
      var h = hits[i];
      var found = false;
      for (var j = 0; j < merged.length; j++) {
        var g = merged[j];
        if (
          Math.abs(g.x - h.x) < Math.max(g.m, h.m) * 1.5 &&
          Math.abs(g.y - h.y) < Math.max(g.m, h.m) * 1.5 &&
          Math.abs(g.m - h.m) < Math.max(g.m, h.m) * 0.5
        ) {
          g.x = (g.x + h.x) / 2;
          g.y = (g.y + h.y) / 2;
          g.m = (g.m + h.m) / 2;
          found = true;
          break;
        }
      }
      if (!found) merged.push({ x: h.x, y: h.y, m: h.m });
    }
    return merged;
  }

  function dist(a, b) {
    var dx = a.x - b.x;
    var dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function pickThree(finders) {
    var best = null;
    var n = finders.length;
    for (var i = 0; i < n; i++) {
      for (var j = i + 1; j < n; j++) {
        for (var k = j + 1; k < n; k++) {
          var trio = [finders[i], finders[j], finders[k]];
          trio.sort(function (a, b) { return a.x + a.y - (b.x + b.y); });
          var tl = trio[0];
          var rest = [trio[1], trio[2]];
          rest.sort(function (a, b) { return b.x - a.x; });
          var tr = rest[0];
          var bl = rest[1];
          var d1 = dist(tl, tr);
          var d2 = dist(tl, bl);
          if (d1 < 1 || d2 < 1) continue;
          var ratio = d1 / d2;
          if (ratio < 0.7 || ratio > 1.43) continue;
          var v1 = tl.x - tr.x;
          var v2 = tl.y - tr.y;
          var w1 = bl.x - tl.x;
          var w2 = bl.y - tl.y;
          var cos = (v1 * w1 + v2 * w2) / (d1 * d2);
          if (cos > 0.95 || cos < -0.4) continue;
          var m = (tl.m + tr.m + bl.m) / 3;
          var err = Math.abs(ratio - 1) + Math.abs(cos);
          if (!best || err < best.err) best = { tl: tl, tr: tr, bl: bl, m: m, err: err };
        }
      }
    }
    return best;
  }

  function applyHomography(h, u, v) {
    var w = h[6] * u + h[7] * v + 1;
    return [(h[0] * u + h[1] * v + h[2]) / w, (h[3] * u + h[4] * v + h[5]) / w];
  }

  function extractGrid(bin, n, h) {
    var mods = [];
    for (var r = 0; r < n; r++) {
      mods.push(new Array(n));
      for (var c = 0; c < n; c++) {
        var p = applyHomography(h, c + 0.5, r + 0.5);
        var x = Math.round(p[0]);
        var y = Math.round(p[1]);
        var votes = 0;
        var total = 0;
        for (var dy = -1; dy <= 1; dy++) {
          for (var dx = -1; dx <= 1; dx++) {
            var xx = x + dx;
            var yy = y + dy;
            if (xx < 0 || yy < 0 || xx >= bin.w || yy >= bin.h) continue;
            total++;
            if (darkAt(bin, xx, yy)) votes++;
          }
        }
        mods[r][c] = total ? votes * 2 > total : false;
      }
    }
    return mods;
  }

  function functionMap(n, version) {
    var f = [];
    var r, c;
    for (r = 0; r < n; r++) {
      f.push(new Array(n));
      for (c = 0; c < n; c++) f[r][c] = false;
    }
    function fill(r0, r1, c0, c1) {
      for (var rr = Math.max(0, r0); rr <= Math.min(n - 1, r1); rr++) {
        for (var cc = Math.max(0, c0); cc <= Math.min(n - 1, c1); cc++) f[rr][cc] = true;
      }
    }
    fill(0, 7, 0, 7);
    fill(0, 7, n - 8, n - 1);
    fill(n - 8, n - 1, 0, 7);
    fill(6, 6, 0, n - 1);
    fill(0, n - 1, 6, 6);
    if (version >= 2) {
      var pos = ALIGN_POSITIONS[version - 1];
      for (r = 0; r < pos.length; r++) {
        for (c = 0; c < pos.length; c++) {
          if (r === 0 && c === 0) continue;
          if (r === 0 && c === pos.length - 1) continue;
          if (r === pos.length - 1 && c === 0) continue;
          fill(pos[r] - 2, pos[r] + 2, pos[c] - 2, pos[c] + 2);
        }
      }
    }
    fill(8, 8, 0, 8);
    fill(0, 8, 8, 8);
    fill(8, 8, n - 8, n - 1);
    fill(n - 8, n - 1, 8, 8);
    if (version >= 7) {
      fill(0, 5, n - 11, n - 9);
      fill(n - 11, n - 9, 0, 5);
    }
    return f;
  }

  function readFormat(mods, n) {
    var order1 = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
    var order2 = [];
    for (var i = n - 1; i >= n - 7; i--) order2.push([i, 8]);
    order2.push([8, 8]);
    order2.push([7, 8]);
    for (i = 5; i >= 0; i--) order2.push([i, 8]);
    var v1 = 0, v2 = 0;
    for (i = 0; i < 15; i++) {
      v1 = (v1 << 1) | (mods[order1[i][0]][order1[i][1]] ? 1 : 0);
      v2 = (v2 << 1) | (mods[order2[i][0]][order2[i][1]] ? 1 : 0);
    }
    return [v1, v2];
  }

  function formatTable() {
    if (formatTable.cache) return formatTable.cache;
    var out = [];
    var levels = ["M", "L", "H", "Q"];
    for (var d = 0; d < 32; d++) {
      var rem = d << 10;
      for (var i = 14; i >= 10; i--) {
        if (rem & (1 << i)) rem ^= 0x537 << (i - 10);
      }
      var value = ((d << 10) | rem) ^ 0x5412;
      out.push({ value: value, data: d, level: levels[d >> 3], mask: d & 7 });
    }
    formatTable.cache = out;
    return out;
  }

  function bitCount(a, b) {
    var x = a ^ b;
    var n = 0;
    while (x) { n += x & 1; x >>>= 1; }
    return n;
  }

  function decodeFormat(v1, v2) {
    var table = formatTable();
    var best = null;
    for (var i = 0; i < table.length; i++) {
      var d1 = bitCount(v1, table[i].value);
      var d2 = bitCount(v2, table[i].value);
      var d = Math.min(d1, d2);
      if (!best || d < best.distance) best = { distance: d, level: table[i].level, mask: table[i].mask, value: table[i].value };
    }
    if (!best || best.distance > 3) return null;
    return best;
  }

  function maskAt(mask, r, c) {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    }
  }

  function readCodewords(mods, n, func, mask) {
    var bits = [];
    for (var right = n - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < n; vert++) {
        for (var j = 0; j < 2; j++) {
          var c = right - j;
          var up = ((right + 1) & 2) === 0;
          var r = up ? n - 1 - vert : vert;
          if (func[r][c]) continue;
          var bit = mods[r][c] ? 1 : 0;
          if (maskAt(mask, r, c)) bit ^= 1;
          bits.push(bit);
        }
      }
    }
    var words = [];
    for (var i = 0; i + 8 <= bits.length; i += 8) {
      var v = 0;
      for (var j2 = 0; j2 < 8; j2++) v = (v << 1) | bits[i + j2];
      words.push(v);
    }
    return words;
  }

  function deinterleave(words, version, li) {
    var groups = rsGroups(version, li);
    var blocks = [];
    var i, j;
    for (i = 0; i < groups.length; i++) {
      for (j = 0; j < groups[i].count; j++) {
        blocks.push({ total: groups[i].total, data: groups[i].data, bytes: [] });
      }
    }
    var index = 0;
    var maxData = 0;
    for (i = 0; i < blocks.length; i++) maxData = Math.max(maxData, blocks[i].data);
    for (i = 0; i < maxData; i++) {
      for (j = 0; j < blocks.length; j++) {
        if (i < blocks[j].data) { blocks[j].bytes.push(words[index]); index++; }
      }
    }
    var maxEc = 0;
    for (i = 0; i < blocks.length; i++) maxEc = Math.max(maxEc, blocks[i].total - blocks[i].data);
    for (i = 0; i < maxEc; i++) {
      for (j = 0; j < blocks.length; j++) {
        if (i < blocks[j].total - blocks[j].data) { blocks[j].bytes.push(words[index]); index++; }
      }
    }
    return blocks;
  }

  function parseSegments(data, version) {
    var bitPos = 0;
    var out = "";
    var notes = [];
    var bytes = [];

    function readBits(count) {
      var v = 0;
      for (var i = 0; i < count; i++) {
        var byte = data[bitPos >> 3];
        if (byte === undefined) return v;
        v = (v << 1) | ((byte >> (7 - (bitPos & 7))) & 1);
        bitPos++;
      }
      return v;
    }

    function countBits(mode) {
      var v = version;
      if (mode === 1) return v <= 9 ? 10 : v <= 26 ? 12 : 14;
      if (mode === 2) return v <= 9 ? 9 : v <= 26 ? 11 : 13;
      if (mode === 4) return v <= 9 ? 8 : 16;
      if (mode === 8) return v <= 9 ? 8 : v <= 26 ? 10 : 12;
      return 0;
    }

    var guard = 0;
    while (bitPos + 4 <= data.length * 8 && guard < 64) {
      guard++;
      var mode = readBits(4);
      if (mode === 0) break;
      if (mode === 3) { readBits(16); continue; }
      if (mode === 5) { readBits(4); continue; }
      if (mode === 9) { readBits(8); continue; }
      if (mode === 7) {
        var first = readBits(8);
        if (first & 0x80) readBits(16);
        else if (first & 0x40) readBits(8);
        continue;
      }
      var count = readBits(countBits(mode));
      if (mode === 1) {
        var i = 0;
        while (i + 3 <= count) { out += pad3(readBits(10)); i += 3; }
        if (count - i === 2) out += pad2(readBits(7));
        else if (count - i === 1) out += String(readBits(4));
      } else if (mode === 2) {
        var i2 = 0;
        while (i2 + 2 <= count) {
          var v = readBits(11);
          out += ALNUM.charAt(Math.floor(v / 45)) + ALNUM.charAt(v % 45);
          i2 += 2;
        }
        if (count - i2 === 1) out += ALNUM.charAt(readBits(6));
      } else if (mode === 4) {
        for (var b = 0; b < count; b++) bytes.push(readBits(8));
      } else if (mode === 8) {
        var k = 0;
        while (k + 2 <= count) {
          var pair = readBits(13);
          var hi = Math.floor(pair / 0xc0);
          var lo = pair % 0xc0;
          var sjis = (hi << 8) | lo;
          sjis += sjis < 0x1f00 ? 0x8140 : 0xc140;
          bytes.push((sjis >> 8) & 0xff);
          bytes.push(sjis & 0xff);
          k += 2;
        }
        notes.push("Kanji segments are decoded as Shift-JIS.");
      } else {
        return { text: out, bytes: bytes, notes: notes, stopped: true };
      }
    }

    function pad3(v) {
      var s = String(v);
      while (s.length < 3) s = "0" + s;
      return s;
    }
    function pad2(v) {
      var s = String(v);
      while (s.length < 2) s = "0" + s;
      return s;
    }

    if (bytes.length) {
      var raw = [];
      for (var i = 0; i < bytes.length; i++) raw.push(bytes[i]);
      try {
        out += new TextDecoder("utf-8").decode(new Uint8Array(raw));
      } catch (e) {
        for (i = 0; i < raw.length; i++) out += String.fromCharCode(raw[i]);
      }
    }
    return { text: out, bytes: bytes, notes: notes, stopped: false };
  }

  function decodeImage(img) {
    if (!img.width || !img.height) return { ok: false, error: "The image has no pixels." };
    var bins = binarise(img);
    var attempts = [];
    attempts.push({ w: bins.w, h: bins.h, dark: bins.byDistance });
    attempts.push({ w: bins.w, h: bins.h, dark: invertArray(bins.byLuma) });
    attempts.push({ w: bins.w, h: bins.h, dark: invertArray(bins.byDistance) });
    attempts.push({ w: bins.w, h: bins.h, dark: bins.byLuma });

    var lastError = "No finder pattern was found in this image.";
    for (var a = 0; a < attempts.length; a++) {
      var bin = attempts[a];
      var finders = findFinders(bin);
      if (finders.length < 3) continue;
      var trio = pickThree(finders);
      if (!trio) continue;

      var d1 = dist(trio.tl, trio.tr);
      var d2 = dist(trio.tl, trio.bl);
      var v1 = Math.round((d1 / trio.m - 10) / 4);
      var v2 = Math.round((d2 / trio.m - 10) / 4);
      var version = Math.round((v1 + v2) / 2);
      if (version < 1) version = 1;
      if (version > 40) version = 40;

      var n = 17 + 4 * version;
      var span = n - 7;
      var ex = { x: (trio.tr.x - trio.tl.x) / span, y: (trio.tr.y - trio.tl.y) / span };
      var ey = { x: (trio.bl.x - trio.tl.x) / span, y: (trio.bl.y - trio.tl.y) / span };
      var h = [
        ex.x, ey.x, trio.tl.x - 3.5 * ex.x - 3.5 * ey.x,
        ex.y, ey.y, trio.tl.y - 3.5 * ex.y - 3.5 * ey.y,
        0, 0, 1
      ];
      var mods = extractGrid(bin, n, h);
      var fmt = readFormat(mods, n);
      var format = decodeFormat(fmt[0], fmt[1]);
      if (!format) {
        lastError = "The module grid was found but its format information did not check out.";
        continue;
      }
      var func = functionMap(n, version);
      var words = readCodewords(mods, n, func, format.mask);
      var li = EC_ORDER.indexOf(format.level);
      var blocks = deinterleave(words, version, li);
      var corrected = 0;
      var dataBytes = [];
      var failed = null;
      for (var b = 0; b < blocks.length; b++) {
        var ecLen = blocks[b].total - blocks[b].data;
        try {
          var res = rsDecodeBlock(blocks[b].bytes, ecLen);
          corrected += res.errors;
          for (var d = 0; d < blocks[b].data; d++) dataBytes.push(res.block[d]);
        } catch (e) {
          failed = e && e.message ? e.message : "the error correction failed";
          break;
        }
      }
      if (failed) {
        lastError = "The symbol was found but its data failed the error correction check.";
        continue;
      }
      var parsed = parseSegments(dataBytes, version);
      return {
        ok: true, version: version, level: format.level, mask: format.mask,
        modules: n, moduleSize: (d1 + d2) / 2 / span, format: format.value,
        corrections: corrected, text: parsed.text, bytes: parsed.bytes.length,
        notes: parsed.notes, stopped: parsed.stopped
      };
    }
    return { ok: false, error: lastError };
  }

  /* ---------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +

      /* ---------- left pane: controls ---------- */
      '<div class="pane">' +
      '<div class="pane-h"><b>Content</b><span id="qr-bytes" class="dat">0 bytes</span></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="qr-kind"><span>type</span></label>' +
      '<select class="sel" id="qr-kind">' +
      '<option value="text">Text / URL</option>' +
      '<option value="vcard">Contact (vCard)</option>' +
      '<option value="wifi">Wi-Fi network</option>' +
      '<option value="email">Email</option>' +
      '<option value="sms">SMS</option>' +
      '<option value="phone">Phone call</option>' +
      '<option value="location">Location / Map</option>' +
      '<option value="event">Calendar event</option>' +
      '<option value="social">Social profile</option>' +
      '<option value="crypto">Crypto address</option>' +
      '</select>' +
      '</div>' +

      '<div id="qr-content-wrapper">' +
      '<div class="field">' +
      '<label class="lbl" for="qr-text"><span>content</span></label>' +
      '<textarea class="tinp" id="qr-text" spellcheck="false" autocomplete="off" placeholder="https://example.com"></textarea>' +
      '<p class="hint" id="qr-hint">Paste a URL, text, or fill the fields for your chosen type.</p>' +
      '</div>' +
      '</div>' +

      '<div id="qr-preset-fields"></div>' +

      '<div class="seg">' +
      '<div class="seg-h"><span>design</span></div>' +
      '<div class="seg-b">' +

      '<div class="field">' +
      '<label class="lbl" for="qr-ecl"><span>error correction</span><b id="qr-ecl-v">M &middot; 15%</b></label>' +
      '<select class="sel" id="qr-ecl">' +
      '<option value="L">L &middot; 7% recovery &middot; smallest code</option>' +
      '<option value="M" selected>M &middot; 15% recovery</option>' +
      '<option value="Q">Q &middot; 25% recovery</option>' +
      '<option value="H">H &middot; 30% recovery &middot; most robust</option>' +
      '</select>' +
      '<p class="hint">Higher correction tolerates more damage but makes the code denser.</p>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="qr-frame"><span>frame / border</span></label>' +
      '<select class="sel" id="qr-frame">' +
      '<option value="none">None</option>' +
      '<option value="scan">Scan me</option>' +
      '<option value="qrcode">QR Code</option>' +
      '<option value="visit">Visit us</option>' +
      '</select>' +
      '<label class="lbl" for="qr-frame-text" style="margin-top:10px"><span>frame text</span></label>' +
      '<input class="inp" id="qr-frame-text" type="text" placeholder="SCAN ME">' +
      '<p class="hint">A border with a call-to-action, like on printed flyers.</p>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="qr-module"><span>module size</span><b id="qr-module-v">8 px</b></label>' +
      '<input class="rng" id="qr-module" type="range" min="2" max="20" step="1" value="8">' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="qr-quiet"><span>quiet zone</span><b id="qr-quiet-v">4 modules</b></label>' +
      '<input class="rng" id="qr-quiet" type="range" min="0" max="8" step="1" value="4">' +
      '<p class="hint">Blank border around the code. Keep at least 4 for print.</p>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="qr-fg"><span>foreground</span><b id="qr-fg-v">#111111</b></label>' +
      '<input class="inp" id="qr-fg" type="color" value="#111111">' +
      '<label class="lbl" for="qr-bg" style="margin-top:10px"><span>background</span><b id="qr-bg-v">#ffffff</b></label>' +
      '<input class="inp" id="qr-bg" type="color" value="#ffffff">' +
      '<p class="hint">Dark modules on a light background scan best.</p>' +
      '</div>' +

      '<div class="field">' +
      '<div class="lbl"><span>centre logo</span><b id="qr-logo-v">none</b></div>' +
      '<label class="drop" id="qr-logo-drop" style="padding:14px">' +
      '<input type="file" id="qr-logo-file" accept="image/*">' +
      "<b>Drop a logo</b><span>or click to choose an image</span></label>" +
      '<div id="qr-logo-controls" hidden>' +
      '<label class="lbl" for="qr-logo-size" style="margin-top:10px"><span>logo size</span><b id="qr-logo-size-v">20%</b></label>' +
      '<input class="rng" id="qr-logo-size" type="range" min="10" max="30" step="1" value="20">' +
      '<label class="chk"><input type="checkbox" id="qr-logo-plate" checked> background plate</label>' +
      '<div class="btn-row"><button class="btn btn--quiet btn--sm" type="button" id="qr-logo-remove">remove logo</button></div>' +
      "</div>" +
      '<div class="callout" data-tone="warn" id="qr-logo-warn" hidden>' +
      '<span id="qr-logo-warn-text"></span>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="qr-logo-h">switch to level H</button>' +
      "</div>" +
      '<p class="hint">A logo covers modules. Keep it small and use level H.</p>' +
      "</div>" +

      "</div>" +   /* seg-b */
      "</div>" +   /* seg */

      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="qr-png">download PNG</button>' +
      '<button class="btn" type="button" id="qr-svg">copy SVG</button>' +
      '<button class="btn" type="button" id="qr-eps">copy EPS</button>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="qr-bulk-hint" style="margin-top:14px">' +
      '<strong>Bulk generation:</strong> paste one value per line in the bulk box below, then download all as a ZIP.' +
      '</div>' +

      '<div class="field" style="margin-top:8px">' +
      '<label class="lbl" for="qr-bulk"><span>bulk values (one per line)</span></label>' +
      '<textarea class="tinp" id="qr-bulk" rows="6" placeholder="https://example.com/1&#10;https://example.com/2&#10;https://example.com/3"></textarea>' +
      '</div>' +

      '<div class="btn-row" style="margin-top:8px">' +
      '<button class="btn btn--primary" type="button" id="qr-bulk-zip">download bulk ZIP</button>' +
      '</div>' +

      "</div>" +   /* pane-b */
      "</div>" +   /* pane (controls) */

      /* ---------- right pane: preview + reader ---------- */
      '<div class="pane">' +
      '<div class="pane-h"><b>Preview</b><span id="qr-ver" class="dat">version 1</span></div>' +
      '<div class="pane-b">' +
      '<div style="display:grid;place-items:center;padding:10px;border:var(--hairline);border-radius:var(--radius);background:var(--panel)">' +
      '<canvas id="qr-canvas" style="max-width:100%;height:auto;display:block"></canvas>' +
      "</div>" +
      '<div class="statgrid" id="qr-stats" style="margin-top:14px">' +
      '<div class="stat"><span>modules</span><b id="qr-modules">-</b></div>' +
      '<div class="stat"><span>version</span><b id="qr-version">-</b></div>' +
      '<div class="stat"><span>level</span><b id="qr-level">-</b></div>' +
      '<div class="stat"><span>payload</span><b id="qr-payload">-</b></div>' +
      "</div>" +
      '<div class="meter" id="qr-meter" data-tone="ok" style="margin-top:12px"><i></i></div>' +
      '<div class="meter-legend"><span id="qr-used">-</span><span id="qr-cap">-</span></div>' +

      '<div class="pane-h"><b>SVG</b><button class="copy" type="button" id="qr-copy-svg">copy</button></div>' +
      '<div class="pane-b"><div class="out" id="qr-svg-out">-</div></div>' +

      '<div class="pane-h"><b>EPS</b><button class="copy" type="button" id="qr-copy-eps">copy</button></div>' +
      '<div class="pane-b"><div class="out" id="qr-eps-out">-</div></div>' +

      '<div class="pane-h"><b>Read a QR image</b></div>' +
      '<div class="pane-b">' +
      '<label class="drop" id="qr-drop"><input type="file" id="qr-file" accept="image/*">' +
      "<b>Drop a QR image</b><span>or click to choose a file</span></label>" +
      '<div id="qr-read-result" style="margin-top:10px"></div>' +
      '<p class="hint">The reader finds the finder patterns, rebuilds the module grid, ' +
      'corrects errors and decodes the payload. It runs entirely in this tab.</p>' +
      "</div>" +
      "</div>" +   /* pane-b */
      "</div>" +   /* pane (preview) */

      "</div>";    /* wb wb--split */

    /* ---------------------------------------------------------------- element refs */

    var el = {
      kind: root.querySelector("#qr-kind"),
      text: root.querySelector("#qr-text"),
      contentWrapper: root.querySelector("#qr-content-wrapper"),
      hint: root.querySelector("#qr-hint"),
      bytes: root.querySelector("#qr-bytes"),
      presetFields: root.querySelector("#qr-preset-fields"),
      ecl: root.querySelector("#qr-ecl"),
      eclV: root.querySelector("#qr-ecl-v"),
      frame: root.querySelector("#qr-frame"),
      frameText: root.querySelector("#qr-frame-text"),
      module: root.querySelector("#qr-module"),
      moduleV: root.querySelector("#qr-module-v"),
      quiet: root.querySelector("#qr-quiet"),
      quietV: root.querySelector("#qr-quiet-v"),
      fg: root.querySelector("#qr-fg"),
      fgV: root.querySelector("#qr-fg-v"),
      bg: root.querySelector("#qr-bg"),
      bgV: root.querySelector("#qr-bg-v"),
      logoV: root.querySelector("#qr-logo-v"),
      logoDrop: root.querySelector("#qr-logo-drop"),
      logoFile: root.querySelector("#qr-logo-file"),
      logoControls: root.querySelector("#qr-logo-controls"),
      logoSize: root.querySelector("#qr-logo-size"),
      logoSizeV: root.querySelector("#qr-logo-size-v"),
      logoPlate: root.querySelector("#qr-logo-plate"),
      logoRemove: root.querySelector("#qr-logo-remove"),
      logoWarn: root.querySelector("#qr-logo-warn"),
      logoWarnText: root.querySelector("#qr-logo-warn-text"),
      logoH: root.querySelector("#qr-logo-h"),
      canvas: root.querySelector("#qr-canvas"),
      ver: root.querySelector("#qr-ver"),
      modules: root.querySelector("#qr-modules"),
      version: root.querySelector("#qr-version"),
      level: root.querySelector("#qr-level"),
      payload: root.querySelector("#qr-payload"),
      meter: root.querySelector("#qr-meter"),
      used: root.querySelector("#qr-used"),
      cap: root.querySelector("#qr-cap"),
      svgOut: root.querySelector("#qr-svg-out"),
      epsOut: root.querySelector("#qr-eps-out"),
      readResult: root.querySelector("#qr-read-result"),
      file: root.querySelector("#qr-file"),
      drop: root.querySelector("#qr-drop"),
      bulk: root.querySelector("#qr-bulk"),
      bulkZip: root.querySelector("#qr-bulk-zip")
    };

    var state = { qr: null, svg: "", eps: "", logo: null, kind: "text" };

    /* ---------------------------------------------------------------- encode */

    function buildContent() {
      var kind = state.kind;

      if (kind === "text") return el.text.value.trim();

      if (kind === "vcard") {
        var name = root.querySelector("#qr-vc-name").value.trim();
        var org = root.querySelector("#qr-vc-org").value.trim();
        var tel = root.querySelector("#qr-vc-tel").value.trim();
        var email = root.querySelector("#qr-vc-email").value.trim();
        var url = root.querySelector("#qr-vc-url").value.trim();
        var address = root.querySelector("#qr-vc-address").value.trim();
        if (!name && !org && !tel && !email && !url && !address) return "";
        return encodeVCard({ name: name, org: org, tel: tel, email: email, url: url, address: address });
      }

      if (kind === "wifi") {
        var ssid = root.querySelector("#qr-wf-ssid").value.trim();
        var password = root.querySelector("#qr-wf-password").value.trim();
        var auth = root.querySelector("#qr-wf-auth").value;
        var hidden = root.querySelector("#qr-wf-hidden").checked;
        if (!ssid) return "";
        return encodeWifi({ ssid: ssid, password: password, auth: auth, hidden: hidden });
      }

      if (kind === "email") {
        var to = root.querySelector("#qr-em-to").value.trim();
        var subject = root.querySelector("#qr-em-subject").value.trim();
        var body = root.querySelector("#qr-em-body").value.trim();
        if (!to) return "";
        return encodeEmail({ to: to, subject: subject, body: body });
      }

      if (kind === "sms") {
        var to2 = root.querySelector("#qr-sm-to").value.trim();
        var body2 = root.querySelector("#qr-sm-body").value.trim();
        if (!to2) return "";
        return encodeSms({ to: to2, body: body2 });
      }

      if (kind === "phone") {
        var to3 = root.querySelector("#qr-ph-to").value.trim();
        if (!to3) return "";
        return encodePhone({ to: to3 });
      }

      if (kind === "location") {
        var lat = root.querySelector("#qr-loc-lat").value.trim();
        var lon = root.querySelector("#qr-loc-lon").value.trim();
        var query = root.querySelector("#qr-loc-query").value.trim();
        if (!lat && !lon) return "";
        return encodeLocation({ lat: lat, lon: lon, query: query });
      }

      if (kind === "event") {
        var title = root.querySelector("#qr-ev-title").value.trim();
        var desc = root.querySelector("#qr-ev-desc").value.trim();
        var start = root.querySelector("#qr-ev-start").value.trim();
        var end = root.querySelector("#qr-ev-end").value.trim();
        var location = root.querySelector("#qr-ev-location").value.trim();
        if (!title && !start) return "";
        return encodeEvent({ title: title, desc: desc, start: start, end: end, location: location });
      }

      if (kind === "social") {
        var url = root.querySelector("#qr-so-url").value.trim();
        if (!url) return "";
        return encodeSocial({ url: url });
      }

      if (kind === "crypto") {
        var coin = root.querySelector("#qr-cr-coin").value;
        var addr = root.querySelector("#qr-cr-addr").value.trim();
        var amount = root.querySelector("#qr-cr-amount").value.trim();
        var label = root.querySelector("#qr-cr-label").value.trim();
        var message = root.querySelector("#qr-cr-message").value.trim();
        if (!addr) return "";
        return encodeCrypto({ coin: coin, addr: addr, amount: amount, label: label, message: message });
      }

      return el.text.value.trim();
    }

    function presetFieldsHtml(kind) {
      var p = presetFor(kind);
      if (kind === "text") return "";
      var fields = "";
      if (kind === "vcard") {
        fields += '<div class="field"><label class="lbl" for="qr-vc-name"><span>name</span></label><input class="inp" id="qr-vc-name" type="text" placeholder="Jane Doe"></div>';
        fields += '<div class="field"><label class="lbl" for="qr-vc-org"><span>organisation</span></label><input class="inp" id="qr-vc-org" type="text" placeholder="Acme Co"></div>';
        fields += '<div class="field"><label class="lbl" for="qr-vc-tel"><span>phone</span></label><input class="inp" id="qr-vc-tel" type="tel" placeholder="+1 555 0100"></div>';
        fields += '<div class="field"><label class="lbl" for="qr-vc-email"><span>email</span></label><input class="inp" id="qr-vc-email" type="email" placeholder="jane@example.com"></div>';
        fields += '<div class="field"><label class="lbl" for="qr-vc-url"><span>website</span></label><input class="inp" id="qr-vc-url" type="url" placeholder="https://example.com"></div>';
        fields += '<div class="field"><label class="lbl" for="qr-vc-address"><span>address</span></label><input class="inp" id="qr-vc-address" type="text" placeholder="123 Main Street, City"></div>';
      } else if (kind === "wifi") {
        fields += '<div class="field"><label class="lbl" for="qr-wf-ssid"><span>network name (SSID)</span></label><input class="inp" id="qr-wf-ssid" type="text" placeholder="MyNetwork"></div>';
        fields += '<div class="field"><label class="lbl" for="qr-wf-password"><span>password</span></label><input class="inp" id="qr-wf-password" type="text" placeholder="••••••••"></div>';
        fields += '<div class="field"><label class="lbl" for="qr-wf-auth"><span>security</span></label><select class="sel" id="qr-wf-auth"><option value="WPA">WPA / WPA2</option><option value="WEP">WEP</option><option value="nopass">No password</option></select></div>';
        fields += '<div class="field"><label class="chk"><input type="checkbox" id="qr-wf-hidden"> hidden network</label></div>';
      } else if (kind === "email") {
        fields += '<div class="field"><label class="lbl" for="qr-em-to"><span>to address</span></label><input class="inp" id="qr-em-to" type="email" placeholder="you@example.com"></div>';
        fields += '<div class="field"><label class="lbl" for="qr-em-subject"><span>subject</span></label><input class="inp" id="qr-em-subject" type="text" placeholder="Hello"></div>';
        fields += '<div class="field"><label class="lbl" for="qr-em-body"><span>body</span></label><textarea class="tinp" id="qr-em-body" rows="3" placeholder="Your message here"></textarea></div>';
      } else if (kind === "sms") {
        fields += '<div class="field"><label class="lbl" for="qr-sm-to"><span>phone number</span></label><input class="inp" id="qr-sm-to" type="tel" placeholder="+1 555 0100"></div>';
        fields += '<div class="field"><label class="lbl" for="qr-sm-body"><span>message</span></label><textarea class="tinp" id="qr-sm-body" rows="3" placeholder="Your message"></textarea></div>';
      } else if (kind === "phone") {
        fields += '<div class="field"><label class="lbl" for="qr-ph-to"><span>phone number</span></label><input class="inp" id="qr-ph-to" type="tel" placeholder="+1 555 0100"></div>';
      } else if (kind === "location") {
        fields += '<div class="field"><label class="lbl" for="qr-loc-lat"><span>latitude</span></label><input class="inp" id="qr-loc-lat" type="number" step="any" placeholder="51.5074"></div>';
        fields += '<div class="field"><label class="lbl" for="qr-loc-lon"><span>longitude</span></label><input class="inp" id="qr-loc-lon" type="number" step="any" placeholder="-0.1278"></div>';
        fields += '<div class="field"><label class="lbl" for="qr-loc-query"><span>label (optional)</span></label><input class="inp" id="qr-loc-query" type="text" placeholder="London, UK"></div>';
      } else if (kind === "event") {
        fields += '<div class="field"><label class="lbl" for="qr-ev-title"><span>title</span></label><input class="inp" id="qr-ev-title" type="text" placeholder="Team Meeting"></div>';
        fields += '<div class="field"><label class="lbl" for="qr-ev-desc"><span>description</span></label><input class="inp" id="qr-ev-desc" type="text" placeholder="Weekly sync"></div>';
        fields += '<div class="field"><label class="lbl" for="qr-ev-start"><span>start date</span></label><input class="inp" id="qr-ev-start" type="date"></div>';
        fields += '<div class="field"><label class="lbl" for="qr-ev-end"><span>end date</span></label><input class="inp" id="qr-ev-end" type="date"></div>';
        fields += '<div class="field"><label class="lbl" for="qr-ev-location"><span>location</span></label><input class="inp" id="qr-ev-location" type="text" placeholder="Conference Room A"></div>';
      } else if (kind === "social") {
        fields += '<div class="field"><label class="lbl" for="qr-so-url"><span>profile URL</span></label><input class="inp" id="qr-so-url" type="url" placeholder="https://linkedin.com/in/janedoe"></div>';
      } else if (kind === "crypto") {
        fields += '<div class="field"><label class="lbl" for="qr-cr-coin"><span>cryptocurrency</span></label><select class="sel" id="qr-cr-coin"><option value="bitcoin">Bitcoin</option><option value="ethereum">Ethereum</option><option value="litecoin">Litecoin</option><option value="dogecoin">Dogecoin</option></select></div>';
        fields += '<div class="field"><label class="lbl" for="qr-cr-addr"><span>wallet address</span></label><input class="inp" id="qr-cr-addr" type="text" placeholder="bc1q..."></div>';
        fields += '<div class="field"><label class="lbl" for="qr-cr-amount"><span>amount (optional)</span></label><input class="inp" id="qr-cr-amount" type="text" placeholder="0.005"></div>';
        fields += '<div class="field"><label class="lbl" for="qr-cr-label"><span>label (optional)</span></label><input class="inp" id="qr-cr-label" type="text" placeholder="Payment"></div>';
        fields += '<div class="field"><label class="lbl" for="qr-cr-message"><span>message (optional)</span></label><input class="inp" id="qr-cr-message" type="text" placeholder="Invoice #1234"></div>';
      }
      return '<fieldset class="seg"><legend>' + escHtml(p.label) + '</legend>' + fields + '</fieldset>';
    }

    function switchKind(kind) {
      state.kind = kind;
      el.presetFields.innerHTML = presetFieldsHtml(kind);
      var p = presetFor(kind);
      el.text.placeholder = p.placeholder;
      el.text.value = "";
      var isText = kind === "text";
      el.contentWrapper.hidden = !isText;
      el.presetFields.hidden = isText;
      el.hint.textContent = isText
        ? "Paste a URL, text, or fill the fields for your chosen type."
        : "Fill the fields above to build a " + p.label.toLowerCase() + " QR code.";
      paint();
    }

    function updateLogoUi(hasCode) {
      var has = !!state.logo;
      el.logoControls.hidden = !has;
      el.logoV.textContent = has ? state.logo.pct + "%" : "none";
      if (has && hasCode && el.ecl.value !== "H") {
        el.logoWarn.hidden = false;
        el.logoWarnText.textContent = "A centre logo covers modules. Level H can recover " +
          "30% of the code; switch to H before printing.";
      } else {
        el.logoWarn.hidden = true;
      }
    }

    function paint() {
      var content = buildContent();
      var level = el.ecl.value;
      var size = parseInt(el.module.value, 10) || 8;
      var quiet = parseInt(el.quiet.value, 10) || 0;
      var fg = el.fg.value;
      var bg = el.bg.value;

      el.moduleV.textContent = size + " px";
      el.quietV.textContent = quiet + " module" + (quiet === 1 ? "" : "s");
      el.fgV.textContent = fg;
      el.bgV.textContent = bg;

      var used = utf8Length(content);
      el.bytes.textContent = used + " byte" + (used === 1 ? "" : "s");

      if (!content) {
        state.qr = null;
        state.svg = "";
        state.eps = "";
        el.ver.textContent = "-";
        el.modules.textContent = "-";
        el.version.textContent = "-";
        el.level.textContent = "-";
        el.payload.textContent = "-";
        el.used.textContent = "-";
        el.cap.textContent = "-";
        el.meter.setAttribute("data-tone", "warn");
        el.meter.firstChild.style.width = "0%";
        el.svgOut.textContent = "-";
        el.epsOut.textContent = "-";
        el.canvas.width = 0;
        el.canvas.height = 0;
        el.readResult.textContent = "";
        updateLogoUi(false);
        return;
      }

      var qr;
      try {
        qr = qrcode(0, level);
        qr.addData(content);
        qr.make();
      } catch (e) {
        state.qr = null;
        state.svg = "";
        state.eps = "";
        el.ver.textContent = "too long";
        el.modules.textContent = "-";
        el.version.textContent = "-";
        el.level.textContent = level;
        el.payload.textContent = used + " bytes";
        el.used.textContent = "too long";
        el.cap.textContent = "-";
        el.meter.setAttribute("data-tone", "bad");
        el.meter.firstChild.style.width = "100%";
        el.svgOut.textContent = "-";
        el.epsOut.textContent = "-";
        el.canvas.width = 0;
        el.canvas.height = 0;
        updateLogoUi(false);
        return;
      }

      state.qr = qr;
      var n = qr.getModuleCount();
      var version = (n - 17) / 4;
      var li = ["L", "M", "Q", "H"].indexOf(level);
      var capacity = byteCapacity(version, li);
      var pct = Math.min(100, Math.round((used / capacity) * 100));

      el.ver.textContent = "version " + version;
      el.modules.textContent = String(n);
      el.version.textContent = String(version);
      el.level.textContent = level + " &middot; " + EC_RECOVERY[level];
      el.payload.textContent = used + " bytes";
      el.used.textContent = used + " of " + capacity + " bytes used";
      el.cap.textContent = pct + "% of the code";
      el.meter.setAttribute("data-tone", pct > 85 ? "warn" : "ok");
      el.meter.firstChild.style.width = pct + "%";

      paintCanvas(el.canvas, qr, size, quiet, fg, bg, state.logo, el.frame.value, el.frameText.value);
      state.svg = buildSvg(qr, size, quiet, fg, bg, state.logo, el.frame.value, el.frameText.value);
      state.eps = buildEps(qr, size, quiet, fg, bg, el.frame.value, el.frameText.value);
      el.svgOut.textContent = state.svg;
      el.epsOut.textContent = state.eps;
      updateLogoUi(true);
    }

    var update = debounce(paint, 80);

    el.kind.addEventListener("change", function () { switchKind(el.kind.value); });
    el.text.addEventListener("input", update);
    el.ecl.addEventListener("change", paint);
    el.frame.addEventListener("change", paint);
    el.frameText.addEventListener("input", paint);
    el.module.addEventListener("input", paint);
    el.quiet.addEventListener("input", paint);
    el.fg.addEventListener("input", paint);
    el.bg.addEventListener("input", paint);

    el.logoSize.addEventListener("input", function () {
      el.logoSizeV.textContent = el.logoSize.value + "%";
      if (state.logo) { state.logo.pct = Number(el.logoSize.value); paint(); }
    });
    el.logoPlate.addEventListener("change", function () {
      if (state.logo) { state.logo.plate = el.logoPlate.checked; paint(); }
    });
    el.logoRemove.addEventListener("click", function () {
      state.logo = null;
      el.logoFile.value = "";
      el.logoControls.hidden = true;
      el.logoV.textContent = "none";
      el.logoWarn.hidden = true;
      paint();
    });
    el.logoH.addEventListener("click", function () {
      el.ecl.value = "H";
      paint();
    });

    el.logoFile.addEventListener("change", function () {
      var file = el.logoFile.files[0];
      if (!file) return;
      if (!/^image\//.test(file.type) && !/\.(png|jpe?g|gif|webp|svg)$/i.test(file.name)) {
        el.logoWarn.hidden = false;
        el.logoWarnText.textContent = "That file is not an image.";
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        el.logoWarn.hidden = false;
        el.logoWarnText.textContent = "Keep the logo under 2 MB.";
        return;
      }
      el.logoWarn.hidden = true;
      readFileAsDataUrl(file).then(
        function (url) {
          var img = new Image();
          img.onload = function () {
            if (/svg/i.test(file.type) || /\.svg$/i.test(file.name)) {
              setLogo(url, img);
              return;
            }
            var max = 512;
            var scale = Math.min(1, max / Math.max(img.width, img.height));
            var w = Math.max(1, Math.round(img.width * scale));
            var h = Math.max(1, Math.round(img.height * scale));
            var c = document.createElement("canvas");
            c.width = w;
            c.height = h;
            c.getContext("2d").drawImage(img, 0, 0, w, h);
            var png = c.toDataURL("image/png");
            var small = new Image();
            small.onload = function () { setLogo(png, small); };
            small.onerror = function () {
              el.logoWarn.hidden = false;
              el.logoWarnText.textContent = "That image could not be prepared.";
            };
            small.src = png;
          };
          img.onerror = function () {
            el.logoWarn.hidden = false;
            el.logoWarnText.textContent = "That image could not be read by the browser.";
          };
          img.src = url;
        },
        function () {
          el.logoWarn.hidden = false;
          el.logoWarnText.textContent = "That file could not be read.";
        }
      );
    });

    el.file.addEventListener("change", function () {
      var file = el.file.files[0];
      if (!file) return;
      readFileAsDataUrl(file).then(function (url) {
        var img = new Image();
        img.onload = function () {
          var res = decodeImage(img);
          if (res.ok) {
            el.readResult.innerHTML =
              '<strong>Decoded:</strong> ' + escHtml(res.text) +
              '<p class="hint">version ' + res.version + '&middot; level ' + res.level +
              '&middot; ' + res.modules + ' modules &middot; ' + res.corrections + ' correction(s)</p>';
            el.readResult.setAttribute("data-tone", "ok");
          } else {
            el.readResult.innerHTML = '<strong>Could not read:</strong> ' + escHtml(res.error);
            el.readResult.setAttribute("data-tone", "bad");
          }
        };
        img.onerror = function () {
          el.readResult.innerHTML = '<strong>Could not read:</strong> that image could not be loaded.';
          el.readResult.setAttribute("data-tone", "bad");
        };
        img.src = url;
      });
    });

    root.querySelector("#qr-copy-svg").addEventListener("click", function () {
      if (!state.svg) return;
      TK.copy(state.svg).then(
        function () { TK.toast("SVG copied"); },
        function () { TK.toast("Copy blocked by the browser"); }
      );
    });

    root.querySelector("#qr-copy-eps").addEventListener("click", function () {
      if (!state.eps) return;
      TK.copy(state.eps).then(
        function () { TK.toast("EPS copied"); },
        function () { TK.toast("Copy blocked by the browser"); }
      );
    });

    /* Share QR code via Web Share API (Chromium/Android). */
    root.querySelector("#qr-png").addEventListener("click", function () {
      if (!state.qr) return;
      var canvas = el.canvas;
      canvas.toBlob(function (blob) {
        if (navigator.share) {
          var file = new File([blob], "qrcode.png", { type: "image/png" });
          navigator.share({ files: [file], title: "QR Code", text: "QR code from DevstackIO Tools" }).catch(function () {});
          return;
        }
        if (TK.chromium.fileSystem) {
          window.showSaveFilePicker({
            suggestedName: "qrcode.png",
            types: [{ description: "PNG image", accept: { "image/png": [".png"] } }]
          }).then(function (handle) {
            return handle.createWritable().then(function (writable) {
              return writable.write(blob).then(function () {
                return writable.close();
              });
            });
          }).then(function () {
            TK.toast("QR code saved to disk");
          }).catch(function (err) {
            if (err.name !== "AbortError") {
              downloadBlob(blob, "qrcode.png");
              TK.toast("Could not save to disk, downloaded instead");
            }
          });
        } else {
          downloadBlob(blob, "qrcode.png");
        }
      }, "image/png");
    });

    root.querySelector("#qr-png").addEventListener("click", function () {
      if (!state.qr) return;
      var canvas = el.canvas;
      canvas.toBlob(function (blob) {
        /* Save QR PNG directly to disk via File System Access API (Chromium),
           falling back to a regular download. */
        if (TK.chromium.fileSystem) {
          window.showSaveFilePicker({
            suggestedName: "qrcode.png",
            types: [{ description: "PNG image", accept: { "image/png": [".png"] } }]
          }).then(function (handle) {
            return handle.createWritable().then(function (writable) {
              return writable.write(blob).then(function () {
                return writable.close();
              });
            });
          }).then(function () {
            TK.toast("QR code saved to disk");
          }).catch(function (err) {
            if (err.name !== "AbortError") {
              downloadBlob(blob, "qrcode.png");
              TK.toast("Could not save to disk, downloaded instead");
            }
          });
        } else {
          downloadBlob(blob, "qrcode.png");
        }
      }, "image/png");
    });

    el.bulkZip.addEventListener("click", function () {
      var raw = el.bulk.value;
      if (!raw.trim()) return TK.toast("Add at least one value.");
      var lines = raw.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(function (l) { return l.length > 0; });
      if (lines.length === 0) return TK.toast("Add at least one value.");
      var files = [];
      var count = 0;
      var expected = 0;
      for (var i = 0; i < lines.length; i++) {
        var content = lines[i];
        var qr;
        try {
          qr = qrcode(0, el.ecl.value);
          qr.addData(content);
          qr.make();
        } catch (e) {
          continue;
        }
        var n = qr.getModuleCount();
        var sz = parseInt(el.module.value, 10) || 8;
        var qt = parseInt(el.quiet.value, 10) || 0;
        var fg = el.fg.value;
        var bg = el.bg.value;
        var c = document.createElement("canvas");
        paintCanvas(c, qr, sz, qt, fg, bg, null);
        var slot = expected++;
        /* toBlob's callback receives only the blob, so the slot index has to
           be captured by a closure rather than passed as a third argument. */
        c.toBlob((function (idx) {
          return function (blob) {
            files[idx] = { name: "qr-" + (idx + 1) + ".png", data: null };
            var reader = new FileReader();
            reader.onload = function () {
              files[idx].data = new Uint8Array(reader.result);
              count++;
              if (count === expected) finishZip();
            };
            reader.readAsArrayBuffer(blob);
          };
        })(slot), "image/png");
      }
      if (expected === 0) return TK.toast("Could not generate any QR codes.");
      function finishZip() {
        var zip = zipBlob(files);
        downloadBlob(new Blob([zip], { type: "application/zip" }), "qrcodes.zip");
      }
    });

    switchKind("text");
    paint();

    /* logo handler */
    function setLogo(href, img) {
      state.logo = {
        href: href,
        img: img,
        pct: Number(el.logoSize.value) || 20,
        plate: el.logoPlate.checked
      };
      el.logoControls.hidden = false;
      el.logoV.textContent = state.logo.pct + "%";
      if (el.ecl.value !== "H") {
        el.logoWarn.hidden = false;
        el.logoWarnText.textContent = "A centre logo covers modules. Level H can recover 30% of the code; switch to H before printing.";
      } else {
        el.logoWarn.hidden = true;
      }
      paint();
    }
  }

  /* ---------------------------------------------------------------- mount */

  TK.mount("qr", render);
  render.about = '<p>Generate QR codes from text, URLs, contacts, Wi-Fi, email, SMS, phone, location, events, social profiles and crypto addresses. Bulk generation, frame borders, EPS/SVG/PNG export and image reading — all client-side, no account, no watermark, nothing expires.</p>';
})();