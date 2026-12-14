/* ==========================================================================
   DevstackIO Tools — SSC Photo & Signature Resizer
   100 × 120 px photo and 100 × 60 px signature, both with the KB window the
   SSC application enforces on both ends.
   ========================================================================== */

(function () {
  "use strict";

  var render = DevPhoto.tool({
    id: "sscr",
    presets: TB_PHOTO_SPECS.ssc
  });

  render.about =
    "<p><b>What it does.</b> Resizes the SSC photograph to 100 &times; 120 " +
    "pixels and the signature to 100 &times; 60 pixels, and keeps each one " +
    "inside its KB window &mdash; 20&ndash;50 KB for the photo and " +
    "10&ndash;20 KB for the signature.</p>" +
    "<p><b>Both ends matter.</b> The SSC application rejects a file that is " +
    "too small as well as one that is too big, so this tool reports a file " +
    "under the floor as a failure instead of quietly handing it over. If the " +
    "picture lands under the floor, raise the pixel size or use a sharper, " +
    "more detailed photograph &mdash; a flat grey scan compresses to almost " +
    "nothing.</p>" +
    "<p><b>What is not included.</b> No automatic cropping to the face and no " +
    "background replacement. Check the sample images in the current SSC " +
    "notice for how tightly the face should be framed.</p>" +
    "<p><b>Privacy.</b> Both images are measured and re-encoded in this tab. " +
    "No upload.</p>";

  TK.mount("ssc-photo-resizer", render);
})();
