/* ==========================================================================
   DevstackIO Tools — NEET Photo Resizer
   The NTA upload set: photograph, signature and thumb impression, each at
   its printed size and inside its KB window.
   ========================================================================== */

(function () {
  "use strict";

  var render = DevPhoto.tool({
    id: "neetr",
    presets: TB_PHOTO_SPECS.nta
  });

  render.about =
    "<p><b>What it does.</b> Prepares the three images a NEET application " +
    "uploads. The photograph is 35 &times; 45 mm printed (413 &times; 531 " +
    "pixels at 300 dpi), the signature and the thumb impression are each " +
    "35 &times; 15 mm. Every preset carries its own KB window and the encoder " +
    "is stepped down until the file fits under the ceiling.</p>" +
    "<p><b>Print size, not pixels.</b> The NTA states these requirements in " +
    "centimetres, so the frame is built from a millimetre figure and the " +
    "resolution you choose. If a later notification states pixels instead, " +
    "switch the units box to pixels and type them in.</p>" +
    "<p><b>What is not included.</b> No face detection, no white-background " +
    "replacement, no check that the face fills 75% of the frame. The tool " +
    "cannot see where the face is; you decide the crop with the slider.</p>" +
    "<p><b>Privacy.</b> Photograph, signature and thumb impression are all " +
    "decoded in this tab and never uploaded. That is deliberate: a thumb " +
    "impression is biometric data.</p>";

  TK.mount("neet-photo-resizer", render);
})();
