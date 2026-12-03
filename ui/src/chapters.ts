/**
 * 章节的本地管理：新建章节、把谱面归到章节、删章节/删谱面。
 *
 * 章节定义存在 IndexedDB 的 profile store（key: 'chapters'），
 * 谱面归属存在 StoredChart.chapterId 上。
 */
import { storage, type StoredChart } from './storage';

export interface Chapter {
  id: string;
  title: string;
  createdAt: number;
}

const STORE_KEY = 'chapters';

function hash(text: string): number {
  let value = 0;
  for (let i = 0; i < text.length; i++) value = (value * 31 + text.charCodeAt(i)) % 100000;
  return value;
}

/** 给没有封面的谱面生成一张渐变封面（避免出现空白/设计稿的 demo 封面） */
export function placeholderCover(title: string, subtitle = ''): string {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx == null) return '';
  const hue = hash(title) % 360;
  const gradient = ctx.createLinearGradient(0, 0, 512, 512);
  gradient.addColorStop(0, `hsl(${hue}, 48%, 26%)`);
  gradient.addColorStop(0.55, `hsl(${(hue + 28) % 360}, 42%, 16%)`);
  gradient.addColorStop(1, `hsl(${(hue + 300) % 360}, 40%, 10%)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 512, 512);

  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.moveTo(30 + i * 70, 0);
    ctx.lineTo(30 + i * 70 - 220, 512);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const size = title.length > 14 ? 34 : title.length > 9 ? 42 : 52;
  ctx.font = `600 ${size}px "Noto Sans SC", "Microsoft YaHei", sans-serif`;
  const lines = splitTitle(title, title.length > 14 ? 10 : 14);
  lines.forEach((line, index) => {
    ctx.fillText(line, 256, 256 + (index - (lines.length - 1) / 2) * (size + 10));
  });
  if (subtitle) {
    ctx.font = '400 20px "Noto Sans SC", sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText(subtitle, 256, 380);
  }
  return canvas.toDataURL('image/jpeg', 0.82);
}

function splitTitle(text: string, perLine: number): string[] {
  const chars = Array.from(text);
  if (chars.length <= perLine) return [text];
  const lines: string[] = [];
  for (let i = 0; i < chars.length && lines.length < 3; i += perLine) {
    lines.push(chars.slice(i, i + perLine).join(''));
  }
  return lines;
}

async function readChapters(): Promise<Chapter[]> {
  const raw = await storage.getProfileValue<Chapter[]>(STORE_KEY);
  return Array.isArray(raw) ? raw : [];
}

async function writeChapters(chapters: Chapter[]): Promise<void> {
  await storage.putProfileValue(STORE_KEY, chapters);
}

export const chapters = {
  async list(): Promise<Chapter[]> {
    const list = await readChapters();
    if (list.length > 0) return list;
    const seed: Chapter[] = [{ id: 'local', title: '本地谱面', createdAt: Date.now() }];
    await writeChapters(seed);
    return seed;
  },

  async create(title: string): Promise<Chapter> {
    const list = await readChapters();
    const chapter: Chapter = { id: `ch-${Date.now().toString(36)}`, title, createdAt: Date.now() };
    list.push(chapter);
    await writeChapters(list);
    return chapter;
  },

  async remove(chapterId: string): Promise<void> {
    const list = await readChapters();
    await writeChapters(list.filter(chapter => chapter.id !== chapterId));
  },

  async rename(chapterId: string, title: string): Promise<void> {
    const list = await readChapters();
    const target = list.find(chapter => chapter.id === chapterId);
    if (target != null) target.title = title;
    await writeChapters(list);
  },

  /** 把谱面移动到指定章节（chapterId 为空则移出章节） */
  async assign(chart: StoredChart, chapterId: string | undefined): Promise<StoredChart> {
    const next: StoredChart = { ...chart, chapterId };
    await storage.putChart(next);
    return next;
  }
};

/** 封面兜底：优先用谱面自带封面，否则生成渐变封面 */
export function coverFor(chart: StoredChart): string {
  return chart.cover ?? placeholderCover(chart.title, chart.artist);
}
