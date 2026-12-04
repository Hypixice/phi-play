/**
 * UI 层的音频调度：章节 BGM、选曲预览、按钮音效、延迟校准节拍。
 *
 * 约定：
 *  - 全部走 HTMLAudioElement，不碰核心引擎的音频管线（那是 iframe 里的另一套）；
 *  - 静态音频优先从本地缓存（assets.ts 的 CacheStorage）取 blob URL；
 *  - 浏览器要求用户手势后才能播放，所以对外暴露 `unlock()`，在第一次点击时调用；
 *  - 页面切换统一走 `bus`：进入选曲 = 章节 BGM 淡出 + 预览淡入，进入演奏/结算 = 全部淡出。
 */
import JSZip from 'jszip';
import { assetUrl, audioUrl } from './assets';
import type { StoredChart } from './storage';

const FADE_MS = 420;

function fade(audio: HTMLAudioElement, from: number, to: number, ms = FADE_MS): Promise<void> {
  return new Promise(resolve => {
    const start = performance.now();
    const step = (now: number): void => {
      const t = Math.min(1, (now - start) / ms);
      audio.volume = from + (to - from) * t;
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        resolve();
      }
    };
    requestAnimationFrame(step);
  });
}

class SfxPool {
  private cache = new Map<string, HTMLAudioElement>();
  private unlocked = false;

  unlock(): void {
    this.unlocked = true;
  }

  get isUnlocked(): boolean {
    return this.unlocked;
  }

  /** 预取一批音效的对象 URL，避免首次点击时才去读缓存 */
  async warm(names: readonly string[]): Promise<void> {
    await Promise.all(names.map(name => assetUrl(audioUrl(name))));
  }

  play(name: string, volume = 0.5): void {
    if (!this.unlocked) return;
    void (async () => {
      try {
        const src = await assetUrl(audioUrl(name));
        const audio = this.cache.get(name) ?? new Audio(src);
        audio.volume = volume;
        audio.currentTime = 0;
        this.cache.set(name, audio);
        await audio.play().catch(() => { /* 自动播放被拦时静默 */ });
      } catch { /* 忽略 */ }
    })();
  }
}

export const sfx = new SfxPool();

/** 循环播放一条 BGM（章节选择等），带淡入淡出 */
export class LoopedBgm {
  private audio: HTMLAudioElement | null = null;
  private name: string | null = null;
  private volume = 0.45;
  private fading = false;

  async play(name = 'chapter'): Promise<void> {
    if (this.audio != null && this.name === name) {
      if (this.audio.paused) void this.audio.play().catch(() => {});
      return;
    }
    await this.stop();
    this.name = name;
    try {
      const src = await assetUrl(audioUrl(name));
      const audio = new Audio(src);
      audio.loop = true;
      audio.volume = 0;
      this.audio = audio;
      await audio.play().catch(() => { /* 手势前静默失败 */ });
      if (!this.fading) void fade(audio, 0, this.volume);
    } catch {
      this.audio = null;
    }
  }

  async stop(): Promise<void> {
    const audio = this.audio;
    this.audio = null;
    this.name = null;
    if (audio == null) return;
    this.fading = true;
    try {
      await fade(audio, audio.volume, 0, 260);
    } finally {
      this.fading = false;
      audio.pause();
      audio.currentTime = 0;
    }
  }

  setVolume(value: number): void {
    this.volume = Math.min(1, Math.max(0, value));
    if (this.audio != null && !this.fading) this.audio.volume = this.volume;
  }
}

export const chapterBgm = new LoopedBgm();

/** 选曲预览：从压缩包抽音频，循环播放 previewStart 起的一段，切歌交叉淡入淡出 */
export class SongPreview {
  private audio: HTMLAudioElement | null = null;
  private objectUrl: string | null = null;
  private token = 0;
  private volume = 0.5;
  private loopTimer = 0;
  private window: { start: number; end: number } | null = null;

  async play(chart: StoredChart | undefined): Promise<void> {
    if (chart == null) {
      await this.stop();
      return;
    }
    const current = ++this.token;
    let url: string | null = null;
    try {
      url = await this.extractAudio(chart);
    } catch {
      url = null;
    }
    if (current !== this.token) {
      if (url != null) URL.revokeObjectURL(url);
      return;
    }
    const previous = this.audio;
    const previousUrl = this.objectUrl;
    this.audio = null;
    this.objectUrl = url;

    if (previous != null) {
      void fade(previous, previous.volume, 0, 300).then(() => {
        previous.pause();
        if (previousUrl != null) URL.revokeObjectURL(previousUrl);
      });
    }
    if (url == null) return;

    const audio = new Audio(url);
    audio.volume = 0;
    this.audio = audio;
    const start = this.previewStart(chart, audio);
    audio.currentTime = start;
    await audio.play().catch(() => { /* 手势前静默失败 */ });
    void fade(audio, 0, this.volume);

    // 预览循环：播到 previewEnd（或 +18s）就回到起点，模拟 Phigros 的选曲循环
    const end = chart.previewEnd != null && Number.isFinite(chart.previewEnd) && chart.previewEnd > start
      ? Math.min(chart.previewEnd, start + 30)
      : start + 18;
    this.window = { start, end };
    this.loopTimer = window.setInterval(() => {
      if (this.audio !== audio || this.window == null) return;
      if (audio.currentTime >= this.window.end) audio.currentTime = this.window.start;
    }, 250);
  }

  async stop(): Promise<void> {
    this.token += 1;
    window.clearInterval(this.loopTimer);
    this.loopTimer = 0;
    this.window = null;
    const audio = this.audio;
    const url = this.objectUrl;
    this.audio = null;
    this.objectUrl = null;
    if (audio == null) {
      if (url != null) URL.revokeObjectURL(url);
      return;
    }
    try {
      await fade(audio, audio.volume, 0, 220);
    } finally {
      audio.pause();
      if (url != null) URL.revokeObjectURL(url);
    }
  }

  get isPlaying(): boolean {
    return this.audio != null;
  }

  setVolume(value: number): void {
    this.volume = Math.min(1, Math.max(0, value));
    if (this.audio != null) this.audio.volume = this.volume;
  }

  private previewStart(chart: StoredChart, audio: HTMLAudioElement): number {
    const duration = Number.isFinite(audio.duration) ? audio.duration : 120;
    if (chart.previewStart != null && Number.isFinite(chart.previewStart) && chart.previewStart > 0) {
      return Math.min(chart.previewStart, Math.max(0, duration - 2));
    }
    // 没给预览点就取中段前一点（避开前奏）
    return Math.max(0, duration * 0.35);
  }

  private async extractAudio(chart: StoredChart): Promise<string | null> {
    if (!/\.(pez|zip)$/i.test(chart.fileName)) return null;
    const zip = await JSZip.loadAsync(await chart.file.arrayBuffer());
    const names = Object.keys(zip.files).filter(name => !zip.files[name].dir && /\.(ogg|mp3|wav)$/i.test(name));
    if (!names.length) return null;
    const wanted = chart.musicName ?? '';
    const entry = (wanted && names.find(name => name === wanted))
      ?? names.find(name => name.split(/[\\/]/).pop() === wanted.split(/[\\/]/).pop())
      ?? names[0];
    const blob = await zip.files[entry].async('blob');
    return URL.createObjectURL(blob);
  }
}

export const songPreview = new SongPreview();

/** 页面切换时统一调用：`song` 页＝章节 BGM 淡出、预览淡入；其它页＝预览淡出 */
export async function enterView(name: string, chart: StoredChart | undefined): Promise<void> {
  if (name === 'song') {
    await chapterBgm.stop();
    await songPreview.play(chart);
    return;
  }
  await songPreview.stop();
  if (name === 'chapter' && sfx.isUnlocked) await chapterBgm.play('chapter');
  else await chapterBgm.stop();
}

/** 进入演奏/结算：把所有 UI 音频停掉 */
export async function silenceUi(): Promise<void> {
  await songPreview.stop();
  await chapterBgm.stop();
}
