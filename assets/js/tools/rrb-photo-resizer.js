/* ==========================================================================
   Devstackio Tools — RRB Photo Resizer
   The railway recruitment board sizes, photo and signature, with the KB
   ceiling applied by re-encoding rather than by padding.
   ========================================================================== */

(function () {
  "use strict";

  var render = DevPhoto.tool({
    id: "rrbr",
    presets: TB_PHOTO_SPECS.rrb
  });

  render.about =
    "<p><b>What it does.</b> Produces an RRB photograph at 320 &times; 240 " +
    "pixels and an RRB signature at 320 &times; 80 pixels, each squeezed " +
    "under its KB ceiling. The railway forms ask for a landscape photo, which " +
    "is why the frame is wider than it is tall rather than the usual portrait " +
    "passport shape.</p>" +
    "<p><b>Cropping.</b> A landscape frame takes a bite out of a portrait " +
    "photograph, so use the vertical slider after you load the picture: it " +
    "moves the crop up or down until the head is centred and nothing is cut " +
    "at the chin.</p>" +
    "<p><b>What is not included.</b> No face detection and no automatic " +
    "background removal. The KB target is met by lowering JPEG quality, never " +
    "by shrinking the pixel size, because the railway form checks the pixels.</p>" +
    "<p><b>Privacy.</b> The file never leaves this tab.</p>";

  TK.mount("rrb-photo-resizer", render);
})();
