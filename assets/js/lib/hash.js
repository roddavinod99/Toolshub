/* ==========================================================================
   Devstackio Tools — hash library  (global: THash)
   A thin, tested facade over the vendored digest implementations plus the
   checksum maths that lives in the toolkit. Everything runs in this tab;
   nothing is sent anywhere.

   The SHA family comes from the vendored MIT libraries in js/vendor:
     js-sha1   (MIT)  SHA-1
     js-sha256 (MIT)  SHA-224, SHA-256
     js-sha512 (MIT)  SHA-384, SHA-512
     js-sha3   (MIT)  SHA3-224/256/384/512
   MD5 comes from the toolkit, which ships its own implementation.

   The vendored files are only present on the pages that need them, so this
   file looks them up lazily and reports what is actually available.
   ========================================================================== */

(function () {
  "use strict";

  var THash = {};

  function toBytes(data) {
    if (data instanceof Uint8Array) return data;
    if (data instanceof ArrayBuffer) return new Uint8Array(data);
    if (ArrayBuffer.isView(data)) {
      return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    }
    return new TextEncoder().encode(String(data));
  }

  function hex(bytes) {
    var out = "";
    for (var i = 0; i < bytes.length; i++) {
      out += (bytes[i] < 16 ? "0" : "") + bytes[i].toString(16);
    }
    return out;
  }

  function bytesToHex(bytes) {
    var out = "";
    for (var i = 0; i < bytes.length; i++) {
      out += (bytes[i] < 16 ? "0" : "") + bytes[i].toString(16);
    }
    return out;
  }

  THash.toBytes = toBytes;
  THash.hex = hex;

  /* -------------------------------------------------------------- registry */

  /* Each entry knows how to produce a hex digest for a string or byte array.
     `global` is the vendored library's global name; `stream` builds an
     incremental hasher so a whole file can be hashed without loading it
     into memory twice. */
  var ALGOS = [
    {
      id: "md5",
      name: "MD5",
      bits: 128,
      legacy: true,
      note: "Broken for security use. Kept for checksums and legacy compatibility.",
      global: null,
      run: function (b) {
        return hex(window.TK.md5Bytes(b));
      }
    },
    {
      id: "sha1",
      name: "SHA-1",
      bits: 160,
      legacy: true,
      note: "Collision attacks are practical. Fine as a checksum, not as a signature.",
      global: "sha1",
      run: function (b) {
        return window.sha1(b);
      }
    },
    {
      id: "sha224",
      name: "SHA-224",
      bits: 224,
      global: "sha224",
      run: function (b) {
        return window.sha224(b);
      }
    },
    {
      id: "sha256",
      name: "SHA-256",
      bits: 256,
      global: "sha256",
      run: function (b) {
        return window.sha256(b);
      }
    },
    {
      id: "sha384",
      name: "SHA-384",
      bits: 384,
      global: "sha384",
      run: function (b) {
        return window.sha384(b);
      }
    },
    {
      id: "sha512",
      name: "SHA-512",
      bits: 512,
      global: "sha512",
      run: function (b) {
        return window.sha512(b);
      }
    },
    {
      id: "sha3-224",
      name: "SHA3-224",
      bits: 224,
      global: "sha3_224",
      run: function (b) {
        return window.sha3_224(b);
      }
    },
    {
      id: "sha3-256",
      name: "SHA3-256",
      bits: 256,
      global: "sha3_256",
      run: function (b) {
        return window.sha3_256(b);
      }
    },
    {
      id: "sha3-384",
      name: "SHA3-384",
      bits: 384,
      global: "sha3_384",
      run: function (b) {
        return window.sha3_384(b);
      }
    },
    {
      id: "sha3-512",
      name: "SHA3-512",
      bits: 512,
      global: "sha3_512",
      run: function (b) {
        return window.sha3_512(b);
      }
    }
  ];

  /* Only the algorithms whose library was actually loaded on this page. */
  THash.available = function () {
    return ALGOS.filter(function (a) {
      return a.global === null || typeof window[a.global] === "function";
    });
  };

  THash.byId = function (id) {
    return ALGOS.filter(function (a) {
      return a.id === id;
    })[0] || null;
  };

  THash.digest = function (id, input) {
    var algo = THash.byId(id);
    if (!algo) return null;
    if (algo.global !== null && typeof window[algo.global] !== "function") return null;
    return algo.run(toBytes(input));
  };

  /* Digest of an array of byte chunks, hashed as one stream. */
  THash.digestChunks = function (id, chunks) {
    var algo = THash.byId(id);
    if (!algo) return null;
    if (algo.id === "md5") {
      var total = 0;
      var i;
      for (i = 0; i < chunks.length; i++) total += chunks[i].length;
      var all = new Uint8Array(total);
      var at = 0;
      for (i = 0; i < chunks.length; i++) {
        all.set(chunks[i], at);
        at += chunks[i].length;
      }
      return algo.run(all);
    }
    var hasher = window[algo.global].create();
    for (var j = 0; j < chunks.length; j++) hasher.update(chunks[j]);
    return hasher.hex();
  };

  /* -------------------------------------------------------------- checksums */

  var CRC_TABLE = (function () {
    var table = new Uint32Array(256);
    for (var i = 0; i < 256; i++) {
      var c = i;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[i] = c >>> 0;
    }
    return table;
  })();

  THash.crc32Bytes = function (input) {
    var bytes = toBytes(input);
    var crc = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) {
      crc = (CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8)) >>> 0;
    }
    return (crc ^ 0xffffffff) >>> 0;
  };

  THash.adler32Bytes = function (input) {
    var bytes = toBytes(input);
    var a = 1, b = 0;
    for (var i = 0; i < bytes.length; i++) {
      a = (a + bytes[i]) % 65521;
      b = (b + a) % 65521;
    }
    return ((b << 16) | a) >>> 0;
  };

  THash.fnv1a32Bytes = function (input) {
    var bytes = toBytes(input);
    var h = 0x811c9dc5;
    for (var i = 0; i < bytes.length; i++) {
      h = (h ^ bytes[i]) >>> 0;
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  };

  THash.fnv1a64Bytes = function (input) {
    var bytes = toBytes(input);
    var h = 0xcbf29ce484222325n;
    var prime = 0x100000001b3n;
    var mask = 0xffffffffffffffffn;
    for (var i = 0; i < bytes.length; i++) {
      h = ((h ^ BigInt(bytes[i])) * prime) & mask;
    }
    return {
      hi: Number((h >> 32n) & 0xffffffffn),
      lo: Number(h & 0xffffffffn)
    };
  };

  THash.crc32 = function (input) {
    return ("00000000" + THash.crc32Bytes(input).toString(16)).slice(-8);
  };

  THash.adler32 = function (input) {
    return ("00000000" + THash.adler32Bytes(input).toString(16)).slice(-8);
  };

  THash.fnv1a32 = function (input) {
    return ("00000000" + THash.fnv1a32Bytes(input).toString(16)).slice(-8);
  };

  THash.fnv1a64 = function (input) {
    var v = THash.fnv1a64Bytes(input);
    return (
      ("00000000" + v.hi.toString(16)).slice(-8) +
      ("00000000" + v.lo.toString(16)).slice(-8)
    );
  };

  /* ------------------------------------------------------------------ hmac */

  function hmacHex(algoGlobal, blockSize, key, message) {
    var k = toBytes(key);
    if (k.length > blockSize) {
      var keyHasher = window[algoGlobal].create();
      keyHasher.update(k);
      k = new Uint8Array(keyHasher.arrayBuffer());
    }
    var pad = new Uint8Array(blockSize);
    pad.set(k);
    var inner = new Uint8Array(blockSize);
    var outer = new Uint8Array(blockSize);
    for (var i = 0; i < blockSize; i++) {
      inner[i] = pad[i] ^ 0x36;
      outer[i] = pad[i] ^ 0x5c;
    }
    var msg = toBytes(message);
    var innerMsg = new Uint8Array(blockSize + msg.length);
    innerMsg.set(inner);
    innerMsg.set(msg, blockSize);

    var innerHasher = window[algoGlobal].create();
    innerHasher.update(innerMsg);
    var innerHash = new Uint8Array(innerHasher.arrayBuffer());

    var outerHasher = window[algoGlobal].create();
    outerHasher.update(outer);
    outerHasher.update(innerHash);
    return bytesToHex(new Uint8Array(outerHasher.arrayBuffer()));
  }

  THash.hmacSha1 = function (key, msg) {
    return hmacHex("sha1", 64, key, msg);
  };

  THash.hmacSha256 = function (key, msg) {
    return hmacHex("sha256", 64, key, msg);
  };

  THash.hmacSha512 = function (key, msg) {
    return hmacHex("sha512", 128, key, msg);
  };

  /* -------------------------------------------------- identification helpers */

  /* Guess which algorithm produced a digest, by recomputing the candidates. */
  THash.identify = function (digest, input) {
    var target = String(digest).trim().toLowerCase().replace(/\s+/g, "");
    var out = [];
    THash.available().forEach(function (algo) {
      if (algo.run(toBytes(input)) === target) out.push(algo.name);
    });
    if (/^[0-9a-f]{8}$/.test(target)) {
      if (THash.crc32(input) === target) out.push("CRC-32");
      if (THash.adler32(input) === target) out.push("Adler-32");
    }
    if (/^[0-9a-f]{16}$/.test(target)) {
      if (THash.fnv1a32(input) === target) out.push("FNV-1a 32-bit");
      if (THash.fnv1a64(input).slice(0, 16) === target) out.push("FNV-1a 64-bit (low half)");
    }
    if (/^[0-9a-f]{16}$/.test(target)) {
      if (THash.fnv1a64(input).slice(16) === target) out.push("FNV-1a 64-bit (high half)");
    }
    return out;
  };

  /* Digest length in hex characters, used to guess an unknown algorithm. */
  THash.identifyByShape = function (digest) {
    var t = String(digest).trim().replace(/\s+/g, "");
    if (!/^[0-9a-fA-F]+$/.test(t)) return [];
    var len = t.length;
    var shapes = {
      8: ["CRC-32", "Adler-32", "FNV-1a 32-bit"],
      32: ["MD5", "MD4", "NTLM", "Murmur3", "RIPEMD-128", "FNV-1a 64-bit (half)"],
      40: ["SHA-1", "RIPEMD-160", "HAS-160"],
      56: ["SHA-224", "SHA3-224", "Haval-224", "BLAKE2s-224"],
      64: ["SHA-256", "SHA3-256", "BLAKE2s-256", "Keccak-256", "RIPEMD-256"],
      96: ["SHA-384", "SHA3-384", "BLAKE2b-384"],
      128: ["SHA-512", "SHA3-512", "BLAKE2b-512", "Whirlpool"]
    };
    return shapes[len] || [];
  };

  THash.ALGOS = ALGOS;

  window.THash = THash;
})();
