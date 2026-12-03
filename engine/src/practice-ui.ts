/**
 * Phira 风格练习轨道：把"数字输入"换成可直接拖拽的时间轴。
 * 轨道上有三个时间戳——练习开始、实时预览、练习结束：
 *   · 拖两端的白色手柄：改练习区间（开始 / 结束），画面同时预览到该时刻；
 *   · 拖其它任意位置（含中间的黄色播放头）：只移动"实时预览"时刻，不动练习区间。
 * 三个时间戳都实时显示在面板标题行，拖到哪就预览哪。
 */
export interface PracticeTrackView {
  readonly canvas: HTMLCanvasElement;
  /** 音频总时长（秒） */
  readonly duration: () => number;
  readonly selection: () => { start: number; end: number };
  readonly setSelection: (start: number, end: number) => void;
  /** 谱面音符时间（秒），用于画密集度直方图 */
  readonly notes: () => number[];
  /** 立刻预览该时刻的画面（拖手柄时用；失败不影响拖拽） */
  readonly preview?: (seconds: number) => void;
  /** 当前预览时刻（秒）；返回 null 表示不画播放头 */
  readonly playhead?: () => number | null;
  /** 拖动播放头时更新预览时刻（不改练习区间）；缺省回退到 preview */
  readonly setPlayhead?: (seconds: number) => void;
}

const PAD_X = 10;
const PAD_Y = 8;
const HANDLE_HIT = 14;
const MIN_SPAN = 0.5;
const DPR_MAX = 2;

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export const formatPracticeTime = (seconds: number): string => {
  const safe = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const minutes = Math.floor(safe / 60);
  const rest = safe - minutes * 60;
  return `${minutes}:${rest.toFixed(2).padStart(5, '0')}`;
};

export interface PracticeTrackHandle {
  redraw: () => void;
  destroy: () => void;
}

export const createPracticeTrack = (view: PracticeTrackView): PracticeTrackHandle => {
  const canvas = view.canvas;
  const context = canvas.getContext('2d');
  let drag: { kind: 'start' | 'end' | 'playhead' } | null = null;

  const metrics = (): { width: number; height: number } => ({
    width: Math.max(120, canvas.clientWidth || canvas.width || 120),
    height: Math.max(48, canvas.clientHeight || canvas.height || 72)
  });

  const innerWidth = (width: number): number => Math.max(1, width - PAD_X * 2);
  const xOf = (seconds: number, width: number): number => {
    const duration = view.duration();
    if (!Number.isFinite(duration) || duration <= 0) return PAD_X;
    return PAD_X + innerWidth(width) * clamp(seconds / duration, 0, 1);
  };
  const timeOf = (x: number, width: number): number => {
    const duration = view.duration();
    if (!Number.isFinite(duration) || duration <= 0) return 0;
    return clamp(((x - PAD_X) / innerWidth(width)) * duration, 0, duration);
  };

  const roundedRect = (x: number, y: number, w: number, h: number, r: number): void => {
    if (context == null) return;
    const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    context.beginPath();
    context.moveTo(x + radius, y);
    context.lineTo(x + w - radius, y);
    context.quadraticCurveTo(x + w, y, x + w, y + radius);
    context.lineTo(x + w, y + h - radius);
    context.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    context.lineTo(x + radius, y + h);
    context.quadraticCurveTo(x, y + h, x, y + h - radius);
    context.lineTo(x, y + radius);
    context.quadraticCurveTo(x, y, x + radius, y);
    context.closePath();
  };

  const drawDensity = (width: number, height: number): void => {
    if (context == null) return;
    const duration = view.duration();
    if (!Number.isFinite(duration) || duration <= 0) return;
    const notes = view.notes();
    if (notes.length === 0) return;
    const bins = Math.max(48, Math.floor(innerWidth(width) / 3));
    const counts = new Float32Array(bins);
    for (const noteSeconds of notes) {
      const seconds = Number(noteSeconds);
      if (!Number.isFinite(seconds) || seconds < 0 || seconds > duration) continue;
      const index = Math.min(bins - 1, Math.floor((seconds / duration) * bins));
      counts[index] += 1;
    }
    let peak = 0;
    for (let i = 0; i < bins; i++) peak = Math.max(peak, counts[i]);
    if (peak <= 0) return;
    const barWidth = innerWidth(width) / bins;
    const maxHeight = (height - PAD_Y * 2) * 0.62;
    context.fillStyle = 'rgba(255, 255, 255, 0.28)';
    for (let i = 0; i < bins; i++) {
      if (counts[i] <= 0) continue;
      const barHeight = Math.max(1, maxHeight * Math.sqrt(counts[i] / peak));
      context.fillRect(PAD_X + i * barWidth, height - PAD_Y - barHeight, Math.max(1, barWidth - 0.5), barHeight);
    }
  };

  /** 区间手柄（白条） */
  const drawHandle = (x: number, height: number): void => {
    if (context == null) return;
    const width = 7;
    context.fillStyle = '#ffffff';
    roundedRect(x - width / 2, PAD_Y, width, height - PAD_Y * 2, 3);
    context.fill();
    context.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(x, PAD_Y + 5);
    context.lineTo(x, height - PAD_Y - 5);
    context.stroke();
  };

  /** 预览播放头（黄色，可单独拖动） */
  const drawPlayhead = (x: number, height: number): void => {
    if (context == null) return;
    context.fillStyle = 'rgba(255, 214, 102, 0.95)';
    context.fillRect(x - 1, PAD_Y, 2, height - PAD_Y * 2);
    const knob = 5;
    context.beginPath();
    context.moveTo(x, PAD_Y + knob + 3);
    context.lineTo(x - knob, PAD_Y + 3);
    context.lineTo(x + knob, PAD_Y + 3);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(x, height - PAD_Y - knob - 3);
    context.lineTo(x - knob, height - PAD_Y - 3);
    context.lineTo(x + knob, height - PAD_Y - 3);
    context.closePath();
    context.fill();
  };

  const playheadSeconds = (): number | null => {
    const seconds = view.playhead?.() ?? null;
    return seconds != null && Number.isFinite(seconds) ? seconds : null;
  };

  const redraw = (): void => {
    if (context == null) return;
    const { width, height } = metrics();
    const dpr = Math.min(DPR_MAX, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);
    context.fillStyle = 'rgba(255, 255, 255, 0.06)';
    roundedRect(0, 0, width, height, 8);
    context.fill();
    drawDensity(width, height);
    const { start, end } = view.selection();
    const startX = xOf(start, width);
    const endX = xOf(end, width);
    context.fillStyle = 'rgba(88, 166, 255, 0.24)';
    context.fillRect(startX, PAD_Y, Math.max(1, endX - startX), height - PAD_Y * 2);
    context.fillStyle = 'rgba(88, 166, 255, 0.9)';
    context.fillRect(startX, PAD_Y, Math.max(1, endX - startX), 2);
    context.fillRect(startX, height - PAD_Y - 2, Math.max(1, endX - startX), 2);
    // 播放头先画、手柄后画：两者重合时以手柄为准（拖拽热区也是手柄优先）
    const head = playheadSeconds();
    if (head != null) drawPlayhead(xOf(head, width), height);
    drawHandle(startX, height);
    drawHandle(endX, height);
    if (endX - startX > 76) {
      context.fillStyle = 'rgba(255, 255, 255, 0.85)';
      context.font = '11px Custom, Consolas, Menlo, monospace';
      context.textAlign = 'center';
      context.textBaseline = 'top';
      context.fillText(`${(end - start).toFixed(1)}s`, (startX + endX) / 2, PAD_Y + 4);
    }
  };

  const notifyPreview = (seconds: number): void => {
    try { view.preview?.(seconds); } catch { /* 预览失败不影响拖拽本身 */ }
  };
  const movePlayhead = (seconds: number): void => {
    try {
      if (view.setPlayhead != null) view.setPlayhead(seconds);
      else view.preview?.(seconds);
    } catch { /* 预览失败不影响拖拽本身 */ }
  };
  const applyDrag = (clientX: number): void => {
    if (drag == null) return;
    const { width } = metrics();
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const duration = view.duration();
    if (!Number.isFinite(duration) || duration <= 0) return;
    const { start, end } = view.selection();
    if (drag.kind === 'start') {
      const next = clamp(Math.min(timeOf(x, width), end - MIN_SPAN), 0, duration);
      view.setSelection(next, end);
      notifyPreview(next);
      return;
    }
    if (drag.kind === 'end') {
      const next = clamp(Math.max(timeOf(x, width), start + MIN_SPAN), 0, duration);
      view.setSelection(start, next);
      notifyPreview(next);
      return;
    }
    // 其余位置一律当作拖「实时预览」时间戳：点哪预览哪，不会误改练习区间
    movePlayhead(clamp(timeOf(x, width), 0, duration));
  };

  const onPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0) return;
    const { width } = metrics();
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const { start, end } = view.selection();
    const startX = xOf(start, width);
    const endX = xOf(end, width);
    // 手柄优先（它们和播放头可能重合），其余区域都给「实时预览」时间戳
    if (Math.abs(x - startX) <= HANDLE_HIT) drag = { kind: 'start' };
    else if (Math.abs(x - endX) <= HANDLE_HIT) drag = { kind: 'end' };
    else drag = { kind: 'playhead' };
    try { canvas.setPointerCapture(event.pointerId); } catch { /* 合成事件没有真实指针，忽略 */ }
    event.preventDefault();
    applyDrag(event.clientX);
  };
  const onPointerMove = (event: PointerEvent): void => {
    if (drag == null) return;
    event.preventDefault();
    applyDrag(event.clientX);
  };
  const onPointerUp = (event: PointerEvent): void => {
    if (drag == null) return;
    drag = null;
    try {
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    } catch { /* 同上 */ }
  };
  const onResize = (): void => { redraw(); };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('resize', onResize);
  redraw();

  return {
    redraw,
    destroy(): void {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('resize', onResize);
    }
  };
};
