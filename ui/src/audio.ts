/**
 * UI 层的音频调度：标题 BGM、章节 BGM、选曲交叉淡入预览、结算 BGM、按钮音效。
 *
 * 约定：
 *  - BGM / 预览走 HTMLAudioElement（长音频流式解码），界面短音效优先走 WebAudio AudioBuffer（零延迟、多声部不吞音）；
 *  - 静态音频优先从本地缓存（assets.ts 的 CacheStorage）取 blob URL；
 *  - 浏览器要求用户手势后才能播放，对外暴露 `sfx.unlock()`，在第一次交互时解锁并恢复 AudioContext；
 *  - 标题页 `TouchToStart0`（61s）与结算页 `结算`（27s）都是长 BGM，统一纳入 `enterView` / `silenceUi` 管理，绝不遗留到下一界面。
 */
import JSZip from 'jszip';
import { assetUrl, audioUrl } from './assets';
import type { StoredChart } from './storage';

const FADE_MS = 420;
const LOOP_CROSSFADE_MS = 1250;
const LOOP_CROSSFADE_SEC = LOOP_CROSSFADE_MS / 1000;

let sharedCtx: AudioContext | null = null;
let masterMusicScale = 1;

export function getUiAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (Ctor == null) return null;
  if (sharedCtx == null) {
    try {
      sharedCtx = new Ctor();
    } catch {
      sharedCtx = null;
    }
  }
  return sharedCtx;
}

function fade(audio: HTMLAudioElement, from: number, to: number, ms = FADE_MS, shouldAbort?: () => boolean): Promise<void> {
  return new Promise(resolve => {
    const start = performance.now();
    const clamp = (v: number): number => Math.min(1, Math.max(0, v));
    audio.volume = clamp(from);
    const step = (now: number): void => {
      if (shouldAbort?.() === true) {
        resolve();
        return;
      }
      const t = Math.min(1, (now - start) / Math.max(1, ms));
      audio.volume = clamp(from + (to - from) * t);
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
  private buffers = new Map<string, AudioBuffer>();
  private loading = new Map<string, Promise<AudioBuffer | null>>();
  private fallback = new Map<string, HTMLAudioElement>();
  private lastPlayedAt = new Map<string, number>();
  private unlocked = false;

  unlock(): void {
    this.unlocked = true;
    const ctx = getUiAudioContext();
    if (ctx != null && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  }

  get isUnlocked(): boolean {
    return this.unlocked;
  }

  /** 预取并解码一批音效，确保首次点击/切歌零延迟 */
  async warm(names: readonly string[]): Promise<void> {
    await Promise.all(names.map(name => this.loadBuffer(name)));
  }

  private loadBuffer(name: string): Promise<AudioBuffer | null> {
    const hit = this.buffers.get(name);
    if (hit != null) return Promise.resolve(hit);
    const running = this.loading.get(name);
    if (running != null) return running;
    const task = (async (): Promise<AudioBuffer | null> => {
      try {
        const src = await assetUrl(audioUrl(name));
        const ctx = getUiAudioContext();
        if (ctx == null) return null;
        const res = await fetch(src);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arr.slice(0));
        this.buffers.set(name, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.loading.delete(name);
      }
    })();
    this.loading.set(name, task);
    return task;
  }

  play(name: string, volume = 0.5, minIntervalMs = 0): void {
    if (!this.unlocked) return;
    const now = performance.now();
    if (minIntervalMs > 0) {
      const prev = this.lastPlayedAt.get(name) ?? -Infinity;
      if (now - prev < minIntervalMs) return;
    }
    this.lastPlayedAt.set(name, now);

    const ctx = getUiAudioContext();
    const buf = this.buffers.get(name);
    if (ctx != null && buf != null) {
      try {
        if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = buf;
        gain.gain.value = Math.min(1, Math.max(0, volume));
        source.connect(gain);
        gain.connect(ctx.destination);
        source.start(0);
        return;
      } catch {
        // 退回 HTMLAudioElement
      }
    }

    void (async () => {
      const loaded = await this.loadBuffer(name);
      const actx = getUiAudioContext();
      if (actx != null && loaded != null) {
        try {
          if (actx.state === 'suspended') await actx.resume().catch(() => {});
          const source = actx.createBufferSource();
          const gain = actx.createGain();
          source.buffer = loaded;
          gain.gain.value = Math.min(1, Math.max(0, volume));
          source.connect(gain);
          gain.connect(actx.destination);
          source.start(0);
          return;
        } catch { /* fallback below */ }
      }
      try {
        const src = await assetUrl(audioUrl(name));
        const audio = this.fallback.get(name) ?? new Audio(src);
        audio.volume = Math.min(1, Math.max(0, volume));
        audio.currentTime = 0;
        this.fallback.set(name, audio);
        await audio.play().catch(() => {});
      } catch { /* 忽略 */ }
    })();
  }
}

export const sfx = new SfxPool();

/** 循环播放一条 BGM（标题、章节选择、结算等），带淡入淡出与防串音 token */
export class LoopedBgm {
  private audio: HTMLAudioElement | null = null;
  private name: string | null = null;
  private baseVolume: number;
  private token = 0;

  constructor(defaultVolume = 0.45) {
    this.baseVolume = defaultVolume;
  }

  /** 子类（AttractionBgm）需要拿到原生元素做段落循环 */
  protected rawAudio(): HTMLAudioElement | null {
    return this.audio;
  }

  private get targetVolume(): number {
    return Math.min(1, Math.max(0, this.baseVolume * masterMusicScale));
  }

  async play(name: string, loop = true, fadeInMs = FADE_MS): Promise<void> {
    if (this.audio != null && this.name === name) {
      this.audio.volume = this.targetVolume;
      if (this.audio.paused) void this.audio.play().catch(() => {});
      return;
    }
    await this.stop();
    const myToken = ++this.token;
    this.name = name;
    try {
      const src = await assetUrl(audioUrl(name));
      if (myToken !== this.token) return;
      const audio = new Audio(src);
      audio.loop = loop;
      // fadeInMs <= 0 时直接以目标音量起播，不做淡入（结算音乐就是这么用的）
      audio.volume = fadeInMs > 0 ? 0 : this.targetVolume;
      this.audio = audio;
      await audio.play().catch(() => {});
      if (myToken !== this.token || this.audio !== audio) {
        audio.pause();
        return;
      }
      if (fadeInMs > 0) {
        await fade(audio, 0, this.targetVolume, fadeInMs, () => myToken !== this.token || this.audio !== audio);
      }
    } catch {
      if (myToken === this.token) {
        this.audio = null;
        this.name = null;
      }
    }
  }

  async stop(fadeMs = 260): Promise<void> {
    this.token += 1;
    const audio = this.audio;
    this.audio = null;
    this.name = null;
    if (audio == null) return;
    try {
      if (!audio.paused && fadeMs > 0) {
        await fade(audio, audio.volume, 0, fadeMs);
      }
    } finally {
      audio.pause();
      audio.currentTime = 0;
    }
  }

  syncMasterVolume(): void {
    if (this.audio != null) {
      this.audio.volume = this.targetVolume;
    }
  }

  /** 立即把当前 BGM 跳到某个时间点（秒）。标题曲的「提前点击跳到 8s」用它 */
  seek(seconds: number): void {
    if (this.audio == null || !Number.isFinite(seconds)) return;
    try {
      this.audio.currentTime = Math.max(0, seconds);
    } catch {
      /* 元数据还没加载好，忽略 */
    }
  }

  currentTime(): number {
    return this.audio?.currentTime ?? 0;
  }
}

/**
 * 标题曲：从工作室就开始播，音量由小到大渐强；
 * 到 8s 出现「点击屏幕开始」，之后只在 8s → 结尾之间循环（原曲 2:20）。
 */
export class AttractionBgm extends LoopedBgm {
  private loopFrom = 8;
  private guardTimer = 0;

  start(loopFromSec = 8, fadeInMs = 4200): void {
    this.loopFrom = loopFromSec;
    // 先同步占位，真正的异步加载交给 play()
    void this.playWithLoop('title', loopFromSec, fadeInMs);
  }

  private async playWithLoop(name: string, loopFromSec: number, fadeInMs: number): Promise<void> {
    await this.play(name, false, fadeInMs);
    const audio = this.rawAudio();
    if (audio == null) return;
    window.clearInterval(this.guardTimer);
    // 手动做「8s → 结尾」的循环：到尾巴前 0.25s 跳回 8s
    this.guardTimer = window.setInterval(() => {
      const el = this.rawAudio();
      if (el == null) return;
      if (!Number.isFinite(el.duration) || el.duration <= loopFromSec + 2) return;
      if (el.currentTime >= el.duration - 0.25) {
        try {
          el.currentTime = loopFromSec;
        } catch {
          /* 忽略 */
        }
      }
    }, 120);
  }

  /** 提前点击跳过工作室/警告时调用：不足 8s 就补到 8s */
  jumpToTitlePoint(loopFromSec = 8): void {
    if (this.currentTime() < loopFromSec) this.seek(loopFromSec);
  }

  async stop(fadeMs = 260): Promise<void> {
    window.clearInterval(this.guardTimer);
    this.guardTimer = 0;
    await super.stop(fadeMs);
  }
}

export const titleBgm = new LoopedBgm(0.5);
export const attractionBgm = new AttractionBgm(0.55);
export const chapterBgm = new LoopedBgm(0.45);
export const resultBgm = new LoopedBgm(0.48);

/** 选曲预览：从压缩包抽音频，支持切歌交叉淡入淡出 + 单曲循环尾部交叉淡入淡出 */
export class SongPreview {
  private current: HTMLAudioElement | null = null;
  private activeAudios = new Set<HTMLAudioElement>();
  private currentUrl: string | null = null;
  private currentChartId: string | null = null;
  private token = 0;
  private baseVolume = 0.52;
  private loopTimer = 0;
  private crossfading = false;
  private window: { start: number; end: number } | null = null;

  private get targetVolume(): number {
    return Math.min(1, Math.max(0, this.baseVolume * masterMusicScale));
  }

  async play(chart: StoredChart | undefined): Promise<void> {
    if (chart == null) {
      await this.stop();
      return;
    }
    if (this.current != null && this.currentChartId === chart.id && !this.current.paused) {
      this.current.volume = this.targetVolume;
      return;
    }

    const myToken = ++this.token;
    window.clearInterval(this.loopTimer);
    this.loopTimer = 0;
    this.crossfading = false;

    let url: string | null = null;
    try {
      url = await this.extractAudio(chart);
    } catch {
      url = null;
    }
    if (myToken !== this.token) {
      if (url != null) URL.revokeObjectURL(url);
      return;
    }

    // 把旧曲的所有音频实例平滑淡出并回收旧 URL
    this.fadeOutPrevious(320);
    this.currentUrl = url;
    this.currentChartId = chart.id;
    if (url == null) return;

    const audio = await this.prepareAudio(url);
    if (myToken !== this.token) {
      audio.pause();
      this.revokeLater(url, 100);
      return;
    }

    const { start, end } = this.computeWindow(chart, audio);
    this.window = { start, end };
    this.current = audio;
    this.activeAudios.add(audio);

    audio.volume = 0;
    try {
      audio.currentTime = start;
    } catch { /* ignore */ }
    await audio.play().catch(() => {});
    if (myToken !== this.token || this.current !== audio) {
      this.retireAudio(audio, 0);
      return;
    }
    void fade(audio, 0, this.targetVolume, FADE_MS, () => myToken !== this.token || this.current !== audio);

    // 轮询检测循环尾端，提前 LOOP_CROSSFADE_SEC 拉起下一轮实例做交叉淡入淡出
    this.loopTimer = window.setInterval(() => {
      if (myToken !== this.token || this.current == null || this.window == null || this.currentUrl == null) return;
      if (this.crossfading) return;
      const active = this.current;
      const triggerAt = Math.max(this.window.start + 1.5, this.window.end - LOOP_CROSSFADE_SEC);
      if (active.currentTime >= triggerAt || active.ended) {
        void this.crossfadeLoop(myToken, this.currentUrl, this.window.start);
      }
    }, 80);
  }

  private async crossfadeLoop(myToken: number, url: string, start: number): Promise<void> {
    if (this.crossfading || myToken !== this.token) return;
    this.crossfading = true;
    const outgoing = this.current;
    try {
      const incoming = await this.prepareAudio(url);
      if (myToken !== this.token) {
        incoming.pause();
        return;
      }
      incoming.volume = 0;
      try {
        incoming.currentTime = start;
      } catch { /* ignore */ }
      this.activeAudios.add(incoming);
      this.current = incoming;
      await incoming.play().catch(() => {});
      if (myToken !== this.token) {
        this.retireAudio(incoming, 0);
        return;
      }
      const fadeInTask = fade(
        incoming,
        0,
        this.targetVolume,
        LOOP_CROSSFADE_MS,
        () => myToken !== this.token || this.current !== incoming
      );
      const fadeOutTask = outgoing != null
        ? this.retireAudio(outgoing, LOOP_CROSSFADE_MS)
        : Promise.resolve();
      await Promise.all([fadeInTask, fadeOutTask]);
    } finally {
      if (myToken === this.token) {
        this.crossfading = false;
      }
    }
  }

  private prepareAudio(url: string): Promise<HTMLAudioElement> {
    return new Promise(resolve => {
      const audio = new Audio(url);
      audio.preload = 'auto';
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        resolve(audio);
        return;
      }
      let settled = false;
      const done = (): void => {
        if (settled) return;
        settled = true;
        audio.removeEventListener('loadedmetadata', done);
        audio.removeEventListener('error', done);
        resolve(audio);
      };
      audio.addEventListener('loadedmetadata', done, { once: true });
      audio.addEventListener('error', done, { once: true });
      window.setTimeout(done, 450);
    });
  }

  private computeWindow(chart: StoredChart, audio: HTMLAudioElement): { start: number; end: number } {
    const duration = Number.isFinite(audio.duration) && audio.duration > 2 ? audio.duration : 120;
    let start = chart.previewStart != null && Number.isFinite(chart.previewStart) && chart.previewStart >= 0
      ? Math.min(chart.previewStart, Math.max(0, duration - 5))
      : Math.max(0, Math.min(duration * 0.3, Math.max(0, duration - 18)));
    let end = chart.previewEnd != null && Number.isFinite(chart.previewEnd) && chart.previewEnd > start + 3
      ? Math.min(chart.previewEnd, start + 30)
      : start + 18;
    end = Math.min(end, Math.max(start + 3, duration - 0.15));
    if (end - start < 3) {
      start = 0;
      end = Math.max(3, duration - 0.15);
    }
    return { start, end };
  }

  private fadeOutPrevious(ms: number): void {
    const oldUrl = this.currentUrl;
    this.currentUrl = null;
    this.current = null;
    this.window = null;
    const list = Array.from(this.activeAudios);
    this.activeAudios.clear();
    void Promise.all(list.map(a => this.retireAudio(a, ms))).then(() => {
      if (oldUrl != null) URL.revokeObjectURL(oldUrl);
    });
  }

  private async retireAudio(audio: HTMLAudioElement, ms: number): Promise<void> {
    this.activeAudios.delete(audio);
    try {
      if (!audio.paused && ms > 0) {
        await fade(audio, audio.volume, 0, ms);
      }
    } finally {
      audio.pause();
    }
  }

  private revokeLater(url: string, ms: number): void {
    window.setTimeout(() => URL.revokeObjectURL(url), ms);
  }

  async stop(fadeMs = 240): Promise<void> {
    this.token += 1;
    window.clearInterval(this.loopTimer);
    this.loopTimer = 0;
    this.crossfading = false;
    this.currentChartId = null;
    const oldUrl = this.currentUrl;
    this.currentUrl = null;
    this.current = null;
    this.window = null;
    const list = Array.from(this.activeAudios);
    this.activeAudios.clear();
    await Promise.all(list.map(a => this.retireAudio(a, fadeMs)));
    if (oldUrl != null) URL.revokeObjectURL(oldUrl);
  }

  get isPlaying(): boolean {
    return this.current != null && !this.current.paused;
  }

  syncMasterVolume(): void {
    if (this.current != null && !this.crossfading) {
      this.current.volume = this.targetVolume;
    }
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

/** 更新全局音乐音量倍率（0 ~ 1），实时同步给所有界面 BGM 与选曲预览 */
export function setMasterMusicVolume(ratio: number): void {
  masterMusicScale = Math.min(1, Math.max(0, Number.isFinite(ratio) ? ratio : 1));
  titleBgm.syncMasterVolume();
  attractionBgm.syncMasterVolume();
  chapterBgm.syncMasterVolume();
  resultBgm.syncMasterVolume();
  songPreview.syncMasterVolume();
}

function isChallengeUnlocked(): boolean {
  try { return localStorage.getItem('biligros-challenge') === '1'; } catch { return false; }
}

/** 页面切换时统一调用：保证同一时刻只有当前视图对应的那条 BGM/预览在响 */
export async function enterView(name: string, chart?: StoredChart): Promise<void> {
  if (name === 'title') {
    void songPreview.stop();
    void chapterBgm.stop();
    void resultBgm.stop();
    if (isChallengeUnlocked()) {
      void titleBgm.stop();
      if (sfx.isUnlocked && attractionBgm.currentTime() <= 0) attractionBgm.start(8);
    } else {
      void attractionBgm.stop();
      // 普通模式直接尝试播放 TouchToStart0（若浏览器拦截自动播放，首次点击解锁时会再次触发）
      await titleBgm.play('ui-touch-start', true);
    }
    return;
  }
  if (name === 'song') {
    void titleBgm.stop();
    void attractionBgm.stop();
    void chapterBgm.stop();
    void resultBgm.stop();
    await songPreview.play(chart);
    return;
  }
  if (name === 'chapter') {
    void titleBgm.stop();
    void attractionBgm.stop();
    void resultBgm.stop();
    await songPreview.stop();
    if (sfx.isUnlocked) await chapterBgm.play('chapter', true);
    return;
  }
  if (name === 'result') {
    void titleBgm.stop();
    void attractionBgm.stop();
    void chapterBgm.stop();
    await songPreview.stop(0);
    // 结算音乐不做淡入：进结算的一瞬间就该是满音量（用户反馈「结算音乐无需淡入」）
    if (sfx.isUnlocked) await resultBgm.play('ui-result', true, 0);
    return;
  }
  await silenceUi();
}

/** 进入过渡/设置/演奏：把所有界面 BGM 与预览曲全部停掉 */
export async function silenceUi(): Promise<void> {
  await Promise.all([
    titleBgm.stop(220),
    attractionBgm.stop(220),
    chapterBgm.stop(220),
    resultBgm.stop(220),
    songPreview.stop(220)
  ]);
}
