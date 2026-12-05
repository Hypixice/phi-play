/**
 * 材质包（skin pack）管理。
 *
 * 一份材质包就是一个 zip：音符贴图 png + 打击特效 hit_fx.png + 打击音效 ogg + info.yml。
 * 核心页通过 RPC `setResourcePack` 拿到原始字节自己解；UI 这边的设置页延迟校准同样直接
 * 解析同一份材质包（Tap 贴图、HitFX 序列帧、click 音效），保证校准区与实战视觉/听觉完全一致。
 */

import JSZip from 'jszip';
import { storage } from './storage';

export const DEFAULT_PACK_URL = './packs/phi-default.pack';

const KEY_BYTES = 'resourcePackBlob';
const KEY_NAME = 'resourcePackName';

export interface ResolvedPack {
  bytes: ArrayBuffer;
  /** 展示用文件名 */
  name: string;
  /** true 表示用户自己导入的 */
  custom: boolean;
}

export interface PackCalibrationAssets {
  tapImage: ImageBitmap | null;
  hitFxFrames: HTMLCanvasElement[];
  hitFxScale: number;
  clickAudioBytes: ArrayBuffer | null;
  clickUrl: string | null;
}

let cached: ResolvedPack | null = null;

/** 缓存打包音频的 blob URL，换包时要先撤销，不然一直占内存 */
let audioCache: { pack: ResolvedPack; urls: Record<string, string> } | null = null;
let calibCache: { pack: ResolvedPack; assets: PackCalibrationAssets } | null = null;

export async function getCustomPack(): Promise<ResolvedPack | null> {
  const blob = await storage.getProfileValue<Blob>(KEY_BYTES);
  if (!(blob instanceof Blob)) return null;
  const name = (await storage.getProfileValue<string>(KEY_NAME)) || 'custom.pack';
  return { bytes: await blob.arrayBuffer(), name, custom: true };
}

export async function getCustomPackName(): Promise<string | null> {
  const blob = await storage.getProfileValue<Blob>(KEY_BYTES);
  if (!(blob instanceof Blob)) return null;
  return (await storage.getProfileValue<string>(KEY_NAME)) || 'custom.pack';
}

/** 默认包 / 自定义包，二选一。调用方只关心「最终要给核心哪份字节」。 */
export async function resolvePack(): Promise<ResolvedPack> {
  if (cached != null) return cached;
  const custom = await getCustomPack();
  if (custom != null) {
    cached = custom;
    return cached;
  }
  const resolvedUrl = typeof document !== 'undefined' ? new URL(DEFAULT_PACK_URL, document.baseURI).href : DEFAULT_PACK_URL;
  const res = await fetch(resolvedUrl);
  if (!res.ok) throw new Error('读取默认材质包失败：HTTP ' + res.status);
  cached = { bytes: await res.arrayBuffer(), name: 'phi-default.pack', custom: false };
  return cached;
}

/** 只读校验：必须是能打开的 zip，且至少有一张音符贴图或音效，避免用户误选文件。 */
async function inspectPack(bytes: ArrayBuffer): Promise<{ notes: string[]; sounds: string[] }> {
  const zip = await JSZip.loadAsync(bytes);
  const names = Object.keys(zip.files).filter(k => !zip.files[k].dir);
  const base = (k: string) => (k.split('/').pop() || k).toLowerCase();
  const notes = names.filter(k => /\.(png|jpg|jpeg|webp)$/i.test(k) && /(note|click|drag|flick|hold)/i.test(base(k)));
  const sounds = names.filter(k => /\.(ogg|mp3|wav)$/i.test(k));
  if (notes.length === 0 && sounds.length === 0) {
    throw new Error('这个压缩包里没有音符贴图或音效，不是 biligros 材质包');
  }
  return { notes, sounds };
}

export async function importCustomPack(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  await inspectPack(bytes);
  await storage.putProfileValue(KEY_BYTES, new Blob([bytes], { type: 'application/zip' }));
  await storage.putProfileValue(KEY_NAME, file.name);
  cached = null;
  revokePackCaches();
  return file.name;
}

export async function clearCustomPack(): Promise<void> {
  await storage.putProfileValue(KEY_BYTES, null);
  await storage.putProfileValue(KEY_NAME, null);
  cached = null;
  revokePackCaches();
}

function revokePackCaches(): void {
  if (audioCache != null) {
    for (const url of Object.values(audioCache.urls)) URL.revokeObjectURL(url);
    audioCache = null;
  }
  if (calibCache != null) {
    calibCache.assets.tapImage?.close();
    if (calibCache.assets.clickUrl != null) URL.revokeObjectURL(calibCache.assets.clickUrl);
    calibCache = null;
  }
}

/**
 * 把包里的音效解成 blob URL，键是去掉扩展名的文件名（click / drag / flick …）。
 */
export async function getPackSounds(pack?: ResolvedPack): Promise<Record<string, string>> {
  const target = pack ?? (await resolvePack());
  if (audioCache != null && audioCache.pack === target) return audioCache.urls;

  if (audioCache != null) {
    for (const url of Object.values(audioCache.urls)) URL.revokeObjectURL(url);
    audioCache = null;
  }
  const zip = await JSZip.loadAsync(target.bytes);
  const urls: Record<string, string> = {};
  for (const key of Object.keys(zip.files)) {
    const entry = zip.files[key];
    if (entry.dir || !/\.(ogg|mp3|wav)$/i.test(key)) continue;
    const base = (key.split('/').pop() || key).replace(/\.[^.]+$/, '').toLowerCase();
    if (urls[base] != null) continue;
    urls[base] = URL.createObjectURL(await entry.async('blob'));
  }
  audioCache = { pack: target, urls };
  return urls;
}

function findZipEntry(zip: JSZip, filename: string): JSZip.JSZipObject | null {
  const direct = zip.file(filename);
  if (direct != null) return direct;
  const lower = filename.toLowerCase();
  for (const key of Object.keys(zip.files)) {
    const entry = zip.files[key];
    if (entry.dir) continue;
    const base = (key.split('/').pop() || key).toLowerCase();
    if (base === lower) return entry;
  }
  return null;
}

function parseInfoPair(info: string, key: string, fallback: [number, number]): [number, number] {
  const m = info.match(new RegExp(`${key}\\s*:\\s*\\[\\s*(\\d+)\\s*,\\s*(\\d+)\\s*\\]`));
  if (m == null) return fallback;
  const a = Number(m[1]);
  const b = Number(m[2]);
  return a > 0 && b > 0 ? [a, b] : fallback;
}

function parseInfoNumber(info: string, key: string, fallback: number): number {
  const m = info.match(new RegExp(`${key}\\s*:\\s*([+-]?\\d+(?:\\.\\d+)?)`));
  if (m == null) return fallback;
  const v = Number(m[1]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
}

/**
 * 解析当前生效材质包的 Tap 贴图、Perfect 着色 HitFX 帧序列与 click 音效，供设置页延迟校准使用。
 */
export async function getPackCalibrationAssets(): Promise<PackCalibrationAssets> {
  const target = await resolvePack();
  if (calibCache != null && calibCache.pack === target) return calibCache.assets;

  if (calibCache != null) {
    calibCache.assets.tapImage?.close();
    if (calibCache.assets.clickUrl != null) URL.revokeObjectURL(calibCache.assets.clickUrl);
    calibCache = null;
  }

  const zip = await JSZip.loadAsync(target.bytes);
  const infoEntry = findZipEntry(zip, 'info.yml');
  const infoText = infoEntry != null ? await infoEntry.async('string') : '';
  const [fxCols, fxRows] = parseInfoPair(infoText, 'hitFx', [5, 6]);
  const hitFxScale = Math.max(0.2, Math.min(4, parseInfoNumber(infoText, 'hitFxScale', 1)));

  let tapImage: ImageBitmap | null = null;
  const clickPng = findZipEntry(zip, 'click.png');
  if (clickPng != null) {
    try {
      tapImage = await createImageBitmap(await clickPng.async('blob'));
    } catch {
      tapImage = null;
    }
  }

  const hitFxFrames: HTMLCanvasElement[] = [];
  const hitFxPng = findZipEntry(zip, 'hit_fx.png');
  if (hitFxPng != null) {
    try {
      const sheet = await createImageBitmap(await hitFxPng.async('blob'));
      const cols = sheet.width >= fxCols ? fxCols : 1;
      const rows = sheet.height >= fxRows ? fxRows : 1;
      const fw = Math.max(1, Math.floor(sheet.width / cols));
      const fh = Math.max(1, Math.floor(sheet.height / rows));
      // 与核心引擎一致：按行切分并着 Perfect 金色（rgba(255,236,160,0.8823529)）
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cv = document.createElement('canvas');
          cv.width = fw;
          cv.height = fh;
          const g = cv.getContext('2d');
          if (g == null) continue;
          g.drawImage(sheet, c * fw, r * fh, fw, fh, 0, 0, fw, fh);
          g.globalCompositeOperation = 'multiply';
          g.fillStyle = 'rgba(255, 236, 160, 0.8823529)';
          g.fillRect(0, 0, fw, fh);
          g.globalCompositeOperation = 'destination-in';
          g.drawImage(sheet, c * fw, r * fh, fw, fh, 0, 0, fw, fh);
          hitFxFrames.push(cv);
        }
      }
      sheet.close();
    } catch {
      // 忽略异常图集
    }
  }

  let clickAudioBytes: ArrayBuffer | null = null;
  let clickUrl: string | null = null;
  const soundEntry = findZipEntry(zip, 'click.ogg') ?? findZipEntry(zip, 'click.wav') ?? findZipEntry(zip, 'click.mp3');
  if (soundEntry != null) {
    const buf = await soundEntry.async('arraybuffer');
    clickAudioBytes = buf;
    clickUrl = URL.createObjectURL(new Blob([buf]));
  } else if (target.custom) {
    // 自定义材质包仅含贴图不含音效时，回退默认包的 click.ogg
    try {
      const defRes = await fetch(DEFAULT_PACK_URL);
      if (defRes.ok) {
        const defZip = await JSZip.loadAsync(await defRes.arrayBuffer());
        const defClick = findZipEntry(defZip, 'click.ogg');
        if (defClick != null) {
          const buf = await defClick.async('arraybuffer');
          clickAudioBytes = buf;
          clickUrl = URL.createObjectURL(new Blob([buf]));
        }
      }
    } catch { /* ignore */ }
  }

  const assets: PackCalibrationAssets = {
    tapImage,
    hitFxFrames,
    hitFxScale,
    clickAudioBytes,
    clickUrl
  };
  calibCache = { pack: target, assets };
  return assets;
}

/** 当前生效的包名（设置页 / MOD 页显示用） */
export async function currentPackLabel(): Promise<string> {
  const pack = await resolvePack();
  return pack.custom ? pack.name : '默认材质包';
}
