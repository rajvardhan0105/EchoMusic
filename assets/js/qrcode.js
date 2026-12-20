// Echo Music — Pure-JS ISO 18004 QR Code Generator (Zero external dependencies)
// Supports Byte mode, Versions 1–10, Error Correction M (15% recovery),
// GF(256) Reed-Solomon encoding, and full 8-mask penalty evaluation.

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function polyMul(p, q) {
  const res = new Uint8Array(p.length + q.length - 1);
  for (let i = 0; i < p.length; i++) {
    for (let j = 0; j < q.length; j++) {
      res[i + j] ^= gfMul(p[i], q[j]);
    }
  }
  return res;
}

function rsGenerator(degree) {
  let g = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    g = polyMul(g, new Uint8Array([1, GF_EXP[i]]));
  }
  return g;
}

function rsEncode(data, ecCount) {
  const gen = rsGenerator(ecCount);
  const msg = new Uint8Array(data.length + ecCount);
  msg.set(data, 0);
  for (let i = 0; i < data.length; i++) {
    const coef = msg[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        msg[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return msg.slice(data.length);
}

// EC Level M tables for Versions 1..10: [dataCodewords, ecPerBlock, blocks]
// blocks = [[numBlocks, dataWordsInBlock], ...]
const VERSION_TABLE_M = {
  1:  { totalData: 16,  ecPerBlock: 10, blocks: [[1, 16]],            align: [] },
  2:  { totalData: 28,  ecPerBlock: 16, blocks: [[1, 28]],            align: [6, 18] },
  3:  { totalData: 44,  ecPerBlock: 26, blocks: [[1, 44]],            align: [6, 22] },
  4:  { totalData: 64,  ecPerBlock: 18, blocks: [[2, 32]],            align: [6, 26] },
  5:  { totalData: 86,  ecPerBlock: 24, blocks: [[2, 43]],            align: [6, 30] },
  6:  { totalData: 108, ecPerBlock: 16, blocks: [[4, 27]],            align: [6, 34] },
  7:  { totalData: 124, ecPerBlock: 18, blocks: [[4, 31]],            align: [6, 22, 38] },
  8:  { totalData: 154, ecPerBlock: 22, blocks: [[2, 38], [2, 39]],   align: [6, 24, 42] },
  9:  { totalData: 182, ecPerBlock: 22, blocks: [[3, 36], [2, 37]],   align: [6, 26, 46] },
  10: { totalData: 216, ecPerBlock: 26, blocks: [[4, 43], [1, 44]],   align: [6, 28, 50] }
};

function selectVersion(byteLen) {
  for (let v = 1; v <= 10; v++) {
    const countBits = v <= 9 ? 8 : 16;
    const totalBitsNeeded = 4 + countBits + byteLen * 8;
    const capacityBits = VERSION_TABLE_M[v].totalData * 8;
    if (totalBitsNeeded <= capacityBits) return v;
  }
  throw new Error('Content is too long for QR code (max 213 UTF-8 bytes).');
}

function buildCodewords(bytes, version) {
  const spec = VERSION_TABLE_M[version];
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, version <= 9 ? 8 : 16);
  for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);

  const capBits = spec.totalData * 8;
  const term = Math.min(4, capBits - bits.length);
  for (let i = 0; i < term; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const data = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    data.push(b);
  }
  const padBytes = [0xec, 0x11];
  let pi = 0;
  while (data.length < spec.totalData) {
    data.push(padBytes[pi % 2]);
    pi++;
  }

  // Split into RS blocks
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (const [count, size] of spec.blocks) {
    for (let i = 0; i < count; i++) {
      const blk = new Uint8Array(data.slice(offset, offset + size));
      offset += size;
      dataBlocks.push(blk);
      ecBlocks.push(rsEncode(blk, spec.ecPerBlock));
    }
  }

  // Interleave data then EC codewords
  const out = [];
  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) {
      if (i < blk.length) out.push(blk[i]);
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const blk of ecBlocks) out.push(blk[i]);
  }
  return out;
}

function makeMatrix(size) {
  return Array.from({ length: size }, () => new Int8Array(size).fill(-1));
}

function placeFinder(mat, row, col) {
  const size = mat.length;
  for (let r = -1; r <= 7; r++) {
    for (let c = -1; c <= 7; c++) {
      const rr = row + r;
      const cc = col + c;
      if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
      const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
      const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
      const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      mat[rr][cc] = inOuter && (onBorder || inCenter) ? 1 : 0;
    }
  }
}

function placeAlignment(mat, row, col) {
  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      const dist = Math.max(Math.abs(r), Math.abs(c));
      mat[row + r][col + c] = dist === 2 || dist === 0 ? 1 : 0;
    }
  }
}

function bchFormatBits(ecBits, mask) {
  const data = (ecBits << 3) | mask;
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) rem ^= 0x537 << (i - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function bchVersionBits(version) {
  let rem = version << 12;
  for (let i = 17; i >= 12; i--) {
    if ((rem >> i) & 1) rem ^= 0x1f25 << (i - 12);
  }
  return (version << 12) | rem;
}

function placeFormatBits(mat, mask) {
  const size = mat.length;
  // EC Level M indicator = 00
  const bits = bchFormatBits(0b00, mask);
  for (let i = 0; i < 15; i++) {
    const bit = (bits >> i) & 1;
    // Vertical around top-left & bottom-left
    if (i < 6) mat[i][8] = bit;
    else if (i < 8) mat[i + 1][8] = bit;
    else mat[size - 15 + i][8] = bit;

    // Horizontal around top-left & top-right
    if (i < 8) mat[8][size - i - 1] = bit;
    else if (i < 9) mat[8][15 - i] = bit;
    else mat[8][14 - i] = bit;
  }
  mat[size - 8][8] = 1; // Dark module
}

function placeVersionBits(mat, version) {
  if (version < 7) return;
  const size = mat.length;
  const bits = bchVersionBits(version);
  for (let i = 0; i < 18; i++) {
    const bit = (bits >> i) & 1;
    const a = Math.floor(i / 3);
    const b = (i % 3) + size - 11;
    mat[a][b] = bit;
    mat[b][a] = bit;
  }
}

function maskCondition(mask, r, c) {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function buildBaseMatrix(version) {
  const size = version * 4 + 17;
  const mat = makeMatrix(size);
  const spec = VERSION_TABLE_M[version];

  placeFinder(mat, 0, 0);
  placeFinder(mat, 0, size - 7);
  placeFinder(mat, size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    const v = i % 2 === 0 ? 1 : 0;
    if (mat[6][i] === -1) mat[6][i] = v;
    if (mat[i][6] === -1) mat[i][6] = v;
  }

  // Alignment patterns
  const align = spec.align;
  for (let i = 0; i < align.length; i++) {
    for (let j = 0; j < align.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === align.length - 1) || (i === align.length - 1 && j === 0)) continue;
      placeAlignment(mat, align[i], align[j]);
    }
  }

  // Reserve format info slots
  for (let i = 0; i < 9; i++) {
    if (mat[8][i] === -1) mat[8][i] = 0;
    if (mat[i][8] === -1) mat[i][8] = 0;
  }
  for (let i = 0; i < 8; i++) {
    if (mat[8][size - 1 - i] === -1) mat[8][size - 1 - i] = 0;
    if (mat[size - 1 - i][8] === -1) mat[size - 1 - i][8] = 0;
  }
  mat[size - 8][8] = 1;

  // Reserve version info slots (v >= 7)
  if (version >= 7) {
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 3; j++) {
        mat[i][size - 11 + j] = 0;
        mat[size - 11 + j][i] = 0;
      }
    }
  }

  return mat;
}

function scorePenalty(mat) {
  const n = mat.length;
  let penalty = 0;

  // Rule 1: runs of same color
  for (let r = 0; r < n; r++) {
    let run = 1;
    for (let c = 1; c < n; c++) {
      if (mat[r][c] === mat[r][c - 1]) run++;
      else {
        if (run >= 5) penalty += 3 + (run - 5);
        run = 1;
      }
    }
    if (run >= 5) penalty += 3 + (run - 5);
  }
  for (let c = 0; c < n; c++) {
    let run = 1;
    for (let r = 1; r < n; r++) {
      if (mat[r][c] === mat[r - 1][c]) run++;
      else {
        if (run >= 5) penalty += 3 + (run - 5);
        run = 1;
      }
    }
    if (run >= 5) penalty += 3 + (run - 5);
  }

  // Rule 2: 2x2 blocks
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const v = mat[r][c];
      if (v === mat[r][c + 1] && v === mat[r + 1][c] && v === mat[r + 1][c + 1]) {
        penalty += 3;
      }
    }
  }

  // Rule 3: finder-like patterns
  const p1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
  const p2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c <= n - 11; c++) {
      let m1 = true, m2 = true, m3 = true, m4 = true;
      for (let k = 0; k < 11; k++) {
        if (mat[r][c + k] !== p1[k]) m1 = false;
        if (mat[r][c + k] !== p2[k]) m2 = false;
        if (mat[c + k][r] !== p1[k]) m3 = false;
        if (mat[c + k][r] !== p2[k]) m4 = false;
      }
      if (m1 || m2) penalty += 40;
      if (m3 || m4) penalty += 40;
    }
  }

  // Rule 4: dark ratio
  let dark = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) dark += mat[r][c];
  }
  const pct = (dark * 100) / (n * n);
  const k = Math.floor(Math.abs(pct - 50) / 5);
  penalty += k * 10;

  return penalty;
}

export function encodeQR(text) {
  const bytes = new TextEncoder().encode(text);
  const version = selectVersion(bytes.length);
  const codewords = buildCodewords(bytes, version);
  const base = buildBaseMatrix(version);
  const size = base.length;

  // Build stream of data bits
  const dataBits = [];
  for (const cw of codewords) {
    for (let i = 7; i >= 0; i--) dataBits.push((cw >> i) & 1);
  }

  // Map data bits onto free modules in zigzag order
  const coords = [];
  let up = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let i = 0; i < size; i++) {
      const r = up ? size - 1 - i : i;
      for (let j = 0; j < 2; j++) {
        const c = col - j;
        if (base[r][c] === -1) coords.push([r, c]);
      }
    }
    up = !up;
  }

  let bestMatrix = null;
  let bestScore = Infinity;

  for (let mask = 0; mask < 8; mask++) {
    const mat = base.map((row) => new Int8Array(row));
    for (let i = 0; i < coords.length; i++) {
      const [r, c] = coords[i];
      const bit = i < dataBits.length ? dataBits[i] : 0;
      mat[r][c] = maskCondition(mask, r, c) ? bit ^ 1 : bit;
    }
    placeFormatBits(mat, mask);
    placeVersionBits(mat, version);
    const score = scorePenalty(mat);
    if (score < bestScore) {
      bestScore = score;
      bestMatrix = mat;
    }
  }

  return { version, size, modules: bestMatrix };
}

export function renderQRToSvg(text, { size = 260, quiet = 4, dark = '#07080d', light = '#ffffff' } = {}) {
  const qr = encodeQR(text);
  const total = qr.size + quiet * 2;
  let path = '';
  for (let r = 0; r < qr.size; r++) {
    for (let c = 0; c < qr.size; c++) {
      if (qr.modules[r][c] === 1) {
        path += `M${c + quiet},${r + quiet}h1v1h-1z`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="${light}"/><path d="${path}" fill="${dark}"/></svg>`;
}

export function renderQRToCanvas(canvas, text, { size = 280, quiet = 4, dark = '#07080d', light = '#ffffff' } = {}) {
  const qr = encodeQR(text);
  const total = qr.size + quiet * 2;
  const scale = Math.max(4, Math.floor(size / total));
  const px = total * scale;
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, px, px);
  ctx.fillStyle = dark;
  for (let r = 0; r < qr.size; r++) {
    for (let c = 0; c < qr.size; c++) {
      if (qr.modules[r][c] === 1) {
        ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
      }
    }
  }
  return qr;
}
