/**
 * 播放宿主：UI 框架与核心引擎之间的唯一接口。
 *
 * 分离约定：
 *   - UI 只知道自己有哪些谱面、要打哪个难度；
 *   - 核心引擎是独立网页（engine/ 的构建产物），通过 iframe 挂载；
 *   - 双方只用一条 RPC 协议通信（namespace: twphigros），
 *     请求 { type:'request', id, op, payload }，响应 { type:'response', id, ok, result|error }，
 *     引擎主动推 { type:'event', event, ...payload }（state / progress / ended / error / ready）。
 *   - UI 不 import 任何引擎代码，引擎也不认识 UI 的任何 DOM。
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
  onReady?: () => void;
  onProgress?: (progress: number) => void;
  onResult?: (result: PlayResult) => void;
  onError?: (error: string) => void;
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
  if (/\/play(\/|$)/.test(path)) return '../';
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
  overlay.className = 'phiplay-player-overlay';
  const frame = document.createElement('iframe');
  frame.className = 'phiplay-player-frame';
  frame.setAttribute('allow', 'autoplay; fullscreen; gamepad');
  overlay.append(frame);
  document.body.append(overlay);

  const pending = new Map<string, { resolve: (value: unknown) => void; reject: (reason: Error) => void }>();
  let readyResolve: (() => void) | null = null;
  let readySent = false;
  const ready = new Promise<void>(resolve => { readyResolve = resolve; });

  const request = (op: string, payload: Record<string, unknown> = {}): Promise<unknown> => {
    const id = `r${++requestSeq}`;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      frame.contentWindow?.postMessage({ namespace: NS, type: 'request', id, op, payload }, origin);
    });
  };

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
      case 'progress': {
        const progress = Number(data.progress);
        if (Number.isFinite(progress)) options.onProgress?.(progress);
        break;
      }
      case 'ended':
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

  void ready
    .then(() => request('createArchive', { url: blobUrl, name: options.chart.fileName }))
    .then(() => applySettings())
    .then(() => (options.autoplay ? request('setPlayMode', { manual: false }) : undefined))
    .then(() => request('play'))
    .then(() => options.onReady?.())
    .catch((error: Error) => options.onError?.(error.message));

  /** 材质包、延时与音量：任何一项失败都不该挡住开局 */
  const applySettings = async (): Promise<void> => {
    const attempt = async (label: string, run: () => Promise<unknown>): Promise<void> => {
      try {
        await run();
      } catch (error) {
        console.warn(`[phiplay] ${label}失败，继续开局：`, error);
      }
    };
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

  const destroy = (): void => {
    window.removeEventListener('message', onMessage);
    for (const entry of pending.values()) entry.reject(new Error('播放已销毁'));
    pending.clear();
    URL.revokeObjectURL(blobUrl);
    overlay.remove();
  };

  return { destroy };
}
