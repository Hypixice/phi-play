/**
 * 谱面导入：把用户选中的 .pez / .zip / .json 解析成 UI 需要的最小元信息。
 * 只读文件头与信息文件，不解析判定线细节（那是核心的事）。
 */
import JSZip from 'jszip';
import type { ChartDiff, StoredChart } from './storage';

const CHART_EXTS = /\.(json|pec|pgr)$/i;
const IMAGE_EXTS = /\.(png|jpe?g|webp)$/i;

interface RawInfo {
  title: string;
  artist: string;
  charter: string;
  illus: string;
  diffs: ChartDiff[];
}

function pickFirst(...values: (string | number | null | undefined)[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim() !== '') return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  }
  return '';
}

function parseInfoText(text: string): Partial<RawInfo> {
  const lines = text.split(/\r?\n/).map(s => s.trim());
  if (lines.length < 2) return {};
  const [title, artist, illus, charter, difficulty, level] = lines;
  const diffs: ChartDiff[] = [];
  if (difficulty) diffs.push({ name: difficulty.toUpperCase(), level: level || '?' });
  return { title, artist, illus, charter, diffs };
}

function parseInfoYml(text: string): Partial<RawInfo> {
  const get = (key: string): string => {
    const match = text.match(new RegExp(`^\\s*${key}\\s*:\\s*(.+)$`, 'im'));
    return match ? match[1].trim().replace(/^["']|["']$/g, '') : '';
  };
  const diffs: ChartDiff[] = [];
  for (let i = 1; i <= 5; i++) {
    const name = get(`difficulty${i}`);
    const level = get(`level${i}`);
    if (name) diffs.push({ name: name.toUpperCase(), level: level || '?' });
  }
  return {
    title: get('name'),
    artist: get('composer'),
    charter: get('charter'),
    illus: get('illustrator'),
    diffs
  };
}

/** RPE / PGS 的 chart json 里带一份 META，可作兜底 */
function parseChartMeta(json: Record<string, unknown>): Partial<RawInfo> {
  const meta = (json.META ?? {}) as Record<string, unknown>;
  const diffs: ChartDiff[] = [];
  const level = pickFirst(meta.level as string, meta.Level as string, meta.difficulty as string);
  const name = pickFirst(meta.difficulty as string, meta.Difficulty as string);
  if (level || name) diffs.push({ name: (name || 'IN').toUpperCase(), level: level || '?' });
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

export async function importChartFile(file: File): Promise<StoredChart> {
  const info: RawInfo = { title: '', artist: '', charter: '', illus: '', diffs: [] };
  let cover: string | null = null;

  if (/\.json$/i.test(file.name)) {
    const json = JSON.parse(await file.text()) as Record<string, unknown>;
    Object.assign(info, parseChartMeta(json));
  } else {
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const names = Object.keys(zip.files).filter(name => !zip.files[name].dir);
    const textFiles = await Promise.all(names
      .filter(name => /(^|\/)info\.(txt|yml|yaml)$/i.test(name))
      .map(async name => ({ name, text: await zip.files[name].async('string') })));
    for (const entry of textFiles) {
      const parsed = /\.ya?ml$/i.test(entry.name) ? parseInfoYml(entry.text) : parseInfoText(entry.text);
      Object.assign(info, parsed);
    }
    if (!info.title) {
      const chartName = names.find(name => CHART_EXTS.test(name) && !/info\./i.test(name));
      if (chartName != null) {
        try {
          const json = JSON.parse(await zip.files[chartName].async('string')) as Record<string, unknown>;
          Object.assign(info, parseChartMeta(json));
        } catch { /* 谱面 json 解析失败时忽略，仅影响兜底元信息 */ }
      }
    }
    if (!info.title) info.title = file.name.replace(/\.(pez|zip)$/i, '');
    const images = names.filter(name => IMAGE_EXTS.test(name) && !/note|line|hit|hold|drag|flick|click/i.test(name));
    // 封面优先按文件名猜（cover / jacket / illust / bg），否则取第一个图片
    const preferred = images.find(name => /cover|jacket|illust|bg|avatar/i.test(name)) ?? images[0];
    if (preferred != null) cover = await makeCover(await zip.files[preferred].async('blob'));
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
    importedAt: Date.now()
  };
}
