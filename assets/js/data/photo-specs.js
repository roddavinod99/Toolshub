/* ==========================================================================
   Devstackio Tools — government photo and signature specifications
   The numbers each Indian portal publishes for photos and signatures.

   These are data, not law: every exam notification restates them and a
   few change every cycle. Each entry carries a note the page shows, and
   every field in the tools stays editable, so a stale number is a wrong
   default rather than a blocked form.

   unit "px"  — the portal measures pixels
   unit "mm"  — the portal measures a printed size, converted at dpi
   tolerance  — the fraction of slack the portal allows on each side
   ========================================================================== */

(function () {
  "use strict";

  var VERIFY =
    "Typical limits, not the notification. Open the official portal before you upload.";

  window.TB_PHOTO_SPECS = {
    /* ------------------------------------------------------------- SSC */
    ssc: [
      {
        id: "ssc-photo",
        label: "SSC photo · 100 × 120 px, 20–50 KB",
        w: 100,
        h: 120,
        unit: "px",
        dpi: 300,
        minKB: 20,
        maxKB: 50,
        type: "image/jpeg",
        tolerance: 0.1,
        note: "SSC photo: JPEG, 100 × 120 px, 20–50 KB. " + VERIFY
      },
      {
        id: "ssc-sign",
        label: "SSC signature · 100 × 60 px, 10–20 KB",
        w: 100,
        h: 60,
        unit: "px",
        dpi: 300,
        minKB: 10,
        maxKB: 20,
        type: "image/jpeg",
        tolerance: 0.1,
        note: "SSC signature: JPEG, 100 × 60 px, 10–20 KB. Sign in black ink on white paper. " + VERIFY
      }
    ],

    /* ------------------------------------------------------------- RRB */
    rrb: [
      {
        id: "rrb-photo",
        label: "RRB photo · 320 × 240 px, 15–40 KB",
        w: 320,
        h: 240,
        unit: "px",
        dpi: 300,
        minKB: 15,
        maxKB: 40,
        type: "image/jpeg",
        tolerance: 0.1,
        note: "RRB photo: JPEG, 320 × 240 px, 15–40 KB. " + VERIFY
      },
      {
        id: "rrb-sign",
        label: "RRB signature · 320 × 80 px, 10–20 KB",
        w: 320,
        h: 80,
        unit: "px",
        dpi: 300,
        minKB: 10,
        maxKB: 20,
        type: "image/jpeg",
        tolerance: 0.1,
        note: "RRB signature: JPEG, 320 × 80 px, 10–20 KB. " + VERIFY
      }
    ],

    /* ------------------------------------------------------------ UPSC */
    upsc: [
      {
        id: "upsc-photo",
        label: "UPSC photo · square, 20–300 KB",
        w: 350,
        h: 350,
        unit: "px",
        dpi: 300,
        minKB: 20,
        maxKB: 300,
        type: "image/jpeg",
        tolerance: 0.15,
        note: "UPSC photo: JPEG, square, at least 350 × 350 px, 20–300 KB. " + VERIFY
      },
      {
        id: "upsc-sign",
        label: "UPSC signature · 20–300 KB",
        w: 350,
        h: 150,
        unit: "px",
        dpi: 300,
        minKB: 20,
        maxKB: 300,
        type: "image/jpeg",
        tolerance: 0.3,
        note: "UPSC signature: JPEG, 20–300 KB. Keep the signature inside the frame with white space around it. " + VERIFY
      }
    ],

    /* ------------------------------------------------------- NTA (NEET, JEE) */
    nta: [
      {
        id: "nta-photo",
        label: "Photo · 35 × 45 mm, 10–200 KB",
        w: 35,
        h: 45,
        unit: "mm",
        dpi: 300,
        minKB: 10,
        maxKB: 200,
        type: "image/jpeg",
        tolerance: 0.1,
        note: "NTA photo: JPEG, 3.5 × 4.5 cm, 10–200 KB, white background, face filling most of the frame. " + VERIFY
      },
      {
        id: "nta-sign",
        label: "Signature · 35 × 15 mm, 4–30 KB",
        w: 35,
        h: 15,
        unit: "mm",
        dpi: 300,
        minKB: 4,
        maxKB: 30,
        type: "image/jpeg",
        tolerance: 0.1,
        note: "NTA signature: JPEG, 3.5 × 1.5 cm, 4–30 KB, black ink on white paper. " + VERIFY
      },
      {
        id: "nta-thumb",
        label: "Thumb impression · 35 × 15 mm, 10–200 KB",
        w: 35,
        h: 15,
        unit: "mm",
        dpi: 300,
        minKB: 10,
        maxKB: 200,
        type: "image/jpeg",
        tolerance: 0.1,
        note: "NTA thumb impression: JPEG, 3.5 × 1.5 cm, 10–200 KB, blue or black ink. " + VERIFY
      }
    ],

    /* ------------------------------------------------------------- PAN */
    pan: [
      {
        id: "pan-photo",
        label: "PAN photo · 213 × 213 px, 20–50 KB",
        w: 213,
        h: 213,
        unit: "px",
        dpi: 300,
        minKB: 20,
        maxKB: 50,
        type: "image/jpeg",
        tolerance: 0,
        note: "PAN application photo: JPEG, 213 × 213 px, 20–50 KB. " + VERIFY
      },
      {
        id: "pan-sign",
        label: "PAN signature · 45 × 20 mm, 10–20 KB",
        w: 45,
        h: 20,
        unit: "mm",
        dpi: 300,
        minKB: 10,
        maxKB: 20,
        type: "image/jpeg",
        tolerance: 0.1,
        note: "PAN application signature: JPEG, 4.5 × 2 cm, 10–20 KB, black ink. " + VERIFY
      }
    ],

    /* -------------------------------------------------------- passports */
    passport: [
      {
        id: "in-passport",
        label: "India passport · 35 × 45 mm at 300 dpi",
        w: 35,
        h: 45,
        unit: "mm",
        dpi: 300,
        minKB: 10,
        maxKB: 1000,
        type: "image/jpeg",
        tolerance: 0.05,
        note: "Indian passport photo: 35 × 45 mm, white background, full face, no spectacles. " + VERIFY
      },
      {
        id: "us-visa",
        label: "US visa · 51 × 51 mm at 300 dpi",
        w: 51,
        h: 51,
        unit: "mm",
        dpi: 300,
        minKB: 0,
        maxKB: 240,
        type: "image/jpeg",
        tolerance: 0.02,
        note: "US visa photo: 2 × 2 inches (51 × 51 mm), 600–1200 px, white background, max 240 KB. " + VERIFY
      },
      {
        id: "schengen",
        label: "Schengen visa · 35 × 45 mm at 300 dpi",
        w: 35,
        h: 45,
        unit: "mm",
        dpi: 300,
        minKB: 0,
        maxKB: 200,
        type: "image/jpeg",
        tolerance: 0.05,
        note: "Schengen visa photo: 35 × 45 mm with the head 32–36 mm tall, light background. " + VERIFY
      },
      {
        id: "uk-passport",
        label: "UK passport · 35 × 45 mm at 300 dpi",
        w: 35,
        h: 45,
        unit: "mm",
        dpi: 300,
        minKB: 50,
        maxKB: 10000,
        type: "image/jpeg",
        tolerance: 0.05,
        note: "UK passport photo: 35 × 45 mm, plain light background, at least 600 px wide. " + VERIFY
      }
    ]
  };
})();
