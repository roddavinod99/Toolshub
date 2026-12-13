/* ==========================================================================
   Devstackio Tools — PAN Card Photo & Signature Resizer
   The NSDL/UTIITSL application sizes: a 213 px square photo and a 45 × 20 mm
   signature, both under a KB ceiling.
   ========================================================================== */

(function () {
  "use strict";

  var render = DevPhoto.tool({
    id: "panr",
    presets: TB_PHOTO_SPECS.pan
  });

  render.about =
    "<p><b>What it does.</b> Produces the two images a PAN application asks " +
    "for. The photograph is a square, 213 &times; 213 pixels, and the " +
    "signature is 45 &times; 20 mm printed &mdash; 531 &times; 236 pixels at " +
    "300 dpi. Both are JPEG, and both are squeezed under the KB ceiling you " +
    "set by lowering the encoder quality until the file fits.</p>" +
    "<p><b>Signature.</b> Sign on unlined white paper in black ink, photograph " +
    "it straight on in even light, then crop to the signature with the " +
    "&ldquo;whole picture&rdquo; fit so no stroke is cut off. A signature that " +
    "touches the frame edge is often rejected.</p>" +
    "<p><b>What is not included.</b> This tool only prepares the images. It " +
    "does not fill the form, does not sign anything, and has no connection to " +
    "the PAN portal.</p>" +
    "<p><b>Privacy.</b> Both files are processed in this tab. Nothing is " +
    "uploaded &mdash; which matters, because a signature is as sensitive as a " +
    "fingerprint.</p>";

  TK.mount("pan-photo-resizer", render);
})();
