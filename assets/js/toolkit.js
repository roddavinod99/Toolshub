/* ==========================================================================
   DevstackIO Tools — toolkit
   Shared helpers for every tool page: encoding, hashing, clipboard, storage,
   the page chrome, and a tiny UI vocabulary. Plain globals, no modules,
   so tool pages work from the file system too.
   ========================================================================== */

(function () {
  "use strict";

  var TK = {};
  window.TK = TK;
  window.TB_TOOLS = window.TB_TOOLS || {};

  /* ------------------------------------------------------------- plumbing */

  TK.$ = function (sel, root) {
    return (root || document).querySelector(sel);
  };

  TK.$$ = function (sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  };

  TK.esc = function (s) {
    return window.TB_esc(s);
  };

  /* the theme tokens, read straight off the document root, so anything
     drawn on a canvas follows the theme the reader is actually looking at */
  TK.cssVar = function (name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name);
    v = (v || "").trim();
    return v || fallback || "";
  };

  TK.on = function (el, ev, fn, opts) {
    if (el) el.addEventListener(ev, fn, opts);
    return el;
  };

  TK.debounce = function (fn, ms) {
    var t;
    return function () {
      var args = arguments;
      var self = this;
      clearTimeout(t);
      t = setTimeout(function () {
        fn.apply(self, args);
      }, ms);
    };
  };

  /* ---------------------------------------------------------- chromium apis */

  /* Chromium-origin browser capabilities that are safe to use offline:
     everything below reads or writes only within this tab. Nothing here
     makes a network request. Each feature is probed once and cached, so
     tools can gate a Chromium-only upgrade behind TK.chromium.<feature>. */
  TK.chromium = {
    /* File System Access API: pick and save files back to disk. */
    fileSystem: !!(window.showOpenFilePicker || window.showSaveFilePicker || window.showDirectoryPicker),
    /* Clipboard read/write with binary items (images, files). */
    clipboardBinary: !!(navigator.clipboard && typeof navigator.clipboard.read === "function" && typeof navigator.clipboard.write === "function"),
    /* Wake Lock API: keep the screen on while a timer or spin runs. */
    wakeLock: !!(navigator.wakeLock && typeof navigator.wakeLock.request === "function"),
    /* Badging API: set a number or dot on the installed app icon. */
    appBadge: !!(navigator.setAppBadge || navigator.clearAppBadge),
    /* Barcode Detection API: read QR/barcodes from an image frame. */
    barcodeDetector: !!(window.BarcodeDetector),
    /* ImageCapture API: grab a photo from a camera. */
    imageCapture: !!(window.ImageCapture),
    /* Broadcast Channel API: sync state across open tabs of this site. */
    broadcastChannel: !!(window.BroadcastChannel),
    /* Page Visibility API: already widely supported, probed for completeness. */
    pageVisibility: !!(document.hidden !== undefined),
    /* Idle Detection API: know when the reader steps away. */
    idleDetector: !!(navigator.idle && typeof navigator.idle.requestPermission === "function"),
    /* Speech Synthesis API: read text aloud. */
    speechSynthesis: !!(window.speechSynthesis),
    /* Screen Capture API: capture a tab, window or screen. */
    screenCapture: !!(navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === "function"),
    /* WebCodecs API: hardware-accelerated encode/decode. */
    webCodecs: !!(window.VideoEncoder || window.AudioEncoder || window.ImageEncoder || window.ImageDecoder),
    /* Storage Buckets API: separate storage quotas for app data. */
    storageBuckets: !!(navigator.storage && typeof navigator.storage.estimate === "function")
  };

  /* ----------------------------------------------------------- indexeddb */

  TK.idb = (function () {
    var db;
    var ready = new Promise(function (resolve) {
      if (!window.indexedDB) {
        resolve(null);
        return;
      }
      var req = indexedDB.open("devstackio", 1);
      req.onupgradeneeded = function () {
        var d = req.result;
        d.createObjectStore("presets", { keyPath: "id" });
        d.createObjectStore("history", { keyPath: "id" });
        d.createObjectStore("drafts", { keyPath: "id" });
      };
      req.onsuccess = function () {
        db = req.result;
        resolve(db);
      };
      req.onerror = function () {
        resolve(null);
      };
    });
    return {
      get: function (store, key) {
        return ready.then(function (d) {
          if (!d) return Promise.resolve(undefined);
          return new Promise(function (resolve, reject) {
            var g = d.transaction(store, "readonly").objectStore(store).get(key);
            g.onsuccess = function () { resolve(g.result); };
            g.onerror = function () { reject(g.error); };
          });
        });
      },
      set: function (store, key, value) {
        return ready.then(function (d) {
          if (!d) return Promise.resolve();
          return new Promise(function (resolve, reject) {
            var tx = d.transaction(store, "readwrite");
            tx.objectStore(store).put(value, key);
            tx.onsuccess = function () { resolve(); };
            tx.onerror = function () { reject(tx.error); };
          });
        });
      },
      delete: function (store, key) {
        return ready.then(function (d) {
          if (!d) return Promise.resolve();
          return new Promise(function (resolve, reject) {
            var tx = d.transaction(store, "readwrite");
            tx.objectStore(store).delete(key);
            tx.onsuccess = function () { resolve(); };
            tx.onerror = function () { reject(tx.error); };
          });
        });
      },
      all: function (store) {
        return ready.then(function (d) {
          if (!d) return Promise.resolve([]);
          return new Promise(function (resolve, reject) {
            var g = d.transaction(store, "readonly").objectStore(store).getAll();
            g.onsuccess = function () { resolve(g.result); };
            g.onerror = function () { reject(g.error); };
          });
        });
      }
    };
  })();

  /* ----------------------------------------------------------- broadcast */

  TK.broadcastChannel = null;
  if (typeof BroadcastChannel !== "undefined") {
    TK.broadcastChannel = new BroadcastChannel("devstackio-settings");
  }

  TK.broadcast = function (type, payload) {
    if (TK.broadcastChannel) {
      TK.broadcastChannel.postMessage({ type: type, payload: payload });
    }
  };

  TK.onBroadcast = function (type, handler) {
    if (TK.broadcastChannel) {
      TK.broadcastChannel.onmessage = function (event) {
        if (event.data.type === type) handler(event.data.payload);
      };
    }
  };

  /* --------------------------------------------------------------- share */

  TK.share = function (title, text, url) {
    if (!navigator.share) return Promise.reject(new Error("share not supported"));
    return navigator.share({ title: title, text: text, url: url });
  };

  /* --------------------------------------------------------------- badge */

  TK.badge = function (count) {
    if (!navigator.setAppBadge) return Promise.resolve();
    if (count && count > 0) return navigator.setAppBadge(count);
    return navigator.clearAppBadge();
  };

  /* --------------------------------------------------------- picture-in-picture */

  TK.pictureInPicture = {
    supported: !!document.pictureInPictureEnabled,
    request: function (element) {
      if (!document.pictureInPictureEnabled) return Promise.reject(new Error("PiP not supported"));
      return element.requestPictureInPicture();
    },
    exit: function () {
      if (!document.pictureInPictureEnabled) return Promise.resolve();
      return document.exitPictureInPicture();
    },
    toggle: function (element) {
      if (!document.pictureInPictureEnabled) return Promise.resolve();
      if (document.pictureInPictureElement) {
        return document.exitPictureInPicture();
      }
      return element.requestPictureInPicture();
    }
  };

  /* ------------------------------------------------------- local fonts */

  TK.fontAccess = {
    supported: !!window.queryLocalFonts,
    list: function () {
      if (!window.queryLocalFonts) return Promise.resolve([]);
      return window.queryLocalFonts().then(function (fonts) {
        return fonts.map(function (f) {
          return { family: f.family, fullName: f.fullName, postscriptName: f.postscriptName, style: f.style };
        });
      });
    }
  };

  /* ----------------------------------------------------- window management */

  TK.windowManagement = {
    supported: !!window.getScreenDetails,
    getScreens: function () {
      if (!window.getScreenDetails) return Promise.resolve([]);
      return window.getScreenDetails().then(function (details) {
        return details.screens;
      });
    }
  };

  /* ------------------------------------------------------- virtual keyboard */

  TK.virtualKeyboard = {
    supported: !!navigator.virtualKeyboard,
    overlay: function (element) {
      if (!navigator.virtualKeyboard) return;
      navigator.virtualKeyboard.overlapsContent = true;
    },
    hide: function () {
      if (!navigator.virtualKeyboard) return;
      navigator.virtualKeyboard.hide();
    }
  };

  /* ---------------------------------------------------- media devices */

  TK.mediaDevices = {
    supported: !!navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === "function",
    cameras: function () {
      if (!TK.mediaDevices.supported) return Promise.resolve([]);
      return navigator.mediaDevices.enumerateDevices().then(function (devices) {
        return devices.filter(function (d) { return d.kind === "videoinput"; });
      });
    },
    capture: function (videoElement) {
      if (!TK.mediaDevices.supported) return Promise.reject(new Error("getUserMedia not supported"));
      return navigator.mediaDevices.getUserMedia({ video: true }).then(function (stream) {
        videoElement.srcObject = stream;
        return stream;
      });
    }
  };

  /* Wake lock helper: acquires a screen wake lock and returns a release
     function, or a no-op release if the API is unavailable. */
  TK.wakeLock = function () {
    if (!TK.chromium.wakeLock) return function () { /* no-op */ };
    return navigator.wakeLock.request("screen").then(
      function (lock) {
        return function () { lock.release(); };
      },
      function () {
        return function () { /* no-op */ };
      }
    );
  };

  /* Save a blob back to the user's disk via the File System Access API.
     Falls back to a regular download when the API is unavailable. */
  TK.saveToDisk = function (blob, suggestedName, mime) {
    if (!TK.chromium.fileSystem) {
      TK.download(suggestedName, blob, mime);
      TK.toast("Downloaded (save-to-disk needs Chromium)");
      return Promise.resolve();
    }
    return window.showSaveFilePicker({
      suggestedName: suggestedName,
      types: [{ description: mime || "file", accept: {} }]
    }).then(function (handle) {
      return handle.createWritable().then(function (writable) {
        return writable.write(blob).then(function () {
          return writable.close();
        });
      });
    }).then(function () {
      TK.toast("Saved to disk");
    }, function (err) {
      if (err && err.name === "AbortError") return;
      TK.download(suggestedName, blob, mime);
      TK.toast("Could not save to disk, downloaded instead");
    });
  };

  /* Paste an image from the clipboard (Clipboard API, Chromium).
     Calls onImage with an Image element, or onError with a message. */
  TK.pasteImage = function (onImage, onError) {
    if (!navigator.clipboard || !navigator.clipboard.read) {
      if (onError) onError("Clipboard read is not available in this browser.");
      return;
    }
    navigator.clipboard.read().then(function (items) {
      for (var i = 0; i < items.length; i++) {
        var item = items[i];
        if (item.types && item.types.indexOf("image/png") > -1) {
          item.getType("image/png").then(function (blob) {
            var url = URL.createObjectURL(blob);
            var img = new Image();
            img.onload = function () { URL.revokeObjectURL(url); onImage(img); };
            img.onerror = function () { URL.revokeObjectURL(url); if (onError) onError("That image could not be read."); };
            img.src = url;
          }, function () { if (onError) onError("Could not read the clipboard image."); });
          return;
        }
      }
      if (onError) onError("No image found on the clipboard.");
    }, function () { if (onError) onError("Clipboard read was blocked."); });
  };

  TK.clamp = function (n, lo, hi) {
    return n < lo ? lo : n > hi ? hi : n;
  };

  TK.num = function (v, fallback) {
    var n = parseFloat(String(v).replace(/,/g, ""));
    return isFinite(n) ? n : fallback;
  };

  TK.fmt = function (n, dp) {
    if (!isFinite(n)) return "—";
    var d = dp == null ? 0 : dp;
    return n.toLocaleString("en-US", {
      minimumFractionDigits: d,
      maximumFractionDigits: d
    });
  };

  TK.bytes = function (n) {
    if (!isFinite(n)) return "—";
    var units = ["B", "KB", "MB", "GB", "TB"];
    var i = 0;
    while (n >= 1024 && i < units.length - 1) {
      n /= 1024;
      i++;
    }
    return (i === 0 ? n : n.toFixed(n < 10 ? 2 : 1)) + " " + units[i];
  };

  var SCALES = [
    [1e33, "decillion"],
    [1e30, "nonillion"],
    [1e27, "octillion"],
    [1e24, "septillion"],
    [1e21, "sextillion"],
    [1e18, "quintillion"],
    [1e15, "quadrillion"],
    [1e12, "trillion"],
    [1e9, "billion"],
    [1e6, "million"]
  ];

  TK.duration = function (seconds) {
    if (!isFinite(seconds)) return "effectively forever";
    if (seconds < 1) return "under a second";
    var units = [
      [31557600, "year"],
      [2629800, "month"],
      [604800, "week"],
      [86400, "day"],
      [3600, "hour"],
      [60, "minute"],
      [1, "second"]
    ];
    for (var i = 0; i < units.length; i++) {
      if (seconds >= units[i][0]) {
        var v = seconds / units[i][0];
        var s;
        if (v >= 1e6) {
          s = "over a decillion";
          for (var j = 0; j < SCALES.length; j++) {
            if (v >= SCALES[j][0]) {
              var q = v / SCALES[j][0];
              s = (q >= 100 ? TK.fmt(Math.round(q)) : q.toFixed(1)) + " " + SCALES[j][1];
              break;
            }
          }
          return s + " " + units[i][1] + "s";
        }
        s = v >= 10 ? TK.fmt(Math.round(v)) : v.toFixed(1);
        return s + " " + units[i][1] + (s === "1" ? "" : "s");
      }
    }
    return seconds.toFixed(1) + " seconds";
  };

  /* --------------------------------------------------------------- random */

  var rndBuf = new Uint32Array(128);
  var rndPos = 128;

  TK.rndInt = function (maxExclusive) {
    if (maxExclusive <= 0) return 0;
    if (maxExclusive === 1) return 0;
    var limit = Math.floor(4294967296 / maxExclusive) * maxExclusive;
    var x;
    do {
      if (rndPos >= rndBuf.length) {
        if (!window.crypto || !window.crypto.getRandomValues) {
          throw new Error("This browser has no crypto.getRandomValues.");
        }
        window.crypto.getRandomValues(rndBuf);
        rndPos = 0;
      }
      x = rndBuf[rndPos++];
    } while (x >= limit);
    return x % maxExclusive;
  };

  TK.rndRange = function (lo, hi) {
    return lo + TK.rndInt(hi - lo + 1);
  };

  TK.pick = function (arr) {
    return arr[TK.rndInt(arr.length)];
  };

  TK.shuffle = function (arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = TK.rndInt(i + 1);
      var t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  };

  /* --------------------------------------------------------- bytes & text */

  var encoder = new TextEncoder();
  var decoder = new TextDecoder();

  TK.utf8 = function (str) {
    return encoder.encode(String(str));
  };

  TK.fromUtf8 = function (bytes) {
    return decoder.decode(bytes);
  };

  TK.hex = function (bytes) {
    var out = "";
    for (var i = 0; i < bytes.length; i++) {
      out += (bytes[i] < 16 ? "0" : "") + bytes[i].toString(16);
    }
    return out;
  };

  TK.unhex = function (hex) {
    var clean = String(hex).replace(/[^0-9a-f]/gi, "");
    var out = new Uint8Array(Math.floor(clean.length / 2));
    for (var i = 0; i < out.length; i++) {
      out[i] = parseInt(clean.substr(i * 2, 2), 16);
    }
    return out;
  };

  TK.b64 = function (bytes) {
    var str = "";
    var chunk = 0x8000;
    for (var i = 0; i < bytes.length; i += chunk) {
      str += String.fromCharCode.apply(
        null,
        bytes.subarray(i, Math.min(i + chunk, bytes.length))
      );
    }
    return btoa(str);
  };

  TK.unb64 = function (str) {
    var bin = atob(String(str).replace(/[\r\n\s]/g, ""));
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  };

  TK.b64url = function (bytes) {
    return TK.b64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  };

  TK.unb64url = function (str) {
    var s = String(str).replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    return TK.unb64(s);
  };

  TK.b64utf8 = function (str) {
    return TK.b64(TK.utf8(str));
  };

  TK.unb64utf8 = function (str) {
    return TK.fromUtf8(TK.unb64(str));
  };

  /* --------------------------------------------------------------- hashing */

  function toBytes(data) {
    if (data instanceof Uint8Array) return data;
    if (data instanceof ArrayBuffer) return new Uint8Array(data);
    if (ArrayBuffer.isView(data)) {
      return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    }
    return TK.utf8(data);
  }

  var MD5_S = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
  ];

  var MD5_K = (function () {
    var k = new Uint32Array(64);
    for (var i = 0; i < 64; i++) {
      k[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;
    }
    return k;
  })();

  function padMessage(bytes, bigEndian) {
    var len = bytes.length;
    var blocks = Math.ceil((len + 9) / 64);
    var out = new Uint8Array(blocks * 64);
    out.set(bytes);
    out[len] = 0x80;
    var bits = len * 8;
    var dv = new DataView(out.buffer);
    if (bigEndian) {
      dv.setUint32(out.length - 8, Math.floor(bits / 4294967296));
      dv.setUint32(out.length - 4, bits >>> 0);
    } else {
      dv.setUint32(out.length - 8, bits >>> 0, true);
      dv.setUint32(out.length - 4, Math.floor(bits / 4294967296), true);
    }
    return out;
  }

  function md5Bytes(input) {
    var bytes = padMessage(toBytes(input), false);
    var a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    var M = new Uint32Array(16);
    var dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

    for (var off = 0; off < bytes.length; off += 64) {
      for (var j = 0; j < 16; j++) M[j] = dv.getUint32(off + j * 4, true);
      var A = a0, B = b0, C = c0, D = d0;
      for (var i = 0; i < 64; i++) {
        var F, g;
        if (i < 16) {
          F = (B & C) | (~B & D);
          g = i;
        } else if (i < 32) {
          F = (D & B) | (~D & C);
          g = (5 * i + 1) % 16;
        } else if (i < 48) {
          F = B ^ C ^ D;
          g = (3 * i + 5) % 16;
        } else {
          F = C ^ (B | ~D);
          g = (7 * i) % 16;
        }
        F = (F + A + MD5_K[i] + M[g]) >>> 0;
        A = D;
        D = C;
        C = B;
        B = (B + ((F << MD5_S[i]) | (F >>> (32 - MD5_S[i])))) >>> 0;
      }
      a0 = (a0 + A) >>> 0;
      b0 = (b0 + B) >>> 0;
      c0 = (c0 + C) >>> 0;
      d0 = (d0 + D) >>> 0;
    }

    var out = new Uint8Array(16);
    var ov = new DataView(out.buffer);
    ov.setUint32(0, a0, true);
    ov.setUint32(4, b0, true);
    ov.setUint32(8, c0, true);
    ov.setUint32(12, d0, true);
    return out;
  }

  var SHA256_K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
    0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
    0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
    0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
    0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
    0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);

  function rotr(x, n) {
    return (x >>> n) | (x << (32 - n));
  }

  function sha256Bytes(input) {
    var bytes = padMessage(toBytes(input), true);
    var H = new Uint32Array([
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ]);
    var W = new Uint32Array(64);
    var dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

    for (var off = 0; off < bytes.length; off += 64) {
      for (var i = 0; i < 16; i++) W[i] = dv.getUint32(off + i * 4);
      for (i = 16; i < 64; i++) {
        var s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
        var s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3];
      var e = H[4], f = H[5], g = H[6], h = H[7];
      for (i = 0; i < 64; i++) {
        var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        var ch = (e & f) ^ (~e & g);
        var t1 = (h + S1 + ch + SHA256_K[i] + W[i]) >>> 0;
        var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e;
        e = (d + t1) >>> 0;
        d = c; c = b; b = a;
        a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0;
      H[1] = (H[1] + b) >>> 0;
      H[2] = (H[2] + c) >>> 0;
      H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0;
      H[5] = (H[5] + f) >>> 0;
      H[6] = (H[6] + g) >>> 0;
      H[7] = (H[7] + h) >>> 0;
    }

    var out = new Uint8Array(32);
    var ov = new DataView(out.buffer);
    for (var k = 0; k < 8; k++) ov.setUint32(k * 4, H[k]);
    return out;
  }

  TK.md5 = function (data) {
    return TK.hex(md5Bytes(data));
  };

  TK.sha256 = function (data) {
    return TK.hex(sha256Bytes(data));
  };

  TK.md5Bytes = md5Bytes;
  TK.sha256Bytes = sha256Bytes;

  /* ------------------------------------------------------------- clipboard */

  TK.copy = function (text) {
    function fallback() {
      return new Promise(function (resolve, reject) {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
        document.body.appendChild(ta);
        ta.select();
        var ok = false;
        try {
          ok = document.execCommand("copy");
        } catch (e) {
          ok = false;
        }
        document.body.removeChild(ta);
        ok ? resolve(true) : reject(new Error("copy failed"));
      });
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(
        function () { return true; },
        fallback
      );
    }
    return fallback();
  };

  TK.copyFrom = function (btn, text) {
    TK.copy(text).then(
      function () {
        var old = btn.textContent;
        btn.setAttribute("data-done", "true");
        btn.textContent = "copied";
        TK.toast("Copied to clipboard");
        setTimeout(function () {
          btn.removeAttribute("data-done");
          btn.textContent = old;
        }, 1200);
      },
      function () {
        TK.toast("Copy blocked — select the text and press Ctrl C");
      }
    );
  };

  TK.download = function (name, data, mime) {
    var blob = data instanceof Blob ? data : new Blob([data], { type: mime || "text/plain" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 400);
  };

  var toastEl;
  var toastTimer;

  TK.toast = function (msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "tb-toast";
      toastEl.setAttribute("role", "status");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.setAttribute("data-on", "true");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.removeAttribute("data-on");
    }, 1600);
  };

  /* Polite live region for announcing settled results to screen readers.
     Tools call TK.announce(summary) when a result changes (not on every
     keystroke; debounce at the tool). The region stays in the accessibility
     tree but is visually hidden, so the announcement is heard without adding
     visible chrome. */
  TK.announce = function (text) {
    var el = document.getElementById("tb-announce");
    if (!el) {
      el = document.createElement("div");
      el.id = "tb-announce";
      el.setAttribute("role", "status");
      el.setAttribute("aria-atomic", "true");
      el.style.position = "absolute";
      el.style.left = "-10000px";
      el.style.width = "1px";
      el.style.height = "1px";
      el.style.overflow = "hidden";
      document.body.appendChild(el);
    }
    el.textContent = text;
  };

  /* --------------------------------------------------------------- storage */

  TK.load = function (key, fallback) {
    try {
      var raw = localStorage.getItem("tb." + key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  };

  TK.save = function (key, value) {
    try {
      localStorage.setItem("tb." + key, JSON.stringify(value));
    } catch (e) {
      /* storage disabled; settings simply won't persist */
    }
  };

  /* ----------------------------------------------------------------- files */

  TK.readFile = function (file, mode) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onerror = function () {
        reject(fr.error || new Error("Could not read that file."));
      };
      if (mode === "text") {
        fr.onload = function () { resolve(String(fr.result)); };
        fr.readAsText(file);
      } else if (mode === "dataurl") {
        fr.onload = function () { resolve(String(fr.result)); };
        fr.readAsDataURL(file);
      } else {
        fr.onload = function () { resolve(new Uint8Array(fr.result)); };
        fr.readAsArrayBuffer(file);
      }
    });
  };

  /* ------------------------------------------------------------ page chrome */

  function entry(id) {
    var list = TB.tools.filter(function (t) {
      return t.id === id;
    });
    return list[0];
  }

  function tagFor(tool) {
    if (tool.status === "live") return '<span class="tag tag--live">live</span>';
    if (tool.status === "wip") return '<span class="tag tag--wip">in build</span>';
    return '<span class="tag">queued</span>';
  }

  function buildChrome(tool, root) {
    var cat = TB.catMap[tool.cat];
    var page = document.getElementById("tool-page");
    if (!page) return;

    var head = document.createElement("div");
    head.innerHTML =
      '<div class="tp-head">' +
      "<div>" +
      '<div class="tp-id"><b>' + TK.esc(cat.name.toLowerCase()) + "</b><span>·</span>" +
      "<span>" + TK.esc(tool.id) + "</span>" + tagFor(tool) + "</div>" +
      "</div>" +
      '<div><a class="btn btn--quiet btn--sm" href="../' + cat.id + '.html">' +
      "All " + TK.esc(cat.name.toLowerCase()) + " tools</a></div>" +
      "</div>";

    page.insertBefore(head, root);

    var siblings = TB.byCat[tool.cat].filter(function (t) {
      return t.id !== tool.id;
    });
    siblings.sort(function (a, b) {
      var rank = { live: 0, wip: 1, planned: 2 };
      return rank[a.status] - rank[b.status] || a.name.localeCompare(b.name);
    });

    /* The sibling nav comes before the about section: it is the way on
       to the next tool, so it belongs next to the tool itself, not
       below a paragraph of prose. */
    var more = document.createElement("section");
    more.className = "tool-more";
    more.innerHTML =
      "<h2>More in " + TK.esc(cat.name.toLowerCase()) + "</h2>" +
      '<div class="tool-more-list">' +
      siblings
        .map(function (t) {
          if (t.status === "live") {
            return '<a class="chip" href="' + t.id + '.html">' + TK.esc(t.name) + "</a>";
          }
          return '<span class="chip chip--dead">' + TK.esc(t.name) + "</span>";
        })
        .join("") +
      "</div>";
    page.appendChild(more);

    var about = document.createElement("section");
    about.className = "tool-about";
    about.innerHTML =
      "<h2>About this tool</h2><div>" +
      (typeof TB_TOOLS[tool.id].about === "string" && TB_TOOLS[tool.id].about
        ? TB_TOOLS[tool.id].about
        : "<p>" + TK.esc(tool.desc) + "</p>") +
      "</div>";
    page.appendChild(about);
  }

  /* ------------------------------------------------------------------ boot */

  TK.mount = function (id, fn) {
    TB_TOOLS[id] = fn;
  };

  TK.param = function (name) {
    var m = new RegExp("[?&]" + name + "=([^&]*)").exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, " ")) : "";
  };

  function boot() {
    var id = document.body.getAttribute("data-tool");
    if (!id) return;
    var tool = entry(id);
    var root = document.getElementById("tool-root");
    if (!tool || !root) return;

    document.title = tool.name + " — DevstackIO Tools";
    buildChrome(tool, root);

    var fn = TB_TOOLS[id];
    if (typeof fn !== "function") {
      root.innerHTML =
        '<div class="callout" data-tone="bad">This tool has no implementation ' +
        "registered yet. The page exists, the script did not load.</div>";
      return;
    }

    var mounted = false;
    try {
      fn(root, tool);
      mounted = true;
    } catch (err) {
      root.innerHTML =
        '<div class="callout" data-tone="bad"><b>This tool threw an error.</b><br>' +
        TK.esc(err && err.message ? err.message : String(err)) + "</div>";
      if (window.console) console.error(err);
    }

    if (mounted) markLiveResult(root);

    watchScrollable(root);

    document.body.dispatchEvent(new CustomEvent("tb:tool", { detail: { id: id } }));
  }

  /* A <pre> that scrolls sideways is only reachable with a keyboard if it is
     focusable. Chrome makes scroll containers focusable by itself; Firefox
     and WebKit do not, so mark the ones that actually overflow (and keep
     marking them as the output changes). */
  function markScrollable(scope) {
    var pres = scope.querySelectorAll("pre");
    for (var i = 0; i < pres.length; i++) {
      var pre = pres[i];
      if (pre.scrollWidth > pre.clientWidth + 1) {
        if (!pre.hasAttribute("tabindex")) pre.setAttribute("tabindex", "0");
      } else if (pre.getAttribute("tabindex") === "0") {
        pre.removeAttribute("tabindex");
      }
    }
  }

  /* A tool that computes something has to say the result out. The toolkit
     marks the tool's own output block as a polite live region once the tool
     has mounted, so every tool announces its result without every tool
     having to remember to.

     A tool that manages its own region keeps it: simple-calc and
     wheel-of-names speak for themselves, and json-fmt points at the node
     the reader picked. A region that holds a form control is left alone
     too — a live region around an input would read the reader's own
     typing back at them. */
  function markLiveResult(root) {
    if (root.querySelector("[aria-live]")) return;
    var region = root.querySelector(".out") || root.querySelector(".statgrid");
    if (!region) return;
    if (region.querySelector("input, textarea, select")) return;
    region.setAttribute("aria-live", "polite");
    region.setAttribute("aria-atomic", "false");
    keepLiveQuiet(root, region);
  }

  /* A live region that updates by itself — a clock, a running timer —
     reads itself out over and over, and the Understanding document for
     SC 4.1.3 warns that live regions must not make a screen reader
     "chatty". WAI-ARIA 1.2 gives the way out: aria-live="off" means
     updates are not presented unless the reader is in the region.

     So the region is live while the reader is driving the tool and goes
     quiet when the tool starts talking to itself:

     - an action inside the tool (typing, a click, a change) turns the
       region back on before the tool answers, so the answer is read out;
     - the first update after that action is the answer, whether it lands
       straight away or after a debounce or a request;
     - an update with no action behind it is the tool updating itself.
       One such update may still be read out, but a second in a row means
       the block is running, and the region goes quiet. */
  function keepLiveQuiet(root, region) {
    var unanswered = false; /* an action is still waiting for its answer */
    var selfChanges = 0;

    function readerActed() {
      unanswered = true;
      selfChanges = 0;
      if (region.getAttribute("aria-live") !== "polite") {
        region.setAttribute("aria-live", "polite");
      }
    }

    ["input", "change", "click", "keydown"].forEach(function (type) {
      root.addEventListener(type, readerActed, true);
    });

    if (!window.MutationObserver) return;
    var mo = new MutationObserver(function () {
      if (unanswered) {
        unanswered = false;
        selfChanges = 0;
        return;
      }
      selfChanges++;
      if (selfChanges >= 2) region.setAttribute("aria-live", "off");
    });
    mo.observe(region, { childList: true, subtree: true, characterData: true });
  }

  function watchScrollable(root) {
    markScrollable(root);
    if (!window.MutationObserver) return;
    var timer = null;
    var mo = new MutationObserver(function () {
      clearTimeout(timer);
      timer = setTimeout(function () { markScrollable(root); }, 120);
    });
    mo.observe(root, { childList: true, subtree: true, characterData: true });
  }

  if (document.documentElement.getAttribute("data-tb-ready") === "true") {
    boot();
  } else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
