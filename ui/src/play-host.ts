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
  const minLoadingMs = options.minLoadingMs ?? 1950;

  const overlay = document.createElement('div');
  overlay.className = 'phiplay-player-overlay is-loading';

  if (options.cover != null && options.cover !== '') {
    const cover = document.createElement('div');
    cover.className = 'phiplay-player-cover';
    cover.style.backgroundImage = `url("${options.cover}")`;
    overlay.append(cover);
  }

  const frame = document.createElement('iframe');
  frame.className = 'phiplay-player-frame';
  frame.setAttribute('allow', 'autoplay; fullscreen; gamepad');

  const pausePanel = document.createElement('div');
  pausePanel.className = 'phiplay-pause';
  pausePanel.innerHTML = [
    '<div class="phiplay-pause__band">',
    '<button class="phiplay-pause__btn" data-action="quit" aria-label="退出">',
    '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square"><polyline points="30,10 14,24 30,38"/></svg>',
    '</button>',
    '<button class="phiplay-pause__btn" data-action="restart" aria-label="重开">',
    '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M36,24 A12,12 0 1,1 24,12"/><polyline points="20,7 26,12 20,17"/></svg>',
    '</button>',
    '<button class="phiplay-pause__btn" data-action="resume" aria-label="继续">',
    '<svg viewBox="0 0 48 48" fill="currentColor" stroke="none"><polygon points="15,10 38,24 15,38"/></svg>',
    '</button>',
    '</div>'
  ].join('');

  overlay.append(frame, pausePanel);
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

  const revealFrame = (): void => {
    if (overlay.classList.contains('is-ready')) return;
    overlay.classList.remove('is-loading');
    overlay.classList.add('is-ready');
    options.onPlayable?.();
  };

  const setPaused = (paused: boolean): void => {
    const wasPaused = overlay.classList.contains('is-paused');
    overlay.classList.toggle('is-paused', paused);
    if (paused && !wasPaused) {
      sfx.play('ui-pause', 0.48);
    }
  };

  const pause = (): void => { setPaused(true); void request('pause').catch(() => {}); };
  const resume = (): void => {
    sfx.play('ui-click', 0.4);
    setPaused(false);
    void request('resume').catch(() => {});
  };

  const onKey = (event: KeyboardEvent): void => {
    if (event.code !== 'Escape') return;
    if (!overlay.classList.contains('is-ready')) return;
    event.preventDefault();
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
    .then(() => {
      if (disposed) return;
      if (options.practice === true) {
        revealFrame();
        return request('practiceOpen');
      }
      return request('play');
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
    if (options.resourcePack != null) {
      const bytes = options.resourcePack;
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
  };

  pausePanel.addEventListener('click', event => {
    const button = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-action]');
    if (button == null) return;
    const action = button.dataset.action;
    if (action === 'resume') {
      resume();
    } else if (action === 'quit') {
      sfx.play('ui-pause-back', 0.45);
      void request('end').catch(() => {});
      destroy();
      options.onQuit?.();
    } else if (action === 'restart') {
      sfx.play('ui-pause-back', 0.45);
      destroy();
      options.onRestart?.();
    }
  });

  const destroy = (): void => {
    if (disposed) return;
    disposed = true;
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
