/* ==========================================================================
   Devstackio Tools — UUID and ULID generator
   UUID v4, UUID v7, ULID and nanoid-style identifiers, in bulk, from the
   browser's crypto source. The raw random bytes are shown before they are
   encoded, so you can see what the identifier is made of.
   ========================================================================== */

(function () {
  "use strict";

  var CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  var NANO_ALPHABET =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";

  function randomBytes(n) {
    var b = new Uint8Array(n);
    window.crypto.getRandomValues(b);
    return b;
  }

  function hex2(n) {
    return (n < 16 ? "0" : "") + n.toString(16);
  }

  function hex(bytes) {
    var out = "";
    for (var i = 0; i < bytes.length; i++) out += hex2(bytes[i]);
    return out;
  }

  function uuidString(bytes) {
    var h = hex(bytes);
    return (
      h.substr(0, 8) + "-" + h.substr(8, 4) + "-" + h.substr(12, 4) + "-" +
      h.substr(16, 4) + "-" + h.substr(20, 12)
    );
  }

  /* Crockford base32, the numeric form the ULID reference uses for the
     48 bit timestamp. */
  function crockfordNum(value, len) {
    var out = "";
    var v = value;
    for (var i = len - 1; i >= 0; i--) {
      var mod = v % 32;
      out = CROCKFORD[mod] + out;
      v = (v - mod) / 32;
    }
    return out;
  }

  /* Crockford base32 of a byte string, most significant bit first. For 10
     bytes (80 bits) this is the same as the numeric form in 16 characters. */
  function crockfordBytes(bytes, chars) {
    var out = "";
    var acc = 0;
    var nbits = 0;
    for (var i = 0; i < bytes.length; i++) {
      acc = (acc << 8) | bytes[i];
      nbits += 8;
      while (nbits >= 5) {
        out += CROCKFORD[(acc >>> (nbits - 5)) & 31];
        nbits -= 5;
        acc &= (1 << nbits) - 1;
      }
    }
    while (out.length < chars) out += CROCKFORD[0];
    return out.slice(0, chars);
  }

  function incrementBytes(bytes) {
    for (var i = bytes.length - 1; i >= 0; i--) {
      if (bytes[i] === 255) {
        bytes[i] = 0;
      } else {
        bytes[i] = bytes[i] + 1;
        return true;
      }
    }
    return false;
  }

  function render(root) {
    var type = "uuid4";
    var count = 5;
    var prefix = "";
    var nanoLen = 21;

    /* monotonic ULID state: last timestamp and its random block */
    var lastTs = -1;
    var lastRand = null;

    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Settings</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<div class="lbl"><span>kind</span></div>' +
      '<div class="seg" id="uid-type">' +
      '<button type="button" id="uid-type-uuid4" aria-pressed="true">UUID v4</button>' +
      '<button type="button" id="uid-type-uuid7" aria-pressed="false">UUID v7</button>' +
      '<button type="button" id="uid-type-ulid" aria-pressed="false">ULID</button>' +
      '<button type="button" id="uid-type-nanoid" aria-pressed="false">nanoid</button>' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="uid-count"><span>how many</span>' +
      '<b id="uid-count-label">5</b></label>' +
      '<input class="rng" id="uid-count" type="range" min="1" max="200" step="1" value="5">' +
      "</div>" +
      '<div class="field" id="uid-prefix-field">' +
      '<label class="lbl" for="uid-prefix"><span>namespace prefix</span></div>' +
      '<input class="inp" id="uid-prefix" type="text" autocomplete="off" ' +
      'spellcheck="false" placeholder="usr_, txn_, none">' +
      '<p class="hint">Prepended to every ULID. Keep it short and safe for URLs.</p>' +
      "</div>" +
      '<div class="field" id="uid-len-field" style="display:none">' +
      '<label class="lbl" for="uid-len"><span>nanoid length</span>' +
      '<b id="uid-len-label">21</b></label>' +
      '<input class="rng" id="uid-len" type="range" min="8" max="48" step="1" value="21">' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>source</span></div>' +
      '<div class="callout" id="uid-source">crypto.getRandomValues</div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Identifiers</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="uid-copy">copy all</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="btn-row" style="margin-top:0">' +
      '<button class="btn btn--primary btn--sm" type="button" id="uid-generate">generate</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="uid-download">download .txt</button>' +
      "</div>" +
      '<div class="out" id="uid-out" style="margin-top:12px">—</div>' +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><span>generated</span><b id="uid-stat-count">0</b></div>' +
      '<div class="stat"><span>characters each</span><b id="uid-stat-len">—</b></div>' +
      '<div class="stat"><span>random bits each</span><b id="uid-stat-bits">—</b></div>' +
      '<div class="stat"><span>sortable</span><b id="uid-stat-sort">—</b></div>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>Raw bytes</b><span id="uid-byte-note" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<div class="lbl"><span>random bytes, hex</span>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="uid-copy-bytes">copy</button></div>' +
      '<div class="out" id="uid-bytes-hex">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>byte by byte</span></div>' +
      '<div class="chips" id="uid-byte-chips"></div>' +
      "</div>" +
      '<div class="note">These are the bytes as they sit inside the identifier. ' +
      "For a UUID the version and variant nibbles have already been pinned, " +
      "which is why 122 of the 128 bits are random. A ULID spends 6 bytes on " +
      "the timestamp and keeps 80 bits of randomness; only those 80 are shown " +
      "here.</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      typeUuid4: root.querySelector("#uid-type-uuid4"),
      typeUuid7: root.querySelector("#uid-type-uuid7"),
      typeUlid: root.querySelector("#uid-type-ulid"),
      typeNano: root.querySelector("#uid-type-nanoid"),
      count: root.querySelector("#uid-count"),
      countLabel: root.querySelector("#uid-count-label"),
      prefix: root.querySelector("#uid-prefix"),
      prefixField: root.querySelector("#uid-prefix-field"),
      len: root.querySelector("#uid-len"),
      lenField: root.querySelector("#uid-len-field"),
      lenLabel: root.querySelector("#uid-len-label"),
      source: root.querySelector("#uid-source"),
      out: root.querySelector("#uid-out"),
      statCount: root.querySelector("#uid-stat-count"),
      statLen: root.querySelector("#uid-stat-len"),
      statBits: root.querySelector("#uid-stat-bits"),
      statSort: root.querySelector("#uid-stat-sort"),
      bytesHex: root.querySelector("#uid-bytes-hex"),
      byteChips: root.querySelector("#uid-byte-chips"),
      byteNote: root.querySelector("#uid-byte-note"),
      generate: root.querySelector("#uid-generate"),
      copy: root.querySelector("#uid-copy"),
      download: root.querySelector("#uid-download"),
      copyBytes: root.querySelector("#uid-copy-bytes")
    };

    var ids = [];
    var lastBytes = null;

    function setType(next) {
      type = next;
      el.typeUuid4.setAttribute("aria-pressed", next === "uuid4" ? "true" : "false");
      el.typeUuid7.setAttribute("aria-pressed", next === "uuid7" ? "true" : "false");
      el.typeUlid.setAttribute("aria-pressed", next === "ulid" ? "true" : "false");
      el.typeNano.setAttribute("aria-pressed", next === "nanoid" ? "true" : "false");
      el.prefixField.style.display = next === "ulid" ? "" : "none";
      el.lenField.style.display = next === "nanoid" ? "" : "none";
      el.source.textContent =
        next === "nanoid"
          ? "crypto.getRandomValues, one rejection-free draw per character"
          : "crypto.getRandomValues";
      el.statSort.textContent = next === "ulid" || next === "uuid7" ? "yes" : "no";
      generate();
    }

    function makeUuid4() {
      var b = randomBytes(16);
      b[6] = (b[6] & 0x0f) | 0x40;
      b[8] = (b[8] & 0x3f) | 0x80;
      lastBytes = b;
      return uuidString(b);
    }

    function makeUuid7() {
      var b = randomBytes(16);
      var ts = Date.now();
      /* 48 bit big-endian timestamp. Math.floor before the modulo, because
         & 0xff would wrap through ToInt32 and lose the top bits. */
      b[0] = Math.floor(ts / 1099511627776) % 256;
      b[1] = Math.floor(ts / 4294967296) % 256;
      b[2] = Math.floor(ts / 16777216) % 256;
      b[3] = Math.floor(ts / 65536) % 256;
      b[4] = Math.floor(ts / 256) % 256;
      b[5] = ts % 256;
      b[6] = (b[6] & 0x0f) | 0x70;
      b[8] = (b[8] & 0x3f) | 0x80;
      lastBytes = b;
      return uuidString(b);
    }

    function makeUlid() {
      var ts = Date.now();
      var rand;
      if (ts === lastTs && lastRand) {
        rand = new Uint8Array(lastRand);
        if (!incrementBytes(rand)) rand = randomBytes(10);
      } else {
        rand = randomBytes(10);
      }
      lastTs = ts;
      lastRand = rand;
      lastBytes = rand;
      return crockfordNum(ts, 10) + crockfordBytes(rand, 16);
    }

    function makeNano() {
      var out = "";
      var b = randomBytes(nanoLen);
      for (var i = 0; i < nanoLen; i++) {
        out += NANO_ALPHABET.charAt(b[i] % NANO_ALPHABET.length);
      }
      lastBytes = b;
      return out;
    }

    function randomBits() {
      if (type === "uuid4") return 122;
      if (type === "uuid7") return 74;
      if (type === "ulid") return 80;
      return nanoLen * 6;
    }

    function paint() {
      el.statCount.textContent = String(ids.length);
      el.statLen.textContent = ids.length ? String(ids[0].length) : "—";
      el.statBits.textContent = String(randomBits());
      el.out.textContent = ids.length ? ids.join("\n") : "—";

      if (lastBytes) {
        el.bytesHex.textContent = hex(lastBytes);
        el.byteNote.textContent = lastBytes.length + " bytes";
        var chips = "";
        for (var k = 0; k < lastBytes.length; k++) {
          chips +=
            '<span class="chip" title="byte ' +
            k +
            '">' +
            hex2(lastBytes[k]) +
            ' <b class="mono">' +
            lastBytes[k] +
            "</b></span>";
        }
        el.byteChips.innerHTML = chips;
      } else {
        el.bytesHex.textContent = "—";
        el.byteNote.textContent = "—";
        el.byteChips.innerHTML = "";
      }
    }

    function generate() {
      var out = [];
      for (var i = 0; i < count; i++) {
        if (type === "uuid4") out.push(makeUuid4());
        else if (type === "uuid7") out.push(makeUuid7());
        else if (type === "ulid") out.push(prefix + makeUlid());
        else out.push(makeNano());
      }
      ids = out;
      paint();
    }

    el.typeUuid4.addEventListener("click", function () {
      setType("uuid4");
    });
    el.typeUuid7.addEventListener("click", function () {
      setType("uuid7");
    });
    el.typeUlid.addEventListener("click", function () {
      setType("ulid");
    });
    el.typeNano.addEventListener("click", function () {
      setType("nanoid");
    });

    el.count.addEventListener("input", function () {
      count = parseInt(el.count.value, 10) || 1;
      el.countLabel.textContent = String(count);
    });

    el.len.addEventListener("input", function () {
      nanoLen = parseInt(el.len.value, 10) || 21;
      el.lenLabel.textContent = String(nanoLen);
    });

    el.prefix.addEventListener(
      "input",
      TK.debounce(function () {
        prefix = el.prefix.value;
        generate();
      }, 250)
    );

    el.generate.addEventListener("click", generate);

    el.copy.addEventListener("click", function () {
      if (!ids.length) return TK.toast("Generate some first");
      TK.copyFrom(el.copy, ids.join("\n"));
    });

    el.download.addEventListener("click", function () {
      if (!ids.length) return TK.toast("Generate some first");
      TK.download(type + "-ids.txt", ids.join("\n") + "\n", "text/plain");
    });

    el.copyBytes.addEventListener("click", function () {
      if (!lastBytes) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copyBytes, hex(lastBytes));
    });

    setType("uuid4");
  }

  render.about =
    "<p><b>What these are.</b> A UUID v4 is 122 random bits with the version " +
    "and variant nibbles pinned, printed as 32 hex characters in five groups. " +
    "A UUID v7 puts a 48 bit millisecond timestamp in the first six bytes, so " +
    "it sorts by time. A ULID is the same idea in Crockford base32: 10 " +
    "characters of timestamp followed by 16 of randomness.</p>" +
    "<p><b>Monotonic ULIDs.</b> Two ULIDs made in the same millisecond would " +
    "otherwise sort arbitrarily, so the random block is incremented instead of " +
    "redrawn. Within one millisecond the ids stay in the order they were " +
    "issued.</p>" +
    "<p><b>Where the randomness comes from.</b> Every id is drawn from " +
    "<code>crypto.getRandomValues</code>, the browser's cryptographic random " +
    "source. <code>Math.random</code> is not used anywhere on this page. The " +
    "byte panel shows the raw draw before it is encoded into text. Nothing is " +
    "sent anywhere.</p>";

  TK.mount("uuid", render);
})();
