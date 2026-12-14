/* ==========================================================================
   DevstackIO Tools — Exam Photo & Signature Checker
   Reads the file the reader already has, measures it against the rules each
   portal publishes, and names the rule it breaks. Nothing is re-encoded: the
   point is to report, not to fix.
   ========================================================================== */

(function () {
  "use strict";

  var S = TB_PHOTO_SPECS;

  /* every preset from every portal, in one list, each labelled with where
     it came from so the reader picks the right row */
  var ALL = []
    .concat(S.ssc.map(tag("SSC")))
    .concat(S.rrb.map(tag("RRB")))
    .concat(S.upsc.map(tag("UPSC")))
    .concat(S.nta.map(tag("NTA (NEET / JEE)")))
    .concat(S.pan.map(tag("PAN")));

  function tag(portal) {
    return function (p) {
      var copy = {};
      for (var k in p) {
        if (Object.prototype.hasOwnProperty.call(p, k)) copy[k] = p[k];
      }
      copy.label = portal + " · " + p.label;
      return copy;
    };
  }

  var render = DevPhoto.checker({
    id: "exchk",
    presets: ALL
  });

  render.about =
    "<p><b>What it does.</b> Measures a photo or signature you already have " +
    "against the rules a portal publishes, and says which rule fails: the " +
    "pixel size, the file size or the format. It does not change your file.</p>" +
    "<p><b>How the pixel rule is read.</b> Where a portal states pixels, the " +
    "check compares pixels. Where it states a printed size in millimetres, the " +
    "pixel equivalent is computed at 300 dpi, so a photo that prints at " +
    "35 &times; 45 mm passes. The tolerance column in the result is the slack " +
    "the portal allows &mdash; 10% unless the preset says otherwise.</p>" +
    "<p><b>What is not checked.</b> Background colour, whether the face fills " +
    "the frame, whether the signature is in the right ink, and whether the " +
    "image is actually recent. Those are judged by a human at the portal, not " +
    "by a file's bytes.</p>" +
    "<p><b>Privacy.</b> The file is decoded and measured in this tab. Nothing " +
    "is uploaded, and the verdict is not sent anywhere.</p>";

  TK.mount("exam-photo-checker", render);
})();
