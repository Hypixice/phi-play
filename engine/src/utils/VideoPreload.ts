/**
 * 视频预加载：把 <video> 提前拉到"能立刻画出一帧"的状态。
 *
 * 谱面里的视频（Phira extra.json 的 videos[]，以及包内 bg.mp4）以前是等播放到
 * 对应时间点才第一次 load()/play()，浏览器要现加载、现解码，于是可能黑屏或延后显示。
 * 这里的做法是：谱面文件读完后 load -> 等 loadeddata -> play 一帧再 pause（让解码器
 * 真的产出画面）-> seek 回起点 -> 抓一张首帧海报当兜底。开播时 drawImage 立刻有画面。
 *
 * 所有接口都不抛错、都带超时：预加载失败只是退回"播放时现解码"，不会卡住谱面。
 */
export interface VideoSnapshot {
  /** readyState 数字（0-4） */
  readyState: number;
  /** readyState 的可读名字：nothing/metadata/current/future/enough */
  readyStateText: string;
  /** networkState 数字（0-3），0 表示还挂在空 URL 上 */
  networkState: number;
  /** 当前播放位置（秒，三位小数） */
  currentTime: number;
  /** 总时长（秒），未知时为 -1 */
  duration: number;
  /** 当前时间点之后已经缓冲的秒数 */
  bufferedAhead: number;
  videoWidth: number;
  videoHeight: number;
  paused: boolean;
  /** 是否有预加载时抓的首帧兜底海报 */
  poster: boolean;
  /** MediaError 文本，没有错误时是 null */
  error: string | null;
  /** readyState >= HAVE_CURRENT_DATA，也就是 drawImage 能画出画面 */
  ready: boolean;
}
export interface PrepareVideoOptions {
  /** 预热后停在哪个时间点（秒），默认 0 */
  time?: number;
  /** 单个视频的总预算（毫秒），默认 20000 */
  timeoutMs?: number;
  /** 共享的绝对截止时间（performance.now() 基准），用于给一批视频限总时长 */
  deadline?: number;
  /** 是否 play 一帧再 pause 来预热解码器，默认 true */
  warmDecoder?: boolean;
  /** 是否抓首帧当兜底海报，默认 true */
  capturePoster?: boolean;
}
export interface PrepareVideosOptions extends PrepareVideoOptions {
  /** 同时预加载的视频数量，默认 2 */
  concurrency?: number;
}
const MEDIA_READY_EVENTS = ['loadedmetadata', 'loadeddata', 'canplay', 'canplaythrough', 'progress', 'suspend', 'seeked'];
const READY_STATE_TEXT = ['nothing', 'metadata', 'current', 'future', 'enough'];
const videoPosters = new WeakMap<HTMLVideoElement, ImageBitmap>();
const prepareTasks = new WeakMap<HTMLVideoElement, Promise<VideoSnapshot>>();
const waitMs = (ms: number): Promise<void> => new Promise(resolve => {
  setTimeout(resolve, Math.max(0, Math.round(ms)));
});
const round = (value: number, digits = 3): number => Number.isFinite(value) ? Number(value.toFixed(digits)) : -1;
/** 视频的静音/内联/preload 设置；预加载和播放都用这一套，避免自动播放策略拦下 play() */
export function configureVideoElement(el: HTMLVideoElement): void {
  el.muted = true;
  el.playsInline = true;
  el.preload = 'auto';
}
function bufferedAhead(el: HTMLVideoElement): number {
  const ranges = el.buffered;
  const now = el.currentTime;
  for (let i = 0; i < ranges.length; i++) {
    if (ranges.start(i) - 0.05 <= now && now <= ranges.end(i)) return Math.max(0, ranges.end(i) - now);
  }
  return 0;
}
/** 单个视频的预加载/就绪快照，直接丢到 console 里就能看 */
export function describeVideo(el: HTMLVideoElement): VideoSnapshot {
  const error = el.error;
  return {
    readyState: el.readyState,
    readyStateText: READY_STATE_TEXT[el.readyState] ?? 'unknown',
    networkState: el.networkState,
    currentTime: round(el.currentTime),
    duration: Number.isFinite(el.duration) ? round(el.duration) : -1,
    bufferedAhead: round(bufferedAhead(el)),
    videoWidth: el.videoWidth,
    videoHeight: el.videoHeight,
    paused: el.paused,
    poster: videoPosters.has(el),
    error: error == null ? null : `${error.code}: ${error.message}`,
    ready: el.readyState >= 2
  };
}
/**
 * 等条件成立：事件 + 120ms 轮询双保险（事件可能在 attach 之前就派发过）。
 * 返回是否在超时前成立。
 */
function waitForMediaEvent(el: HTMLVideoElement, events: readonly string[], isDone: () => boolean, timeoutMs: number): Promise<boolean> {
  if (isDone()) return Promise.resolve(true);
  if (timeoutMs <= 0) return Promise.resolve(false);
  return new Promise<boolean>(resolve => {
    const names = [...events, 'error'];
    let settled = false;
    let timer = 0;
    let poll = 0;
    const check = (): void => {
      if (isDone()) finish(true);
    };
    function finish(value: boolean): void {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearInterval(poll);
      for (const name of names) el.removeEventListener(name, check);
      resolve(value);
    }
    for (const name of names) el.addEventListener(name, check);
    timer = window.setTimeout(() => finish(false), Math.round(timeoutMs));
    poll = window.setInterval(check, 120);
    check();
  });
}
async function seekVideo(el: HTMLVideoElement, time: number, timeoutMs: number): Promise<void> {
  const limit = Number.isFinite(el.duration) && el.duration > 0 ? el.duration - 0.001 : time;
  const target = Math.max(0, Math.min(time, limit));
  try {
    el.currentTime = target;
  } catch {
    return;
  }
  await waitForMediaEvent(el, ['seeked', 'timeupdate'], () => Math.abs(el.currentTime - target) < 0.05 || el.error != null, timeoutMs);
}
/** play 一帧再 pause：没播过的 video 在部分浏览器里 drawImage 会画黑，先让它真的推一帧 */
async function warmDecoderFrame(el: HTMLVideoElement, time: number, remaining: () => number): Promise<void> {
  configureVideoElement(el);
  if (el.paused && el.readyState >= 2) {
    try {
      await Promise.race([el.play(), waitMs(Math.min(remaining(), 1200))]);
    } catch {
      // 自动播放被拦/被 load() 打断：下面按当前帧处理
    }
  }
  await waitMs(Math.min(remaining(), 80));
  if (!el.paused) el.pause();
  if (Math.abs(el.currentTime - time) > 0.05) await seekVideo(el, time, Math.min(remaining(), 1500));
}
/** 抓当前帧为 ImageBitmap；播放侧在 readyState 不够时拿它顶上，避免黑屏 */
export async function captureVideoPoster(el: HTMLVideoElement): Promise<ImageBitmap | null> {
  if (el.readyState < 2 || el.videoWidth <= 0 || el.videoHeight <= 0) return null;
  try {
    const poster = await createImageBitmap(el);
    const previous = videoPosters.get(el);
    videoPosters.set(el, poster);
    if (previous != null) previous.close();
    return poster;
  } catch {
    return null;
  }
}
/** 预加载时抓的首帧；没有就是 null */
export function getVideoPoster(el: HTMLVideoElement): ImageBitmap | null {
  return videoPosters.get(el) ?? null;
}
export function releaseVideoPoster(el: HTMLVideoElement): void {
  const poster = videoPosters.get(el);
  if (poster == null) return;
  videoPosters.delete(el);
  poster.close();
}
async function runPrepare(el: HTMLVideoElement, options: PrepareVideoOptions): Promise<VideoSnapshot> {
  const { time = 0, timeoutMs = 20000, deadline, warmDecoder = true, capturePoster = true } = options;
  const end = Math.min(deadline ?? Number.POSITIVE_INFINITY, performance.now() + timeoutMs);
  const remaining = (): number => Math.max(0, end - performance.now());
  configureVideoElement(el);
  // 只有完全没有资源时才 load()：已经有 src 的再 load() 会把进度清空
  if (el.networkState === HTMLMediaElement.NETWORK_EMPTY) el.load();
  await waitForMediaEvent(el, MEDIA_READY_EVENTS, () => el.readyState >= 2 || el.error != null, Math.min(remaining(), 8000));
  if (el.readyState < 2) return describeVideo(el);
  if (warmDecoder) await warmDecoderFrame(el, Math.max(0, time), remaining);
  if (capturePoster) await captureVideoPoster(el);
  return describeVideo(el);
}
/**
 * 预加载一个视频。同一个 <video> 只会有一份进行中的任务（并发调用复用）；
 * 中途超时失败的话下次调用会重试。永远 resolve，不抛错。
 */
export function prepareVideo(el: HTMLVideoElement, options: PrepareVideoOptions = {}): Promise<VideoSnapshot> {
  const running = prepareTasks.get(el);
  if (running != null) return running;
  const task = runPrepare(el, options).catch((error: unknown) => {
    console.warn('[chartVideo] prepare.failed', error);
    return describeVideo(el);
  });
  prepareTasks.set(el, task);
  void task.then(snapshot => {
    if (!snapshot.ready) prepareTasks.delete(el);
  }, () => {
    prepareTasks.delete(el);
  });
  return task;
}
/** 批量预加载（默认并发 2），返回每个视频的快照，顺序与入参一致 */
export async function prepareVideos(elements: readonly HTMLVideoElement[], options: PrepareVideosOptions = {}): Promise<VideoSnapshot[]> {
  const list = Array.from(new Set(elements));
  const concurrency = Math.max(1, options.concurrency ?? 2);
  const results: VideoSnapshot[] = [];
  let cursor = 0;
  const worker = async(): Promise<void> => {
    let index = cursor++;
    while (index < list.length) {
      results[index] = await prepareVideo(list[index], options);
      index = cursor++;
    }
  };
  const workers: Promise<void>[] = [];
  for (let i = 0; i < Math.min(concurrency, list.length); i++) workers.push(worker());
  await Promise.all(workers);
  return results;
}
