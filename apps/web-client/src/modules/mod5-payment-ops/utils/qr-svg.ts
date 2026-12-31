// Minimal ISO/IEC 18004 QR Code (Byte mode, Error Correction Level L, Versions 1..10)
// Zero external dependencies so VietQR strings render offline cleanly as crisp SVG.

interface QrVersionSpec {
  version: number;
  size: number;
  totalCodewords: number;
  ecCodewordsPerBlock: number;
  blocks: number;
  dataCodewords: number;
  alignmentCenters: number[];
}

// ISO/IEC 18004 Table 7 & Table 9 for Error Correction Level L (Versions 1..10, up to 271 UTF-8 bytes)
const QR_VERSIONS_L: QrVersionSpec[] = [
  { version: 1, size: 21, totalCodewords: 26, ecCodewordsPerBlock: 7, blocks: 1, dataCodewords: 19, alignmentCenters: [] },
  { version: 2, size: 25, totalCodewords: 44, ecCodewordsPerBlock: 10, blocks: 1, dataCodewords: 34, alignmentCenters: [6, 18] },
  { version: 3, size: 29, totalCodewords: 70, ecCodewordsPerBlock: 15, blocks: 1, dataCodewords: 55, alignmentCenters: [6, 22] },
  { version: 4, size: 33, totalCodewords: 100, ecCodewordsPerBlock: 20, blocks: 1, dataCodewords: 80, alignmentCenters: [6, 26] },
  { version: 5, size: 37, totalCodewords: 134, ecCodewordsPerBlock: 26, blocks: 1, dataCodewords: 108, alignmentCenters: [6, 30] },
  { version: 6, size: 41, totalCodewords: 172, ecCodewordsPerBlock: 18, blocks: 2, dataCodewords: 136, alignmentCenters: [6, 34] },
  { version: 7, size: 45, totalCodewords: 196, ecCodewordsPerBlock: 20, blocks: 2, dataCodewords: 156, alignmentCenters: [6, 22, 38] },
  { version: 8, size: 49, totalCodewords: 242, ecCodewordsPerBlock: 24, blocks: 2, dataCodewords: 194, alignmentCenters: [6, 24, 42] },
  { version: 9, size: 53, totalCodewords: 292, ecCodewordsPerBlock: 30, blocks: 2, dataCodewords: 232, alignmentCenters: [6, 26, 46] },
  { version: 10, size: 57, totalCodewords: 346, ecCodewordsPerBlock: 18, blocks: 4, dataCodewords: 274, alignmentCenters: [6, 28, 50] },
];

// GF(256) with primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11d)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function buildRsGenerator(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i += 1) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function computeRsEcc(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = buildRsGenerator(ecCount);
  const rem = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i += 1) {
    const factor = data[i] ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecCount - 1] = 0;
    for (let j = 0; j < ecCount; j += 1) {
      rem[j] ^= gfMul(gen[j + 1], factor);
    }
  }
  return rem;
}

function appendBits(buf: number[], value: number, bitCount: number): void {
  for (let i = bitCount - 1; i >= 0; i -= 1) {
    buf.push((value >>> i) & 1);
  }
}

function selectVersion(byteLength: number): QrVersionSpec {
  for (const spec of QR_VERSIONS_L) {
    const countBits = spec.version <= 9 ? 8 : 16;
    const neededBytes = Math.ceil((4 + countBits + byteLength * 8) / 8);
    if (neededBytes <= spec.dataCodewords) {
      return spec;
    }
  }
  return QR_VERSIONS_L[QR_VERSIONS_L.length - 1];
}

function encodeDataCodewords(bytes: Uint8Array, spec: QrVersionSpec): Uint8Array {
  const countBits = spec.version <= 9 ? 8 : 16;
  const maxBytes = spec.dataCodewords - Math.ceil((4 + countBits) / 8);
  const clipped = bytes.slice(0, Math.max(0, maxBytes));

  const bits: number[] = [];
  appendBits(bits, 0b0100, 4); // Byte mode indicator
  appendBits(bits, clipped.length, countBits);
  for (const b of clipped) {
    appendBits(bits, b, 8);
  }

  const capacityBits = spec.dataCodewords * 8;
  const terminatorLen = Math.min(4, capacityBits - bits.length);
  appendBits(bits, 0, terminatorLen);
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const codewords = new Uint8Array(spec.dataCodewords);
  let idx = 0;
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j += 1) {
      byte = (byte << 1) | bits[i + j];
    }
    codewords[idx++] = byte;
  }

  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (idx < spec.dataCodewords) {
    codewords[idx++] = padBytes[padIdx % 2];
    padIdx += 1;
  }

  return codewords;
}

function interleaveBlocks(data: Uint8Array, spec: QrVersionSpec): Uint8Array {
  const numBlocks = spec.blocks;
  const shortLen = Math.floor(spec.dataCodewords / numBlocks);
  const longCount = spec.dataCodewords % numBlocks;
  const shortCount = numBlocks - longCount;

  const dataBlocks: Uint8Array[] = [];
  const eccBlocks: Uint8Array[] = [];

  let offset = 0;
  for (let b = 0; b < numBlocks; b += 1) {
    const len = b < shortCount ? shortLen : shortLen + 1;
    const block = data.slice(offset, offset + len);
    offset += len;
    dataBlocks.push(block);
    eccBlocks.push(computeRsEcc(block, spec.ecCodewordsPerBlock));
  }

  const result = new Uint8Array(spec.totalCodewords);
  let outIdx = 0;
  const maxDataLen = shortLen + (longCount > 0 ? 1 : 0);

  for (let i = 0; i < maxDataLen; i += 1) {
    for (let b = 0; b < numBlocks; b += 1) {
      if (i < dataBlocks[b].length) {
        result[outIdx++] = dataBlocks[b][i];
      }
    }
  }
  for (let i = 0; i < spec.ecCodewordsPerBlock; i += 1) {
    for (let b = 0; b < numBlocks; b += 1) {
      result[outIdx++] = eccBlocks[b][i];
    }
  }

  return result;
}

function computeFormatBits(mask: number): number {
  // Error correction Level L = 01
  const data = (0b01 << 3) | mask;
  let rem = data << 10;
  const generator = 0b10100110111;
  for (let i = 14; i >= 10; i -= 1) {
    if ((rem >>> i) & 1) {
      rem ^= generator << (i - 10);
    }
  }
  return ((data << 10) | rem) ^ 0b101010000010010;
}

function computeVersionBits(version: number): number {
  let rem = version << 12;
  const generator = 0b1111100100101;
  for (let i = 17; i >= 12; i -= 1) {
    if ((rem >>> i) & 1) {
      rem ^= generator << (i - 12);
    }
  }
  return (version << 12) | rem;
}

export function generateQrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text || 'NETVERSE3D');
  const spec = selectVersion(bytes.length);
  const size = spec.size;

  const modules: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const reserved: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false));

  const setFunction = (r: number, c: number, dark: boolean) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      modules[r][c] = dark;
      reserved[r][c] = true;
    }
  };

  // Finder patterns + separators
  const drawFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunction(r, c, inOuter && (onBorder || inCenter));
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    setFunction(6, i, i % 2 === 0);
    setFunction(i, 6, i % 2 === 0);
  }

  // Alignment patterns
  const centers = spec.alignmentCenters;
  for (const cr of centers) {
    for (const cc of centers) {
      if (reserved[cr][cc]) continue;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFunction(cr + dr, cc + dc, dist === 0 || dist === 2);
        }
      }
    }
  }

  // Reserve format info areas & dark module
  for (let i = 0; i <= 8; i += 1) {
    if (i !== 6) {
      setFunction(8, i, false);
      setFunction(i, 8, false);
    }
  }
  for (let i = size - 8; i < size; i += 1) {
    setFunction(8, i, false);
    setFunction(i, 8, false);
  }
  setFunction(size - 8, 8, true);

  // Version info for Version >= 7
  if (spec.version >= 7) {
    const vBits = computeVersionBits(spec.version);
    for (let i = 0; i < 18; i += 1) {
      const dark = ((vBits >>> i) & 1) === 1;
      const a = Math.floor(i / 3);
      const b = size - 11 + (i % 3);
      setFunction(a, b, dark);
      setFunction(b, a, dark);
    }
  }

  // Place data + ECC bits (zigzag upward/downward, skipping column 6)
  const rawData = encodeDataCodewords(bytes, spec);
  const codewords = interleaveBlocks(rawData, spec);
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  let upward = true;

  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step += 1) {
      const r = upward ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx += 1) {
        const c = right - dx;
        if (reserved[r][c]) continue;
        let dark = false;
        if (bitIdx < totalBits) {
          dark = ((codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) === 1;
          bitIdx += 1;
        }
        // Apply mask pattern 0: (r + c) % 2 === 0
        modules[r][c] = (r + c) % 2 === 0 ? !dark : dark;
      }
    }
    upward = !upward;
  }

  // Write format info bits for mask 0 (EC Level L)
  const formatBits = computeFormatBits(0);
  for (let i = 0; i <= 5; i += 1) {
    const dark = ((formatBits >>> i) & 1) === 1;
    modules[i][8] = dark;
    modules[8][size - 1 - i] = dark;
  }
  modules[7][8] = ((formatBits >>> 6) & 1) === 1;
  modules[8][8] = ((formatBits >>> 7) & 1) === 1;
  modules[8][7] = ((formatBits >>> 8) & 1) === 1;
  for (let i = 9; i < 15; i += 1) {
    modules[8][14 - i] = ((formatBits >>> i) & 1) === 1;
  }
  modules[8][size - 7] = ((formatBits >>> 6) & 1) === 1;
  modules[8][size - 8] = ((formatBits >>> 7) & 1) === 1;
  for (let i = 8; i < 15; i += 1) {
    modules[size - 15 + i][8] = ((formatBits >>> i) & 1) === 1;
  }

  return modules;
}
