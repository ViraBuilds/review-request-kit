/*!
 * Review Request Kit — app.js
 * Free, browser-only Google review request kit. No backend, no tracking.
 * License: MIT (see LICENSE).
 *
 * The QR encoder below is self-contained (no CDN, works offline).
 * It implements byte-mode QR Codes, versions 1-10, with automatic
 * mask selection, after the well-known "qrcode-generator" algorithm
 * by Kazuhiko Arase (MIT). Block/alignment tables verified against
 * qrcode-generator 1.4.4. Decode-tested with an independent decoder.
 */
(function () {
  'use strict';

  /* == QR-CORE-START == (pure JS, no DOM — also used by automated tests) */

  var QR_ECL = { L: 1, M: 0, Q: 3, H: 2 };

  // [count, totalCodewords, dataCodewords] — L, M, Q, H per version 1-10
  var QR_RS_BLOCK_TABLE = [
    // 1
    [1, 26, 19], [1, 26, 16], [1, 26, 13], [1, 26, 9],
    // 2
    [1, 44, 34], [1, 44, 28], [1, 44, 22], [1, 44, 16],
    // 3
    [1, 70, 55], [1, 70, 44], [2, 35, 17], [2, 35, 13],
    // 4
    [1, 100, 80], [2, 50, 32], [2, 50, 24], [4, 25, 9],
    // 5
    [1, 134, 108], [2, 67, 43], [2, 33, 15, 2, 34, 16], [2, 33, 11, 2, 34, 12],
    // 6
    [2, 86, 68], [4, 43, 27], [4, 43, 19], [4, 43, 15],
    // 7
    [2, 98, 78], [4, 49, 31], [2, 32, 14, 4, 33, 15], [4, 39, 13, 1, 40, 14],
    // 8
    [2, 121, 97], [2, 60, 38, 2, 61, 39], [4, 40, 18, 2, 41, 19], [4, 40, 14, 2, 41, 15],
    // 9
    [2, 146, 116], [3, 58, 36, 2, 59, 37], [4, 36, 16, 4, 37, 17], [4, 36, 12, 4, 37, 13],
    // 10
    [2, 86, 68, 2, 87, 69], [4, 69, 43, 1, 70, 44], [6, 43, 19, 2, 44, 20], [6, 43, 15, 2, 44, 16]
  ];

  var QR_PATTERN_POSITION_TABLE = [
    [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
    [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]
  ];

  var QR_G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0);
  var QR_G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0);
  var QR_G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1);

  var QR_EXP_TABLE = new Array(256);
  var QR_LOG_TABLE = new Array(256);
  (function () {
    var i;
    for (i = 0; i < 8; i += 1) QR_EXP_TABLE[i] = 1 << i;
    for (i = 8; i < 256; i += 1) {
      QR_EXP_TABLE[i] = QR_EXP_TABLE[i - 4] ^ QR_EXP_TABLE[i - 5] ^ QR_EXP_TABLE[i - 6] ^ QR_EXP_TABLE[i - 8];
    }
    for (i = 0; i < 255; i += 1) QR_LOG_TABLE[QR_EXP_TABLE[i]] = i;
  }());

  function qrGlog(n) { if (n < 1) { throw new Error('qr glog(' + n + ')'); } return QR_LOG_TABLE[n]; }
  function qrGexp(n) { while (n < 0) { n += 255; } while (n >= 256) { n -= 255; } return QR_EXP_TABLE[n]; }

  function QRPolynomial(num, shift) {
    var offset = 0;
    while (offset < num.length && num[offset] === 0) { offset += 1; }
    this.num = new Array(num.length - offset + shift);
    for (var i = 0; i < num.length - offset; i += 1) { this.num[i] = num[i + offset]; }
  }
  QRPolynomial.prototype.getLength = function () { return this.num.length; };
  QRPolynomial.prototype.get = function (i) { return this.num[i]; };
  QRPolynomial.prototype.multiply = function (e) {
    var result = new Array(this.getLength() + e.getLength() - 1);
    for (var i = 0; i < result.length; i += 1) { result[i] = 0; }
    for (var a = 0; a < this.getLength(); a += 1) {
      for (var b = 0; b < e.getLength(); b += 1) {
        result[a + b] ^= qrGexp(qrGlog(this.num[a]) + qrGlog(e.num[b]));
      }
    }
    return new QRPolynomial(result, 0);
  };
  QRPolynomial.prototype.mod = function (e) {
    if (this.getLength() - e.getLength() < 0) { return this; }
    var ratio = qrGlog(this.num[0]) - qrGlog(e.num[0]);
    var num = new Array(this.getLength());
    for (var i = 0; i < this.getLength(); i += 1) { num[i] = this.num[i]; }
    for (var j = 0; j < e.getLength(); j += 1) { num[j] ^= qrGexp(qrGlog(e.num[j]) + ratio); }
    return new QRPolynomial(num, 0).mod(e);
  };

  function QRBitBuffer() {
    this.buffer = [];
    this.length = 0;
  }
  QRBitBuffer.prototype.put = function (num, length) {
    for (var i = 0; i < length; i += 1) {
      this.putBit(((num >>> (length - i - 1)) & 1) === 1);
    }
  };
  QRBitBuffer.prototype.putBit = function (bit) {
    var bufIndex = Math.floor(this.length / 8);
    if (this.buffer.length <= bufIndex) { this.buffer.push(0); }
    if (bit) { this.buffer[bufIndex] |= (0x80 >>> (this.length % 8)); }
    this.length += 1;
  };

  function qrGetRsBlocks(typeNumber, ecl) {
    var offset = (ecl === QR_ECL.L) ? 0 : (ecl === QR_ECL.M) ? 1 : (ecl === QR_ECL.Q) ? 2 : 3;
    var row = QR_RS_BLOCK_TABLE[(typeNumber - 1) * 4 + offset];
    if (!row) { throw new Error('bad rs block for type ' + typeNumber); }
    var list = [];
    for (var i = 0; i < row.length; i += 3) {
      for (var j = 0; j < row[i]; j += 1) {
        list.push({ totalCount: row[i + 1], dataCount: row[i + 2] });
      }
    }
    return list;
  }

  function qrBCHDigit(data) {
    var digit = 0;
    while (data !== 0) { digit += 1; data >>>= 1; }
    return digit;
  }
  function qrGetBCHTypeInfo(data) {
    var d = data << 10;
    while (qrBCHDigit(d) - qrBCHDigit(QR_G15) >= 0) {
      d ^= (QR_G15 << (qrBCHDigit(d) - qrBCHDigit(QR_G15)));
    }
    return ((data << 10) | d) ^ QR_G15_MASK;
  }
  function qrGetBCHTypeNumber(data) {
    var d = data << 12;
    while (qrBCHDigit(d) - qrBCHDigit(QR_G18) >= 0) {
      d ^= (QR_G18 << (qrBCHDigit(d) - qrBCHDigit(QR_G18)));
    }
    return ((data << 12) | d);
  }

  function qrLengthBits(typeNumber) { return typeNumber < 10 ? 8 : 16; }

  function qrErrorCorrectPolynomial(errorCorrectLength) {
    var a = new QRPolynomial([1], 0);
    for (var i = 0; i < errorCorrectLength; i += 1) {
      a = a.multiply(new QRPolynomial([1, qrGexp(i)], 0));
    }
    return a;
  }

  function qrCreateData(typeNumber, ecl, bytes) {
    var rsBlocks = qrGetRsBlocks(typeNumber, ecl);
    var buffer = new QRBitBuffer();
    var i;
    buffer.put(4, 4); // byte mode indicator
    buffer.put(bytes.length, qrLengthBits(typeNumber));
    for (i = 0; i < bytes.length; i += 1) { buffer.put(bytes[i] & 0xff, 8); }

    var totalDataCount = 0;
    for (i = 0; i < rsBlocks.length; i += 1) { totalDataCount += rsBlocks[i].dataCount; }

    if (buffer.length > totalDataCount * 8) {
      var err = new Error('code length overflow');
      err.tooLong = true;
      throw err;
    }

    if (buffer.length + 4 <= totalDataCount * 8) { buffer.put(0, 4); }
    while (buffer.length % 8 !== 0) { buffer.putBit(false); }
    for (;;) {
      if (buffer.length >= totalDataCount * 8) { break; }
      buffer.put(0xEC, 8);
      if (buffer.length >= totalDataCount * 8) { break; }
      buffer.put(0x11, 8);
    }
    return qrCreateBytes(buffer, rsBlocks);
  }

  function qrCreateBytes(buffer, rsBlocks) {
    var offset = 0;
    var maxDcCount = 0;
    var maxEcCount = 0;
    var dcdata = new Array(rsBlocks.length);
    var ecdata = new Array(rsBlocks.length);
    var r, i;

    for (r = 0; r < rsBlocks.length; r += 1) {
      var dcCount = rsBlocks[r].dataCount;
      var ecCount = rsBlocks[r].totalCount - dcCount;
      if (dcCount > maxDcCount) { maxDcCount = dcCount; }
      if (ecCount > maxEcCount) { maxEcCount = ecCount; }

      dcdata[r] = new Array(dcCount);
      for (i = 0; i < dcCount; i += 1) { dcdata[r][i] = 0xff & buffer.buffer[i + offset]; }
      offset += dcCount;

      var rsPoly = qrErrorCorrectPolynomial(ecCount);
      var rawPoly = new QRPolynomial(dcdata[r], rsPoly.getLength() - 1);
      var modPoly = rawPoly.mod(rsPoly);
      ecdata[r] = new Array(rsPoly.getLength() - 1);
      for (i = 0; i < ecdata[r].length; i += 1) {
        var modIndex = i + modPoly.getLength() - ecdata[r].length;
        ecdata[r][i] = (modIndex >= 0) ? modPoly.get(modIndex) : 0;
      }
    }

    var totalCodeCount = 0;
    for (i = 0; i < rsBlocks.length; i += 1) { totalCodeCount += rsBlocks[i].totalCount; }
    var data = new Array(totalCodeCount);
    var index = 0;

    for (i = 0; i < maxDcCount; i += 1) {
      for (r = 0; r < rsBlocks.length; r += 1) {
        if (i < dcdata[r].length) { data[index] = dcdata[r][i]; index += 1; }
      }
    }
    for (i = 0; i < maxEcCount; i += 1) {
      for (r = 0; r < rsBlocks.length; r += 1) {
        if (i < ecdata[r].length) { data[index] = ecdata[r][i]; index += 1; }
      }
    }
    return data;
  }

  var QR_MASKS = [
    function (i, j) { return (i + j) % 2 === 0; },
    function (i) { return i % 2 === 0; },
    function (i, j) { return j % 3 === 0; },
    function (i, j) { return (i + j) % 3 === 0; },
    function (i, j) { return (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0; },
    function (i, j) { return ((i * j) % 2) + ((i * j) % 3) === 0; },
    function (i, j) { return (((i * j) % 2) + ((i * j) % 3)) % 2 === 0; },
    function (i, j) { return (((i * j) % 3) + ((i + j) % 2)) % 2 === 0; }
  ];

  function QRModel(typeNumber, ecl) {
    this.typeNumber = typeNumber;
    this.ecl = ecl;
    this.moduleCount = 0;
    this.map = null;
  }
  QRModel.prototype.isDark = function (row, col) { return this.map[row][col] === true; };

  function qrMakeImpl(model, test, maskPattern, data) {
    var mc = model.moduleCount;
    var row, col, r, c, i;
    model.map = new Array(mc);
    for (row = 0; row < mc; row += 1) {
      model.map[row] = new Array(mc);
      for (col = 0; col < mc; col += 1) { model.map[row][col] = null; }
    }

    // finder patterns + separators
    function probe(row0, col0) {
      for (r = -1; r <= 7; r += 1) {
        if (row0 + r <= -1 || mc <= row0 + r) { continue; }
        for (c = -1; c <= 7; c += 1) {
          if (col0 + c <= -1 || mc <= col0 + c) { continue; }
          model.map[row0 + r][col0 + c] =
            ((0 <= r && r <= 6 && (c === 0 || c === 6)) ||
             (0 <= c && c <= 6 && (r === 0 || r === 6)) ||
             (2 <= r && r <= 4 && 2 <= c && c <= 4));
        }
      }
    }
    probe(0, 0);
    probe(mc - 7, 0);
    probe(0, mc - 7);

    // alignment patterns
    var pos = QR_PATTERN_POSITION_TABLE[model.typeNumber - 1];
    for (i = 0; i < pos.length; i += 1) {
      for (var j = 0; j < pos.length; j += 1) {
        var arow = pos[i];
        var acol = pos[j];
        if (model.map[arow][acol] !== null) { continue; }
        for (r = -2; r <= 2; r += 1) {
          for (c = -2; c <= 2; c += 1) {
            model.map[arow + r][acol + c] =
              (r === -2 || r === 2 || c === -2 || c === 2 || (r === 0 && c === 0));
          }
        }
      }
    }

    // timing patterns
    for (row = 8; row < mc - 8; row += 1) {
      if (model.map[row][6] === null) { model.map[row][6] = (row % 2 === 0); }
    }
    for (col = 8; col < mc - 8; col += 1) {
      if (model.map[6][col] === null) { model.map[6][col] = (col % 2 === 0); }
    }

    // format info
    var fmtBits = qrGetBCHTypeInfo((model.ecl << 3) | maskPattern);
    var mod;
    for (i = 0; i < 15; i += 1) {
      mod = (!test && ((fmtBits >> i) & 1) === 1);
      if (i < 6) { model.map[i][8] = mod; }
      else if (i < 8) { model.map[i + 1][8] = mod; }
      else { model.map[mc - 15 + i][8] = mod; }
    }
    for (i = 0; i < 15; i += 1) {
      mod = (!test && ((fmtBits >> i) & 1) === 1);
      if (i < 8) { model.map[8][mc - i - 1] = mod; }
      else if (i < 9) { model.map[8][15 - i - 1 + 1] = mod; }
      else { model.map[8][15 - i - 1] = mod; }
    }
    model.map[mc - 8][8] = !test; // the dark module

    // version info (versions 7-10)
    if (model.typeNumber >= 7) {
      var verBits = qrGetBCHTypeNumber(model.typeNumber);
      for (i = 0; i < 18; i += 1) {
        mod = (!test && ((verBits >> i) & 1) === 1);
        model.map[Math.floor(i / 3)][i % 3 + mc - 8 - 3] = mod;
      }
      for (i = 0; i < 18; i += 1) {
        mod = (!test && ((verBits >> i) & 1) === 1);
        model.map[i % 3 + mc - 8 - 3][Math.floor(i / 3)] = mod;
      }
    }

    // data placement
    var inc = -1;
    var drow = mc - 1;
    var bitIndex = 7;
    var byteIndex = 0;
    var maskFunc = QR_MASKS[maskPattern];
    for (col = mc - 1; col > 0; col -= 2) {
      if (col === 6) { col -= 1; }
      for (;;) {
        for (c = 0; c < 2; c += 1) {
          if (model.map[drow][col - c] === null) {
            var dark = false;
            if (byteIndex < data.length) {
              dark = (((data[byteIndex] >>> bitIndex) & 1) === 1);
            }
            if (maskFunc(drow, col - c)) { dark = !dark; }
            model.map[drow][col - c] = dark;
            bitIndex -= 1;
            if (bitIndex === -1) { byteIndex += 1; bitIndex = 7; }
          }
        }
        drow += inc;
        if (drow < 0 || mc <= drow) { drow -= inc; inc = -inc; break; }
      }
    }
  }

  function qrGetLostPoint(model) {
    var mc = model.moduleCount;
    var lostPoint = 0;
    var row, col, r, c;
    for (row = 0; row < mc; row += 1) {
      for (col = 0; col < mc; col += 1) {
        var sameCount = 0;
        var dark = model.isDark(row, col);
        for (r = -1; r <= 1; r += 1) {
          if (row + r < 0 || mc <= row + r) { continue; }
          for (c = -1; c <= 1; c += 1) {
            if (col + c < 0 || mc <= col + c) { continue; }
            if (r === 0 && c === 0) { continue; }
            if (dark === model.isDark(row + r, col + c)) { sameCount += 1; }
          }
        }
        if (sameCount > 5) { lostPoint += (3 + sameCount - 5); }
      }
    }
    for (row = 0; row < mc - 1; row += 1) {
      for (col = 0; col < mc - 1; col += 1) {
        var count = 0;
        if (model.isDark(row, col)) { count += 1; }
        if (model.isDark(row + 1, col)) { count += 1; }
        if (model.isDark(row, col + 1)) { count += 1; }
        if (model.isDark(row + 1, col + 1)) { count += 1; }
        if (count === 0 || count === 4) { lostPoint += 3; }
      }
    }
    for (row = 0; row < mc; row += 1) {
      for (col = 0; col < mc - 6; col += 1) {
        if (model.isDark(row, col) && !model.isDark(row, col + 1) &&
            model.isDark(row, col + 2) && model.isDark(row, col + 3) &&
            model.isDark(row, col + 4) && !model.isDark(row, col + 5) &&
            model.isDark(row, col + 6)) {
          lostPoint += 40;
        }
      }
    }
    for (col = 0; col < mc; col += 1) {
      for (row = 0; row < mc - 6; row += 1) {
        if (model.isDark(row, col) && !model.isDark(row + 1, col) &&
            model.isDark(row + 2, col) && model.isDark(row + 3, col) &&
            model.isDark(row + 4, col) && !model.isDark(row + 5, col) &&
            model.isDark(row + 6, col)) {
          lostPoint += 40;
        }
      }
    }
    var darkCount = 0;
    for (row = 0; row < mc; row += 1) {
      for (col = 0; col < mc; col += 1) {
        if (model.isDark(row, col)) { darkCount += 1; }
      }
    }
    var ratio = Math.abs(100 * darkCount / mc / mc - 50) / 5;
    lostPoint += ratio * 10;
    return lostPoint;
  }

  function qrBuildModel(typeNumber, ecl, bytes) {
    var data = qrCreateData(typeNumber, ecl, bytes);
    var model = new QRModel(typeNumber, ecl);
    model.moduleCount = typeNumber * 4 + 17;

    var minLostPoint = 0;
    var pattern = 0;
    for (var i = 0; i < 8; i += 1) {
      qrMakeImpl(model, true, i, data);
      var lost = qrGetLostPoint(model);
      if (i === 0 || minLostPoint > lost) { minLostPoint = lost; pattern = i; }
    }

    qrMakeImpl(model, false, pattern, data);
    return model;
  }

  function qrUtf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str);
    }
    var out = [];
    var i, c, c2;
    for (i = 0; i < str.length; i += 1) {
      c = str.charCodeAt(i);
      if (c < 0x80) {
        out.push(c);
      } else if (c < 0x800) {
        out.push(0xC0 | (c >> 6), 0x80 | (c & 0x3F));
      } else if (c >= 0xD800 && c <= 0xDBFF && i + 1 < str.length) {
        c2 = str.charCodeAt(i + 1);
        c = 0x10000 + ((c - 0xD800) << 10) + (c2 - 0xDC00);
        i += 1;
        out.push(0xF0 | (c >> 18), 0x80 | ((c >> 12) & 0x3F), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
      } else {
        out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
      }
    }
    return out;
  }

  // Public QR API: create(text, 'M'|'L') -> { moduleCount, isDark(r, c) }
  // Auto-selects the smallest version; prefers ECC M, falls back to L.
  function qrCreate(text, eclPref) {
    var bytes = qrUtf8Bytes(String(text));
    var order = eclPref === 'L' ? ['L'] : ['M', 'L'];
    for (var k = 0; k < order.length; k += 1) {
      for (var t = 1; t <= 10; t += 1) {
        try {
          return qrBuildModel(t, QR_ECL[order[k]], bytes);
        } catch (e) {
          if (e && e.tooLong) { continue; }
          throw e;
        }
      }
    }
    var err = new Error('Data too long for a reliable QR code (over ~271 bytes). Use a shorter link or a Place ID.');
    err.tooLong = true;
    throw err;
  }

  /* == QR-CORE-END == */

  /* == PURE-LOGIC-START == (no DOM — also used by automated tests) */

  var WRITEREVIEW_BASE = 'https://search.google.com/local/writereview?placeid=';
  var THEMES = ['ink', 'forest', 'plum', 'sunset', 'ocean'];
  var SIZES = ['a4', 'a6', 'mini'];

  function buildReviewLink(placeId) {
    return WRITEREVIEW_BASE + encodeURIComponent(String(placeId || '').trim());
  }

  function isPlaceIdLike(s) {
    return s.length >= 12 && s.length <= 120 &&
      /^[A-Za-z0-9_-]+$/.test(s) &&
      /[a-z]/.test(s) && /[A-Z]/.test(s) && /[0-9]/.test(s);
  }

  function extractPlaceIdParam(s) {
    var m = s.match(/[?&](?:placeid|place_id)=([A-Za-z0-9_-]+)/i);
    return m ? m[1] : '';
  }

  // Returns { url, source, note?, error? }
  // source: 'empty' | 'placeid' | 'extracted' | 'link' | 'invalid'
  function normalizeReviewUrl(raw) {
    var s = String(raw || '').trim();
    if (!s) { return { url: '', source: 'empty' }; }

    if (isPlaceIdLike(s)) {
      return { url: buildReviewLink(s), source: 'placeid' };
    }

    var pid = extractPlaceIdParam(s);
    if (pid) {
      return {
        url: buildReviewLink(pid),
        source: 'extracted',
        note: 'Rebuilt as the short write-review link from the Place ID inside your URL.'
      };
    }

    if (/^https?:\/\//i.test(s)) {
      var note = '';
      if (s.length > 250) {
        note = 'Long link — the QR will be dense. For crisper prints, paste the Place ID instead.';
      }
      return { url: s, source: 'link', note: note };
    }

    if (/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+([/?#]|$)/i.test(s)) {
      return { url: 'https://' + s, source: 'link' };
    }

    return {
      url: '',
      source: 'invalid',
      error: 'That does not look like a Place ID or a link. Place IDs usually start with "ChIJ".'
    };
  }

  // Tokens: {business} {link} {name} — with honest placeholders if unset.
  function fillTemplate(text, data) {
    return String(text)
      .split('{business}').join(data.business || '[your business name]')
      .split('{link}').join(data.link || '[add your review link in step 1]')
      .split('{name}').join(data.name || 'there');
  }

  var TEMPLATES = {
    wa: [
      { tone: 'Friendly', text: 'Hi! Thanks for coming in to {business} today — we hope you enjoyed your visit. If you have 30 seconds, a Google review would mean a lot to a small business like ours:\n\n{link}\n\nThanks either way — see you next time!' },
      { tone: 'Polite', text: 'Dear guest,\n\nThank you for choosing {business}. If you have a moment, we would be grateful if you could share your experience in a Google review:\n\n{link}\n\nYour feedback helps other people find us and helps us keep getting better.\n\nWith thanks,\nThe {business} team' },
      { tone: 'Short', text: 'Thanks for visiting {business}! Would you mind leaving a quick Google review? It takes 30 seconds:\n{link}' }
    ],
    sms: [
      { tone: 'Friendly', text: 'Thanks for visiting {business}! A quick Google review helps us so much: {link}' },
      { tone: 'Polite', text: '{business}: thank you for your visit. If you have a moment, we\'d love your feedback on Google: {link}' },
      { tone: 'Short', text: 'Enjoyed {business}? A Google review takes 30 seconds: {link} Thank you!' }
    ],
    email: [
      { tone: 'Friendly', subject: 'Thank you for visiting {business}!', body: 'Hi there,\n\nThank you for coming in to {business} — it was a pleasure to have you.\n\nIf you have a moment, we\'d be grateful for a quick Google review. It\'s the best way for new customers to find us:\n\n{link}\n\nThanks for supporting a small business!\n\n— The {business} team' },
      { tone: 'Polite', subject: 'We\'d value your feedback on {business}', body: 'Dear guest,\n\nThank you for choosing {business}. We hope your visit met every expectation.\n\nIf you can spare a minute, we would appreciate you sharing your experience on Google:\n\n{link}\n\nThank you for your time.\n\nKind regards,\nThe {business} team' },
      { tone: 'Short', subject: 'A quick favor for {business}', body: 'Hi there,\n\nDid everything go well at {business}? A short Google review would help us a lot:\n\n{link}\n\nThank you!\n\n— {business}' }
    ],
    good: [
      'Hi {name}, thank you so much for the kind words! We\'re really glad you enjoyed your visit, and reviews like yours keep the whole team motivated. See you next time at {business}!',
      'Hi {name}, thanks a million for taking the time to write this — it means a lot to a small business like ours. We look forward to welcoming you back at {business}!',
      'Hi {name}, this made our day — thank you! We\'ll pass your compliments on to the team, and we can\'t wait to welcome you back to {business}!'
    ],
    bad: [
      'Hi {name}, thank you for the honest feedback — and we\'re sorry your visit didn\'t go as it should have. This isn\'t the standard we hold ourselves to. We\'d genuinely like to make it right: please call, message, or drop by and ask for the manager. — The {business} team',
      'Hi {name}, thanks for taking the time to tell us about your experience. We\'re sorry it fell short. We\'re looking into what happened so it doesn\'t happen again, and if you\'re open to it, we\'d welcome the chance to put things right. — {business}',
      'Hi {name}, we appreciate the candid review, even when it\'s hard to read. We\'re sorry for the frustration. Your comments have been shared with the team, and we hope you\'ll give us another chance to do better. — The {business} team'
    ]
  };

  function waLink(phone, msg) {
    var digits = String(phone || '').replace(/\D/g, '');
    if (!digits) { return ''; }
    return 'https://wa.me/' + digits + '?text=' + encodeURIComponent(msg);
  }

  function smsLink(phone, msg) {
    var digits = String(phone || '').replace(/\D/g, '');
    if (!digits) { return ''; }
    return 'sms:' + digits + '?body=' + encodeURIComponent(msg);
  }

  function mailtoLink(subject, body) {
    return 'mailto:?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  }

  function buildExport(data) {
    return {
      app: 'review-request-kit',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        businessName: String(data.businessName || '').slice(0, 70),
        reviewInput: String(data.reviewInput || '').slice(0, 500),
        phone: String(data.phone || '').slice(0, 40),
        customerName: String(data.customerName || '').slice(0, 70),
        theme: THEMES.indexOf(data.theme) >= 0 ? data.theme : 'ink',
        cardSize: SIZES.indexOf(data.cardSize) >= 0 ? data.cardSize : 'a6'
      }
    };
  }

  function parseImport(text) {
    var obj;
    try {
      obj = JSON.parse(String(text));
    } catch (e) {
      return { ok: false, error: 'Not valid JSON.' };
    }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      return { ok: false, error: 'Unexpected file structure.' };
    }
    if (obj.app !== 'review-request-kit') {
      return { ok: false, error: 'This file was not exported by Review Request Kit.' };
    }
    if (typeof obj.version !== 'number') {
      return { ok: false, error: 'Missing version information.' };
    }
    var d = (obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)) ? obj.data : {};
    return {
      ok: true,
      data: {
        businessName: typeof d.businessName === 'string' ? d.businessName.slice(0, 70) : '',
        reviewInput: typeof d.reviewInput === 'string' ? d.reviewInput.slice(0, 500) : '',
        phone: typeof d.phone === 'string' ? d.phone.slice(0, 40) : '',
        customerName: typeof d.customerName === 'string' ? d.customerName.slice(0, 70) : '',
        theme: THEMES.indexOf(d.theme) >= 0 ? d.theme : 'ink',
        cardSize: SIZES.indexOf(d.cardSize) >= 0 ? d.cardSize : 'a6'
      }
    };
  }

  /* == PURE-LOGIC-END == */

  // ---------------------------------------------------------------------
  // DOM application layer
  // ---------------------------------------------------------------------

  var STORAGE_KEY = 'rrk.state.v1';
  var MODE_KEY = 'rrk.mode';

  var DEFAULT_STATE = {
    businessName: '',
    reviewInput: '',
    phone: '',
    customerName: '',
    theme: 'ink',
    cardSize: 'a6'
  };

  var SAMPLE_STATE = {
    businessName: 'Bella\'s Barbershop (sample)',
    reviewInput: 'ChIJN1t_tDeuEmsRUsoyM83frSA',
    phone: '+1 555 0100',
    customerName: '',
    theme: 'forest',
    cardSize: 'a6'
  };

  var state = {
    businessName: '', reviewInput: '', phone: '', customerName: '',
    theme: 'ink', cardSize: 'a6'
  };
  var isSample = false;
  var sampleDismissed = false;
  var storageOk = true;
  var currentReviewUrl = '';
  var refs = {};

  function storageGet() {
    try { return window.localStorage.getItem(STORAGE_KEY); }
    catch (e) { storageOk = false; return null; }
  }
  function storageSet(str) {
    try { window.localStorage.setItem(STORAGE_KEY, str); storageOk = true; return true; }
    catch (e) { storageOk = false; return false; }
  }

  function coerceState(d) {
    var s = {
      businessName: '', reviewInput: '', phone: '', customerName: '',
      theme: 'ink', cardSize: 'a6'
    };
    if (d && typeof d === 'object' && !Array.isArray(d)) {
      if (typeof d.businessName === 'string') { s.businessName = d.businessName.slice(0, 70); }
      if (typeof d.reviewInput === 'string') { s.reviewInput = d.reviewInput.slice(0, 500); }
      if (typeof d.phone === 'string') { s.phone = d.phone.slice(0, 40); }
      if (typeof d.customerName === 'string') { s.customerName = d.customerName.slice(0, 70); }
      if (THEMES.indexOf(d.theme) >= 0) { s.theme = d.theme; }
      if (SIZES.indexOf(d.cardSize) >= 0) { s.cardSize = d.cardSize; }
    }
    return s;
  }

  function loadState() {
    var raw = storageGet();
    if (raw) {
      try {
        var obj = JSON.parse(raw);
        state = coerceState(obj && obj.data);
        isSample = !!(obj && obj.sample === true);
        sampleDismissed = !!(obj && obj.sampleDismissed === true);
      } catch (e) {
        loadSample();
      }
    } else {
      loadSample(true); // first visit: prefill the clearly-marked sample
    }
  }

  function loadSample(skipSave) {
    state = {
      businessName: SAMPLE_STATE.businessName,
      reviewInput: SAMPLE_STATE.reviewInput,
      phone: SAMPLE_STATE.phone,
      customerName: SAMPLE_STATE.customerName,
      theme: SAMPLE_STATE.theme,
      cardSize: SAMPLE_STATE.cardSize
    };
    isSample = true;
    sampleDismissed = false;
    if (!skipSave) { saveState(); }
  }

  function saveState() {
    var payload = {
      v: 1,
      sample: isSample,
      sampleDismissed: sampleDismissed,
      data: state
    };
    var ok = storageSet(JSON.stringify(payload));
    if (!ok) {
      toast('Heads up: autosave is unavailable in this browser (private mode?), so details reset on reload.');
    }
  }

  // ----- rendering -----

  function templateData() {
    return {
      business: state.businessName.trim(),
      link: currentReviewUrl,
      name: state.customerName.trim()
    };
  }

  function renderCardName() {
    var el = refs.cardBizName;
    var v = state.businessName.trim();
    if (v) {
      el.textContent = v;
      el.classList.remove('is-placeholder');
    } else {
      el.textContent = 'Your business name';
      el.classList.add('is-placeholder');
    }
  }

  function renderBanner() {
    refs.sampleBanner.hidden = !(isSample && !sampleDismissed);
  }

  function renderQRCanvas(canvas, text) {
    var q = qrCreate(text, 'M');
    var cell = 8;
    var margin = 4;
    var count = q.moduleCount;
    var total = count + margin * 2;
    var dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 3));
    canvas.width = total * cell * dpr;
    canvas.height = total * cell * dpr;
    var ctx = canvas.getContext('2d');
    if (!ctx) { throw new Error('Canvas is not supported in this browser.'); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, total * cell, total * cell);
    ctx.fillStyle = '#111111';
    for (var r = 0; r < count; r += 1) {
      for (var c = 0; c < count; c += 1) {
        if (q.isDark(r, c)) {
          ctx.fillRect((c + margin) * cell, (r + margin) * cell, cell, cell);
        }
      }
    }
    return { moduleCount: count };
  }

  function drawQR() {
    var res = normalizeReviewUrl(state.reviewInput);
    currentReviewUrl = res.url;

    var status = refs.reviewStatus;
    var canvas = refs.qrCanvas;
    var ph = refs.qrPlaceholder;
    var phText = refs.qrPlaceholderText;

    if (!res.url) {
      canvas.classList.add('hidden-canvas');
      ph.hidden = false;
      phText.textContent = res.error || 'Add your review link or Place ID in step 1 to generate the QR code.';
      status.textContent = res.error || 'Waiting for a review link or Place ID — the QR updates as you type.';
      status.className = 'field-status' + (res.error ? ' is-error' : '');
      renderMessages();
      renderReplies();
      return;
    }

    try {
      var info = renderQRCanvas(canvas, res.url);
      canvas.classList.remove('hidden-canvas');
      ph.hidden = true;
      if (res.source === 'placeid') {
        status.textContent = 'Place ID detected — review link built: ' + res.url;
        status.className = 'field-status is-ok';
      } else if (res.source === 'extracted') {
        status.textContent = 'Review link rebuilt from the Place ID in your URL: ' + res.url;
        status.className = 'field-status is-ok';
      } else {
        status.textContent = 'Using your link as-is (' + res.url.length + ' characters).' + (res.note ? ' ' + res.note : '');
        status.className = 'field-status is-ok';
      }
    } catch (e) {
      canvas.classList.add('hidden-canvas');
      ph.hidden = false;
      phText.textContent = (e && e.tooLong)
        ? 'This link is too long for a reliable QR code (over ~271 characters). Paste your Place ID instead — it builds a short, crisp link.'
        : 'Could not generate the QR code: ' + (e && e.message ? e.message : 'unknown error');
      status.textContent = phText.textContent;
      status.className = 'field-status is-error';
    }

    renderMessages();
    renderReplies();
  }

  var qrTimer = null;
  function scheduleDrawQR() {
    window.clearTimeout(qrTimer);
    qrTimer = window.setTimeout(drawQR, 250);
  }

  // ----- message & reply UI (built once, values updated) -----

  var waCards = [];
  var smsCards = [];
  var emailCards = [];
  var goodReplyEls = [];
  var badReplyEls = [];

  function el(tag, className, textContent) {
    var node = document.createElement(tag);
    if (className) { node.className = className; }
    if (textContent !== undefined) { node.textContent = textContent; }
    return node;
  }

  function buildWaCard(def) {
    var card = el('div', 'msg-card');
    var head = el('div', 'msg-card-head');
    head.appendChild(el('span', 'tone-label', def.tone));
    var cardWrap = { toneLabel: head.firstChild };
    card.appendChild(head);
    var ta = el('textarea', 'msg-preview');
    ta.readOnly = true;
    ta.rows = 5;
    ta.setAttribute('aria-label', 'WhatsApp ' + def.tone + ' message preview');
    card.appendChild(ta);
    var actions = el('div', 'msg-actions');
    var copyBtn = el('button', 'btn btn-sm copy-btn', 'Copy');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', function () { copyText(ta.value, copyBtn); });
    actions.appendChild(copyBtn);
    var openA = el('a', 'btn btn-sm btn-ghost', 'Open WhatsApp');
    openA.target = '_blank';
    openA.rel = 'noopener';
    actions.appendChild(openA);
    card.appendChild(actions);
    refs.waCards.appendChild(card);
    cardWrap.textarea = ta;
    cardWrap.openA = openA;
    return cardWrap;
  }

  function buildSmsCard(def) {
    var card = el('div', 'msg-card');
    var head = el('div', 'msg-card-head');
    head.appendChild(el('span', 'tone-label', def.tone));
    var count = el('span', 'char-count');
    head.appendChild(count);
    card.appendChild(head);
    var ta = el('textarea', 'msg-preview');
    ta.readOnly = true;
    ta.rows = 3;
    ta.setAttribute('aria-label', 'SMS ' + def.tone + ' message preview');
    card.appendChild(ta);
    var actions = el('div', 'msg-actions');
    var copyBtn = el('button', 'btn btn-sm copy-btn', 'Copy');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', function () { copyText(ta.value, copyBtn); });
    actions.appendChild(copyBtn);
    var openA = el('a', 'btn btn-sm btn-ghost', 'Open SMS');
    actions.appendChild(openA);
    card.appendChild(actions);
    refs.smsCards.appendChild(card);
    return { textarea: ta, openA: openA, countEl: count };
  }

  function buildEmailCard(def) {
    var card = el('div', 'msg-card');
    var head = el('div', 'msg-card-head');
    head.appendChild(el('span', 'tone-label', def.tone));
    card.appendChild(head);
    var subjRow = el('div', 'subject-row');
    subjRow.appendChild(el('span', 'subject-label', 'Subject'));
    var subj = el('input', 'subject-input');
    subj.type = 'text';
    subj.readOnly = true;
    subj.setAttribute('aria-label', 'Email ' + def.tone + ' subject preview');
    subjRow.appendChild(subj);
    card.appendChild(subjRow);
    var body = el('textarea', 'msg-preview');
    body.readOnly = true;
    body.rows = 6;
    body.setAttribute('aria-label', 'Email ' + def.tone + ' body preview');
    card.appendChild(body);
    var actions = el('div', 'msg-actions');
    var copySub = el('button', 'btn btn-sm copy-btn', 'Copy subject');
    copySub.type = 'button';
    copySub.addEventListener('click', function () { copyText(subj.value, copySub); });
    var copyBody = el('button', 'btn btn-sm copy-btn', 'Copy body');
    copyBody.type = 'button';
    copyBody.addEventListener('click', function () { copyText(body.value, copyBody); });
    actions.appendChild(copySub);
    actions.appendChild(copyBody);
    var openA = el('a', 'btn btn-sm btn-ghost', 'Open email draft');
    actions.appendChild(openA);
    card.appendChild(actions);
    refs.emailCards.appendChild(card);
    return { subject: subj, body: body, openA: openA };
  }

  function buildReplyCard(container) {
    var card = el('div', 'reply-card');
    var ta = el('textarea', 'reply-preview');
    ta.readOnly = true;
    ta.rows = 4;
    ta.setAttribute('aria-label', 'Reply template preview');
    card.appendChild(ta);
    var actions = el('div', 'msg-actions');
    var copyBtn = el('button', 'btn btn-sm copy-btn', 'Copy');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', function () { copyText(ta.value, copyBtn); });
    actions.appendChild(copyBtn);
    card.appendChild(actions);
    container.appendChild(card);
    return { textarea: ta };
  }

  function buildTemplateUI() {
    TEMPLATES.wa.forEach(function (def) { waCards.push(buildWaCard(def)); });
    TEMPLATES.sms.forEach(function (def) { smsCards.push(buildSmsCard(def)); });
    TEMPLATES.email.forEach(function (def) { emailCards.push(buildEmailCard(def)); });
    TEMPLATES.good.forEach(function (t) { goodReplyEls.push(buildReplyCard(refs.goodReplyCards)); });
    TEMPLATES.bad.forEach(function (t) { badReplyEls.push(buildReplyCard(refs.badReplyCards)); });
  }

  function renderMessages() {
    var data = templateData();
    var digits = state.phone.replace(/\D/g, '');

    TEMPLATES.wa.forEach(function (def, i) {
      var filled = fillTemplate(def.text, data);
      waCards[i].textarea.value = filled;
      if (digits) {
        waCards[i].openA.href = waLink(digits, filled);
        waCards[i].openA.hidden = false;
      } else {
        waCards[i].openA.hidden = true;
      }
    });
    refs.waNote.hidden = !!digits;

    TEMPLATES.sms.forEach(function (def, i) {
      var filled = fillTemplate(def.text, data);
      smsCards[i].textarea.value = filled;
      var n = filled.length;
      smsCards[i].countEl.textContent = n + ' chars' + (n <= 160 ? ' — one SMS' : ' — may split');
      if (digits) {
        smsCards[i].openA.href = smsLink(digits, filled);
        smsCards[i].openA.hidden = false;
      } else {
        smsCards[i].openA.hidden = true;
      }
    });
    refs.smsNote.hidden = !!digits;

    TEMPLATES.email.forEach(function (def, i) {
      var subject = fillTemplate(def.subject, data);
      var body = fillTemplate(def.body, data);
      emailCards[i].subject.value = subject;
      emailCards[i].body.value = body;
      emailCards[i].openA.href = mailtoLink(subject, body);
    });
  }

  function renderReplies() {
    var data = templateData();
    TEMPLATES.good.forEach(function (t, i) {
      goodReplyEls[i].textarea.value = fillTemplate(t, data);
    });
    TEMPLATES.bad.forEach(function (t, i) {
      badReplyEls[i].textarea.value = fillTemplate(t, data);
    });
  }

  // ----- clipboard -----

  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    ta.style.top = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, String(text).length);
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function copyText(text, btn) {
    var done = function (ok) {
      if (ok) {
        toast('Copied to clipboard.');
      } else {
        toast('Copy failed — please select the text and copy it manually.');
      }
      if (btn) {
        var original = btn.getAttribute('data-label') || btn.textContent;
        btn.setAttribute('data-label', original);
        btn.textContent = ok ? 'Copied' : 'Select & copy';
        btn.classList.toggle('copied', ok);
        window.setTimeout(function () {
          btn.textContent = btn.getAttribute('data-label') || original;
          btn.classList.remove('copied');
        }, 1600);
      }
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(
        function () { done(true); },
        function () { done(legacyCopy(text)); }
      );
    } else {
      done(legacyCopy(text));
    }
  }

  // ----- toast -----

  var toastTimer = null;
  function toast(msg) {
    var t = refs.toast;
    t.textContent = msg;
    t.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { t.hidden = true; }, 2600);
  }

  // ----- colour mode -----

  function applyMode(mode) {
    document.documentElement.setAttribute('data-mode', mode);
    try { window.localStorage.setItem(MODE_KEY, mode); } catch (e) { /* ignore */ }
    refs.modeToggle.setAttribute('aria-pressed', mode === 'dark' ? 'true' : 'false');
    refs.modeToggle.textContent = mode === 'dark' ? 'Light mode' : 'Dark mode';
  }

  function currentMode() {
    return document.documentElement.getAttribute('data-mode') === 'dark' ? 'dark' : 'light';
  }

  // ----- actions -----

  function doImport(text) {
    var r = parseImport(text);
    if (!r.ok) {
      toast('Import failed: ' + r.error);
      return r;
    }
    state = r.data;
    isSample = false;
    saveState();
    renderAll();
    toast('Settings imported.');
    return r;
  }

  function exportSettings() {
    var payload = JSON.stringify(buildExport(state), null, 2);
    var blob = new Blob([payload], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'review-request-kit-settings.json';
    document.body.appendChild(a);
    a.click();
    window.setTimeout(function () {
      URL.revokeObjectURL(url);
      if (a.parentNode) { a.parentNode.removeChild(a); }
    }, 500);
    toast('Settings exported as JSON.');
  }

  var clearArmed = false;
  var clearTimer = null;
  function onClearClick() {
    if (!clearArmed) {
      clearArmed = true;
      refs.btnClear.textContent = 'Really clear?';
      refs.btnClear.classList.add('btn-danger-armed');
      clearTimer = window.setTimeout(disarmClear, 3200);
      return;
    }
    window.clearTimeout(clearTimer);
    disarmClear();
    state = coerceState(null);
    isSample = false;
    sampleDismissed = false;
    saveState();
    renderAll();
    toast('Cleared. Your details are gone from this browser.');
  }
  function disarmClear() {
    clearArmed = false;
    refs.btnClear.textContent = 'Clear everything';
    refs.btnClear.classList.remove('btn-danger-armed');
  }

  // ----- wiring -----

  function renderAll() {
    refs.businessName.value = state.businessName;
    refs.reviewInput.value = state.reviewInput;
    refs.phone.value = state.phone;
    refs.customerName.value = state.customerName;
    refs.cardTheme.value = state.theme;
    refs.cardSize.value = state.cardSize;
    refs.qrCard.setAttribute('data-theme', state.theme);
    refs.qrCard.setAttribute('data-size', state.cardSize);
    renderBanner();
    renderCardName();
    drawQR(); // also renders messages + replies
  }

  function init() {
    refs.businessName = document.getElementById('business-name');
    refs.reviewInput = document.getElementById('review-input');
    refs.reviewStatus = document.getElementById('review-status');
    refs.phone = document.getElementById('phone');
    refs.customerName = document.getElementById('customer-name');
    refs.cardTheme = document.getElementById('card-theme');
    refs.cardSize = document.getElementById('card-size');
    refs.qrCard = document.getElementById('qr-card');
    refs.qrCanvas = document.getElementById('qr-canvas');
    refs.qrPlaceholder = document.getElementById('qr-placeholder');
    refs.qrPlaceholderText = document.getElementById('qr-placeholder-text');
    refs.cardBizName = document.getElementById('card-biz-name');
    refs.sampleBanner = document.getElementById('sample-banner');
    refs.waCards = document.getElementById('wa-cards');
    refs.smsCards = document.getElementById('sms-cards');
    refs.emailCards = document.getElementById('email-cards');
    refs.waNote = document.getElementById('wa-note');
    refs.smsNote = document.getElementById('sms-note');
    refs.goodReplyCards = document.getElementById('good-reply-cards');
    refs.badReplyCards = document.getElementById('bad-reply-cards');
    refs.toast = document.getElementById('toast');
    refs.modeToggle = document.getElementById('mode-toggle');
    refs.btnExport = document.getElementById('btn-export');
    refs.btnImport = document.getElementById('btn-import');
    refs.importFile = document.getElementById('import-file');
    refs.btnLoadSample = document.getElementById('btn-load-sample');
    refs.btnClear = document.getElementById('btn-clear');
    refs.bannerDismiss = document.getElementById('banner-dismiss');
    refs.printHeader = document.getElementById('print-header');
    refs.printCard = document.getElementById('print-card');

    loadState();

    applyMode(currentMode());
    refs.modeToggle.addEventListener('click', function () {
      applyMode(currentMode() === 'dark' ? 'light' : 'dark');
    });

    refs.printHeader.addEventListener('click', function () { window.print(); });
    refs.printCard.addEventListener('click', function () { window.print(); });

    refs.bannerDismiss.addEventListener('click', function () {
      sampleDismissed = true;
      saveState();
      renderBanner();
    });

    refs.businessName.addEventListener('input', function () {
      state.businessName = refs.businessName.value;
      if (isSample) { isSample = false; }
      saveState();
      renderCardName();
      renderMessages();
      renderReplies();
    });

    refs.reviewInput.addEventListener('input', function () {
      state.reviewInput = refs.reviewInput.value;
      if (isSample) { isSample = false; }
      saveState();
      scheduleDrawQR();
    });

    refs.phone.addEventListener('input', function () {
      state.phone = refs.phone.value;
      if (isSample) { isSample = false; }
      saveState();
      renderMessages();
    });

    refs.customerName.addEventListener('input', function () {
      state.customerName = refs.customerName.value;
      if (isSample) { isSample = false; }
      saveState();
      renderReplies();
    });

    refs.cardTheme.addEventListener('change', function () {
      state.theme = refs.cardTheme.value;
      refs.qrCard.setAttribute('data-theme', state.theme);
      saveState();
    });

    refs.cardSize.addEventListener('change', function () {
      state.cardSize = refs.cardSize.value;
      refs.qrCard.setAttribute('data-size', state.cardSize);
      saveState();
    });

    refs.btnExport.addEventListener('click', exportSettings);

    refs.btnImport.addEventListener('click', function () { refs.importFile.click(); });
    refs.importFile.addEventListener('change', function () {
      var file = refs.importFile.files && refs.importFile.files[0];
      if (!file) { return; }
      var reader = new FileReader();
      reader.onload = function () { doImport(String(reader.result)); };
      reader.onerror = function () { toast('Import failed: could not read the file.'); };
      reader.readAsText(file);
      refs.importFile.value = '';
    });

    refs.btnLoadSample.addEventListener('click', function () {
      loadSample();
      sampleDismissed = false;
      saveState();
      renderAll();
      toast('Sample data loaded — replace it with your own details.');
    });

    refs.btnClear.addEventListener('click', onClearClick);

    buildTemplateUI();
    renderAll();

    // Tiny, honest debug/integration surface (used by automated tests too).
    window.RRK = {
      version: '1.0.0',
      exportJSON: function () { return JSON.stringify(buildExport(state)); },
      importJSON: function (t) { return doImport(String(t)); }
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
}());
