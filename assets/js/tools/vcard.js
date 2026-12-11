/* ==========================================================================
   DevstackIO Tools — vCard Generator
   Build a vCard 4.0 or 3.0 contact card. The output uses CRLF line endings,
   escapes the characters that vCard reserves, and folds long lines at 75
   octets without splitting a UTF-8 character.
   ========================================================================== */

(function () {
  "use strict";

  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function charBytes(s, i) {
    var code = s.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < s.length) {
      var low = s.charCodeAt(i + 1);
      if (low >= 0xdc00 && low <= 0xdfff) return { bytes: 4, len: 2 };
    }
    if (code < 0x80) return { bytes: 1, len: 1 };
    if (code < 0x800) return { bytes: 2, len: 1 };
    return { bytes: 3, len: 1 };
  }

  /* RFC 6350 section 3.2: a line longer than 75 octets is folded with CRLF
     followed by one space. The space counts toward the continuation line. */
  function fold(line) {
    var out = "";
    var bytes = 0;
    var i = 0;
    while (i < line.length) {
      var part = charBytes(line, i);
      if (bytes + part.bytes > 75) {
        out += "\r\n ";
        bytes = 1;
      }
      out += line.substr(i, part.len);
      bytes += part.bytes;
      i += part.len;
    }
    return out;
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/\\/g, "\\\\")
      .replace(/\r\n|\r|\n/g, "\\n")
      .replace(/,/g, "\\,")
      .replace(/;/g, "\\;");
  }

  function hasText(s) {
    return String(s == null ? "" : s).trim() !== "";
  }

  function validDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (m) {
      var y = Number(m[1]);
      var mo = Number(m[2]);
      var d = Number(m[3]);
      if (mo < 1 || mo > 12 || d < 1) return false;
      var days = [31, (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 29 : 28,
        31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
      return d <= days[mo - 1];
    }
    m = /^--(\d{2})-(\d{2})$/.exec(s);
    if (m) {
      var mm = Number(m[1]);
      var dd = Number(m[2]);
      if (mm < 1 || mm > 12 || dd < 1) return false;
      var leap = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
      return dd <= leap[mm - 1];
    }
    return false;
  }

  function normalUrl(s) {
    var v = String(s).trim();
    if (!v) return "";
    if (!/^[a-z][a-z0-9+.-]*:/i.test(v)) v = "https://" + v;
    return v;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Contact</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<div class="lbl"><span>version</span></div>' +
      '<div class="seg" role="group" aria-label="vCard version">' +
      '<button type="button" id="vcard-mode-4" aria-pressed="true">vCard 4.0</button>' +
      '<button type="button" id="vcard-mode-3" aria-pressed="false">vCard 3.0</button>' +
      "</div>" +
      "</div>" +

      '<div class="grid2">' +
      '<div class="field">' +
      '<label class="lbl" for="vcard-first"><span>first name</span></label>' +
      '<input class="inp" id="vcard-first" type="text" autocomplete="off" value="Asha">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="vcard-last"><span>last name</span></label>' +
      '<input class="inp" id="vcard-last" type="text" autocomplete="off" value="Rao">' +
      "</div>" +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="vcard-org"><span>organisation</span></label>' +
      '<input class="inp" id="vcard-org" type="text" autocomplete="off" value="Harborline">' +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="vcard-title"><span>job title</span></label>' +
      '<input class="inp" id="vcard-title" type="text" autocomplete="off" value="Design Lead">' +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="vcard-email"><span>email</span></label>' +
      '<input class="inp" id="vcard-email" type="email" autocomplete="off" value="asha.rao@example.com">' +
      "</div>" +

      '<div class="grid2">' +
      '<div class="field">' +
      '<label class="lbl" for="vcard-phone"><span>mobile</span></label>' +
      '<input class="inp" id="vcard-phone" type="tel" autocomplete="off" value="+1 555 0100">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="vcard-work-phone"><span>work phone</span></label>' +
      '<input class="inp" id="vcard-work-phone" type="tel" autocomplete="off" value="">' +
      "</div>" +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="vcard-url"><span>website</span></label>' +
      '<input class="inp" id="vcard-url" type="text" autocomplete="off" value="example.com/asha">' +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="vcard-photo"><span>photo URL</span></label>' +
      '<input class="inp" id="vcard-photo" type="text" autocomplete="off" placeholder="https://example.com/photo.jpg">' +
      "</div>" +

      '<div class="field">' +
      '<div class="lbl"><span>address</span></div>' +
      '<label class="lbl" for="vcard-street"><span>street</span></label>' +
      '<input class="inp" id="vcard-street" type="text" autocomplete="off" value="42 Harbor Road">' +
      '<label class="lbl" for="vcard-city" style="margin-top:10px"><span>city</span></label>' +
      '<input class="inp" id="vcard-city" type="text" autocomplete="off" value="Portland">' +
      '<div class="grid2" style="margin-top:10px">' +
      '<div>' +
      '<label class="lbl" for="vcard-region"><span>region</span></label>' +
      '<input class="inp" id="vcard-region" type="text" autocomplete="off" value="Oregon">' +
      "</div>" +
      '<div>' +
      '<label class="lbl" for="vcard-postcode"><span>postcode</span></label>' +
      '<input class="inp" id="vcard-postcode" type="text" autocomplete="off" value="97205">' +
      "</div>" +
      "</div>" +
      '<label class="lbl" for="vcard-country" style="margin-top:10px"><span>country</span></label>' +
      '<input class="inp" id="vcard-country" type="text" autocomplete="off" value="United States">' +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="vcard-bday"><span>birthday</span></label>' +
      '<input class="inp" id="vcard-bday" type="text" autocomplete="off" placeholder="1990-04-12 or --04-12">' +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="vcard-note"><span>note</span></label>' +
      '<textarea class="tinp" id="vcard-note" rows="3" spellcheck="false" placeholder="Anything the address book should keep."></textarea>' +
      "</div>" +

      '<div class="samples">' +
      '<button class="chip" type="button" data-vcard-sample="business">business card</button>' +
      '<button class="chip" type="button" data-vcard-sample="minimal">minimal</button>' +
      '<button class="chip" type="button" data-vcard-sample="clear">clear</button>' +
      "</div>" +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>vCard</b><span id="vcard-version-out" class="dat">4.0</span></div>' +
      '<div class="pane-b">' +
      '<div class="callout" data-tone="bad" id="vcard-error" hidden><span id="vcard-error-text"></span></div>' +
      '<div class="field">' +
      '<div class="lbl"><span id="vcard-output-title">contact file</span><b id="vcard-output-label">CRLF, folded at 75 octets</b></div>' +
      '<textarea class="tinp" id="vcard-output" rows="16" readonly spellcheck="false" aria-labelledby="vcard-output-title vcard-output-label"></textarea>' +
      "</div>" +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat"><b id="vcard-stat-bytes">—</b><span>bytes</span></div>' +
      '<div class="stat"><b id="vcard-stat-lines">—</b><span>lines</span></div>' +
      '<div class="stat"><b id="vcard-stat-folded">—</b><span>folded</span></div>' +
      '<div class="stat"><b id="vcard-stat-props">—</b><span>properties</span></div>' +
      "</div>" +
      '<div class="note">vCard is plain text with CRLF line endings. Long lines are folded with a leading space, and backslashes, commas, semicolons and newlines are escaped so a value cannot break the structure.</div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="vcard-copy">copy</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="vcard-download">download .vcf</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      mode4: root.querySelector("#vcard-mode-4"),
      mode3: root.querySelector("#vcard-mode-3"),
      first: root.querySelector("#vcard-first"),
      last: root.querySelector("#vcard-last"),
      org: root.querySelector("#vcard-org"),
      title: root.querySelector("#vcard-title"),
      email: root.querySelector("#vcard-email"),
      phone: root.querySelector("#vcard-phone"),
      workPhone: root.querySelector("#vcard-work-phone"),
      url: root.querySelector("#vcard-url"),
      photo: root.querySelector("#vcard-photo"),
      street: root.querySelector("#vcard-street"),
      city: root.querySelector("#vcard-city"),
      region: root.querySelector("#vcard-region"),
      postcode: root.querySelector("#vcard-postcode"),
      country: root.querySelector("#vcard-country"),
      bday: root.querySelector("#vcard-bday"),
      note: root.querySelector("#vcard-note"),
      versionOut: root.querySelector("#vcard-version-out"),
      error: root.querySelector("#vcard-error"),
      errorText: root.querySelector("#vcard-error-text"),
      output: root.querySelector("#vcard-output"),
      statBytes: root.querySelector("#vcard-stat-bytes"),
      statLines: root.querySelector("#vcard-stat-lines"),
      statFolded: root.querySelector("#vcard-stat-folded"),
      statProps: root.querySelector("#vcard-stat-props"),
      copy: root.querySelector("#vcard-copy"),
      download: root.querySelector("#vcard-download")
    };

    var version = "4.0";
    var state = { text: "", name: "contact.vcf" };

    function setVersion(v) {
      version = v;
      el.mode4.setAttribute("aria-pressed", v === "4.0" ? "true" : "false");
      el.mode3.setAttribute("aria-pressed", v === "3.0" ? "true" : "false");
      el.versionOut.textContent = v;
      paint();
    }

    function showError(message) {
      el.error.hidden = false;
      el.errorText.textContent = message;
      el.output.value = "";
      el.statBytes.textContent = "—";
      el.statLines.textContent = "—";
      el.statFolded.textContent = "—";
      el.statProps.textContent = "—";
      state.text = "";
    }

    function paint() {
      var first = el.first.value.trim();
      var last = el.last.value.trim();
      var org = el.org.value.trim();
      var title = el.title.value.trim();
      var email = el.email.value.trim();
      var phone = el.phone.value.trim();
      var workPhone = el.workPhone.value.trim();
      var website = normalUrl(el.url.value);
      var photo = normalUrl(el.photo.value);
      var street = el.street.value.trim();
      var city = el.city.value.trim();
      var region = el.region.value.trim();
      var postcode = el.postcode.value.trim();
      var country = el.country.value.trim();
      var bday = el.bday.value.trim();
      var note = el.note.value.trim();

      if (!first && !last && !org) {
        return showError("Enter a name or an organisation. A vCard needs a formatted name.");
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return showError("That email address does not look complete.");
      }
      if (bday && !validDate(bday)) {
        return showError("Use a birthday as YYYY-MM-DD or --MM-DD, with a real month and day.");
      }
      if (website && !/^https?:\/\//i.test(website)) {
        return showError("The website needs an http or https address.");
      }
      if (photo && !/^https?:\/\//i.test(photo)) {
        return showError("The photo URL needs an http or https address.");
      }

      var fn = [first, last].filter(hasText).join(" ") || org;
      var lines = [];
      lines.push("BEGIN:VCARD");
      lines.push("VERSION:" + version);
      lines.push("FN:" + esc(fn));

      if (first || last) {
        lines.push("N:" + esc(last) + ";" + esc(first) + ";;;");
      } else if (version === "3.0") {
        lines.push("N:;;;;");
      }

      if (org) lines.push("ORG:" + esc(org));
      if (title) lines.push("TITLE:" + esc(title));

      if (phone) {
        lines.push(version === "3.0"
          ? "TEL;TYPE=CELL:" + esc(phone)
          : "TEL;TYPE=cell:" + esc(phone));
      }
      if (workPhone) {
        lines.push(version === "3.0"
          ? "TEL;TYPE=WORK,VOICE:" + esc(workPhone)
          : "TEL;TYPE=work,voice:" + esc(workPhone));
      }
      if (email) {
        lines.push(version === "3.0"
          ? "EMAIL;TYPE=INTERNET:" + esc(email)
          : "EMAIL:" + esc(email));
      }
      if (website) lines.push("URL:" + esc(website));
      if (photo) {
        lines.push(version === "3.0"
          ? "PHOTO;VALUE=URL:" + esc(photo)
          : "PHOTO;VALUE=uri:" + esc(photo));
      }

      if (street || city || region || postcode || country) {
        var adr = ["", "", esc(street), esc(city), esc(region), esc(postcode), esc(country)].join(";");
        lines.push(version === "3.0"
          ? "ADR;TYPE=HOME:" + adr
          : "ADR;TYPE=home:" + adr);
      }

      if (bday) lines.push("BDAY:" + esc(bday));
      if (note) lines.push("NOTE:" + esc(note));
      lines.push("END:VCARD");

      var text = lines.map(fold).join("\r\n");
      state.text = text;
      el.error.hidden = true;
      el.output.value = text;

      var outLines = text.split("\r\n");
      var folded = outLines.filter(function (l) { return l.charAt(0) === " "; }).length;
      el.statBytes.textContent = TK.fmt(TK.utf8(text).length);
      el.statLines.textContent = TK.fmt(outLines.length);
      el.statFolded.textContent = TK.fmt(folded);
      el.statProps.textContent = TK.fmt(lines.length - 2);
    }

    var update = TK.debounce(paint, 80);
    [
      el.first, el.last, el.org, el.title, el.email, el.phone, el.workPhone,
      el.url, el.photo, el.street, el.city, el.region, el.postcode, el.country,
      el.bday, el.note
    ].forEach(function (node) {
      node.addEventListener("input", update);
    });

    el.mode4.addEventListener("click", function () { setVersion("4.0"); });
    el.mode3.addEventListener("click", function () { setVersion("3.0"); });

    TK.$$("[data-vcard-sample]", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var which = btn.getAttribute("data-vcard-sample");
        if (which === "clear") {
          [el.first, el.last, el.org, el.title, el.email, el.phone, el.workPhone,
            el.url, el.photo, el.street, el.city, el.region, el.postcode,
            el.country, el.bday, el.note].forEach(function (node) { node.value = ""; });
          paint();
          return;
        }
        if (which === "minimal") {
          el.first.value = "Asha";
          el.last.value = "Rao";
          el.org.value = "";
          el.title.value = "";
          el.email.value = "";
          el.phone.value = "";
          el.workPhone.value = "";
          el.url.value = "";
          el.photo.value = "";
          el.street.value = "";
          el.city.value = "";
          el.region.value = "";
          el.postcode.value = "";
          el.country.value = "";
          el.bday.value = "";
          el.note.value = "";
        } else {
          el.first.value = "Asha";
          el.last.value = "Rao";
          el.org.value = "Harborline";
          el.title.value = "Design Lead";
          el.email.value = "asha.rao@example.com";
          el.phone.value = "+1 555 0100";
          el.workPhone.value = "+1 555 0142";
          el.url.value = "example.com/asha";
          el.photo.value = "";
          el.street.value = "42 Harbor Road";
          el.city.value = "Portland";
          el.region.value = "Oregon";
          el.postcode.value = "97205";
          el.country.value = "United States";
          el.bday.value = "1990-04-12";
          el.note.value = "Met at the Portland design meetup.";
        }
        paint();
      });
    });

    el.copy.addEventListener("click", function () {
      if (!state.text) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copy, state.text);
    });

    el.download.addEventListener("click", function () {
      if (!state.text) return TK.toast("Nothing to download yet");
      TK.download(state.name, state.text + "\r\n", "text/vcard;charset=utf-8");
    });

    paint();
  }

  render.about =
    "<p><b>The format.</b> A vCard is a short block of properties between " +
    "<code>BEGIN:VCARD</code> and <code>END:VCARD</code>. Version 4.0 is " +
    "RFC 6350 and version 3.0 is the older 2.1/3.0 family still read by many " +
    "address books. <code>FN</code> is the formatted name and is the one " +
    "property a reader is guaranteed to show. <code>N</code> splits the name " +
    "into family, given, additional, prefix and suffix, in that order.</p>" +
    "<p><b>Escaping and folding.</b> A backslash, comma or semicolon inside a " +
    "value is escaped with a backslash, and a newline becomes <code>\\n</code>. " +
    "A line longer than 75 octets is folded onto the next line with a single " +
    "leading space. The fold counts UTF-8 bytes, not characters, and never " +
    "splits a multi-byte character. The file uses CRLF line endings, as the " +
    "specification requires.</p>" +
    "<p><b>Privacy.</b> The card is assembled in this tab. The photo field " +
    "takes a URL; no image is uploaded. Nothing is stored or sent anywhere.</p>";

  TK.mount("vcard", render);
})();
