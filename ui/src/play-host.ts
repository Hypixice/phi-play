/**
 * 播放宿主：UI 框架与核心引擎之间的唯一接口。
 *
 * 分离约定：
 *   - UI 只知道自己有哪些谱面、要打哪个难度；
 *   - 核心引擎是独立网页（engine/ 的构建产物），通过 iframe 挂载；
 *   - 双方只用一条 RPC 协议通信（namespace: twphigros），
 *     请求 { type:'request', id, op, payload }，响应 { type:'response', id, ok, result|error }，
 *     引擎主动推 { type:'event', event, ...payload }（state / progress / ended / error / ready / paused）。
 *   - UI 不 import 任何引擎代码，引擎也不认识 UI 的任何 DOM。
 *
 * 生命周期：mount 时 iframe 先隐藏（保持设计稿的谱面加载页可见），
 * 等核心进入 playing 才把 iframe 淡入；暂停由 UI 自己的面板接管（核心画面加模糊）。
 */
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
  finished: boolean;
}

export interface PlayHandle {
  destroy(): void;
  /** 暂停 / 继续：由 UI 的暂停面板调用 */
  pause(): void;
  resume(): void;
  /** 重开：销毁后由调用方重新 mount */
  restart(): void;
  /** 主动退出（回到选曲页） */
  quit(): void;
  readonly state: string;
}

interface PlayOptions {
  chart: StoredChart;
  diff: string;
  engineBase?: string;
  autoplay?: boolean;
  /** 默认材质包（相对 engine base 或绝对 URL），内核会用 setResourcePack 应用 */
  resourcePackUrl?: string;
  /** 谱面延时（毫秒），写入内核 inputOffset */
  chartOffset?: number;
  /** 按键缩放（内核 selectNoteScale 的取值范围，默认 1） */
  noteScale?: number;
  /** 背景变暗 0~1 */
  backgroundDim?: number;
  musicVolume?: number;
  soundVolume?: number;
  /** 核心舞台已出画面（可撤下加载页） */
  onPlayable?: () => void;
  onProgress?: (progress: number) => void;
  onResult?: (result: PlayResult) => void;
  onError?: (error: string) => void;
  /** 重开一局（销毁当前实例后由调用方重新 mount） */
  onRestart?: () => void;
  /** 退出演奏（回到选曲页） */
  onQuit?: () => void;
}

const NS = 'twphigros';
let requestSeq = 0;

/**
 * 核心引擎地址：
 *   - 开发时（`npm run dev:ui`）UI 跑在 5181，核心被 bundle 到 `ui/public/engine/`，用 `./engine/`；
 *   - 线上 UI 在 `/play/`，核心在同域根路径，用 `../`。
 */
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
  return {
    score: num('score'),
    acc: num('accuracy'),
    combo: num('combo'),
    maxCombo: num('maxCombo'),
    perfect: num('perfect'),
    good: num('good'),
    bad: num('bad'),
    miss: num('miss'),
    finished: true
  };
}

export function mountPlayer(options: PlayOptions): PlayHandle {
  const base = options.engineBase ?? inferEngineBase();
  const blobUrl = URL.createObjectURL(options.chart.file);
  const origin = window.location.origin;

  const overlay = document.createElement('div');
  overlay.className = 'phiplay-player-overlay is-loading';

  const frame = document.createElement('iframe');
  frame.className = 'phiplay-player-frame';
  frame.setAttribute('allow', 'autoplay; fullscreen; gamepad');

  // 暂停面板（UI 层自己画，核心只负责暂停与模糊）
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

  const hint = document.createElement('div');
  hint.className = 'phiplay-loading-hint';
  hint.textContent = '正在加载谱面…';

  // 播放层自己的暂停键与快捷键（核心内部的按钮会被我们的 HUD 挡住）
  const hudPause = document.createElement('button');
  hudPause.type = 'button';
  hudPause.className = 'phiplay-hud-pause';
  hudPause.setAttribute('aria-label', '暂停');
  hudPause.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><line x1="8" y1="5" x2="8" y2="19"/><line x1="16" y1="5" x2="16" y2="19"/></svg>';

  overlay.append(frame, hint, hudPause, pausePanel);
  document.body.append(overlay);

  hudPause.addEventListener('click', () => { pause(); });
  const onKey = (event: KeyboardEvent): void => {
    if (event.code !== 'Escape') return;
    event.preventDefault();
    if (overlay.classList.contains('is-paused')) resume(); else pause();
  };
  window.addEventListener('keydown', onKey);

  let disposed = false;
  let currentState = 'uncreated';
  let slowTimer = 0;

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
    window.clearTimeout(slowTimer);
    options.onPlayable?.();
  };

  const setPaused = (paused: boolean): void => {
    overlay.classList.toggle('is-paused', paused);
  };

  const pause = (): void => { setPaused(true); void request('pause').catch(() => {}); };
  const resume = (): void => { setPaused(false); void request('resume').catch(() => {}); };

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
        else if (state === 'paused') revealFrame(), setPaused(true);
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
    // 先探测一次：引擎只在收到 probe 时回 ready，避免错过首帧事件
    frame.contentWindow?.postMessage({ namespace: NS, type: 'probe' }, origin);
  });
  const devEnv = (import.meta as unknown as { env?: { DEV?: boolean } }).env;
  const bust = devEnv?.DEV ? `&_=${Date.now()}` : '';
  frame.src = `${base}index.html?embedded=1&parentOrigin=${encodeURIComponent(origin)}${bust}`;

  slowTimer = window.setTimeout(() => {
    if (overlay.classList.contains('is-ready')) return;
    hint.textContent = '仍在加载，请稍候…';
  }, 9000);

  void ready
    .then(() => request('createArchive', { url: blobUrl, name: options.chart.fileName }))
    .then(() => applySettings())
    .then(() => request('play'))
    .catch((error: Error) => options.onError?.(error.message));

  /** 材质包、模式、延时与音量：任何一项失败都不该挡住开局 */
  const applySettings = async (): Promise<void> => {
    const attempt = async (label: string, run: () => Promise<unknown>): Promise<void> => {
      try {
        await run();
      } catch (error) {
        console.warn(`[phiplay] ${label}失败，继续开局：`, error);
      }
    };
    // 显式声明自动/手动，避免继承核心上一次的玩法状态（用户反馈过「没开 autoplay 却自动打」）
    await attempt('设置玩法模式', () => request('setPlayMode', { manual: options.autoplay !== true }));
    if (options.resourcePackUrl != null) {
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
      void request('end').catch(() => {});
      destroy();
      options.onQuit?.();
    } else if (action === 'restart') {
      destroy();
      options.onRestart?.();
    }
  });

  const finish = (): void => {
    destroy();
  };

  const destroy = (): void => {
    if (disposed) return;
    disposed = true;
    window.clearTimeout(slowTimer);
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
