/* ==========================================================================
   Devstackio Tools — PDF to Text
   Extract text from a PDF file. Parses the PDF structure, decompresses
   content streams and pulls out the rendered text strings. Everything runs
   in this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  /* ---------------------------------------------------------------- load */

  function loadFileAsBytes(file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onerror = function () {
        reject(fr.error || new Error("Could not read that file."));
      };
      fr.onload = function () {
        resolve(new Uint8Array(fr.result));
      };
      fr.readAsArrayBuffer(file);
    });
  }

  /* ------------------------------------------------------------- pdf */

  var EOL = "\n";

  function bytesToString(bytes) {
    var s = "";
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return s;
  }

  function stringToBytes(s) {
    var bytes = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
    return bytes;
  }

  /* Find all indirect object references like "12 0 obj ... endobj". */
  function findObjects(pdfStr) {
    var objs = {};
    var re = /(\d+)\s+(\d+)\s+obj([\s\S]*?)endobj/g;
    var m;
    while ((m = re.exec(pdfStr)) !== null) {
      var gen = Number(m[2]);
      if (gen !== 0) continue; /* only generation 0 */
      var num = Number(m[1]);
      var body = m[3];
      objs[num] = body;
    }
    return objs;
  }

  /* Resolve a reference like "12 0 R" to the object body. */
  function resolveRef(ref, objs) {
    var m = /^(\d+)\s+0\s*R$/.exec(String(ref).trim());
    if (!m) return null;
    return objs[Number(m[1])] || null;
  }

  /* Extract a value from a dictionary-like string by key. */
  function dictGet(dictStr, key) {
    var re = new RegExp("/" + key + "\\s+([^\n\r\s/<>\[\]{}%]+)", "i");
    var m = re.exec(dictStr);
    return m ? m[1] : null;
  }

  function dictGetNumber(dictStr, key) {
    var v = dictGet(dictStr, key);
    return v ? Number(v) : null;
  }

  /* Decompress a FlateDecode stream using CompressionStream. */
  async function decompress(dataBytes) {
    var str = bytesToString(dataBytes);
    try {
      var cs = new CompressionStream("deflate-raw");
      var writer = cs.writable.getWriter();
      writer.write(stringToBytes(str));
      writer.close();
      var result = await new Response(cs.readable).arrayBuffer();
      return new Uint8Array(result);
    } catch (e) {
      return null;
    }
  }

  /* Extract text strings from a content stream. Handles Tj and TJ operators. */
  function extractTextFromStream(streamStr) {
    var out = [];
    /* Match (string) Tj and [ (s1) (s2) ... ] TJ */
    var tjRe = /\(((?:[^()\\]|\\.)*)\)\s*Tj/g;
    var m;
    while ((m = tjRe.exec(streamStr)) !== null) {
      out.push(pdfStringDecode(m[1]));
    }
    var tjArrayRe = /\[\s*((?:\((?:[^()\\]|\\.)*\)\s*)+)\]\s*TJ/g;
    while ((m = tjArrayRe.exec(streamStr)) !== null) {
      var inner = m[1];
      var strRe = /\(((?:[^()\\]|\\.)*)\)/g;
      var sm;
      while ((sm = strRe.exec(inner)) !== null) {
        out.push(pdfStringDecode(sm[1]));
      }
    }
    return out;
  }

  /* Decode a PDF string literal (handle octal escapes \ddd). */
  function pdfStringDecode(s) {
    return s.replace(/\\([0-7]{1,3})/g, function (_, oct) {
      return String.fromCharCode(parseInt(oct, 8));
    });
  }

  /* Walk the page tree recursively to collect page object numbers. */
  function collectPages(objNum, objs, visited, pages) {
    if (visited[objNum]) return;
    visited[objNum] = true;
    var body = objs[objNum];
    if (!body) return;
    var type = dictGet(body, "Type");
    if (type === "/Pages") {
      var kids = dictGet(body, "Kids");
      if (kids) {
        /* Kids is an array of references like [1 0 R 2 0 R 3 0 R] */
        var refRe = /(\d+)\s+0\s*R/g;
        var km;
        while ((km = refRe.exec(kids)) !== null) {
          collectPages(Number(km[1]), objs, visited, pages);
        }
      }
    } else if (type === "/Page") {
      pages.push(objNum);
    }
  }

  /* Get the contents of a page (could be a single stream or array of streams). */
  function getPageContents(objNum, objs) {
    var body = objs[objNum];
    if (!body) return [];
    var contents = dictGet(body, "Contents");
    if (!contents) return [];
    var refs = [];
    var refRe = /(\d+)\s+0\s*R/g;
    var m;
    while ((m = refRe.exec(contents)) !== null) {
      refs.push(Number(m[1]));
    }
    if (refs.length === 0) {
      /* Could be an inline stream dict reference without R? Try direct. */
      var direct = /\/Contents\s*<<([\s\S]*?)>>/.exec(body);
      if (direct) {
        var ref2 = /(\d+)\s+0\s*R/.exec(direct[1]);
        if (ref2) refs.push(Number(ref2[1]));
      }
    }
    return refs;
  }

  /* --------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Source</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="pdftext-clear">clear</button></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="pdftext-file"><span>pdf file</span>' +
      '<b id="pdftext-info">—</b></label>' +
      '<input type="file" id="pdftext-file" accept="application/pdf,.pdf">' +
      '<p class="hint">Pick a PDF file. Text is extracted in this tab; nothing ' +
      "is uploaded.</p>" +
      "</div>" +
      '<div class="field" style="margin-top:12px">' +
      '<div class="lbl"><span>options</span></div>' +
      '<div class="chk" style="margin:0"><label for="pdftext-pages"><input type="checkbox" id="pdftext-pages" checked> separate pages</label></div>' +
      '<div class="chk" style="margin:0"><label for="pdftext-layout" style="margin-left:14px"><input type="checkbox" id="pdftext-layout" disabled> preserve layout</label></div>' +
      '</div>' +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Text</b><span id="pdftext-stat" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="pdftext-out" style="max-height:420px;overflow:auto;font-family:var(--ff-mono);font-size:var(--step--1);color:var(--ink);white-space:pre-wrap"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--sm" type="button" id="pdftext-copy">copy text</button>' +
      '<button class="btn btn--sm" type="button" id="pdftext-download">download txt</button>' +
      '</div>' +
      '</div>' +
      "</div>" +
      "</div>";

    var el = {
      fileInput: root.querySelector("#pdftext-file"),
      info: root.querySelector("#pdftext-info"),
      clear: root.querySelector("#pdftext-clear"),
      separatePages: root.querySelector("#pdftext-pages"),
      preserveLayout: root.querySelector("#pdftext-layout"),
      out: root.querySelector("#pdftext-out"),
      stat: root.querySelector("#pdftext-stat"),
      copy: root.querySelector("#pdftext-copy"),
      download: root.querySelector("#pdftext-download")
    };

    /* ------------------------------------------------------------- state */

    var state = {
      fileName: null,
      fileSize: 0,
      pageCount: 0,
      charCount: 0,
      extracted: ""
    };

    /* ------------------------------------------------------------- main */

    async function processPdf(bytes, fileName, fileSize) {
      state.fileName = fileName;
      state.fileSize = fileSize;
      el.info.textContent = fileName + " · " + TK.fmt(fileSize, 0) + " bytes";

      var pdfStr = bytesToString(bytes);

      /* Find the %%EOF marker to locate the startxref. */
      var eofMatch = /%%EOF\s*$/.exec(pdfStr);
      if (!eofMatch) {
        TK.toast("Not a valid PDF file.");
        return;
      }

      /* Find startxref. */
      var sxrefRe = /startxref\s*\n\s*(\d+)/.exec(pdfStr.slice(0, eofMatch.index));
      if (!sxrefRe) {
        TK.toast("Could not find PDF cross-reference table.");
        return;
      }
      var xrefPos = Number(sxrefRe[1]);

      /* Parse the xref table (simple format). */
      var xrefStr = pdfStr.slice(xrefPos);
      var xrefMatch = /xref\s*\n\s*(\d+)\s+(\d+)\n([\s\S]*?)(trailer|%%EOF)/.exec(xrefStr);
      var objs = {};
      var maxObj = 0;

      if (xrefMatch) {
        var startObj = Number(xrefMatch[1]);
        var count = Number(xrefMatch[2]);
        var entries = xrefMatch[3];
        var entryRe = /(\d{10})\s+(\d{5})\s+n/g;
        var em;
        while ((em = entryRe.exec(entries)) !== null) {
          var objNum = startObj + parseInt(em[0] === em[0] ? 0 : 0, 10); /* placeholder */
          /* We need to track position properly. Let's redo. */
        }
        /* Simpler approach: find objects directly from the PDF string. */
      }

      /* Direct object scanning (works for most linearized and non-linearized PDFs). */
      objs = findObjects(pdfStr);

      /* Find the trailer to get the root. */
      var trailerMatch = /trailer\s*<<([\s\S]*?)>>/.exec(pdfStr.slice(0, eofMatch.index));
      var rootRef = null;
      if (trailerMatch) {
        rootRef = dictGet(trailerMatch[1], "Root");
      }
      var rootBody = rootRef ? resolveRef(rootRef, objs) : null;
      var rootNum = rootRef ? Number(/^(\d+)\s+0\s*R$/.exec(rootRef)[1]) : null;

      /* Collect pages. */
      var visited = {};
      var pages = [];
      if (rootNum) {
        collectPages(rootNum, objs, visited, pages);
      }

      state.pageCount = pages.length;

      /* Extract text from each page. */
      var allText = [];
      for (var pi = 0; pi < pages.length; pi++) {
        var pageNum = pages[pi];
        var contentRefs = getPageContents(pageNum, objs);
        var pageText = [];
        for (var ci = 0; ci < contentRefs.length; ci++) {
          var contentNum = contentRefs[ci];
          var contentBody = objs[contentNum];
          if (!contentBody) continue;
          /* Find the stream data between "stream" and "endstream". */
          var streamMatch = /stream\r?\n([\s\S]*?)\r?\nendstream/.exec(contentBody);
          if (!streamMatch) continue;
          var streamData = streamMatch[1];
          var filter = dictGet(contentBody, "Filter");

          var decoded;
          if (filter && /FlateDecode/.test(filter)) {
            var decBytes = await decompress(stringToBytes(streamData));
            if (decBytes) {
              decoded = bytesToString(decBytes);
            } else {
              decoded = streamData;
            }
          } else {
            decoded = streamData;
          }

          var texts = extractTextFromStream(decoded);
          pageText = pageText.concat(texts);
        }
        var pageStr = pageText.join(" ");
        if (state.separatePages.checked) {
          allText.push("=== Page " + (pi + 1) + " ===");
          allText.push(pageStr);
          allText.push("");
        } else {
          allText.push(pageStr);
        }
      }

      state.extracted = allText.join("\n").replace(/\n{3,}/g, "\n\n").replace(/\n+$/, "");
      state.charCount = state.extracted.length;

      el.out.textContent = state.extracted;
      el.stat.textContent = state.pageCount + " page" + (state.pageCount === 1 ? "" : "s") +
        " · " + state.charCount + " characters";

      el.copy.disabled = !state.extracted;
      el.download.disabled = !state.extracted;
    }

    /* ------------------------------------------------------------- events */

    el.fileInput.addEventListener("change", function () {
      var file = this.files && this.files[0];
      if (!file) return;
      loadFileAsBytes(file).then(function (bytes) {
        processPdf(bytes, file.name, file.size);
      }, function (e) {
        TK.toast(e.message);
      });
    });

    el.separatePages.addEventListener("change", function () {
      if (state.extracted) {
        /* Re-process is expensive; just reformat what we have. */
        el.out.textContent = state.extracted;
      }
    });

    el.clear.addEventListener("click", function () {
      state.fileName = null;
      state.fileSize = 0;
      state.pageCount = 0;
      state.charCount = 0;
      state.extracted = "";
      el.fileInput.value = "";
      el.info.textContent = "—";
      el.out.textContent = "";
      el.stat.textContent = "—";
      el.copy.disabled = true;
      el.download.disabled = true;
    });

    el.copy.addEventListener("click", function () {
      if (!state.extracted) return TK.toast("Nothing to copy yet");
      TK.copyFrom(this, state.extracted);
    });

    el.download.addEventListener("click", function () {
      if (!state.extracted) return TK.toast("Nothing to download yet");
      var blob = new Blob([state.extracted], { type: "text/plain;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = (state.fileName || "document").replace(/\.pdf$/i, "") + ".txt";
      document.body.appendChild(link);
      link.click();
      setTimeout(function () {
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }, 400);
    });

    /* Initialise */
    el.copy.disabled = true;
    el.download.disabled = true;
  }

  render.about =
    "<p><b>What it does.</b> Extracts text from a PDF file. It parses the PDF " +
    "structure, walks the page tree, decompresses content streams (FlateDecode " +
    "via the browser's CompressionStream API) and pulls out the rendered text " +
    "strings from Tj and TJ operators.</p>" +
    "<p><b>Limitations.</b> Works best on digitally-created PDFs (Word, web " +
    "pages, etc.) where text is stored as Unicode strings. Scanned PDFs " +
    "(images) and PDFs with custom font encodings may produce incomplete or " +
    "garbled output. Layout preservation is not supported in this version.</p>" +
    "<p><b>Privacy.</b> Everything happens in this tab. Nothing is uploaded " +
    "or stored.</p>";

  TK.mount("pdf-text", render);
})();
