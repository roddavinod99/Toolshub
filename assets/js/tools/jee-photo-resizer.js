/* ==========================================================================
   Devstackio Tools — JEE Photo Resizer
   The same NTA upload set as NEET, without the thumb impression. Separate
   page because the search intent is separate; one engine underneath.
   ========================================================================== */

(function () {
  "use strict";

  var render = DevPhoto.tool({
    id: "jeer",
    presets: TB_PHOTO_SPECS.nta
  });

  render.about =
    "<p><b>What it does.</b> Prepares the photograph and the signature a JEE " +
    "Main application uploads: 35 &times; 45 mm and 35 &times; 15 mm printed, " +
    "JPEG, inside the KB window each field states. Switch the preset to the " +
    "signature before you load the signature image.</p>" +
    "<p><b>Why the frame is millimetres.</b> The NTA states its upload rules " +
    "in centimetres. A centimetre figure only becomes pixels through a print " +
    "resolution, which is the box marked 300 dpi. Change it to 200 or 600 and " +
    "the output pixel count follows.</p>" +
    "<p><b>What is not included.</b> No automatic crop to the face, no " +
    "background removal, and no check that the head is the right height in " +
    "the frame. Compose against a plain wall and use the slider.</p>" +
    "<p><b>Privacy.</b> Both files are processed on this device. Nothing is " +
    "uploaded, so nothing can be retained.</p>";

  TK.mount("jee-photo-resizer", render);
})();
