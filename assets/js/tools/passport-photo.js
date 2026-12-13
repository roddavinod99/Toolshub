/* ==========================================================================
   Devstackio Tools — Passport Size Photo Maker
   One engine, four passport standards. Decode, crop to the printed frame at
   the chosen resolution, squeeze the JPEG under the upload limit, download.
   ========================================================================== */

(function () {
  "use strict";

  var render = DevPhoto.tool({
    id: "pp",
    presets: TB_PHOTO_SPECS.passport
  });

  render.about =
    "<p><b>What it does.</b> Makes a passport-size photograph at the exact " +
    "printed size a form asks for. The frame is drawn at the print resolution " +
    "you pick &mdash; 300 dpi is the usual standard &mdash; so 35 &times; 45 mm " +
    "becomes 413 &times; 531 pixels. The picture fills the frame and the overflow " +
    "is cropped; the slider moves the crop window up or down so the head sits " +
    "where the standard wants it.</p>" +
    "<p><b>File size.</b> When you set a ceiling in KB, the JPEG quality is " +
    "searched down until the file fits. Portals reject oversized uploads, so " +
    "the tool reports the real encoded size rather than guessing. If even the " +
    "lowest quality overshoots, it says so and you lower the pixel size.</p>" +
    "<p><b>What is not included.</b> No face detection, no automatic background " +
    "removal and no head-height measurement. Those need a face model and give " +
    "wrong answers on dark hair, head coverings and spectacles. Compose the " +
    "shot yourself against a plain light wall.</p>" +
    "<p><b>Privacy.</b> The picture is decoded from the file you choose and " +
    "painted on a canvas in this tab. Nothing is uploaded, nothing is stored.</p>";

  TK.mount("passport-photo", render);
})();
