/**
 * 延迟校准（对齐官方设置页的交互）：
 *   - 蓝键从上方持续掉落，落到判定线上时按下去；
 *   - 循环播放 `./audio/calibration.ogg` 作为节拍参照；
 *   - 统计每次按下的时间误差（早按为负、晚按为正），取平均写回「谱面延时」。
 *
 * 只操作 UI 侧状态，不与核心引擎通信；核心的 inputOffset 由 play-host 在开局时下发。
 */
export interface CalibrationHandle {
  close(): void;
}

interface Sample {
  delta: number;
}

const FALL_MS = 900;      // 一个键从顶部落到判定线的时间
const INTERVAL_MS = 400;  // 出键间隔
const MAX_SAMPLES = 24;

interface Options {
  /** 初始偏移（毫秒），打开面板时显示 */
  initialOffset: number;
  onApply(offset: number): void;
}

export function openCalibration(options: Options): CalibrationHandle {
  const overlay = document.createElement('div');
  overlay.className = 'phi-calibration';
  overlay.innerHTML = `
    <div class="phi-calibration__panel">
      <div class="phi-calibration__head">
        <span class="phi-calibration__title">延迟校准</span>
        <button type="button" class="phi-calibration__close" data-role="close">✕</button>
      </div>
      <canvas class="phi-calibration__canvas" width="720" height="420"></canvas>
      <div class="phi-calibration__hint">蓝键落到判定线时按下（空格 / 点击画面），建议累计 12 次以上</div>
      <div class="phi-calibration__stats">
        <span>样本 <b data-role="count">0</b></span>
        <span>平均偏差 <b data-role="mean">0</b> ms</span>
        <span>当前设置 <b data-role="offset">${Math.round(options.initialOffset)}</b> ms</span>
      </div>
      <div class="phi-calibration__actions">
        <button type="button" class="phi-btn" data-role="reset">清空样本</button>
        <button type="button" class="phi-btn phi-btn--primary" data-role="apply">应用并保存</button>
      </div>
    </div>
  `;
  document.body.append(overlay);

  const canvas = overlay.querySelector<HTMLCanvasElement>('.phi-calibration__canvas')!;
  const ctx = canvas.getContext('2d')!;
  const countEl = overlay.querySelector<HTMLElement>('[data-role="count"]')!;
  const meanEl = overlay.querySelector<HTMLElement>('[data-role="mean"]')!;
  const offsetEl = overlay.querySelector<HTMLElement>('[data-role="offset"]')!;

  const samples: Sample[] = [];
  let offset = Math.round(options.initialOffset);
  let running = true;
  let nextSpawn = 0;

  const audio = new Audio('./audio/calibration.ogg');
  audio.loop = true;
  audio.volume = 0.55;
  void audio.play().catch(() => { /* 手势前静默 */ });

  /** 第 n 拍落到判定线的时刻（以动画时钟为准） */
  const hitTimeOf = (index: number): number => index * INTERVAL_MS + FALL_MS;

  let start = performance.now();
  const clock = (): number => performance.now() - start;

  const draw = (): void => {
    if (!running) return;
    const now = clock();
    const width = canvas.width;
    const height = canvas.height;
    const lineY = height - 64;

    ctx.fillStyle = '#05060b';
    ctx.fillRect(0, 0, width, height);

    // 判定线
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, lineY);
    ctx.lineTo(width, lineY);
    ctx.stroke();

    // 节拍刻度
    const beat = Math.floor(now / INTERVAL_MS);
    const phase = (now % INTERVAL_MS) / INTERVAL_MS;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = `rgba(120,190,255,${0.06 + phase * 0.05})`;
    ctx.fillRect(0, 0, width, lineY);

    // 蓝键
    for (let i = Math.max(0, beat - 1); i <= beat + 4; i++) {
      const spawn = i * INTERVAL_MS;
      const hit = hitTimeOf(i);
      const t = (now - spawn) / FALL_MS;
      if (t < 0 || t > 1.25) continue;
      const y = t * lineY;
      const w = 220;
      const h = 26;
      ctx.globalAlpha = t > 1 ? 1 - (t - 1) / 0.25 : 1;
      const gradient = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2);
      gradient.addColorStop(0, '#bfe6ff');
      gradient.addColorStop(1, '#4aa8ff');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.roundRect((width - w) / 2, y - h / 2, w, h, h / 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (now > hit && now - hit < 120) {
        ctx.strokeStyle = 'rgba(170,225,255,0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo((width - w) / 2 - 16, lineY);
        ctx.lineTo((width + w) / 2 + 16, lineY);
        ctx.stroke();
      }
    }

    updateStats();
    requestAnimationFrame(draw);
  };

  const updateStats = (): void => {
    countEl.textContent = String(samples.length);
    if (samples.length === 0) {
      meanEl.textContent = '0';
      return;
    }
    const mean = samples.reduce((sum, item) => sum + item.delta, 0) / samples.length;
    meanEl.textContent = `${mean > 0 ? '+' : ''}${mean.toFixed(1)}`;
  };

  const tap = (): void => {
    const now = clock();
    const nearest = Math.round((now - FALL_MS) / INTERVAL_MS);
    let best: { index: number; distance: number } | null = null;
    for (let i = nearest - 1; i <= nearest + 1; i++) {
      if (i < 0) continue;
      const distance = Math.abs(now - hitTimeOf(i));
      if (best == null || distance < best.distance) best = { index: i, distance };
    }
    if (best == null || best.distance > INTERVAL_MS * 0.9) return;
    samples.push({ delta: now - hitTimeOf(best.index) });
    if (samples.length > MAX_SAMPLES) samples.shift();
    updateStats();
  };

  const onOverlayPointer = (event: PointerEvent): void => {
    if ((event.target as HTMLElement).closest('button') != null) return;
    tap();
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.code === 'Space') {
      event.preventDefault();
      tap();
    }
    if (event.code === 'Escape') close();
  };

  overlay.addEventListener('pointerdown', onOverlayPointer);
  window.addEventListener('keydown', onKey);

  overlay.querySelector('[data-role="close"]')!.addEventListener('click', () => close());
  overlay.querySelector('[data-role="reset"]')!.addEventListener('click', () => {
    samples.length = 0;
    updateStats();
  });
  overlay.querySelector('[data-role="apply"]')!.addEventListener('click', () => {
    if (samples.length > 0) {
      const mean = samples.reduce((sum, item) => sum + item.delta, 0) / samples.length;
      offset = Math.round(Math.max(-300, Math.min(300, mean)));
    }
    offsetEl.textContent = String(offset);
    options.onApply(offset);
    close();
  });

  function close(): void {
    if (!running) return;
    running = false;
    overlay.removeEventListener('pointerdown', onOverlayPointer);
    window.removeEventListener('keydown', onKey);
    audio.pause();
    audio.src = '';
    overlay.remove();
  }

  start = performance.now();
  nextSpawn = 0;
  void nextSpawn;
  requestAnimationFrame(draw);

  return { close };
}
