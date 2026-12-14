/* ==========================================================================
   DevstackIO Tools — image and Base64
   Turn an image file into a data URL or raw Base64, and turn Base64 back
   into a downloadable image. Everything happens in this tab.
   ========================================================================== */

(function () {
  "use strict";

  var EXT = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/gif": "gif",
    "image/webp": "webp",
    "image/avif": "avif",
    "image/bmp": "bmp",
    "image/svg+xml": "svg",
    "image/x-icon": "ico"
  };

  var SAMPLE =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

  function baseName(name) {
    return String(name || "image").replace(/\.[^.]+$/, "") || "image";
  }

  function payloadOf(dataUrl) {
    var i = String(dataUrl).indexOf(",");
    return i === -1 ? String(dataUrl) : String(dataUrl).slice(i + 1);
  }

  function wrapText(text, width) {
    if (!width) return text;
    var out = [];
    for (var i = 0; i < text.length; i += width) {
      out.push(text.slice(i, i + width));
    }
    return out.join("\n");
  }

  function ascii(bytes, start, length) {
    var s = "";
    for (var i = 0; i < length; i++) {
      s += String.fromCharCode(bytes[start + i] || 0);
    }
    return s;
  }

  function sniffMime(bytes) {
    if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 &&
      bytes[2] === 0x4e && bytes[3] === 0x47) {
      return "image/png";
    }
    if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return "image/jpeg";
    }
    if (bytes.length >= 6 && ascii(bytes, 0, 4) === "GIF8") {
      return "image/gif";
    }
    if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") {
      return "image/webp";
    }
    if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
      return "image/bmp";
    }
    if (bytes.length >= 4 && bytes[0] === 0 && bytes[1] === 0 && bytes[2] === 1 && bytes[3] === 0) {
      return "image/x-icon";
    }
    if (bytes.length >= 12 && ascii(bytes, 4, 4) === "ftyp") {
      var brand = ascii(bytes, 8, 4);
      if (brand === "avif" || brand === "avis") return "image/avif";
    }
    if (bytes.length >= 12) {
      var head = "";
      try {
        head = new TextDecoder().decode(bytes.slice(0, 256)).trim().toLowerCase();
      } catch (e) {
        head = "";
      }
      if (head.indexOf("<svg") > -1) return "image/svg+xml";
    }
    return "";
  }

  function parseBase64(raw) {
    var text = String(raw == null ? "" : raw).trim();
    if (!text) return { error: "Paste Base64 or a data URL to decode." };

    var mime = "";
    var payload;
    /* RFC 2397 allows media-type parameters before ;base64, as in
       data:image/svg+xml;charset=utf-8;base64,... — the old pattern only
       accepted a bare type and then treated the whole URL as raw Base64. */
    var dataUrl = /^data:([^,]*),([\s\S]*)$/i.exec(text);
    if (dataUrl) {
      var meta = dataUrl[1];
      if (!/;base64$/i.test(meta)) {
        return { error: "That data URL is not Base64 encoded. Only data URLs with ;base64 are supported." };
      }
      mime = meta.split(";")[0].toLowerCase();
      payload = dataUrl[2];
    } else {
      payload = text;
    }

    payload = payload.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
    if (!payload) return { error: "The Base64 payload is empty." };
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(payload)) {
      return { error: "That is not valid Base64. Use A-Z, a-z, 0-9, + and /, with at most two = at the end." };
    }
    if (payload.length % 4 === 1) {
      return { error: "The Base64 length is wrong: a payload cannot leave a single leftover character." };
    }
    while (payload.length % 4 !== 0) payload += "=";

    var binary;
    try {
      binary = atob(payload);
    } catch (e) {
      return { error: "That Base64 could not be decoded." };
    }

    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

    var sniffed = sniffMime(bytes);
    if (!mime) mime = sniffed;
    if (mime === "image/jpg") mime = "image/jpeg";

    return {
      mime: mime,
      bytes: bytes,
      payloadLength: payload.length,
      sniffed: sniffed
    };
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Image and Base64</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<div class="lbl"><span>direction</span></div>' +
      '<div class="seg" role="group" aria-label="Conversion direction">' +
      '<button type="button" id="image-base64-mode-encode" aria-pressed="true">image to Base64</button>' +
      '<button type="button" id="image-base64-mode-decode" aria-pressed="false">Base64 to image</button>' +
      "</div>" +
      "</div>" +

      '<div id="image-base64-encode-panel">' +
      '<label class="drop" id="image-base64-drop" for="image-base64-file">' +
      "<b>Drop an image here</b>" +
      "<span>or click to choose one &middot; nothing leaves this tab</span>" +
      '<input type="file" id="image-base64-file" accept="image/*">' +
      "</label>" +
      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="image-base64-prefix" checked> include the data URL prefix</label>' +
      '<label class="chk"><input type="checkbox" id="image-base64-wrap"> line breaks every 76 characters</label>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span id="image-base64-output-title">encoded image</span><b id="image-base64-output-label">data URL</b></div>' +
      '<textarea class="tinp" id="image-base64-output" rows="8" readonly aria-labelledby="image-base64-output-title image-base64-output-label" placeholder="Choose an image to encode."></textarea>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="image-base64-copy">copy</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="image-base64-download">download .txt</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="image-base64-clear">clear</button>' +
      "</div>" +
      "</div>" +

      '<div id="image-base64-decode-panel" style="display:none">' +
      '<div class="field">' +
      '<label class="lbl" for="image-base64-input"><span>Base64 or data URL</span></label>' +
      '<textarea class="tinp" id="image-base64-input" rows="8" spellcheck="false" placeholder="Paste data:image/png;base64,... or the raw Base64 payload."></textarea>' +
      '<div class="hint">Whitespace, line breaks and the URL-safe - and _ characters are accepted.</div>' +
      "</div>" +
      '<div class="samples">' +
      '<button class="chip" type="button" id="image-base64-sample">1 × 1 PNG sample</button>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="image-base64-decode-clear">clear</button>' +
      "</div>" +
      "</div>" +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="image-base64-decode-download">download image</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="callout" data-tone="bad" id="image-base64-error" hidden><span id="image-base64-error-text"></span></div>' +
      '<div class="callout" id="image-base64-empty">No image yet. Choose a file or paste Base64 to start.</div>' +
      '<div id="image-base64-preview-wrap" style="display:none">' +
      '<div class="lbl"><span>preview</span><b id="image-base64-dims">—</b></div>' +
      '<img id="image-base64-preview" alt="Preview of the converted image" style="display:block;max-width:100%;height:auto;border:var(--hairline);border-radius:var(--radius);background:var(--panel-3)">' +
      "</div>" +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><b id="image-base64-name">—</b><span>file</span></div>' +
      '<div class="stat"><b id="image-base64-type">—</b><span>type</span></div>' +
      '<div class="stat"><b id="image-base64-size">—</b><span>original size</span></div>' +
      '<div class="stat"><b id="image-base64-b64size">—</b><span>Base64 characters</span></div>' +
      '<div class="stat"><b id="image-base64-overhead">—</b><span>Base64 overhead</span></div>' +
      '<div class="stat"><b id="image-base64-urlsize">—</b><span>data URL characters</span></div>' +
      "</div>" +
      '<div class="note" id="image-base64-note">Base64 makes a file about a third larger. A data URL adds the media type and the word base64 in front of the payload.</div>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      modeEncode: root.querySelector("#image-base64-mode-encode"),
      modeDecode: root.querySelector("#image-base64-mode-decode"),
      encodePanel: root.querySelector("#image-base64-encode-panel"),
      decodePanel: root.querySelector("#image-base64-decode-panel"),
      drop: root.querySelector("#image-base64-drop"),
      file: root.querySelector("#image-base64-file"),
      prefix: root.querySelector("#image-base64-prefix"),
      wrap: root.querySelector("#image-base64-wrap"),
      output: root.querySelector("#image-base64-output"),
      outputLabel: root.querySelector("#image-base64-output-label"),
      copy: root.querySelector("#image-base64-copy"),
      download: root.querySelector("#image-base64-download"),
      clear: root.querySelector("#image-base64-clear"),
      input: root.querySelector("#image-base64-input"),
      sample: root.querySelector("#image-base64-sample"),
      decodeClear: root.querySelector("#image-base64-decode-clear"),
      decodeDownload: root.querySelector("#image-base64-decode-download"),
      error: root.querySelector("#image-base64-error"),
      errorText: root.querySelector("#image-base64-error-text"),
      empty: root.querySelector("#image-base64-empty"),
      previewWrap: root.querySelector("#image-base64-preview-wrap"),
      preview: root.querySelector("#image-base64-preview"),
      dims: root.querySelector("#image-base64-dims"),
      name: root.querySelector("#image-base64-name"),
      type: root.querySelector("#image-base64-type"),
      size: root.querySelector("#image-base64-size"),
      b64size: root.querySelector("#image-base64-b64size"),
      overhead: root.querySelector("#image-base64-overhead"),
      urlsize: root.querySelector("#image-base64-urlsize"),
      note: root.querySelector("#image-base64-note")
    };

    var encodeState = { dataUrl: "", file: null, dims: "—" };
    var decodeState = { url: "", blob: null, name: "decoded-image" };
    var lastEncode = "";

    function showError(message) {
      el.error.hidden = false;
      el.errorText.textContent = message;
    }

    function hideError() {
      el.error.hidden = true;
    }

    function resetStats() {
      el.name.textContent = "—";
      el.type.textContent = "—";
      el.size.textContent = "—";
      el.b64size.textContent = "—";
      el.overhead.textContent = "—";
      el.urlsize.textContent = "—";
      el.dims.textContent = "—";
    }

    function setPreview(url) {
      el.preview.src = url;
      el.previewWrap.style.display = "";
      el.empty.style.display = "none";
    }

    function updateEncodeOutput() {
      if (!encodeState.dataUrl) {
        el.output.value = "";
        lastEncode = "";
        return;
      }
      var text = el.prefix.checked ? encodeState.dataUrl : payloadOf(encodeState.dataUrl);
      text = wrapText(text, el.wrap.checked ? 76 : 0);
      el.output.value = text;
      el.outputLabel.textContent = el.prefix.checked ? "data URL" : "base64";
      lastEncode = text;
    }

    function encodeStats(file) {
      var payload = payloadOf(encodeState.dataUrl);
      el.name.textContent = file.name || "image";
      el.type.textContent = file.type || "unknown";
      el.size.textContent = TK.bytes(file.size);
      el.b64size.textContent = String(payload.length);
      el.urlsize.textContent = String(encodeState.dataUrl.length);
      el.overhead.textContent = file.size > 0
        ? ((payload.length - file.size) / file.size * 100).toFixed(1) + "%"
        : "—";
      el.dims.textContent = "—";
    }

    function takeFile(file) {
      if (!file) return;
      if (!/^image\//.test(file.type) && !/\.(png|jpe?g|gif|webp|avif|bmp|svg|ico)$/i.test(file.name)) {
        showError("That file is not an image. Pick a PNG, JPEG, WebP, GIF, AVIF, BMP, SVG or ICO file.");
        return;
      }
      hideError();
      var reader = new FileReader();
      reader.onload = function () {
        encodeState.dataUrl = String(reader.result || "");
        encodeState.file = file;
        encodeState.dims = "—";
        encodeStats(file);
        updateEncodeOutput();
        el.preview.onload = function () {
          encodeState.dims = el.preview.naturalWidth + " × " + el.preview.naturalHeight;
          el.dims.textContent = encodeState.dims;
        };
        el.preview.onerror = function () {
          encodeState.dims = "could not be displayed";
          el.dims.textContent = encodeState.dims;
        };
        setPreview(encodeState.dataUrl);
      };
      reader.onerror = function () {
        showError("That file could not be read. Try another copy of it.");
      };
      reader.readAsDataURL(file);
    }

    function setMode(next) {
      el.modeEncode.setAttribute("aria-pressed", next === "encode" ? "true" : "false");
      el.modeDecode.setAttribute("aria-pressed", next === "decode" ? "true" : "false");
      el.encodePanel.style.display = next === "encode" ? "" : "none";
      el.decodePanel.style.display = next === "decode" ? "" : "none";
      el.download.style.display = next === "encode" ? "" : "none";
      el.decodeDownload.style.display = next === "decode" ? "" : "none";
      el.note.textContent = next === "encode"
        ? "Base64 makes a file about a third larger. A data URL adds the media type and the word base64 in front of the payload."
        : "The type is read from the data URL prefix when there is one, otherwise it is sniffed from the file signature. Nothing is uploaded.";
      hideError();
      if (next === "encode") {
        el.decodeDownload.disabled = true;
        if (!encodeState.dataUrl) {
          el.previewWrap.style.display = "none";
          el.empty.style.display = "";
          el.empty.textContent = "No image yet. Choose a file to encode.";
          resetStats();
        } else {
          encodeStats(encodeState.file);
          setPreview(encodeState.dataUrl);
          el.dims.textContent = encodeState.dims;
        }
      } else {
        if (decodeState.url) {
          setPreview(decodeState.url);
          el.dims.textContent = decodeState.dims || "—";
          el.name.textContent = decodeState.name;
          el.type.textContent = decodeState.mime || "unknown";
          el.size.textContent = TK.bytes(decodeState.bytes ? decodeState.bytes.length : 0);
          el.b64size.textContent = String(decodeState.payloadLength || "—");
          el.overhead.textContent = "—";
          el.urlsize.textContent = String(decodeState.inputLength || "—");
          el.decodeDownload.disabled = false;
        } else {
          el.previewWrap.style.display = "none";
          el.empty.style.display = "";
          el.empty.textContent = "No image yet. Paste Base64 to decode.";
          resetStats();
        }
      }
    }

    function decode() {
      var parsed = parseBase64(el.input.value);
      if (parsed.error) {
        showError(parsed.error);
        el.decodeDownload.disabled = true;
        decodeState = { url: "", blob: null, name: "decoded-image" };
        el.previewWrap.style.display = "none";
        el.empty.style.display = "";
        el.empty.textContent = "No decoded image yet.";
        resetStats();
        return;
      }
      hideError();
      if (decodeState.url) URL.revokeObjectURL(decodeState.url);

      var mime = parsed.mime || "application/octet-stream";
      var blob = new Blob([parsed.bytes], { type: mime });
      var url = URL.createObjectURL(blob);
      var ext = EXT[mime] || "bin";
      decodeState = {
        url: url,
        blob: blob,
        name: "decoded-image." + ext,
        mime: mime,
        bytes: parsed.bytes,
        payloadLength: parsed.payloadLength,
        inputLength: String(el.input.value.trim()).length,
        dims: "—"
      };

      el.preview.onload = function () {
        var dims = el.preview.naturalWidth + " × " + el.preview.naturalHeight;
        if (mime === "image/svg+xml" && (!el.preview.naturalWidth || !el.preview.naturalHeight)) {
          dims = "vector";
        }
        decodeState.dims = dims;
        el.dims.textContent = dims;
      };
      el.preview.onerror = function () {
        decodeState.dims = "not a displayable image";
        el.dims.textContent = decodeState.dims;
      };
      setPreview(url);

      el.name.textContent = decodeState.name;
      el.type.textContent = mime;
      el.size.textContent = TK.bytes(parsed.bytes.length);
      el.b64size.textContent = String(parsed.payloadLength);
      el.overhead.textContent = "—";
      el.urlsize.textContent = String(decodeState.inputLength);
      el.decodeDownload.disabled = false;

      if (!parsed.sniffed && mime === "application/octet-stream") {
        el.note.textContent = "The bytes decoded, but they do not match a known image signature. The download is offered as a binary file.";
      } else {
        el.note.textContent = "The type is read from the data URL prefix when there is one, otherwise it is sniffed from the file signature. Nothing is uploaded.";
      }
    }

    el.modeEncode.addEventListener("click", function () { setMode("encode"); });
    el.modeDecode.addEventListener("click", function () { setMode("decode"); });

    el.file.addEventListener("change", function () {
      takeFile(el.file.files && el.file.files[0]);
    });

    ["dragenter", "dragover"].forEach(function (ev) {
      el.drop.addEventListener(ev, function (e) {
        e.preventDefault();
        el.drop.setAttribute("data-over", "true");
      });
    });
    ["dragleave", "drop"].forEach(function (ev) {
      el.drop.addEventListener(ev, function (e) {
        e.preventDefault();
        el.drop.removeAttribute("data-over");
      });
    });
    el.drop.addEventListener("drop", function (e) {
      var dt = e.dataTransfer;
      if (!dt) return;
      var file = dt.files && dt.files[0];
      if (file) takeFile(file);
    });

    el.prefix.addEventListener("change", updateEncodeOutput);
    el.wrap.addEventListener("change", updateEncodeOutput);

    el.copy.addEventListener("click", function () {
      if (!lastEncode) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copy, lastEncode);
    });

    el.download.addEventListener("click", function () {
      if (!lastEncode) return TK.toast("Nothing to download yet");
      var name = encodeState.file ? baseName(encodeState.file.name) : "image";
      TK.download(name + ".base64.txt", lastEncode, "text/plain");
    });

    /* Open image from disk via File System Access API (Chromium). */
    el.file.addEventListener("click", function () {
      /* Re-click on the file input after a previous selection; reset so
         the same file can be picked again. */
      el.file.value = "";
    });
    var openFromDisk = document.createElement("button");
    openFromDisk.type = "button";
    openFromDisk.className = "btn btn--quiet btn--sm";
    openFromDisk.textContent = "open from disk…";
    openFromDisk.title = "Open an image directly from disk (Chromium)";
    openFromDisk.addEventListener("click", function () {
      if (!TK.chromium.fileSystem) {
        el.file.click();
        return;
      }
      window.showOpenFilePicker({
        types: [{ description: "Image files", accept: { "image/*": [".png",".jpg",".jpeg",".gif",".webp",".avif",".bmp",".svg",".ico"] } }],
        multiple: false
      }).then(function (handles) {
        if (!handles.length) return;
        return handles[0].getFile();
      }).then(function (file) {
        takeFile(file);
      }).catch(function (err) {
        if (err.name !== "AbortError") TK.toast("Could not open file: " + err.message);
      });
    });
    el.drop.parentNode.insertBefore(openFromDisk, el.drop.nextSibling);

    /* Share decoded image via Web Share API (Chromium/Android). */
    el.decodeDownload.addEventListener("click", function () {
      if (!decodeState.url) return TK.toast("Nothing to share yet");
      if (navigator.share) {
        fetch(decodeState.url).then(function (r) { return r.blob(); }).then(function (blob) {
          var file = new File([blob], decodeState.name, { type: decodeState.mime || "application/octet-stream" });
          navigator.share({ files: [file], title: decodeState.name, text: "Decoded image from DevstackIO Tools" }).catch(function () {});
        }).catch(function () {
          TK.download(decodeState.name, decodeState.blob, decodeState.mime || "application/octet-stream");
        });
      } else {
        TK.download(decodeState.name, decodeState.blob, decodeState.mime || "application/octet-stream");
      }
    });

    el.clear.addEventListener("click", function () {
      encodeState = { dataUrl: "", file: null, dims: "—" };
      el.file.value = "";
      el.output.value = "";
      lastEncode = "";
      el.previewWrap.style.display = "none";
      el.empty.style.display = "";
      el.empty.textContent = "No image yet. Choose a file to encode.";
      resetStats();
      hideError();
      el.file.focus();
    });

    el.input.addEventListener("input", TK.debounce(decode, 160));

    el.sample.addEventListener("click", function () {
      el.input.value = SAMPLE;
      decode();
    });

    el.decodeClear.addEventListener("click", function () {
      el.input.value = "";
      if (decodeState.url) URL.revokeObjectURL(decodeState.url);
      decodeState = { url: "", blob: null, name: "decoded-image" };
      el.previewWrap.style.display = "none";
      el.empty.style.display = "";
      el.empty.textContent = "No image yet. Paste Base64 to decode.";
      el.decodeDownload.disabled = true;
      resetStats();
      hideError();
      el.input.focus();
    });

    el.decodeDownload.addEventListener("click", function () {
      if (!decodeState.blob) return TK.toast("Nothing to download yet");
      TK.download(decodeState.name, decodeState.blob);
    });

    el.decodeDownload.disabled = true;
    setMode("encode");
  }

  render.about =
    "<p><b>What Base64 is.</b> Base64 rewrites every three bytes as four " +
    "printable characters, so binary data can travel through text-only " +
    "channels such as JSON, CSS and email. The output is about a third " +
    "larger than the file. A data URL puts a media type in front of the " +
    "payload, as in <span class=\"mono\">data:image/png;base64,...</span>, " +
    "which a browser can render directly.</p>" +
    "<p><b>Both directions.</b> The encode side reads the file with " +
    "FileReader and reports the original size, the Base64 length and the " +
    "real overhead. The decode side accepts a full data URL or a raw " +
    "payload, ignores whitespace and accepts the URL-safe - and _ " +
    "characters. When the prefix is missing, the image type is sniffed from " +
    "the file signature: PNG, JPEG, GIF, WebP, AVIF, BMP, ICO and SVG are " +
    "recognised. Malformed Base64 is reported instead of being half " +
    "decoded.</p>" +
    "<p><b>Privacy.</b> The file is read and encoded in this tab. Nothing is " +
    "uploaded, logged or stored.</p>";

  TK.mount("image-base64", render);
})();
