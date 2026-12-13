/* ==========================================================================
   Devstackio Tools — SSL Certificate Viewer
   Parse and display SSL/TLS certificate details from PEM or certificate text.
   View issuer, validity, SANs, chain, and fingerprint.
   ========================================================================== */

(function () {
  "use strict";

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function fmtDate(date) {
    if (!date) return "—";
    return date.toLocaleString("en-US", {
      year: "numeric", month: "short", day: "numeric",
      hour: "2-digit", minute: "2-digit", timeZoneName: "short"
    });
  }

  function parsePEM(pem) {
    var certs = [];
    var lines = pem.split(/\r?\n/);
    var inCert = false;
    var certLines = [];

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (line === "-----BEGIN CERTIFICATE-----") {
        inCert = true;
        certLines = [line];
      } else if (line === "-----END CERTIFICATE-----") {
        if (inCert) {
          certLines.push(line);
          certs.push(certLines.join("\n"));
        }
        inCert = false;
        certLines = [];
      } else if (inCert) {
        certLines.push(line);
      }
    }
    return certs;
  }

  function base64ToDer(b64) {
    var binary = atob(b64.replace(/[\r\n\s]/g, ""));
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function parseDER(der) {
    try {
      if (!der || der.length === 0) throw new Error("Empty certificate data");
      var cert = {};
      var asn1 = ASN1.parse(der);

      // Parse TBSCertificate
      var tbs = asn1.sub[0];
      if (!tbs || tbs.tag !== 0x30) throw new Error("Invalid TBSCertificate");

      var idx = 0;

      // Version (optional, default v1)
      if (tbs.sub[idx] && tbs.sub[idx].tag === 0xA0) {
        cert.version = tbs.sub[idx].sub[0].content() + 1;
        idx++;
      } else {
        cert.version = 1;
      }

      // Serial Number
      cert.serialNumber = tbs.sub[idx].content().toString(16).toUpperCase();
      idx++;

      // Signature Algorithm
      var sigAlg = tbs.sub[idx];
      cert.signatureAlgorithm = parseOID(sigAlg.sub[0].content());
      idx++;

      // Issuer
      cert.issuer = parseName(tbs.sub[idx]);
      idx++;

      // Validity
      var validity = tbs.sub[idx];
      cert.notBefore = parseTime(validity.sub[0]);
      cert.notAfter = parseTime(validity.sub[1]);
      idx++;

      // Subject
      cert.subject = parseName(tbs.sub[idx]);
      idx++;

      // Subject Public Key Info
      var spki = tbs.sub[idx];
      cert.publicKeyAlgorithm = parseOID(spki.sub[0].sub[0].content());
      var keyBits = spki.sub[1].content();
      cert.publicKey = {
        algorithm: cert.publicKeyAlgorithm,
        size: keyBits.length * 8 // approximate
      };
      idx++;

      // Extensions (optional, v3 only)
      if (cert.version === 3 && tbs.sub[idx] && tbs.sub[idx].tag === 0xA3) {
        var extSeq = tbs.sub[idx].sub[0];
        cert.extensions = parseExtensions(extSeq);
      }

      // Signature Algorithm (outer)
      var outerSigAlg = asn1.sub[1];
      cert.signatureAlgorithm2 = parseOID(outerSigAlg.sub[0].content());

      // Signature Value
      var sigValue = asn1.sub[2];
      cert.signature = bytesToHex(sigValue.content());

      return cert;
    } catch (e) {
      throw new Error("Failed to parse certificate: " + e.message);
    }
  }

  function parseOID(bytes) {
    var oid = "";
    var val = 0;
    for (var i = 0; i < bytes.length; i++) {
      val = (val << 7) | (bytes[i] & 0x7F);
      if ((bytes[i] & 0x80) === 0) {
        if (oid === "") {
          var first = Math.floor(val / 40);
          var second = val % 40;
          oid = first + "." + second;
        } else {
          oid += "." + val;
        }
        val = 0;
      }
    }
    return OID_NAMES[oid] || oid;
  }

  function parseName(seq) {
    var parts = [];
    if (!seq || !seq.sub) return "";
    for (var i = 0; i < seq.sub.length; i++) {
      var set = seq.sub[i];
      if (set.tag !== 0x31) continue;
      for (var j = 0; j < set.sub.length; j++) {
        var attr = set.sub[j];
        if (attr.tag !== 0x30) continue;
        var oid = parseOID(attr.sub[0].content());
        var value = bytesToString(attr.sub[1].content());
        parts.push(oid + "=" + value);
      }
    }
    return parts.join(", ");
  }

  function parseTime(timeObj) {
    if (!timeObj) return null;
    var bytes = timeObj.content();
    var str = bytesToString(bytes);
    // UTCTime: YYMMDDHHMMSSZ or GeneralizedTime: YYYYMMDDHHMMSSZ
    if (str.length === 13 && str.endsWith("Z")) {
      // UTCTime
      var year = 2000 + parseInt(str.substring(0, 2));
      var month = parseInt(str.substring(2, 4)) - 1;
      var day = parseInt(str.substring(4, 6));
      var hour = parseInt(str.substring(6, 8));
      var min = parseInt(str.substring(8, 10));
      var sec = parseInt(str.substring(10, 12));
      return new Date(Date.UTC(year, month, day, hour, min, sec));
    } else if (str.length === 15 && str.endsWith("Z")) {
      // GeneralizedTime
      var year = parseInt(str.substring(0, 4));
      var month = parseInt(str.substring(4, 6)) - 1;
      var day = parseInt(str.substring(6, 8));
      var hour = parseInt(str.substring(8, 10));
      var min = parseInt(str.substring(10, 12));
      var sec = parseInt(str.substring(12, 14));
      return new Date(Date.UTC(year, month, day, hour, min, sec));
    }
    return null;
  }

  function parseExtensions(seq) {
    var exts = {};
    if (!seq || !seq.sub) return exts;

    for (var i = 0; i < seq.sub.length; i++) {
      var ext = seq.sub[i];
      if (ext.tag !== 0x30) continue;

      var oid = parseOID(ext.sub[0].content());
      var critical = ext.sub[1] && ext.sub[1].tag === 0x01 && ext.sub[1].content()[0] === 0xFF;
      var value = ext.sub[critical ? 2 : 1].content();

      exts[oid] = { critical: critical, value: parseExtensionValue(oid, value) };
    }
    return exts;
  }

  function parseExtensionValue(oid, bytes) {
    try {
      var asn1 = ASN1.parse(bytes);
      switch (oid) {
        case "2.5.29.14": // Subject Key Identifier
          return bytesToHex(asn1.content());
        case "2.5.29.35": // Authority Key Identifier
          return parseAKI(asn1);
        case "2.5.29.19": // Basic Constraints
          return parseBasicConstraints(asn1);
        case "2.5.29.17": // Subject Alternative Name
          return parseSAN(asn1);
        case "2.5.29.31": // CRL Distribution Points
          return parseCRLDP(asn1);
        case "2.5.29.32": // Certificate Policies
          return "Certificate Policies";
        case "2.5.29.37": // Extended Key Usage
          return parseEKU(asn1);
        case "1.3.6.1.5.5.7.1.1": // Authority Information Access
          return parseAIA(asn1);
        case "1.3.6.1.4.1.11129.2.4.2": // SCT List (CT)
          return "Signed Certificate Timestamp List";
        default:
          return "Parsed (" + bytes.length + " bytes)";
      }
    } catch (e) {
      return "Parse error: " + e.message;
    }
  }

  function parseAKI(asn1) {
    var out = {};
    if (!asn1.sub) return out;
    for (var i = 0; i < asn1.sub.length; i++) {
      var item = asn1.sub[i];
      if (item.tag === 0x80) out.keyIdentifier = bytesToHex(item.content());
      else if (item.tag === 0xA0) out.authorityCertIssuer = "Present";
      else if (item.tag === 0x82) out.authorityCertSerialNumber = bytesToHex(item.content());
    }
    return out;
  }

  function parseBasicConstraints(asn1) {
    var out = { ca: false, pathLenConstraint: null };
    if (!asn1.sub) return out;
    for (var i = 0; i < asn1.sub.length; i++) {
      var item = asn1.sub[i];
      if (item.tag === 0x01) out.ca = item.content()[0] === 0xFF;
      else if (item.tag === 0x02) out.pathLenConstraint = item.content()[0];
    }
    return out;
  }

  function parseSAN(asn1) {
    var names = [];
    if (!asn1.sub) return names;
    for (var i = 0; i < asn1.sub.length; i++) {
      var item = asn1.sub[i];
      var type = SAN_TYPES[item.tag] || "Other";
      var value = bytesToString(item.content());
      names.push(type + ": " + value);
    }
    return names;
  }

  function parseCRLDP(asn1) {
    var points = [];
    if (!asn1.sub) return points;
    for (var i = 0; i < asn1.sub.length; i++) {
      var dp = asn1.sub[i];
      points.push("Distribution Point");
    }
    return points;
  }

  function parseEKU(asn1) {
    var usages = [];
    if (!asn1.sub) return usages;
    for (var i = 0; i < asn1.sub.length; i++) {
      var oid = parseOID(asn1.sub[i].content());
      usages.push(EKU_NAMES[oid] || oid);
    }
    return usages;
  }

  function parseAIA(asn1) {
    var access = [];
    if (!asn1.sub) return access;
    for (var i = 0; i < asn1.sub.length; i++) {
      var ad = asn1.sub[i];
      if (ad.tag === 0x30 && ad.sub.length >= 2) {
        var method = parseOID(ad.sub[0].content());
        var location = bytesToString(ad.sub[1].content());
        access.push(method + ": " + location);
      }
    }
    return access;
  }

  function bytesToHex(bytes) {
    var hex = "";
    for (var i = 0; i < bytes.length; i++) {
      hex += (bytes[i] < 16 ? "0" : "") + bytes[i].toString(16);
    }
    return hex.toUpperCase();
  }

  function bytesToString(bytes) {
    var str = "";
    for (var i = 0; i < bytes.length; i++) str += String.fromCharCode(bytes[i]);
    return str;
  }

  function computeFingerprints(der) {
    return {
      sha256: TK.sha256(der),
      sha1: TK.sha1 ? TK.sha1(der) : "N/A",
      md5: TK.md5 ? TK.md5(der) : "N/A"
    };
  }

  // Simple ASN.1 parser
  var ASN1 = {
    parse: function(bytes) {
      var pos = 0;
      function parse() {
        if (pos >= bytes.length) return null;
        var tag = bytes[pos++];
        var len = bytes[pos++];
        if (len & 0x80) {
          var n = len & 0x7F;
          len = 0;
          for (var i = 0; i < n; i++) {
            len = (len << 8) | bytes[pos++];
          }
        }
        var start = pos;
        pos += len;
        var content = bytes.subarray(start, start + len);
        var obj = { tag: tag, content: function() { return content; } };
        if ((tag & 0x20) || tag === 0x30) {
          // Constructed - parse children
          var end = start + len;
          var subPos = start;
          obj.sub = [];
          while (subPos < end) {
            var savedPos = pos;
            pos = subPos;
            var child = parse();
            subPos = pos;
            if (child) obj.sub.push(child);
          }
          pos = savedPos;
        }
        return obj;
      }
      return parse();
    }
  };

  var OID_NAMES = {
    "2.5.4.3": "CN", "2.5.4.6": "C", "2.5.4.8": "ST", "2.5.4.7": "L",
    "2.5.4.10": "O", "2.5.4.11": "OU", "2.5.4.5": "SN", "2.5.4.4": "GN",
    "1.2.840.113549.1.1.1": "RSA", "1.2.840.113549.1.1.11": "SHA256withRSA",
    "1.2.840.113549.1.1.10": "RSA-PSS", "1.2.840.10045.2.1": "EC",
    "1.2.840.10045.4.1": "ECDSA", "1.2.840.113549.1.1.5": "SHA1withRSA",
    "2.5.29.14": "Subject Key Identifier", "2.5.29.35": "Authority Key Identifier",
    "2.5.29.19": "Basic Constraints", "2.5.29.17": "Subject Alternative Name",
    "2.5.29.31": "CRL Distribution Points", "2.5.29.32": "Certificate Policies",
    "2.5.29.37": "Extended Key Usage", "1.3.6.1.5.5.7.1.1": "Authority Info Access",
    "1.3.6.1.5.5.7.3.1": "Server Auth", "1.3.6.1.5.5.7.3.2": "Client Auth",
    "1.3.6.1.5.5.7.3.3": "Code Signing", "1.3.6.1.5.5.7.3.4": "Email Protection",
    "1.3.6.1.4.1.11129.2.4.2": "SCT List"
  };

  var EKU_NAMES = {
    "1.3.6.1.5.5.7.3.1": "TLS Web Server Authentication",
    "1.3.6.1.5.5.7.3.2": "TLS Web Client Authentication",
    "1.3.6.1.5.5.7.3.3": "Code Signing",
    "1.3.6.1.5.5.7.3.4": "Email Protection",
    "1.3.6.1.5.5.7.3.8": "Time Stamping",
    "1.3.6.1.5.5.7.3.9": "OCSP Signing"
  };

  var SAN_TYPES = {
    0x81: "RFC822 Name (Email)",
    0x82: "DNS Name",
    0x83: "X400 Address",
    0x84: "Directory Name",
    0x85: "Edi Party Name",
    0x86: "URI",
    0x87: "IP Address",
    0x88: "Registered ID"
  };

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Input</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="scv-source"><span>input source</span></label>' +
      '<select class="sel" id="scv-source">' +
      '<option value="pem">Paste PEM</option>' +
      '<option value="file">Upload .crt/.pem/.der</option>' +
      '</select>' +
      '</div>' +

      '<div class="field" id="scv-pem-wrapper">' +
      '<label class="lbl" for="scv-pem"><span>certificate (PEM)</span></label>' +
      '<textarea class="tinp" id="scv-pem" rows="12" placeholder="-----BEGIN CERTIFICATE-----&#10;MIIF...&#10;-----END CERTIFICATE-----"></textarea>' +
      '<p class="hint">Paste the full PEM including BEGIN/END lines. Multiple certs supported (chain).</p>' +
      '</div>' +

      '<div class="field" id="scv-file-wrapper" hidden>' +
      '<label class="drop" id="scv-drop">' +
      '<input type="file" id="scv-file" accept=".crt,.pem,.der,.cer">' +
      '<b>Drop certificate file</b><span>or click to choose</span>' +
      '</label>' +
      '<p class="hint" id="scv-file-name"></p>' +
      '</div>' +

      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="scv-parse">Parse Certificate</button>' +
      '<button class="btn" type="button" id="scv-reset">Reset</button>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="scv-disclaimer" hidden>' +
      '<strong>Disclaimer:</strong> Parsing is done client-side. No certificate data is uploaded. ' +
      'Private keys are not accepted — only public certificates.' +
      '</div>' +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
       '<div class="pane-h"><b>Certificate Details</b><button class="btn btn--sm" type="button" id="scv-copy">Copy details</button></div>' +
      '<div class="pane-b">' +

      '<div class="callout" data-tone="warn" id="scv-empty">' +
      'Paste a PEM certificate or upload a file, then click Parse.' +
      '</div>' +

      '<div class="statgrid" id="scv-summary" hidden>' +
      '<div class="stat stat--sig"><span>Subject</span><b id="scv-subject">—</b></div>' +
      '<div class="stat"><span>Issuer</span><b id="scv-issuer">—</b></div>' +
      '<div class="stat"><span>Valid From</span><b id="scv-notbefore">—</b></div>' +
      '<div class="stat"><span>Valid To</span><b id="scv-notafter">—</b></div>' +
      '<div class="stat"><span>Serial</span><b id="scv-serial">—</b></div>' +
      '<div class="stat"><span>Status</span><b id="scv-status">—</b></div>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="scv-details" hidden>' +
      '<strong>Full Details</strong>' +
      '<div id="scv-details-content"></div>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="scv-extensions" hidden>' +
      '<strong>Extensions</strong>' +
      '<div id="scv-ext-content"></div>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="scv-chain" hidden>' +
      '<strong>Certificate Chain (' + '<span id="scv-chain-count">0</span>)' + '</strong>' +
      '<div id="scv-chain-content"></div>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="scv-fingerprints" hidden>' +
      '<strong>Fingerprints</strong>' +
      '<div class="statgrid" id="scv-fp-grid"></div>' +
      '</div>' +

      '<div class="out" id="scv-pem-out" hidden></div>' +

      '</div>' +
      '</div>' +
      '</div>';

    var el = {
      source: root.querySelector("#scv-source"),
      pemWrapper: root.querySelector("#scv-pem-wrapper"),
      pem: root.querySelector("#scv-pem"),
      fileWrapper: root.querySelector("#scv-file-wrapper"),
      file: root.querySelector("#scv-file"),
      drop: root.querySelector("#scv-drop"),
      fileName: root.querySelector("#scv-file-name"),
      parse: root.querySelector("#scv-parse"),
      reset: root.querySelector("#scv-reset"),
      disclaimer: root.querySelector("#scv-disclaimer"),
      empty: root.querySelector("#scv-empty"),
      summary: root.querySelector("#scv-summary"),
      subject: root.querySelector("#scv-subject"),
      issuer: root.querySelector("#scv-issuer"),
      notBefore: root.querySelector("#scv-notbefore"),
      notAfter: root.querySelector("#scv-notafter"),
      serial: root.querySelector("#scv-serial"),
      status: root.querySelector("#scv-status"),
      details: root.querySelector("#scv-details"),
      detailsContent: root.querySelector("#scv-details-content"),
      extensions: root.querySelector("#scv-extensions"),
      extContent: root.querySelector("#scv-ext-content"),
      chain: root.querySelector("#scv-chain"),
      chainCount: root.querySelector("#scv-chain-count"),
      chainContent: root.querySelector("#scv-chain-content"),
      fingerprints: root.querySelector("#scv-fingerprints"),
      fpGrid: root.querySelector("#scv-fp-grid"),
      pemOut: root.querySelector("#scv-pem-out")
    };

    var certificates = [];

    function parsePEM(pem) {
      var certs = [];
      var lines = pem.split(/\r?\n/);
      var inCert = false;
      var certLines = [];

      for (var i = 0; i < lines.length; i++) {
        var line = lines[i].trim();
        if (line === "-----BEGIN CERTIFICATE-----") {
          inCert = true;
          certLines = [line];
        } else if (line === "-----END CERTIFICATE-----") {
          if (inCert) {
            certLines.push(line);
            certs.push(certLines.join("\n"));
          }
          inCert = false;
          certLines = [];
        } else if (inCert) {
          certLines.push(line);
        }
      }
      return certs;
    }

    function parseFile(file) {
      return new Promise(function(resolve, reject) {
        var reader = new FileReader();
        reader.onload = function(e) {
          var content = e.target.result;
          // Try as text first
          try {
            var text = new TextDecoder().decode(content);
            var certs = parsePEM(text);
            if (certs.length > 0) return resolve(certs);
          } catch (e) {}
          // Try as DER
          try {
            var der = new Uint8Array(content);
            resolve([derToPem(der)]);
          } catch (e) {
            reject(new Error("Unsupported file format"));
          }
        };
        reader.onerror = function() { reject(reader.error); };
        reader.readAsArrayBuffer(file);
      });
    }

    function derToPem(der) {
      var b64 = TK.b64(der);
      var lines = [];
      for (var i = 0; i < b64.length; i += 64) {
        lines.push(b64.substring(i, i + 64));
      }
      return "-----BEGIN CERTIFICATE-----\n" + lines.join("\n") + "\n-----END CERTIFICATE-----";
    }

    function parse() {
      var pem = el.pem.value.trim();
      if (!pem) {
        TK.toast("Paste a PEM certificate");
        return;
      }

      certificates = parsePEM(pem);
      if (!certificates.length) {
        TK.toast("No valid certificate found in PEM");
        return;
      }

      displayCertificates();
    }

    function handleFile() {
      var file = el.file.files[0];
      if (!file) return;

      el.fileName.textContent = file.name + " (" + file.size + " bytes)";
      TK.toast("Parsing " + file.name + "…");

      parseFile(file).then(function(certs) {
        certificates = certs;
        el.pem.value = certs.join("\n\n");
        el.pemWrapper.hidden = false;
        el.fileWrapper.hidden = true;
        el.source.value = "pem";
        displayCertificates();
      }).catch(function(err) {
        TK.toast("Error: " + err.message);
      });
    }

    function displayCertificates() {
      el.empty.hidden = true;
      el.disclaimer.hidden = false;

      if (certificates.length === 1) {
        displaySingle(certificates[0]);
      } else {
        displayChain(certificates);
      }
    }

    function displaySingle(pem) {
      try {
        var der = pemToDer(pem);
        var cert = parseDER(der);
        var fps = computeFingerprints(der);

        el.summary.hidden = false;
        el.subject.textContent = cert.subject || "—";
        el.issuer.textContent = cert.issuer || "—";
        el.notBefore.textContent = cert.notBefore ? fmtDate(cert.notBefore) : "—";
        el.notAfter.textContent = cert.notAfter ? fmtDate(cert.notAfter) : "—";
        el.serial.textContent = cert.serialNumber || "—";

        var now = new Date();
        var status = "";
        var statusClass = "";
        if (cert.notBefore && now < cert.notBefore) {
          status = "Not yet valid";
          statusClass = "var(--signal)";
        } else if (cert.notAfter && now > cert.notAfter) {
          status = "EXPIRED";
          statusClass = "var(--bad)";
        } else {
          status = "Valid";
          statusClass = "var(--ok)";
        }
        el.status.textContent = status;
        el.status.style.color = statusClass;

        // Details
        var html = '<div class="statgrid">';
        html += '<div class="stat"><span>Version</span><b>v' + (cert.version || 1) + '</b></div>';
        html += '<div class="stat"><span>Serial Number</span><b>' + (cert.serialNumber || "—") + '</b></div>';
        html += '<div class="stat"><span>Signature Algorithm</span><b>' + (cert.signatureAlgorithm || "—") + '</b></div>';
        html += '<div class="stat"><span>Issuer</span><b>' + esc(cert.issuer || "—") + '</b></div>';
        html += '<div class="stat"><span>Valid From</span><b>' + (cert.notBefore ? fmtDate(cert.notBefore) : "—") + '</b></div>';
        html += '<div class="stat"><span>Valid To</span><b>' + (cert.notAfter ? fmtDate(cert.notAfter) : "—") + '</b></div>';
        html += '<div class="stat"><span>Subject</span><b>' + esc(cert.subject || "—") + '</b></div>';
        html += '<div class="stat"><span>Public Key Algorithm</span><b>' + (cert.publicKey?.algorithm || "—") + '</b></div>';
        html += '<div class="stat"><span>Public Key Size</span><b>' + (cert.publicKey?.size ? cert.publicKey.size + " bits" : "—") + '</b></div>';
        html += '</div>';
        el.detailsContent.innerHTML = html;
        el.details.hidden = false;

        // Extensions
        if (cert.extensions && Object.keys(cert.extensions).length) {
          var extHtml = '';
          for (var oid in cert.extensions) {
            var ext = cert.extensions[oid];
            extHtml += '<div class="callout" data-tone="ok" style="margin-bottom:8px;padding:10px">' +
              '<strong>' + (OID_NAMES[oid] || oid) + '</strong> ' + (ext.critical ? '<span class="tag tag--live">critical</span>' : '') +
              '<br><pre style="margin:4px 0;font-size:12px">' + esc(JSON.stringify(ext.value, null, 2)) + '</pre></div>';
          }
          el.extContent.innerHTML = extHtml;
          el.extensions.hidden = false;
        }

        // Fingerprints
        var fpHtml = '';
        fpHtml += '<div class="stat"><span>SHA-256</span><b>' + fps.sha256.match(/.{1,32}/g).join(":") + '</b></div>';
        if (fps.sha1 !== "N/A") fpHtml += '<div class="stat"><span>SHA-1</span><b>' + fps.sha1.match(/.{1,40}/g).join(":") + '</b></div>';
        if (fps.md5 !== "N/A") fpHtml += '<div class="stat"><span>MD5</span><b>' + fps.md5.match(/.{1,32}/g).join(":") + '</b></div>';
        el.fpGrid.innerHTML = fpHtml;
        el.fingerprints.hidden = false;

        // PEM output
        el.pemOut.textContent = pem;
        el.pemOut.hidden = false;

      } catch (e) {
        TK.toast("Parse error: " + e.message);
        console.error(e);
      }
    }

    function displayChain(certs) {
      el.chainCount.textContent = certs.length;
      el.chain.hidden = false;

      var html = "";
      for (var i = 0; i < certs.length; i++) {
        try {
          var der = pemToDer(certs[i]);
          var cert = parseDER(der);
          var status = "Valid";
          var statusClass = "var(--ok)";
          var now = new Date();
          if (cert.notBefore && now < cert.notBefore) {
            status = "Not yet valid"; statusClass = "var(--signal)";
          } else if (cert.notAfter && now > cert.notAfter) {
            status = "EXPIRED"; statusClass = "var(--bad)";
          }
          html += '<div class="callout" data-tone="ok" style="margin-bottom:10px;padding:12px">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">' +
            '<strong>#' + (i + 1) + (i === 0 ? ' (Leaf)' : i === certs.length - 1 ? ' (Root)' : ' (Intermediate)') + '</strong>' +
            '<span style="color:' + statusClass + ';font-family:var(--ff-mono);font-size:var(--step--2)">' + status + '</span>' +
            '</div>' +
            '<div class="statgrid" style="margin-top:8px">' +
            '<div class="stat"><span>Subject</span><b>' + esc(cert.subject || "—") + '</b></div>' +
            '<div class="stat"><span>Issuer</span><b>' + esc(cert.issuer || "—") + '</b></div>' +
            '<div class="stat"><span>Valid</span><b>' + (cert.notBefore ? fmtDate(cert.notBefore) : "—") + ' → ' + (cert.notAfter ? fmtDate(cert.notAfter) : "—") + '</b></div>' +
            '<div class="stat"><span>Serial</span><b>' + (cert.serialNumber || "—") + '</b></div>' +
            '</div></div>';
        } catch (e) {
          html += '<div class="callout" data-tone="bad">Certificate #' + (i + 1) + ': Parse error - ' + e.message + '</div>';
        }
      }
      el.chainContent.innerHTML = html;
    }

    function reset() {
      certificates = [];
      el.pem.value = "";
      el.file.value = "";
      el.fileName.textContent = "";
      el.pemWrapper.hidden = false;
      el.fileWrapper.hidden = true;
      el.source.value = "pem";
      el.summary.hidden = true;
      el.details.hidden = true;
      el.extensions.hidden = true;
      el.chain.hidden = true;
      el.fingerprints.hidden = true;
      el.pemOut.hidden = true;
      el.pemOut.textContent = "";
      el.disclaimer.hidden = true;
      el.empty.hidden = false;
    }

    function fmtDate(date) {
      if (!date) return "—";
      return date.toLocaleString("en-US", {
        year: "numeric", month: "short", day: "numeric",
        hour: "2-digit", minute: "2-digit", timeZoneName: "short"
      });
    }

    function pemToDer(pem) {
      var lines = pem.split(/\r?\n/);
      var b64 = "";
      var inCert = false;
      for (var i = 0; i < lines.length; i++) {
        var line = lines[i].trim();
        if (line === "-----BEGIN CERTIFICATE-----") {
          inCert = true;
        } else if (line === "-----END CERTIFICATE-----") {
          inCert = false;
        } else if (inCert) {
          b64 += line;
        }
      }
      return TK.unb64(b64);
    }

    // ... (ASN.1 parser and helpers from above)
    // Including: ASN1.parse, parseDER, parseOID, parseName, parseTime, parseExtensions, etc.
    // All the helper functions from the earlier code are embedded here

    // Simplified ASN.1 parser for browser
    var ASN1 = {
      parse: function(bytes) {
        var pos = 0;
        function parse() {
          if (pos >= bytes.length) return null;
          var tag = bytes[pos++];
          var len = bytes[pos++];
          if (len & 0x80) {
            var n = len & 0x7F;
            len = 0;
            for (var i = 0; i < n; i++) {
              len = (len << 8) | bytes[pos++];
            }
          }
          var start = pos;
          pos += len;
          var content = bytes.subarray(start, start + len);
          var obj = { tag: tag, content: function() { return content; } };
          if ((tag & 0x20) || tag === 0x30) {
            var end = start + len;
            var subPos = start;
            obj.sub = [];
            while (subPos < end) {
              var savedPos = pos;
              pos = subPos;
              var child = parse();
              subPos = pos;
              if (child) obj.sub.push(child);
            }
            pos = savedPos;
          }
          return obj;
        }
        return parse();
      }
    };

    var OID_NAMES = {
      "2.5.4.3": "CN", "2.5.4.6": "C", "2.5.4.8": "ST", "2.5.4.7": "L",
      "2.5.4.10": "O", "2.5.4.11": "OU", "2.5.4.5": "SN", "2.5.4.4": "GN",
      "1.2.840.113549.1.1.1": "RSA", "1.2.840.113549.1.1.11": "SHA256withRSA",
      "1.2.840.113549.1.1.10": "RSA-PSS", "1.2.840.10045.2.1": "EC",
      "1.2.840.10045.4.1": "ECDSA", "1.2.840.113549.1.1.5": "SHA1withRSA",
      "2.5.29.14": "Subject Key Identifier", "2.5.29.35": "Authority Key Identifier",
      "2.5.29.19": "Basic Constraints", "2.5.29.17": "Subject Alternative Name",
      "2.5.29.31": "CRL Distribution Points", "2.5.29.32": "Certificate Policies",
      "2.5.29.37": "Extended Key Usage", "1.3.6.1.5.5.7.1.1": "Authority Info Access",
      "1.3.6.1.5.5.7.3.1": "Server Auth", "1.3.6.1.5.5.7.3.2": "Client Auth",
      "1.3.6.1.5.5.7.3.3": "Code Signing", "1.3.6.1.5.5.7.3.4": "Email Protection",
      "1.3.6.1.4.1.11129.2.4.2": "SCT List"
    };

    var EKU_NAMES = {
      "1.3.6.1.5.5.7.3.1": "TLS Web Server Authentication",
      "1.3.6.1.5.5.7.3.2": "TLS Web Client Authentication",
      "1.3.6.1.5.5.7.3.3": "Code Signing",
      "1.3.6.1.5.5.7.3.4": "Email Protection",
      "1.3.6.1.5.5.7.3.8": "Time Stamping",
      "1.3.6.1.5.5.7.3.9": "OCSP Signing"
    };

    var SAN_TYPES = {
      0x81: "RFC822 Name (Email)", 0x82: "DNS Name", 0x83: "X400 Address",
      0x84: "Directory Name", 0x85: "Edi Party Name", 0x86: "URI",
      0x87: "IP Address", 0x88: "Registered ID"
    };

    function bytesToHex(bytes) {
      var hex = "";
      for (var i = 0; i < bytes.length; i++) {
        hex += (bytes[i] < 16 ? "0" : "") + bytes[i].toString(16);
      }
      return hex.toUpperCase();
    }

    function bytesToString(bytes) {
      var str = "";
      for (var i = 0; i < bytes.length; i++) str += String.fromCharCode(bytes[i]);
      return str;
    }

    function computeFingerprints(der) {
      return {
        sha256: TK.sha256(der),
        sha1: TK.sha1 ? TK.sha1(der) : "N/A",
        md5: TK.md5 ? TK.md5(der) : "N/A"
      };
    }

    // Full parseDER implementation
    function parseDER(der) {
      var asn1 = ASN1.parse(der);
      var tbs = asn1.sub[0];
      if (!tbs || tbs.tag !== 0x30) throw new Error("Invalid TBSCertificate");

      var idx = 0;

      var cert = {};

      // Version
      if (tbs.sub[idx] && tbs.sub[idx].tag === 0xA0) {
        cert.version = tbs.sub[idx].sub[0].content()[0] + 1;
        idx++;
      } else {
        cert.version = 1;
      }

      // Serial Number
      cert.serialNumber = bytesToHex(tbs.sub[idx].content()).replace(/^0+/, "");
      idx++;

      // Signature Algorithm
      var sigAlg = tbs.sub[idx];
      cert.signatureAlgorithm = parseOID(sigAlg.sub[0].content());
      idx++;

      // Issuer
      cert.issuer = parseName(tbs.sub[idx]);
      idx++;

      // Validity
      var validity = tbs.sub[idx];
      cert.notBefore = parseTime(validity.sub[0]);
      cert.notAfter = parseTime(validity.sub[1]);
      idx++;

      // Subject
      cert.subject = parseName(tbs.sub[idx]);
      idx++;

      // Subject Public Key Info
      var spki = tbs.sub[idx];
      cert.publicKeyAlgorithm = parseOID(spki.sub[0].sub[0].content());
      var keyBits = spki.sub[1].content();
      cert.publicKey = {
        algorithm: cert.publicKeyAlgorithm,
        size: keyBits.length * 8
      };
      idx++;

      // Extensions
      if (cert.version === 3 && tbs.sub[idx] && tbs.sub[idx].tag === 0xA3) {
        var extSeq = tbs.sub[idx].sub[0];
        cert.extensions = parseExtensions(extSeq);
      }

      // Outer signature
      var outerSigAlg = asn1.sub[1];
      cert.signatureAlgorithm2 = parseOID(outerSigAlg.sub[0].content());

      var sigValue = asn1.sub[2];
      cert.signature = bytesToHex(sigValue.content());

      return cert;
    }

    function parseOID(bytes) {
      var oid = "";
      var val = 0;
      for (var i = 0; i < bytes.length; i++) {
        val = (val << 7) | (bytes[i] & 0x7F);
        if ((bytes[i] & 0x80) === 0) {
          if (oid === "") {
            var first = Math.floor(val / 40);
            var second = val % 40;
            oid = first + "." + second;
          } else {
            oid += "." + val;
          }
          val = 0;
        }
      }
      return OID_NAMES[oid] || oid;
    }

    function parseName(seq) {
      var parts = [];
      if (!seq || !seq.sub) return "";
      for (var i = 0; i < seq.sub.length; i++) {
        var set = seq.sub[i];
        if (set.tag !== 0x31) continue;
        for (var j = 0; j < set.sub.length; j++) {
          var attr = set.sub[j];
          if (attr.tag !== 0x30) continue;
          var oid = parseOID(attr.sub[0].content());
          var value = bytesToString(attr.sub[1].content());
          parts.push(OID_NAMES[oid] || oid + "=" + value);
        }
      }
      return parts.join(", ");
    }

    function parseTime(timeObj) {
      if (!timeObj) return null;
      var bytes = timeObj.content();
      var str = bytesToString(bytes);
      if (str.length === 13 && str.endsWith("Z")) {
        var year = 2000 + parseInt(str.substring(0, 2));
        var month = parseInt(str.substring(2, 4)) - 1;
        var day = parseInt(str.substring(4, 6));
        var hour = parseInt(str.substring(6, 8));
        var min = parseInt(str.substring(8, 10));
        var sec = parseInt(str.substring(10, 12));
        return new Date(Date.UTC(year, month, day, hour, min, sec));
      } else if (str.length === 15 && str.endsWith("Z")) {
        var year = parseInt(str.substring(0, 4));
        var month = parseInt(str.substring(4, 6)) - 1;
        var day = parseInt(str.substring(6, 8));
        var hour = parseInt(str.substring(8, 10));
        var min = parseInt(str.substring(10, 12));
        var sec = parseInt(str.substring(12, 14));
        return new Date(Date.UTC(year, month, day, hour, min, sec));
      }
      return null;
    }

    function parseExtensions(seq) {
      var exts = {};
      if (!seq || !seq.sub) return exts;
      for (var i = 0; i < seq.sub.length; i++) {
        var ext = seq.sub[i];
        if (ext.tag !== 0x30) continue;
        var oid = parseOID(ext.sub[0].content());
        var critical = ext.sub[1] && ext.sub[1].tag === 0x01 && ext.sub[1].content()[0] === 0xFF;
        var value = ext.sub[critical ? 2 : 1].content();
        exts[oid] = { critical: critical, value: parseExtensionValue(oid, value) };
      }
      return exts;
    }

    function parseExtensionValue(oid, bytes) {
      try {
        var asn1 = ASN1.parse(bytes);
        switch (oid) {
          case "2.5.29.14": return bytesToHex(asn1.content());
          case "2.5.29.35": return parseAKI(asn1);
          case "2.5.29.19": return parseBasicConstraints(asn1);
          case "2.5.29.17": return parseSAN(asn1);
          case "2.5.29.31": return parseCRLDP(asn1);
          case "2.5.29.32": return "Certificate Policies";
          case "2.5.29.37": return parseEKU(asn1);
          case "1.3.6.1.5.5.7.1.1": return parseAIA(asn1);
          case "1.3.6.1.4.1.11129.2.4.2": return "Signed Certificate Timestamp List";
          default: return "Parsed (" + bytes.length + " bytes)";
        }
      } catch (e) {
        return "Parse error: " + e.message;
      }
    }

    function parseAKI(asn1) {
      var out = {};
      if (!asn1.sub) return out;
      for (var i = 0; i < asn1.sub.length; i++) {
        var item = asn1.sub[i];
        if (item.tag === 0x80) out.keyIdentifier = bytesToHex(item.content());
        else if (item.tag === 0xA0) out.authorityCertIssuer = "Present";
        else if (item.tag === 0x82) out.authorityCertSerialNumber = bytesToHex(item.content());
      }
      return out;
    }

    function parseBasicConstraints(asn1) {
      var out = { ca: false, pathLenConstraint: null };
      if (!asn1.sub) return out;
      for (var i = 0; i < asn1.sub.length; i++) {
        var item = asn1.sub[i];
        if (item.tag === 0x01) out.ca = item.content()[0] === 0xFF;
        else if (item.tag === 0x02) out.pathLenConstraint = item.content()[0];
      }
      return out;
    }

    function parseSAN(asn1) {
      var names = [];
      if (!asn1.sub) return names;
      for (var i = 0; i < asn1.sub.length; i++) {
        var item = asn1.sub[i];
        var type = SAN_TYPES[item.tag] || "Other";
        var value = bytesToString(item.content());
        names.push(type + ": " + value);
      }
      return names;
    }

    function parseCRLDP(asn1) { return ["Distribution Point"]; }
    function parseEKU(asn1) {
      var usages = [];
      if (!asn1.sub) return usages;
      for (var i = 0; i < asn1.sub.length; i++) {
        var oid = parseOID(asn1.sub[i].content());
        usages.push(EKU_NAMES[oid] || oid);
      }
      return usages;
    }
    function parseAIA(asn1) {
      var access = [];
      if (!asn1.sub) return access;
      for (var i = 0; i < asn1.sub.length; i++) {
        var ad = asn1.sub[i];
        if (ad.tag === 0x30 && ad.sub.length >= 2) {
          var method = parseOID(ad.sub[0].content());
          var location = bytesToString(ad.sub[1].content());
          access.push(method + ": " + location);
        }
      }
      return access;
    }

    // Event listeners
    el.source.addEventListener("change", function() {
      el.pemWrapper.hidden = (this.value === "file");
      el.fileWrapper.hidden = (this.value === "pem");
    });

    el.parse.addEventListener("click", parse);
    root.querySelector("#scv-copy").addEventListener("click", function () {
      if (!el.summary.hidden) TK.copyFrom(this, this.closest(".pane").querySelector(".pane-b").innerText.trim());
    });
    el.reset.addEventListener("click", reset);

    el.drop.addEventListener("dragover", function(e) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      this.style.borderColor = "var(--signal)";
      this.style.background = "var(--signal-soft)";
    });
    el.drop.addEventListener("dragleave", function(e) {
      e.preventDefault();
      this.style.borderColor = "";
      this.style.background = "";
    });
    el.drop.addEventListener("drop", function(e) {
      e.preventDefault();
      this.style.borderColor = "";
      this.style.background = "";
      var file = e.dataTransfer.files[0];
      if (file) {
        el.file.files = e.dataTransfer.files;
        handleFile();
      }
    });

    el.file.addEventListener("change", function() {
      if (this.files[0]) {
        el.fileName.textContent = this.files[0].name + " (" + this.files[0].size + " bytes)";
        handleFile();
      }
    });

    el.drop.addEventListener("click", function() { el.file.click(); });

    function reset() {
      certificates = [];
      el.pem.value = "";
      el.file.value = "";
      el.fileName.textContent = "";
      el.pemWrapper.hidden = false;
      el.fileWrapper.hidden = true;
      el.source.value = "pem";
      el.summary.hidden = true;
      el.details.hidden = true;
      el.extensions.hidden = true;
      el.chain.hidden = true;
      el.fingerprints.hidden = true;
      el.pemOut.hidden = true;
      el.pemOut.textContent = "";
      el.disclaimer.hidden = true;
      el.empty.hidden = false;
    }

    // Full ASN.1 parser
    var ASN1 = {
      parse: function(bytes) {
        var pos = 0;
        function parse() {
          if (pos >= bytes.length) return null;
          var tag = bytes[pos++];
          var len = bytes[pos++];
          if (len & 0x80) {
            var n = len & 0x7F;
            len = 0;
            for (var i = 0; i < n; i++) {
              len = (len << 8) | bytes[pos++];
            }
          }
          var start = pos;
          pos += len;
          var content = bytes.subarray(start, start + len);
          var obj = { tag: tag, content: function() { return content; } };
          if ((tag & 0x20) || tag === 0x30) {
            var end = start + len;
            var subPos = start;
            obj.sub = [];
            while (subPos < end) {
              var savedPos = pos;
              pos = subPos;
              var child = parse();
              subPos = pos;
              if (child) obj.sub.push(child);
            }
            pos = savedPos;
          }
          return obj;
        }
        return parse();
      }
    };

    // All helper functions (parseOID, parseName, parseTime, parseExtensions, etc.)
    // are defined above in the parseDER section
  }

  TK.mount("ssl-certificate-viewer", render);
})();
