/**
 * UI 层的音频小工具：章节选择 BGM、选曲预览、按钮音效、延迟校准节拍。
 *
 * 全部走 HTMLAudioElement，不碰核心引擎的音频管线（那是 iframe 里的另一套）。
 * 浏览器要求用户手势后才能播放，所以对外暴露 `unlock()`，在第一次点击时调用。
 */
import JSZip from 'jszip';
import type { StoredChart } from './storage';

const BASE = './audio/';

class SfxPool {
  private cache = new Map<string, HTMLAudioElement>();
  private unlocked = false;

  unlock(): void {
    this.unlocked = true;
  }

  play(name: string, volume = 0.5): void {
    if (!this.unlocked) return;
    try {
      const audio = this.cache.get(name) ?? new Audio(`${BASE}${name}.ogg`);
      audio.volume = volume;
      audio.currentTime = 0;
      this.cache.set(name, audio);
      void audio.play().catch(() => { /* 自动播放被拦时静默 */ });
    } catch { /* 忽略 */ }
  }
}

export const sfx = new SfxPool();

/** 循环播放一条 BGM（章节选择等） */
export class LoopedBgm {
  private audio: HTMLAudioElement | null = null;
  private volume = 0.45;

  play(url = `${BASE}chapter.ogg`): void {
    if (this.audio != null) {
      if (this.audio.paused) void this.audio.play().catch(() => {});
      return;
    }
    this.audio = new Audio(url);
    this.audio.loop = true;
    this.audio.volume = this.volume;
    void this.audio.play().catch(() => { /* 手势前静默失败 */ });
  }

  stop(): void {
    if (this.audio == null) return;
    this.audio.pause();
    this.audio.currentTime = 0;
    this.audio = null;
  }

  setVolume(value: number): void {
    this.volume = Math.min(1, Math.max(0, value));
    if (this.audio != null) this.audio.volume = this.volume;
  }
}

export const chapterBgm = new LoopedBgm();

/** 选曲预览：从压缩包里抽出音频，按 Phira 的 previewStart/End 播一小段 */
export class SongPreview {
  private audio: HTMLAudioElement | null = null;
  private objectUrl: string | null = null;
  private token = 0;
  private volume = 0.5;
  private timer = 0;

  async play(chart: StoredChart | undefined): Promise<void> {
    this.stop();
    if (chart == null) return;
    const current = ++this.token;
    try {
      const url = await this.extractAudio(chart);
      if (url == null || current !== this.token) return;
      const audio = new Audio(url);
      audio.volume = this.volume;
      this.audio = audio;
      this.objectUrl = url;
      const start = this.previewStart(chart, audio);
      audio.currentTime = start;
      await audio.play().catch(() => { /* 手势前静默失败 */ });
      // 预览 12 秒（或到 previewEnd 为止），避免长时间占用
      const end = chart.previewEnd != null && Number.isFinite(chart.previewEnd) && chart.previewEnd > start
        ? Math.min(chart.previewEnd, start + 20)
        : start + 12;
      this.timer = window.setTimeout(() => this.stop(), Math.max(1500, (end - start) * 1000));
    } catch {
      this.stop();
    }
  }

  stop(): void {
    window.clearTimeout(this.timer);
    if (this.audio != null) {
      this.audio.pause();
      this.audio = null;
    }
    if (this.objectUrl != null) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
  }

  setVolume(value: number): void {
    this.volume = Math.min(1, Math.max(0, value));
    if (this.audio != null) this.audio.volume = this.volume;
  }

  private previewStart(chart: StoredChart, audio: HTMLAudioElement): number {
    if (chart.previewStart != null && Number.isFinite(chart.previewStart) && chart.previewStart > 0) {
      return Math.min(chart.previewStart, Math.max(0, (audio.duration || 120) - 2));
    }
    // 没给预览点就取中段前一点（避开前奏）
    const duration = Number.isFinite(audio.duration) ? audio.duration : 120;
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
