/**
 * 延迟校准（对齐官方设置页的交互）：
 *   - 常驻在设置页右侧：蓝键从上方持续掉落，落到判定线上时按下；
 *   - 停留在设置页期间循环播放 `./audio/calibration.ogg` 作为节拍参照；
 *   - 统计每次按下的时间误差（早按为负、晚按为正），取平均写回「谱面延时」。
 *
 * 只操作 UI 侧状态，不与核心引擎通信；核心的 inputOffset 由 play-host 在开局时下发。
 */
import { assetUrl, audioUrl } from './assets';

export interface CalibrationWidget {
  mount(): void;
  start(): void;
  stop(): void;
  isRunning(): boolean;
}

const FALL_MS = 900;      // 一个键从顶部落到判定线的时间
const INTERVAL_MS = 400;  // 出键间隔
const MAX_SAMPLES = 40;

interface Options {
  /** 当前生效的偏移（毫秒） */
  getOffset(): number;
  /** 应用偏移 */
  onApply(offset: number): void;
}

export function createCalibration(options: Options): CalibrationWidget {
  const overlay = document.createElement('div');
  overlay.className = 'phi-calibration phi-calibration--inline';
  overlay.innerHTML = `
    <div class="phi-calibration__panel">
      <div class="phi-calibration__head">
        <span class="phi-calibration__title">延迟校准</span>
      </div>
      <canvas class="phi-calibration__canvas" width="360" height="520"></canvas>
      <div class="phi-calibration__hint">*请调节至第三拍的声音与按键音恰好重合的状态</div>
      <div class="phi-calibration__stats">
        <span>样本 <b data-role="count">0</b></span>
        <span>偏差 <b data-role="mean">0</b> ms</span>
      </div>
      <div class="phi-calibration__actions">
        <button type="button" class="phi-btn" data-role="reset">清空</button>
        <button type="button" class="phi-btn phi-btn--primary" data-role="apply">应用</button>
      </div>
    </div>
  `;

  const canvas = overlay.querySelector<HTMLCanvasElement>('.phi-calibration__canvas')!;
  const ctx = canvas.getContext('2d')!;
  const countEl = overlay.querySelector<HTMLElement>('[data-role="count"]')!;
  const meanEl = overlay.querySelector<HTMLElement>('[data-role="mean"]')!;

  const samples: number[] = [];
  let running = false;
  let raf = 0;
  let start = performance.now();
  let audio: HTMLAudioElement | null = null;

  const clock = (): number => performance.now() - start;
  const hitTimeOf = (index: number): number => index * INTERVAL_MS + FALL_MS;

  const updateStats = (): void => {
    countEl.textContent = String(samples.length);
    if (samples.length === 0) {
      meanEl.textContent = '0';
      return;
    }
    const mean = samples.reduce((sum, item) => sum + item, 0) / samples.length;
    meanEl.textContent = `${mean > 0 ? '+' : ''}${mean.toFixed(1)}`;
  };

  const draw = (): void => {
    if (!running) return;
    const now = clock();
    const width = canvas.width;
    const height = canvas.height;
    const lineY = height - 96;

    ctx.clearRect(0, 0, width, height);

    // 判定线
    ctx.strokeStyle = 'rgba(255, 224, 130, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, lineY);
    ctx.lineTo(width, lineY);
    ctx.stroke();

    // 落键轨道
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.fillRect(width / 2 - 90, 0, 180, lineY);

    const beat = Math.floor(now / INTERVAL_MS);
    for (let i = Math.max(0, beat - 1); i <= beat + 3; i++) {
      const spawn = i * INTERVAL_MS;
      const t = (now - spawn) / FALL_MS;
      if (t < 0 || t > 1.2) continue;
      const y = t * lineY;
      const w = 150;
      const h = 22;
      ctx.globalAlpha = t > 1 ? Math.max(0, 1 - (t - 1) / 0.2) : 1;
      const gradient = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2);
      gradient.addColorStop(0, '#cfeaff');
      gradient.addColorStop(1, '#4aa8ff');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.roundRect((width - w) / 2, y - h / 2, w, h, h / 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    raf = requestAnimationFrame(draw);
  };

  const tap = (): void => {
    if (!running) return;
    const now = clock();
    const nearest = Math.round((now - FALL_MS) / INTERVAL_MS);
    let best: { distance: number; delta: number } | null = null;
    for (let i = Math.max(0, nearest - 1); i <= nearest + 1; i++) {
      const distance = now - hitTimeOf(i);
      if (best == null || Math.abs(distance) < Math.abs(best.distance)) best = { distance, delta: distance };
    }
    if (best == null || Math.abs(best.distance) > INTERVAL_MS * 0.9) return;
    samples.push(best.delta);
    if (samples.length > MAX_SAMPLES) samples.shift();
    updateStats();
  };

  canvas.addEventListener('pointerdown', event => {
    event.preventDefault();
    tap();
  });

  overlay.querySelector('[data-role="reset"]')!.addEventListener('click', () => {
    samples.length = 0;
    updateStats();
  });
  overlay.querySelector('[data-role="apply"]')!.addEventListener('click', () => {
    const fallback = Math.round(options.getOffset());
    const mean = samples.length > 0 ? samples.reduce((sum, item) => sum + item, 0) / samples.length : fallback;
    const offset = Math.round(Math.max(-300, Math.min(300, mean)));
    options.onApply(offset);
    samples.length = 0;
    updateStats();
  });

  return {
    mount(): void {
      const host = document.getElementById('view-settings');
      if (host == null) return;
      if (overlay.parentElement !== host) host.append(overlay);
    },
    start(): void {
      if (running) return;
      running = true;
      start = performance.now();
      updateStats();
      void (async () => {
        try {
          const src = await assetUrl(audioUrl('calibration'));
          if (!running) return;
          audio = new Audio(src);
          audio.loop = true;
          audio.volume = 0.5;
          void audio.play().catch(() => { /* 手势前静默 */ });
        } catch { /* 忽略 */ }
      })();
      raf = requestAnimationFrame(draw);
    },
    stop(): void {
      if (!running) return;
      running = false;
      cancelAnimationFrame(raf);
      if (audio != null) {
        audio.pause();
        audio.currentTime = 0;
        audio = null;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    },
    isRunning(): boolean {
      return running;
    }
  };
}
