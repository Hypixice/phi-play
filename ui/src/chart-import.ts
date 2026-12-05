/**
 * 谱面导入：把用户选中的 .pez / .zip / .json 解析成 UI 需要的最小元信息。
 * 只读信息文件与封面，不解析判定线细节（那是核心的事）。
 *
 * 需要同时兼容两种打包格式：
 *   - Phira 的 `.pez`：`info.yml`（yaml 键值，含 name / composer / illustrator / level / illustration / music / previewStart / previewEnd）
 *   - PEC 时代的 `.pez`：`info.txt`（`Key: Value` 行，含 Name / Composer / Charter / Level / Picture / Song）
 * 旧实现把 info.txt 当成 6 行位置参数解析，于是标题变成 `#`、作者变成 `Name: enchanted love`，
 * 这正是导入后名称/作者/曲绘全部错乱的原因。
 */
import JSZip from 'jszip';
import type { ChartDiff, StoredChart } from './storage';

const CHART_EXTS = /\.(json|pec|pgr)$/i;
const IMAGE_EXTS = /\.(png|jpe?g|webp)$/i;
/** 明显的非曲图（音符/判定线/特效贴图） */
const NOT_COVER = /(^|\/)(note|line|hit|hold|drag|flick|click|particle|shader|font)/i;

interface RawInfo {
  title: string;
  artist: string;
  charter: string;
  illus: string;
  diffs: ChartDiff[];
  /** 曲图在压缩包里的文件名（优先按它取封面） */
  coverName: string;
  /** 音频在压缩包里的文件名与预览区间（秒） */
  musicName: string;
  previewStart: number | null;
  previewEnd: number | null;
}

function pickFirst(...values: (string | number | null | undefined)[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim() !== '') return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  }
  return '';
}

/** 'IN Lv.15' / 'STORY Lv.14' / 'HD Candy Lv.13' / '14.6' → { name, level } */
function parseLevelText(text: string, fallbackName = 'IN'): ChartDiff {
  const value = (text ?? '').trim();
  if (value === '') return { name: fallbackName, level: '?' };
  // 只保留已知难度作为名字：Phigros 的谱面等级字符串常写成「HD Candy Lv.13」这种「难度 + 谱面别名」
  const known = value.match(/^(EZ|HD|IN|AT|SP|LEGACY|STORY|CALIBRATION)\b/i);
  const lv = value.match(/(?:Lv\.?\s*)?([\d.]+)\s*$/i);
  const level = lv != null ? lv[1] : '?';
  if (known != null) return { name: known[1].toUpperCase(), level };
  const alias = value.replace(/\s*(Lv\.?\s*)?[\d.]+\s*$/i, '').replace(/[^A-Za-z]/g, '').toUpperCase();
  return { name: alias.slice(0, 8) || fallbackName, level };
}

/** PEC 的 info.txt：`Key: Value`，键名大小写不敏感 */
function parseInfoText(text: string): Partial<RawInfo> {
  const map = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z][\w ]*?)\s*:\s*(.+?)\s*$/);
    if (match != null) map.set(match[1].toLowerCase(), match[2]);
  }
  const get = (key: string): string => map.get(key) ?? '';
  const levelText = pickFirst(get('level'), get('difficulty'));
  const diffs: ChartDiff[] = levelText ? [parseLevelText(levelText)] : [];
  return {
    title: get('name'),
    artist: get('composer'),
    charter: get('charter'),
    illus: pickFirst(get('illustrator'), get('illustration')),
    diffs,
    coverName: pickFirst(get('picture'), get('illustration')),
    musicName: get('song')
  };
}

/** Phira 的 info.yml：键值对（值里可能带引号和换行，这里只取单行值） */
function parseInfoYml(text: string): Partial<RawInfo> {
  const map = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^([A-Za-z_][\w]*)\s*:\s*(.*)$/);
    if (match == null) continue;
    const raw = match[2].trim();
    map.set(match[1].toLowerCase(), raw.replace(/^["']|["']$/g, '').trim());
  }
  const get = (key: string): string => {
    const value = map.get(key) ?? '';
    return value === 'null' || value === '~' ? '' : value;
  };
  const diffs: ChartDiff[] = [];
  for (let i = 1; i <= 5; i++) {
    const name = get(`difficulty${i}`);
    const level = get(`level${i}`);
    if (name || level) diffs.push(parseLevelText(name ? `${name} Lv.${level}` : level, 'IN'));
  }
  if (!diffs.length) {
    const levelText = pickFirst(get('level'), get('difficulty'));
    diffs.push(parseLevelText(levelText, 'IN'));
  }
  const toNumber = (key: string): number | null => {
    const value = Number(get(key));
    return Number.isFinite(value) ? value : null;
  };
  return {
    title: get('name'),
    artist: get('composer'),
    charter: get('charter'),
    illus: pickFirst(get('illustrator'), get('illustration')),
    diffs,
    coverName: pickFirst(get('illustration'), get('picture'), get('image')),
    musicName: pickFirst(get('music'), get('song')),
    previewStart: toNumber('previewstart'),
    previewEnd: toNumber('previewend')
  };
}

/** RPE / PGS 的 chart json 里带一份 META，可作兜底 */
function parseChartMeta(json: Record<string, unknown>): Partial<RawInfo> {
  const meta = (json.META ?? {}) as Record<string, unknown>;
  const diffs: ChartDiff[] = [];
  const level = pickFirst(meta.level as string, meta.Level as string, meta.difficulty as string);
  const name = pickFirst(meta.difficulty as string, meta.Difficulty as string);
  if (level || name) diffs.push(parseLevelText(name && level ? `${name} Lv.${level}` : pickFirst(level, name)));
  return {
    title: pickFirst(meta.name as string, meta.song as string),
    artist: pickFirst(meta.composer as string, meta.artist as string),
    charter: pickFirst(meta.charter as string, meta.chart as string),
    illus: pickFirst(meta.illustrator as string, meta.illustration as string, meta.artist as string),
    diffs
  };
}

async function makeCover(blob: Blob | null): Promise<string | null> {
  if (blob == null || typeof createImageBitmap === 'undefined') return null;
  try {
    const bitmap = await createImageBitmap(blob);
    // 512 太糊了：选曲页的曲绘容器就有 685px 宽，2x 屏要 1370 个物理像素
    const max = 1024;
    const ratio = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    return canvas.toDataURL('image/jpeg', 0.92);
  } catch {
    return null;
  }
}

function newId(): string {
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** 按名字找压缩包里的文件：先精确匹配，再按 basename 匹配，最后按关键词兜底 */
function resolveEntry(names: string[], wanted: string): string | null {
  if (!wanted) return null;
  const exact = names.find(name => name === wanted);
  if (exact != null) return exact;
  const base = wanted.split(/[\\/]/).pop() ?? wanted;
  const byBase = names.find(name => (name.split(/[\\/]/).pop() ?? name) === base);
  if (byBase != null) return byBase;
  return names.find(name => name.endsWith(`/${base}`)) ?? null;
}

function guessCover(names: string[]): string | null {
  const images = names.filter(name => IMAGE_EXTS.test(name) && !NOT_COVER.test(name));
  const preferred = images.find(name => /cover|illust|jacket|vis|bg|avatar/i.test(name));
  if (preferred != null) return preferred;
  return images[0] ?? null;
}

interface ZipEntryLike {
  name: string;
  asText(): Promise<string>;
  asBlob(): Promise<Blob>;
}

function decodeZipFileName(raw: Uint8Array | string[]): string {
  const bytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw as unknown as ArrayLike<number>);
  for (const label of ['utf-8', 'gbk', 'shift_jis', 'big5']) {
    try {
      return new TextDecoder(label, { fatal: true }).decode(bytes);
    } catch { /* 尝试下一种编码 */ }
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

/** 裁掉压缩包前后可能混入的无关字节（如自解压头、网盘/手机端尾部追加字节） */
function normalizeZipBytes(bytes: Uint8Array): Uint8Array {
  let start = 0;
  for (let i = 0; i + 4 <= Math.min(bytes.length, 65536); i++) {
    if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x03 && bytes[i + 3] === 0x04) {
      start = i;
      break;
    }
  }
  let end = bytes.length;
  // 从末尾向前找最后一个 EOCD 签名 PK\x05\x06
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = bytes.length - 22; i >= start; i--) {
    if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) {
      const commentLen = view.getUint16(i + 20, true);
      if (i + 22 + commentLen <= bytes.length) {
        end = i + 22 + commentLen;
        break;
      }
    }
  }
  if (start === 0 && end === bytes.length) return bytes;
  return bytes.subarray(start, end);
}

async function inflateRawBytes(data: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') throw new Error('浏览器不支持 deflate-raw 解压');
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  void writer.write(copy);
  void writer.close();
  const ab = await new Response(ds.readable).arrayBuffer();
  return new Uint8Array(ab);
}

/** 当 JSZip 因中央目录缺失或扩展字段异常报错时，直接按本地文件头 (PK\x03\x04) 容错扫描 */
function scanLocalZipEntries(bytes: Uint8Array): Map<string, ZipEntryLike> {
  const map = new Map<string, ZipEntryLike>();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 0;
  while (pos + 30 <= bytes.length) {
    if (bytes[pos] !== 0x50 || bytes[pos + 1] !== 0x4b || bytes[pos + 2] !== 0x03 || bytes[pos + 3] !== 0x04) {
      pos += 1;
      continue;
    }
    const flags = view.getUint16(pos + 6, true);
    const method = view.getUint16(pos + 8, true);
    let compSize = view.getUint32(pos + 18, true);
    const nameLen = view.getUint16(pos + 26, true);
    const extraLen = view.getUint16(pos + 28, true);
    const nameStart = pos + 30;
    const dataStart = nameStart + nameLen + extraLen;
    if (dataStart > bytes.length) break;
    const name = decodeZipFileName(bytes.subarray(nameStart, nameStart + nameLen));
    // 带 data descriptor（bit 3）且 compSize === 0 时，扫到下一个 PK\x03\x04 或 PK\x01\x02 / PK\x07\x08
    if ((flags & 0x08) !== 0 && compSize === 0) {
      let next = dataStart;
      while (next + 4 <= bytes.length) {
        if (bytes[next] === 0x50 && bytes[next + 1] === 0x4b &&
          ((bytes[next + 2] === 0x07 && bytes[next + 3] === 0x08) ||
           (bytes[next + 2] === 0x03 && bytes[next + 3] === 0x04) ||
           (bytes[next + 2] === 0x01 && bytes[next + 3] === 0x02))) {
          break;
        }
        next += 1;
      }
      compSize = Math.max(0, next - dataStart);
    }
    const dataEnd = Math.min(bytes.length, dataStart + compSize);
    if (!name.endsWith('/') && (method === 0 || method === 8) && dataEnd >= dataStart) {
      const slice = bytes.subarray(dataStart, dataEnd);
      const getBytes = async (): Promise<Uint8Array> => (method === 0 ? slice : inflateRawBytes(slice));
      map.set(name, {
        name,
        asText: async () => new TextDecoder('utf-8', { fatal: false }).decode(await getBytes()),
        asBlob: async () => {
          const out = await getBytes();
          const copy = new Uint8Array(out.byteLength);
          copy.set(out);
          return new Blob([copy.buffer]);
        }
      });
    }
    pos = Math.max(pos + 30, dataEnd);
  }
  return map;
}

async function openZipEntries(file: Blob): Promise<Map<string, ZipEntryLike>> {
  const ab = await file.arrayBuffer();
  if (ab.byteLength === 0) {
    throw new Error('文件为空（0 字节），可能尚未从云盘下载完整或已损坏');
  }
  const raw = new Uint8Array(ab);
  const normalized = normalizeZipBytes(raw);
  try {
    const zip = await JSZip.loadAsync(normalized, {
      decodeFileName: decodeZipFileName as unknown as (bytes: Uint8Array | string[]) => string
    });
    const map = new Map<string, ZipEntryLike>();
    for (const [name, entry] of Object.entries(zip.files)) {
      if (entry.dir) continue;
      map.set(name, {
        name,
        asText: () => entry.async('string'),
        asBlob: () => entry.async('blob')
      });
    }
    return map;
  } catch (err) {
    // 容错回退：部分 .pez/.zip 中央目录损坏或扩展字段异常，改用本地文件头扫描提取元信息与封面
    const fallback = scanLocalZipEntries(raw);
    if (fallback.size > 0) return fallback;
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`压缩包格式无法解析（${msg}），请确认不是 RAR/7z 改后缀或未下载完整的文件`);
  }
}

/** 老数据里的曲绘只有 512px，放大到选曲页尺寸会发糊；
 *  这里从原始压缩包重新抽一次曲绘（1024px），用于自动升级。 */
export async function regenerateCover(file: Blob): Promise<string | null> {
  try {
    const entries = await openZipEntries(file);
    const names = Array.from(entries.keys());

    // 和导入时保持同一套「挑曲绘」逻辑：info.yml/info.txt 里写的图片优先
    let coverName = '';
    const ymlName = names.find(name => /(^|\/)info\.ya?ml$/i.test(name));
    const txtName = names.find(name => /(^|\/)info\.txt$/i.test(name));
    if (ymlName != null) coverName = parseInfoYml(await entries.get(ymlName)!.asText()).coverName ?? '';
    if (!coverName && txtName != null) coverName = parseInfoText(await entries.get(txtName)!.asText()).coverName ?? '';

    const coverEntry = resolveEntry(names, coverName) ?? guessCover(names);
    if (coverEntry == null) return null;
    return await makeCover(await entries.get(coverEntry)!.asBlob());
  } catch {
    return null;
  }
}

export async function importChartFile(file: File): Promise<StoredChart> {
  const info: RawInfo = {
    title: '', artist: '', charter: '', illus: '', diffs: [],
    coverName: '', musicName: '', previewStart: null, previewEnd: null
  };
  let cover: string | null = null;

  if (/\.json$/i.test(file.name)) {
    const json = JSON.parse(await file.text()) as Record<string, unknown>;
    Object.assign(info, parseChartMeta(json));
  } else {
    const entries = await openZipEntries(file);
    const names = Array.from(entries.keys());

    // info.yml 优先（Phira），其次 info.txt（PEC）
    const ymlName = names.find(name => /(^|\/)info\.ya?ml$/i.test(name));
    const txtName = names.find(name => /(^|\/)info\.txt$/i.test(name));
    if (ymlName != null) Object.assign(info, parseInfoYml(await entries.get(ymlName)!.asText()));
    if (txtName != null) {
      Object.assign(info, parseInfoText(await entries.get(txtName)!.asText()));
      // 两个都有时，yaml 的值更完整，覆盖掉 txt 里缺的字段
      if (ymlName != null) {
        const ymlInfo = parseInfoYml(await entries.get(ymlName)!.asText());
        for (const [key, value] of Object.entries(ymlInfo)) {
          if (value === '' || value == null) continue;
          if (Array.isArray(value) && value.length === 0) continue;
          (info as unknown as Record<string, unknown>)[key] = value;
        }
      }
    }

    if (!info.title || !info.diffs.length || !info.artist) {
      const chartName = names.find(name => CHART_EXTS.test(name) && !/info\./i.test(name));
      if (chartName != null) {
        try {
          const json = JSON.parse(await entries.get(chartName)!.asText()) as Record<string, unknown>;
          const meta = parseChartMeta(json);
          if (!info.title && meta.title) info.title = meta.title;
          if (!info.artist && meta.artist) info.artist = meta.artist;
          if (!info.charter && meta.charter) info.charter = meta.charter;
          if (!info.illus && meta.illus) info.illus = meta.illus;
          if (!info.diffs.length && meta.diffs?.length) info.diffs = meta.diffs;
        } catch { /* 谱面 json 解析失败时忽略，仅影响兜底元信息 */ }
      }
    }

    if (!info.title) info.title = file.name.replace(/\.(pez|zip)$/i, '');
    const coverEntry = resolveEntry(names, info.coverName) ?? guessCover(names);
    if (coverEntry != null) cover = await makeCover(await entries.get(coverEntry)!.asBlob());
  }

  if (!info.diffs.length) info.diffs.push({ name: 'IN', level: '?' });
  if (!info.illus) info.illus = info.artist;
  if (!info.charter) info.charter = '未知';

  return {
    id: newId(),
    title: info.title || file.name,
    artist: info.artist || '未知',
    charter: info.charter || '未知',
    illus: info.illus || '未知',
    cover,
    file,
    fileName: file.name,
    diffs: info.diffs,
    musicName: info.musicName,
    previewStart: info.previewStart,
    previewEnd: info.previewEnd,
    importedAt: Date.now()
  };
}
