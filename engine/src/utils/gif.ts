/**
 * 极简 GIF87a/89a 解码器。
 *
 * 为什么需要它：Chromium 的 `ImageDecoder` 并不是所有环境都有（TurboWarp 里就没有），
 * 而 `<img>` 元素的 GIF 动画既不能 seek、也不能调速率，导致 RPE 的 `gifEvents`
 * （加速/减速播放）完全没法实现。这里自己解帧，就能按时间+速率挑选帧。
 *
 * 支持的 GIF 特性：全局/局部调色板、透明色、处置方式 0/1/2/3、隔行扫描。
 * 交织动画帧会被合成到同一张画布上（与浏览器显示一致）。
 */

export interface GifFrame {
  canvas: HTMLCanvasElement;
  /** 该帧停留时间（秒，最小 0.02） */
  delay: number;
}

export interface GifData {
  width: number;
  height: number;
  frames: GifFrame[];
  /** 一轮播放总时长（秒） */
  duration: number;
}

interface GifColorTable {
  /** RGBA, length = count * 4 */
  data: Uint8ClampedArray;
  count: number;
}

const readU16 = (b: Uint8Array, i: number): number => b[i] | (b[i + 1] << 8);

function readColorTable(b: Uint8Array, offset: number, count: number): GifColorTable {
  const data = new Uint8ClampedArray(count * 4);
  for (let i = 0; i < count; i++) {
    const p = offset + i * 3;
    data[i * 4] = b[p] ?? 0;
    data[i * 4 + 1] = b[p + 1] ?? 0;
    data[i * 4 + 2] = b[p + 2] ?? 0;
    data[i * 4 + 3] = 255;
  }
  return { data, count };
}

/** 把若干子块拼成完整数据（GIF 的 LZW 流是分块的） */
function readSubBlocks(b: Uint8Array, offset: number): { data: Uint8Array; next: number } {
  const chunks: Uint8Array[] = [];
  let total = 0;
  let p = offset;
  while (p < b.length) {
    const size = b[p];
    p += 1;
    if (size === 0) break;
    chunks.push(b.subarray(p, p + size));
    total += size;
    p += size;
  }
  const data = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    data.set(chunk, at);
    at += chunk.length;
  }
  return { data, next: p };
}

/** GIF 变长 LZW 解压 -> 调色板索引 */
function lzwDecode(minCodeSize: number, data: Uint8Array, pixelCount: number): Uint8Array {
  const out = new Uint8Array(pixelCount);
  const clearCode = 1 << minCodeSize;
  const endCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let dict: number[][] = [];
  const resetDict = () => {
    dict = [];
    for (let i = 0; i < clearCode; i++) dict[i] = [i];
    dict[clearCode] = [];
    dict[endCode] = [];
    codeSize = minCodeSize + 1;
  };
  resetDict();

  let bitBuf = 0;
  let bitCount = 0;
  let bytePos = 0;
  let prev: number[] | null = null;
  let outPos = 0;

  while (outPos < pixelCount) {
    while (bitCount < codeSize) {
      if (bytePos >= data.length) return out; // 数据提前结束，容忍
      bitBuf |= data[bytePos++] << bitCount;
      bitCount += 8;
    }
    const code = bitBuf & ((1 << codeSize) - 1);
    bitBuf >>= codeSize;
    bitCount -= codeSize;

    if (code === clearCode) {
      resetDict();
      prev = null;
      continue;
    }
    if (code === endCode) break;

    let entry: number[];
    if (code < dict.length && dict[code] != null) {
      entry = dict[code];
    } else if (prev != null) {
      entry = [...prev, prev[0]];
    } else {
      return out;
    }
    for (const v of entry) {
      if (outPos >= pixelCount) break;
      out[outPos++] = v;
    }
    if (prev != null) {
      dict.push([...prev, entry[0]]);
      if (dict.length === (1 << codeSize) && codeSize < 12) codeSize += 1;
    }
    prev = entry;
  }
  return out;
}

/** 4x4 隔行扫描的行序 */
const INTERLACE_ORDER = (height: number): number[] => {
  const order: number[] = [];
  for (let y = 0; y < height; y += 8) order.push(y);
  for (let y = 4; y < height; y += 8) order.push(y);
  for (let y = 2; y < height; y += 4) order.push(y);
  for (let y = 1; y < height; y += 2) order.push(y);
  return order;
};

// 解码上限：GIF 是同步 CPU 活，超大 GIF 会把主线程锁死（会导致宿主 RPC 桥超时）。
export const GIF_MAX_FRAMES = 300;
export const GIF_MAX_PIXELS = 48_000_000;

const yieldToHost = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

export async function decodeGifAsync(buffer: ArrayBuffer): Promise<GifData> {
  const b = new Uint8Array(buffer);
  if (b.length < 13) throw new Error('gif too short');
  const sig = String.fromCharCode(b[0], b[1], b[2], b[3], b[4], b[5]);
  if (sig !== 'GIF87a' && sig !== 'GIF89a') throw new Error(`not a gif: ${sig}`);

  const width = readU16(b, 6);
  const height = readU16(b, 8);
  const packed = b[10];
  const globalCount = 1 << ((packed & 0x07) + 1);
  let pos = 13;
  const globalTable = packed & 0x80 ? readColorTable(b, pos, globalCount) : null;
  if (globalTable != null) pos += globalCount * 3;

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (ctx == null) throw new Error('no 2d context');

  const frames: GifFrame[] = [];
  let duration = 0;

  // 当前帧的处置方式与透明信息（由 Graphic Control Extension 提供）
  let delayCs = 10;
  let transparentIndex = -1;
  let disposal = 0;

  const snapshot = (): HTMLCanvasElement => {
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    copy.getContext('2d')?.drawImage(canvas, 0, 0);
    return copy;
  };
  let savedPrev: HTMLCanvasElement | null = null;

  while (pos < b.length) {
    const block = b[pos++];
    if (block === 0x3b) break; // trailer
    if (block === 0x21) {
      // extension
      const label = b[pos++];
      if (label === 0xf9) {
        // Graphic Control Extension
        // GCE 布局: 0x21 0xF9 <size=4> <packed> <delayLo> <delayHi> <transparentIndex> 0x00
        // `pos` 现在已经指向 packed 字节（size 已读走），之前整体 +1 偏移：
        // 导致 delayCs 读成 65280（GIF 时长变成 4 小时 → 永远停在第 0 帧）且透明色索引读成 0（背景变不透明）。
        const size = b[pos++];
        const flags = b[pos];
        delayCs = readU16(b, pos + 1);
        transparentIndex = flags & 0x01 ? b[pos + 3] : -1;
        disposal = (flags >> 2) & 0x07;
        pos += size;
        pos += 1; // block terminator
      } else {
        const { next } = readSubBlocks(b, pos);
        pos = next;
      }
      continue;
    }
    if (block !== 0x2c) {
      // 未知块，尽量跳过
      continue;
    }

    // image descriptor
    const frameX = readU16(b, pos);
    const frameY = readU16(b, pos + 2);
    const frameW = readU16(b, pos + 4);
    const frameH = readU16(b, pos + 6);
    const flags = b[pos + 8];
    pos += 9;
    const localCount = 1 << ((flags & 0x07) + 1);
    const localTable = flags & 0x80 ? readColorTable(b, pos, localCount) : null;
    if (localTable != null) pos += localCount * 3;
    const interlaced = (flags & 0x40) !== 0;

    const minCodeSize = b[pos++];
    const { data, next } = readSubBlocks(b, pos);
    pos = next;

    const table = localTable ?? globalTable;
    if (table == null) throw new Error('gif without color table');
    if (frameW === 0 || frameH === 0) continue;

    const indices = lzwDecode(minCodeSize, data, frameW * frameH);

    // 画到帧画布（RGBA）
    const imgData = ctx.createImageData(frameW, frameH);
    const px = imgData.data;
    const rows = interlaced ? INTERLACE_ORDER(frameH) : null;
    for (let row = 0; row < frameH; row++) {
      const srcRow = rows == null ? row : rows[row];
      for (let col = 0; col < frameW; col++) {
        const idx = indices[srcRow * frameW + col];
        const o = (row * frameW + col) * 4;
        if (idx === transparentIndex) {
          px[o + 3] = 0;
          continue;
        }
        px[o] = table.data[idx * 4] ?? 0;
        px[o + 1] = table.data[idx * 4 + 1] ?? 0;
        px[o + 2] = table.data[idx * 4 + 2] ?? 0;
        px[o + 3] = 255;
      }
    }
    const frameCanvas = document.createElement('canvas');
    frameCanvas.width = frameW;
    frameCanvas.height = frameH;
    frameCanvas.getContext('2d')?.putImageData(imgData, 0, 0);

    if (disposal === 3) savedPrev = snapshot();
    ctx.drawImage(frameCanvas, frameX, frameY);

    const delay = Math.max(0.02, delayCs / 100);
    frames.push({ canvas: snapshot(), delay });
    duration += delay;

    // 处置方式
    if (disposal === 2) {
      ctx.clearRect(frameX, frameY, frameW, frameH);
    } else if (disposal === 3 && savedPrev != null) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(savedPrev, 0, 0);
    }
    disposal = 0;
    transparentIndex = -1;
    delayCs = 10;

    if (frames.length % 2 === 0) await yieldToHost();
    if (frames.length >= GIF_MAX_FRAMES || width * height * frames.length >= GIF_MAX_PIXELS) break;
  }

  if (frames.length === 0) throw new Error('gif has no frames');
  return { width, height, frames, duration: duration > 0 ? duration : frames.length * 0.1 };
}
