/* ==========================================================================
   DevstackIO Tools — shared PDF operations (global: PDFOps)
   Thin wrapper around vendored pdf-lib (window.PDFLib) for client-side PDF
   manipulation: load, merge, split, remove, extract, rotate, unlock,
   protect, save. Everything runs in this tab; nothing is uploaded.

   References
   - pdf-lib: https://pdf-lib.js.org/  (Apache-2.0, vendored under
     assets/js/vendor/pdf-lib/ with LICENSE and README)
   ========================================================================== */

(function () {
  "use strict";

  var PDFLib = window.PDFLib;
  var PDFDocument = PDFLib && PDFLib.PDFDocument;

  if (!PDFDocument || typeof PDFDocument.load !== "function") {
    throw new Error(
      "pdf-lib is not available. Load assets/js/vendor/pdf-lib/pdf-lib.min.js " +
      "before assets/js/lib/pdf-ops.js."
    );
  }

  /* ---------------------------------------------------------------- read */

  /* Read a File into Uint8Array bytes. */
  function readBytes(file) {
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

  /* ---------------------------------------------------------------- load */

  /* Load a PDF from bytes. When the PDF is protected by an open password,
     pass it as the second argument so pdf-lib can decrypt while loading. */
  function load(bytes, password) {
    var opts = password ? { password: password } : undefined;
    return PDFDocument.load(bytes, opts);
  }

  /* Create a blank PDF document. */
  function create() {
    return PDFDocument.create();
  }

  /* ------------------------------------------------------------- info */

  /* Number of pages in the document. */
  function pageCount(doc) {
    return doc.getPages().length;
  }

  /* True when the document is password-protected. */
  function isPassword(doc) {
    return !!doc.isPassword;
  }

  /* Page size (width, height in points) for each page. */
  function pageSizes(doc) {
    return doc.getPages().map(function (page) {
      var size = page.getSize();
      return { width: size.width, height: size.height };
    });
  }

  /* ------------------------------------------------------------- pages */

  /* Copy one page from a source document into a destination document and
     append it. Returns the copied page object in the destination. */
  function copyPageInto(dest, src, page) {
    var idx = src.getPages().indexOf(page);
    if (idx === -1) throw new Error("Page not found in source document.");
    var copied = dest.copyPages(src, [idx]);
    dest.addPage(copied[0]);
    return copied[0];
  }

  /* Merge several documents into one, appending every page in document order.
     Returns a promise for a new document. */
  async function merge(docs) {
    if (!docs || docs.length === 0) throw new Error("No documents to merge.");
    var out = await PDFDocument.create();
    for (var i = 0; i < docs.length; i++) {
      var pages = docs[i].getPages();
      for (var j = 0; j < pages.length; j++) await copyPageInto(out, docs[i], pages[j]);
    }
    return out;
  }

  /* Split a document into several documents.
     - ranges: array of { from, to } (1-based inclusive). When omitted or
       empty, each page becomes its own document.
     Returns a promise for an array of documents. */
  async function split(doc, ranges) {
    var pages = doc.getPages();
    var result = [];
    async function build(selected) {
      var d = await PDFDocument.create();
      for (var i = 0; i < selected.length; i++) await copyPageInto(d, doc, selected[i]);
      return d;
    }
    if (ranges && ranges.length > 0) {
      for (var r = 0; r < ranges.length; r++) {
        var range = ranges[r];
        var from = Math.max(1, Number(range.from) || 1) - 1;
        var to = Math.min(pages.length, Number(range.to) || pages.length) - 1;
        if (from > to) continue;
        var selected = [];
        for (var i = from; i <= to; i++) selected.push(pages[i]);
        result.push(await build(selected));
      }
    } else {
      for (var i = 0; i < pages.length; i++) result.push(await build([pages[i]]));
    }
    return result;
  }

  /* Remove pages at the given 0-based indexes. Returns a promise for a new document. */
  async function removePages(doc, indexes) {
    var pages = doc.getPages();
    var removeSet = {};
    for (var i = 0; i < indexes.length; i++) removeSet[indexes[i]] = true;
    var out = await PDFDocument.create();
    for (var i = 0; i < pages.length; i++) {
      if (!removeSet[i]) await copyPageInto(out, doc, pages[i]);
    }
    return out;
  }

  /* Extract pages at the given 0-based indexes into a new document.
     Returns a promise for a new document. */
  async function extractPages(doc, indexes) {
    var pages = doc.getPages();
    var out = await PDFDocument.create();
    for (var i = 0; i < indexes.length; i++) {
      var idx = indexes[i];
      if (idx >= 0 && idx < pages.length) await copyPageInto(out, doc, pages[idx]);
    }
    return out;
  }

  /* Rotate pages at the given 0-based indexes by degrees (90, 180 or 270).
     Returns the same document (mutated). */
  function rotatePages(doc, indexes, degrees) {
    var pages = doc.getPages();
    for (var i = 0; i < indexes.length; i++) {
      var idx = indexes[i];
      if (idx >= 0 && idx < pages.length) pages[idx].setRotation(degrees);
    }
    return doc;
  }

  /* ------------------------------------------------------------- security */

  /* Protect the document with an open (user) password, an optional owner
     password, and optional permissions. Returns the same document. */
  function protect(doc, userPassword, ownerPassword, permissions) {
    if (!userPassword) throw new Error("A password is required to protect a PDF.");
    doc.enablePassword(userPassword, ownerPassword || "", permissions || {});
    return doc;
  }

  /* Remove password security from the document using the current password.
     Returns the same document. */
  function unlock(doc, password) {
    if (!doc.isPassword) return doc;
    doc.disablePassword(password);
    return doc;
  }

  /* --------------------------------------------------------------- save */

  /* Save the document to a Uint8Array of PDF bytes. */
  function save(doc) {
    return doc.save();
  }

  /* --------------------------------------------------------------- export */

  window.PDFOps = {
    readBytes: readBytes,
    load: load,
    create: create,
    pageCount: pageCount,
    isPassword: isPassword,
    pageSizes: pageSizes,
    merge: merge,
    split: split,
    removePages: removePages,
    extractPages: extractPages,
    rotatePages: rotatePages,
    protect: protect,
    unlock: unlock,
    save: save
  };
})();
