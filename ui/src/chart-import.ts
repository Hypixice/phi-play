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
    const max = 512;
    const ratio = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    return canvas.toDataURL('image/jpeg', 0.86);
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
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const names = Object.keys(zip.files).filter(name => !zip.files[name].dir);

    // info.yml 优先（Phira），其次 info.txt（PEC）
    const ymlName = names.find(name => /(^|\/)info\.ya?ml$/i.test(name));
    const txtName = names.find(name => /(^|\/)info\.txt$/i.test(name));
    if (ymlName != null) Object.assign(info, parseInfoYml(await zip.files[ymlName].async('string')));
    if (txtName != null) {
      Object.assign(info, parseInfoText(await zip.files[txtName].async('string')));
      // 两个都有时，yaml 的值更完整，覆盖掉 txt 里缺的字段
      if (ymlName != null) {
        const ymlInfo = parseInfoYml(await zip.files[ymlName].async('string'));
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
          const json = JSON.parse(await zip.files[chartName].async('string')) as Record<string, unknown>;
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
    if (coverEntry != null) cover = await makeCover(await zip.files[coverEntry].async('blob'));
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
