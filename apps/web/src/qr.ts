/* ---------------------------------------------------------------------------
   Compact QR code encoder for viewer-share links.
   Byte mode, error-correction level M, versions 1–10 (up to ~213 bytes).
   Pure TypeScript — no dependencies. Matrices are verified against an
   independent decoder (jsQR) in a throwaway harness during development.
   --------------------------------------------------------------------------- */

type BlockGroup = { blocks: number; data: number };
type VersionInfo = { ecPerBlock: number; group1: BlockGroup; group2: BlockGroup };

/** RS block structure for EC level M, versions 1–10. */
const VERSIONS_M: Record<number, VersionInfo> = {
  1: { ecPerBlock: 10, group1: { blocks: 1, data: 16 }, group2: { blocks: 0, data: 0 } },
  2: { ecPerBlock: 16, group1: { blocks: 1, data: 28 }, group2: { blocks: 0, data: 0 } },
  3: { ecPerBlock: 26, group1: { blocks: 1, data: 44 }, group2: { blocks: 0, data: 0 } },
  4: { ecPerBlock: 18, group1: { blocks: 2, data: 32 }, group2: { blocks: 0, data: 0 } },
  5: { ecPerBlock: 24, group1: { blocks: 2, data: 43 }, group2: { blocks: 0, data: 0 } },
  6: { ecPerBlock: 16, group1: { blocks: 4, data: 27 }, group2: { blocks: 0, data: 0 } },
  7: { ecPerBlock: 18, group1: { blocks: 4, data: 31 }, group2: { blocks: 0, data: 0 } },
  8: { ecPerBlock: 22, group1: { blocks: 2, data: 38 }, group2: { blocks: 2, data: 39 } },
  9: { ecPerBlock: 22, group1: { blocks: 3, data: 36 }, group2: { blocks: 2, data: 37 } },
  10: { ecPerBlock: 26, group1: { blocks: 4, data: 43 }, group2: { blocks: 1, data: 44 } },
};

const ALIGNMENT_POSITIONS: Record<number, number[]> = {
  1: [],
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
  8: [6, 24, 42],
  9: [6, 26, 46],
  10: [6, 28, 50],
};

/* ------------------------------ GF(256) --------------------------------- */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
}

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

/** Generator polynomial ∏(x − α^i), coefficients highest degree first. */
function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], GF_EXP[i]);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data: Uint8Array, ecLength: number): Uint8Array {
  const gen = rsGeneratorPoly(ecLength);
  const result = new Uint8Array(ecLength);
  for (const byte of data) {
    const factor = byte ^ result[0];
    result.copyWithin(0, 1);
    result[ecLength - 1] = 0;
    for (let i = 0; i < ecLength; i++) result[i] ^= gfMul(gen[i + 1], factor);
  }
  return result;
}

/* ---------------------------- Bit buffer --------------------------------- */

function pushBits(bits: number[], value: number, length: number): void {
  for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
}

function dataCodewords(version: number): number {
  const info = VERSIONS_M[version];
  return info.group1.blocks * info.group1.data + info.group2.blocks * info.group2.data;
}

function chooseVersion(byteLength: number): number {
  for (let version = 1; version <= 10; version++) {
    const ccBits = version <= 9 ? 8 : 16;
    const needed = 4 + ccBits + byteLength * 8;
    if (needed <= dataCodewords(version) * 8) return version;
  }
  throw new Error("QR payload too long for supported versions");
}

function buildCodewords(payload: Uint8Array, version: number): Uint8Array {
  const info = VERSIONS_M[version];
  const total = dataCodewords(version);
  const ccBits = version <= 9 ? 8 : 16;

  const bits: number[] = [];
  pushBits(bits, 0b0100, 4);
  pushBits(bits, payload.length, ccBits);
  for (const byte of payload) pushBits(bits, byte, 8);
  for (let i = 0; i < 4 && bits.length < total * 8; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const bytes: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
    bytes.push(byte);
  }
  const padBytes = [0xec, 0x11];
  for (let i = 0; bytes.length < total; i++) bytes.push(padBytes[i % 2]);

  // Split into blocks, compute EC, interleave.
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;
  const groups = [info.group1, info.group2];
  for (const group of groups) {
    for (let b = 0; b < group.blocks; b++) {
      const block = Uint8Array.from(bytes.slice(offset, offset + group.data));
      offset += group.data;
      dataBlocks.push(block);
      ecBlocks.push(rsRemainder(block, info.ecPerBlock));
    }
  }

  const interleaved: number[] = [];
  const maxData = Math.max(...dataBlocks.map((block) => block.length));
  for (let i = 0; i < maxData; i++) {
    for (const block of dataBlocks) if (i < block.length) interleaved.push(block[i]);
  }
  for (let i = 0; i < info.ecPerBlock; i++) {
    for (const block of ecBlocks) interleaved.push(block[i]);
  }
  return Uint8Array.from(interleaved);
}

/* ------------------------------- Matrix ---------------------------------- */

type Grid = {
  modules: boolean[][];
  isFunction: boolean[][];
  size: number;
};

function createGrid(size: number): Grid {
  const modules = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const isFunction = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  return { modules, isFunction, size };
}

function setFunction(grid: Grid, x: number, y: number, dark: boolean): void {
  if (x < 0 || y < 0 || x >= grid.size || y >= grid.size) return;
  grid.modules[y][x] = dark;
  grid.isFunction[y][x] = true;
}

function drawFunctionPatterns(grid: Grid, version: number): void {
  const { size } = grid;

  // Timing patterns (finder patterns overwrite their ends afterwards).
  for (let i = 0; i < size; i++) {
    setFunction(grid, 6, i, i % 2 === 0);
    setFunction(grid, i, 6, i % 2 === 0);
  }

  // Finder patterns with separators.
  const finderCenters: Array<[number, number]> = [[3, 3], [size - 4, 3], [3, size - 4]];
  for (const [cx, cy] of finderCenters) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy));
        setFunction(grid, cx + dx, cy + dy, dist !== 2 && dist !== 4);
      }
    }
  }

  // Alignment patterns.
  const positions = ALIGNMENT_POSITIONS[version];
  for (let i = 0; i < positions.length; i++) {
    for (let j = 0; j < positions.length; j++) {
      if (
        (i === 0 && j === 0) ||
        (i === 0 && j === positions.length - 1) ||
        (i === positions.length - 1 && j === 0)
      ) continue;
      const cx = positions[i];
      const cy = positions[j];
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const dist = Math.max(Math.abs(dx), Math.abs(dy));
          setFunction(grid, cx + dx, cy + dy, dist !== 1);
        }
      }
    }
  }

  // Reserve format info areas (final bits drawn after masking).
  drawFormatBits(grid, 0);
  if (version >= 7) drawVersionBits(grid, version);
}

function getBit(value: number, index: number): boolean {
  return ((value >>> index) & 1) !== 0;
}

function drawFormatBits(grid: Grid, mask: number): void {
  // EC level M = 0b00.
  const data = (0 << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  const bits = ((data << 10) | rem) ^ 0x5412;
  const { size } = grid;

  for (let i = 0; i <= 5; i++) setFunction(grid, 8, i, getBit(bits, i));
  setFunction(grid, 8, 7, getBit(bits, 6));
  setFunction(grid, 8, 8, getBit(bits, 7));
  setFunction(grid, 7, 8, getBit(bits, 8));
  for (let i = 9; i < 15; i++) setFunction(grid, 14 - i, 8, getBit(bits, i));

  for (let i = 0; i < 8; i++) setFunction(grid, size - 1 - i, 8, getBit(bits, i));
  for (let i = 8; i < 15; i++) setFunction(grid, 8, size - 15 + i, getBit(bits, i));
  setFunction(grid, 8, size - 8, true); // Always-dark module.
}

function drawVersionBits(grid: Grid, version: number): void {
  let rem = version;
  for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
  const bits = (version << 12) | rem;
  const { size } = grid;
  for (let i = 0; i < 18; i++) {
    const dark = getBit(bits, i);
    const a = size - 11 + (i % 3);
    const b = Math.floor(i / 3);
    setFunction(grid, a, b, dark);
    setFunction(grid, b, a, dark);
  }
}

function drawCodewords(grid: Grid, data: Uint8Array): void {
  const { size, isFunction, modules } = grid;
  let bitIndex = 0;
  const totalBits = data.length * 8;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!isFunction[y][x] && bitIndex < totalBits) {
          modules[y][x] = getBit(data[bitIndex >>> 3], 7 - (bitIndex & 7));
          bitIndex++;
        }
      }
    }
  }
}

function maskCondition(mask: number, x: number, y: number): boolean {
  switch (mask) {
    case 0: return (x + y) % 2 === 0;
    case 1: return y % 2 === 0;
    case 2: return x % 3 === 0;
    case 3: return (x + y) % 3 === 0;
    case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
    case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
    case 7: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
    default: throw new Error("Invalid mask");
  }
}

function applyMask(grid: Grid, mask: number): void {
  for (let y = 0; y < grid.size; y++) {
    for (let x = 0; x < grid.size; x++) {
      if (!grid.isFunction[y][x] && maskCondition(mask, x, y)) {
        grid.modules[y][x] = !grid.modules[y][x];
      }
    }
  }
}

function penaltyScore(grid: Grid): number {
  const { modules, size } = grid;
  let score = 0;

  const linePenalty = (line: boolean[]): number => {
    let penalty = 0;
    let runColor = line[0];
    let runLength = 1;
    const bits = line.map((dark) => (dark ? "1" : "0")).join("");
    for (let i = 1; i <= line.length; i++) {
      if (i < line.length && line[i] === runColor) {
        runLength++;
      } else {
        if (runLength >= 5) penalty += 3 + (runLength - 5);
        if (i < line.length) {
          runColor = line[i];
          runLength = 1;
        }
      }
    }
    // Finder-like patterns: 1011101 with 4 light modules on either side.
    const count = (needle: string): number => {
      let occurrences = 0;
      let index = bits.indexOf(needle);
      while (index !== -1) {
        occurrences++;
        index = bits.indexOf(needle, index + 1);
      }
      return occurrences;
    };
    penalty += 40 * (count("10111010000") + count("00001011101"));
    return penalty;
  };

  for (let y = 0; y < size; y++) score += linePenalty(modules[y]);
  for (let x = 0; x < size; x++) score += linePenalty(modules.map((row) => row[x]));

  for (let y = 0; y < size - 1; y++) {
    for (let x = 0; x < size - 1; x++) {
      const color = modules[y][x];
      if (
        modules[y][x + 1] === color &&
        modules[y + 1][x] === color &&
        modules[y + 1][x + 1] === color
      ) score += 3;
    }
  }

  let dark = 0;
  for (const row of modules) for (const cell of row) if (cell) dark++;
  const total = size * size;
  const percent = (dark * 100) / total;
  score += Math.floor(Math.abs(percent - 50) / 5) * 10;
  return score;
}

/* ------------------------------- Public ---------------------------------- */

/**
 * Encode text as a QR matrix (true = dark module).
 * Supports byte mode, EC level M, versions 1–10.
 */
export function encodeQr(text: string): boolean[][] {
  const payload = new TextEncoder().encode(text);
  const version = chooseVersion(payload.length);
  const codewords = buildCodewords(payload, version);
  const size = version * 4 + 17;
  const grid = createGrid(size);

  drawFunctionPatterns(grid, version);
  drawCodewords(grid, codewords);

  let bestMask = 0;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    applyMask(grid, mask);
    drawFormatBits(grid, mask);
    const score = penaltyScore(grid);
    if (score < bestScore) {
      bestScore = score;
      bestMask = mask;
    }
    applyMask(grid, mask); // Undo (XOR is its own inverse).
  }

  applyMask(grid, bestMask);
  drawFormatBits(grid, bestMask);
  return grid.modules;
}
