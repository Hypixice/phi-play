/**
 * 播放宿主：UI 框架与核心引擎之间的唯一接口。
 *
 * 生命周期：
 *  - mount 时 `#chart-loading`（z-index: 9200）在最顶层展示完整谱面加载过渡动画（曲名/定数/曲绘/谱师/画师/Tip）；
 *  - 底下挂载核心 iframe（z-index: 9000）并行完成归档解析与参数下发，且至少等待开场加载动画展示到位后再触发 `play`；
 *  - 核心进入 playing 后立即调 `onPlayable()` 让 `#chart-loading` 右滑淡出，无缝露出演奏舞台。
 */
import { sfx } from './audio';
import type { StoredChart } from './storage';

export interface PlayResult {
  score: number;
  acc: number;
  combo: number;
  maxCombo: number;
  perfect: number;
  good: number;
  bad: number;
  miss: number;
  early: number;
  late: number;
  finished: boolean;
}

export interface PlayHandle {
  destroy(): void;
  pause(): void;
  resume(): void;
  restart(): void;
  quit(): void;
  readonly state: string;
}

interface PlayOptions {
  chart: StoredChart;
  diff: string;
  engineBase?: string;
  autoplay?: boolean;
  mirror?: boolean;
  practice?: boolean;
  resourcePack?: ArrayBuffer;
  cover?: string | null;
  resourcePackUrl?: string;
  /** 核心页要用的字体文件地址（默认取宿主页同级的 ./fonts/Phigros.woff2） */
  fontUrl?: string;
  /** 开发者模式：把核心的调试 HUD / 渲染参数改起来 */
  devMode?: boolean;
  /** 开发者模式下的微调倍率（1 = 默认） */
  devParams?: { particleSize?: number; particleSpread?: number };
  /** 噪域（Noise Area）Mod 配置（对齐 PhiraiAd） */
  noiseConfig?: {
    enabled?: boolean;
    mechanic?: boolean;
    precise?: boolean;
    noDistortion?: boolean;
    lowPerf?: boolean;
  };
  chartOffset?: number;
  noteScale?: number;
  backgroundDim?: number;
  musicVolume?: number;
  soundVolume?: number;
  /** 最短加载页展示时长（毫秒），确保谱师/画师/曲绘加载动画能完整入场 */
  minLoadingMs?: number;
  onPlayable?: () => void;
  onProgress?: (progress: number) => void;
  onResult?: (result: PlayResult) => void;
  onError?: (error: string) => void;
  onRestart?: () => void;
  onQuit?: () => void;
  /** 核心自己（画布暂停键 / 自动暂停）切换暂停时通知宿主，宿主用来同步自己的暂停面板 */
  onPauseState?: (paused: boolean) => void;
}

const NS = 'twphigros';
let requestSeq = 0;

function inferEngineBase(): string {
  const path = window.location.pathname;
  if (/\/play(\/|\/index\.html)?$/.test(path)) return '../';
  return './engine/';
}

function toResult(payload: Record<string, unknown>): PlayResult {
  const num = (key: string): number => {
    const value = Number(payload[key]);
    return Number.isFinite(value) ? value : 0;
  };
  const accRatio = num('accuracy');
  return {
    score: Math.round(num('score')),
    acc: accRatio <= 1 ? accRatio * 100 : accRatio,
    combo: num('combo'),
    maxCombo: num('maxCombo'),
    perfect: num('perfect'),
    good: num('good'),
    bad: num('bad'),
    miss: num('miss'),
    early: num('goodEarly'),
    late: num('goodLate'),
    finished: true
  };
}

export function mountPlayer(options: PlayOptions): PlayHandle {
  const base = options.engineBase ?? inferEngineBase();
  const blobUrl = URL.createObjectURL(options.chart.file);
  const origin = window.location.origin;
  const mountedAt = performance.now();
  // 加载页的动画节奏：0.8s 擦除曲绘 + 0.85s / 1.35s 两段文字入场，
  // 最短展示时间必须把它们都放完，否则一进场就直接跳掉，看起来「过渡动画没了」
  const minLoadingMs = options.minLoadingMs ?? 2680;

  const overlay = document.createElement('div');
  overlay.className = 'phiplay-player-overlay is-wiping';

  if (options.cover != null && options.cover !== '') {
    const cover = document.createElement('div');
    cover.className = 'phiplay-player-cover';
    cover.style.backgroundImage = `url("${options.cover}")`;
    overlay.append(cover);
  }

  // 等 #cl-curtain 800ms 擦满屏幕后，把底下的背景图切出来承接，避免加载动画退出时闪黑
  const coverReadyTimer = window.setTimeout(() => {
    if (!disposed) {
      overlay.classList.remove('is-wiping');
      overlay.classList.add('is-cover-ready');
    }
  }, 820);

  const frame = document.createElement('iframe');
  frame.className = 'phiplay-player-frame';
  frame.setAttribute('allow', 'autoplay; fullscreen; gamepad');

  // 暂停界面由 UI 层的 #pause-overlay 负责（无色块、三个大图标按钮，贴近原版）；
  // 宿主这里只负责把 iframe 模糊掉（.is-paused），不再自己画一套暂停面板。
  overlay.append(frame);
  document.body.append(overlay);

  let disposed = false;
  let currentState = 'uncreated';

  const pending = new Map<string, { resolve: (value: unknown) => void; reject: (reason: Error) => void }>();
  let readyResolve: (() => void) | null = null;
  let readySent = false;
  const ready = new Promise<void>(resolve => { readyResolve = resolve; });

  const request = (op: string, payload: Record<string, unknown> = {}): Promise<unknown> => {
    const id = `r${++requestSeq}`;
    return new Promise((resolve, reject) => {
      if (disposed) {
        reject(new Error('播放已销毁'));
        return;
      }
      pending.set(id, { resolve, reject });
      frame.contentWindow?.postMessage({ namespace: NS, type: 'request', id, op, payload }, origin);
    });
  };

  // 核心加载完归档就会自己开始跑，state=playing / progress 事件比我们主动发 play 还早。
  // 如果照样立刻撤掉加载页，minLoadingMs 就形同虚设（加载过渡动画直接被截断），
  // 所以这些早到的「可以出画了」信号先记下来，等最短展示时间走完再揭幕。
  let minimumLoadingDone = false;
  let playRequested = false;
  let loadingExited = false;

  const exitLoading = (): void => {
    if (loadingExited) return;
    loadingExited = true;
    overlay.classList.remove('is-wiping');
    overlay.classList.add('is-cover-ready');
    options.onPlayable?.();
  };

  const revealLiveCanvas = (): void => {
    if (!minimumLoadingDone || !playRequested) return;
    if (overlay.classList.contains('is-ready')) return;
    overlay.classList.add('is-ready');
  };

  const revealFrame = (): void => {
    if (!minimumLoadingDone) return;
    revealLiveCanvas();
  };

  const setPaused = (paused: boolean): void => {
    const wasPaused = overlay.classList.contains('is-paused');
    overlay.classList.toggle('is-paused', paused);
    if (paused !== wasPaused) options.onPauseState?.(paused);
    if (paused && !wasPaused) {
      sfx.play('ui-pause', 0.48);
    }
  };

  let countdownEl: HTMLDivElement | null = null;
  let countdownTimers: number[] = [];

  const cancelCountdown = (): void => {
    for (const id of countdownTimers) window.clearTimeout(id);
    countdownTimers = [];
    countdownEl?.remove();
    countdownEl = null;
  };

  const pause = (): void => {
    cancelCountdown();
    overlay.classList.remove('is-resuming');
    setPaused(true);
    void request('pause').catch(() => {});
  };

  const resume = (): void => {
    if (countdownEl != null || disposed) return;
    sfx.play('ui-click', 0.4);
    overlay.classList.add('is-resuming');
    setPaused(false);
    const wrap = document.createElement('div');
    wrap.className = 'phiplay-countdown';
    const numEl = document.createElement('span');
    numEl.className = 'phiplay-countdown__num';
    wrap.append(numEl);
    overlay.append(wrap);
    countdownEl = wrap;

    const showStep = (digit: string): void => {
      if (disposed || countdownEl !== wrap) return;
      numEl.textContent = digit;
      numEl.classList.remove('is-tick');
      void numEl.offsetWidth;
      numEl.classList.add('is-tick');
    };

    showStep('3');
    countdownTimers.push(window.setTimeout(() => showStep('2'), 850));
    countdownTimers.push(window.setTimeout(() => showStep('1'), 1700));
    countdownTimers.push(window.setTimeout(() => {
      cancelCountdown();
      overlay.classList.remove('is-resuming');
      if (!disposed) void request('resume').catch(() => {});
    }, 2550));
  };

  const onKey = (event: KeyboardEvent): void => {
    if (event.code !== 'Escape') return;
    if (!overlay.classList.contains('is-ready')) return;
    event.preventDefault();
    if (countdownEl != null) {
      cancelCountdown();
      setPaused(true);
      return;
    }
    if (overlay.classList.contains('is-paused')) resume();
    else pause();
  };
  window.addEventListener('keydown', onKey);

  const onMessage = (event: MessageEvent): void => {
    if (event.source !== frame.contentWindow) return;
    const data = event.data as Record<string, unknown> | null;
    if (data == null || data.namespace !== NS) return;

    if (data.type === 'response') {
      const entry = pending.get(String(data.id));
      if (entry == null) return;
      pending.delete(String(data.id));
      if (data.ok === true) entry.resolve(data.result);
      else entry.reject(new Error(String(data.error ?? '核心返回失败')));
      return;
    }
    if (data.type !== 'event') return;

    switch (data.event) {
      case 'ready':
        if (!readySent) { readySent = true; readyResolve?.(); }
        break;
      case 'state': {
        const state = String(data.state ?? '');
        currentState = state;
        if (state === 'playing') revealFrame();
        else if (state === 'paused') {
          revealFrame();
          setPaused(true);
        }
        break;
      }
      case 'paused':
        setPaused(true);
        break;
      case 'progress': {
        const progress = Number(data.progress);
        if (Number.isFinite(progress)) options.onProgress?.(progress);
        if (currentState === 'playing') revealFrame();
        break;
      }
      case 'ended':
        revealFrame();
        options.onResult?.(toResult(data));
        break;
      case 'error':
        options.onError?.(String(data.error ?? '未知错误'));
        break;
      default:
        break;
    }
  };
  window.addEventListener('message', onMessage);

  frame.addEventListener('load', () => {
    frame.contentWindow?.postMessage({ namespace: NS, type: 'probe' }, origin);
  });
  const devEnv = (import.meta as unknown as { env?: { DEV?: boolean } }).env;
  const bust = devEnv?.DEV ? `&_=${Date.now()}` : '';
  frame.src = `${base}index.html?embedded=1&parentOrigin=${encodeURIComponent(origin)}${bust}`;

  const waitMinimumLoading = (): Promise<void> => {
    const remain = minLoadingMs - (performance.now() - mountedAt);
    if (remain <= 0) return Promise.resolve();
    return new Promise(resolve => window.setTimeout(resolve, remain));
  };

  void ready
    .then(() => request('createArchive', { url: blobUrl, name: options.chart.fileName, diff: options.diff }))
    .then(() => applySettings())
    .then(() => waitMinimumLoading())
    .then(async () => {
      if (disposed) return;
      minimumLoadingDone = true;
      // 先让 #chart-loading 滑出淡出，同时底下保留同款模糊背景图（不闪黑），彻底退出后再开始播放
      exitLoading();
      if (options.practice === true) {
        playRequested = true;
        revealLiveCanvas();
        return request('practiceOpen');
      }
      await new Promise<void>(resolve => window.setTimeout(resolve, 1200));
      if (disposed) return;
      playRequested = true;
      const res = await request('play');
      revealLiveCanvas();
      return res;
    })
    .catch((error: Error) => {
      if (!disposed) options.onError?.(error.message);
    });

  const applySettings = async (): Promise<void> => {
    const attempt = async (label: string, run: () => Promise<unknown>): Promise<void> => {
      try {
        await run();
      } catch (error) {
        console.warn(`[biligros] ${label}失败，继续开局：`, error);
      }
    };
    await attempt('设置玩法模式', () => request('setPlayMode', { manual: options.autoplay !== true }));
    await attempt('设置镜像模式', () => request('setFlip', { axis: options.mirror === true ? 'X轴' : '无' }));
    // 核心页（iframe）拿不到宿主页的 @font-face，必须把字体 URL 显式传过去，
    // 否则打谱界面的 HUD / 结算文字还是系统默认字体
    const fontUrl = options.fontUrl ?? new URL('./fonts/Phigros.woff2', window.location.href).href;
    await attempt('设置字体', () => request('setFontUrl', { url: fontUrl }));
    if (options.devMode === true) {
      // 开发者模式：打开核心左上角的调试信息，并把粒子尺寸/扩散交给 dev 面板的倍率
      await attempt('开发者调试信息', () => request('setParameter', { name: 'debug.hud', value: 1 }));
      const sizeMul = options.devParams?.particleSize;
      const spreadMul = options.devParams?.particleSpread;
      if (Number.isFinite(sizeMul) && (sizeMul as number) > 0) {
        await attempt('粒子大小', () => request('setParameter', { name: 'particle.size', value: 190 * (sizeMul as number) }));
      }
      if (Number.isFinite(spreadMul) && (spreadMul as number) > 0) {
        await attempt('粒子扩散', () => request('setParameter', { name: 'particle.radius', value: 5 * (spreadMul as number) }));
      }
    }
    if (options.resourcePack != null) {
      const bytes = options.resourcePack.slice(0);
      await attempt('材质包应用', () => request('setResourcePack', { bytes }));
    } else if (options.resourcePackUrl != null) {
      await attempt('默认材质包应用', async () => {
        const response = await fetch(options.resourcePackUrl as string);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const bytes = await response.arrayBuffer();
        await request('setResourcePack', { bytes });
      });
    }
    if (Number.isFinite(options.chartOffset)) await attempt('设置谱面延时', () => request('setChartOffset', { offset: options.chartOffset }));
    if (Number.isFinite(options.noteScale)) await attempt('设置按键缩放', () => request('setNoteScale', { scale: options.noteScale }));
    if (Number.isFinite(options.backgroundDim)) await attempt('设置背景变暗', () => request('setBackgroundDim', { value: options.backgroundDim }));
    if (Number.isFinite(options.musicVolume)) await attempt('设置音乐音量', () => request('setMusicVolume', { value: options.musicVolume }));
    if (Number.isFinite(options.soundVolume)) await attempt('设置音效音量', () => request('setSoundVolume', { value: options.soundVolume }));
    if (options.noiseConfig != null) {
      const nc = options.noiseConfig;
      await attempt('噪域开关', () => request('setParameter', { name: 'noise.enabled', value: nc.enabled === false ? 0 : 1 }));
      await attempt('噪域拦截', () => request('setParameter', { name: 'noise.mechanic', value: nc.mechanic === false ? 0 : 1 }));
      await attempt('噪域精准边缘', () => request('setParameter', { name: 'noise.precise', value: nc.precise === true ? 1 : 0 }));
      await attempt('噪域关闭畸变', () => request('setParameter', { name: 'noise.noDistortion', value: nc.noDistortion === true ? 1 : 0 }));
      await attempt('噪域低性能模式', () => request('setParameter', { name: 'noise.lowPerf', value: nc.lowPerf === true ? 1 : 0 }));
    }
  };

  // 退出/重开由 UI 层的 #pause-overlay 按钮驱动：quit 走 handle.quit()，restart 走 startPlay()。

  const destroy = (): void => {
    if (disposed) return;
    disposed = true;
    window.clearTimeout(coverReadyTimer);
    cancelCountdown();
    window.removeEventListener('message', onMessage);
    window.removeEventListener('keydown', onKey);
    for (const entry of pending.values()) entry.reject(new Error('播放已销毁'));
    pending.clear();
    URL.revokeObjectURL(blobUrl);
    overlay.remove();
  };

  return {
    destroy,
    pause,
    resume,
    restart() { destroy(); options.onRestart?.(); },
    quit() { void request('end').catch(() => {}); destroy(); options.onQuit?.(); },
    get state() { return currentState; }
  };
}
