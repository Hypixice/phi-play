/**
 * 设置页「游玩」右侧原版延迟校准区（对齐 Phigros 原版）：
 *  - 无采样/应用按钮：播放合拍校准音乐 `calibration.ogg`（2.000s / 120BPM 四拍循环），
 *    第三拍位于 1.000s，玩家直接调节左侧「谱面延时」滑块使第三拍节拍声与打击音重合；
 *  - 音符贴图（click.png）、打击特效帧（hit_fx.png）、方形飞散粒子、打击音效（click.ogg）
 *    全部取自当前生效材质包（含自定义材质包），音符与粒子大小实时跟随「按键缩放」设置。
 */
import { assetUrl, audioUrl } from './assets';
import { getUiAudioContext } from './audio';
import { getPackCalibrationAssets, type PackCalibrationAssets } from './pack';

const LOOP_SEC = 2.0;        // calibration.ogg 为 120BPM 四拍（2.000s）
const BEAT3_SEC = 1.0;       // 第三拍精确在 1.000s
const FALL_SEC = 1.0;        // 音符下落耗时 1.0s（与第一拍同起、第三拍落线）
const HIT_FX_MS = 500;       // 打击特效持续时间 500ms（与核心引擎一致）
const HIT_FX_SIZE = 1.4;     // 主特效相对按键宽度倍数（与核心引擎 HIT_FX_SIZE 一致）
const NOTE_WIDTH_RATIO_BASE = 0.13175016; // Phigros 1.0x 基准按键宽占比
const TAN14 = 0.249328;

/** 与核心引擎同源的粒子阻尼位移积分曲线 */
const HIT_PARTICLE_CURVE = (() => {
  const N = 65;
  const step = 1 / (N - 1);
  const v = (t: number): number => 2 * Math.exp(-2.56 * (t - 0.4 * t ** 5 + t ** 9 / 9));
  const curve = new Float32Array(N);
  let acc = 0;
  for (let i = 1; i < N; i++) {
    const t0 = (i - 1) * step;
    const t1 = i * step;
    acc += ((v(t0) + 4 * v((t0 + t1) / 2) + v(t1)) / 6) * step;
    curve[i] = acc;
  }
  return curve;
})();

function hitParticleTravel(tick: number): number {
  const last = HIT_PARTICLE_CURVE.length - 1;
  const x = Math.min(last, Math.max(0, tick) * last);
  const i = Math.floor(x);
  return HIT_PARTICLE_CURVE[i] + (HIT_PARTICLE_CURVE[Math.min(last, i + 1)] - HIT_PARTICLE_CURVE[i]) * (x - i);
}

interface HitBurst {
  bornMs: number;
  particles: Array<{ angle: number; speedMul: number }>;
}

export interface HitTestHost {
  /** 当前谱面延时（ms，-300 ~ +300） */
  getOffset: () => number;
  /** 当前按键缩放倍率（0.8 ~ 1.4，默认 1.0） */
  getNoteSize: () => number;
  /** 是否开启打击音效 */
  getHitSoundEnabled: () => boolean;
  /** 当前音乐音量比例（0 ~ 1） */
  getMusicVolume: () => number;
}

export class SettingsHitTest {
  private area: HTMLElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx2d: CanvasRenderingContext2D | null = null;

  private running = false;
  private raf = 0;
  private token = 0;

  private packAssets: PackCalibrationAssets | null = null;
  private calibBuffer: AudioBuffer | null = null;
  private clickBuffer: AudioBuffer | null = null;
  private fallbackClickAudio: HTMLAudioElement | null = null;

  private loopSource: AudioBufferSourceNode | null = null;
  private loopGain: GainNode | null = null;
  private loopOriginSec = 0;
  private fallbackOriginMs = 0;
  private firedCycle = -999999;
  private bursts: HitBurst[] = [];

  constructor(private host: HitTestHost) {}

  mount(): void {
    this.area = document.getElementById('set-hit-test-area');
    if (this.area == null) return;
    this.area.innerHTML = '';
    const cv = document.createElement('canvas');
    cv.className = 'set-calib-canvas';
    this.area.appendChild(cv);
    this.canvas = cv;
    this.ctx2d = cv.getContext('2d');
    window.addEventListener('resize', this.syncCanvasSize);
  }

  /** 换材质包后调用，重新解码新包的贴图、粒子与打击音 */
  async reloadPack(): Promise<void> {
    this.packAssets = null;
    this.clickBuffer = null;
    this.fallbackClickAudio = null;
    await this.ensureAssets();
  }

  syncVolume(): void {
    if (this.loopGain != null) {
      this.loopGain.gain.value = Math.min(1, Math.max(0, this.host.getMusicVolume() * 0.75));
    }
  }

  start(): void {
    if (this.running || this.canvas == null) return;
    this.running = true;
    const myToken = ++this.token;
    this.bursts = [];
    this.firedCycle = -999999;
    this.syncCanvasSize();
    this.fallbackOriginMs = performance.now();

    void this.ensureAssets().then(() => {
      if (!this.running || myToken !== this.token) return;
      this.startAudioLoop();
    });

    this.raf = requestAnimationFrame(this.tick);
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    this.token += 1;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.bursts = [];
    this.stopAudioLoop();
    if (this.ctx2d != null && this.canvas != null) {
      this.ctx2d.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  isRunning(): boolean {
    return this.running;
  }

  private syncCanvasSize = (): void => {
    if (this.canvas == null) return;
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(window.innerWidth * dpr));
    const h = Math.max(1, Math.round(window.innerHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  };

  private async ensureAssets(): Promise<void> {
    const actx = getUiAudioContext();
    if (actx != null && actx.state === 'suspended') {
      await actx.resume().catch(() => {});
    }
    if (this.packAssets == null) {
      try {
        this.packAssets = await getPackCalibrationAssets();
      } catch (err) {
        console.warn('[biligros] 校准材质加载失败', err);
      }
    }
    if (this.calibBuffer == null && actx != null) {
      try {
        const url = await assetUrl(audioUrl('calibration'));
        const res = await fetch(url);
        if (res.ok) {
          const raw = await res.arrayBuffer();
          this.calibBuffer = await actx.decodeAudioData(raw.slice(0));
        }
      } catch (err) {
        console.warn('[biligros] 校准音乐解码失败', err);
      }
    }
    if (this.clickBuffer == null && this.packAssets?.clickAudioBytes != null && actx != null) {
      try {
        this.clickBuffer = await actx.decodeAudioData(this.packAssets.clickAudioBytes.slice(0));
      } catch {
        // fallback to HTMLAudioElement
      }
    }
    if (this.fallbackClickAudio == null && this.packAssets?.clickUrl != null) {
      const a = new Audio(this.packAssets.clickUrl);
      a.preload = 'auto';
      this.fallbackClickAudio = a;
    }
  }

  private startAudioLoop(): void {
    this.stopAudioLoop();
    const actx = getUiAudioContext();
    if (actx == null || this.calibBuffer == null) return;
    if (actx.state === 'suspended') {
      void actx.resume().catch(() => {});
    }
    try {
      const src = actx.createBufferSource();
      const gain = actx.createGain();
      src.buffer = this.calibBuffer;
      src.loop = true;
      src.loopStart = 0;
      src.loopEnd = Math.min(LOOP_SEC, this.calibBuffer.duration);
      gain.gain.value = Math.min(1, Math.max(0, this.host.getMusicVolume() * 0.75));
      src.connect(gain);
      gain.connect(actx.destination);
      const startAt = actx.currentTime + 0.02;
      src.start(startAt);
      this.loopSource = src;
      this.loopGain = gain;
      this.loopOriginSec = startAt;
      this.firedCycle = -1;
    } catch {
      this.loopSource = null;
      this.loopGain = null;
    }
  }

  private stopAudioLoop(): void {
    if (this.loopSource != null) {
      try {
        this.loopSource.stop();
        this.loopSource.disconnect();
      } catch { /* ignore */ }
      this.loopSource = null;
    }
    if (this.loopGain != null) {
      try {
        this.loopGain.disconnect();
      } catch { /* ignore */ }
      this.loopGain = null;
    }
  }

  private playClickSound(): void {
    if (!this.host.getHitSoundEnabled()) return;
    const actx = getUiAudioContext();
    if (actx != null && this.clickBuffer != null) {
      try {
        if (actx.state === 'suspended') void actx.resume().catch(() => {});
        const src = actx.createBufferSource();
        const gain = actx.createGain();
        src.buffer = this.clickBuffer;
        gain.gain.value = 0.7;
        src.connect(gain);
        gain.connect(actx.destination);
        src.start(0);
        return;
      } catch { /* fallback */ }
    }
    if (this.fallbackClickAudio != null) {
      try {
        this.fallbackClickAudio.currentTime = 0;
        this.fallbackClickAudio.volume = 0.7;
        void this.fallbackClickAudio.play().catch(() => {});
      } catch { /* ignore */ }
    }
  }

  private spawnBurst(nowMs: number): void {
    const particles: HitBurst['particles'] = [];
    for (let i = 0; i < 4; i++) {
      particles.push({
        angle: Math.random() * Math.PI * 2,
        speedMul: 1 + (Math.random() * 2 - 1) * 0.3
      });
    }
    this.bursts.push({ bornMs: nowMs, particles });
  }

  private currentMusicElapsedSec(nowMs: number): number {
    const actx = getUiAudioContext();
    if (this.loopSource != null && actx != null && actx.state === 'running') {
      return Math.max(0, actx.currentTime - this.loopOriginSec);
    }
    return Math.max(0, (nowMs - this.fallbackOriginMs) / 1000);
  }

  private tick = (nowMs: number): void => {
    if (!this.running || this.canvas == null || this.ctx2d == null) return;
    this.syncCanvasSize();
    const ctx = this.ctx2d;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    ctx.clearRect(0, 0, cw, ch);

    const dpr = cw / Math.max(1, window.innerWidth);
    const W = cw;
    const H = ch;

    // 1. 黄色判定线：精确从左侧斜切暗遮罩右边界延伸至屏幕最右侧（对齐原版 p1）
    const lineY = H * 0.795;
    const maskRightX = 0.565 * W - (lineY - 0.056 * H) * TAN14;
    ctx.save();
    ctx.fillStyle = '#feffa9';
    const lineThick = Math.max(2, 3 * dpr);
    ctx.fillRect(maskRightX, lineY - lineThick / 2, W - maskRightX, lineThick);
    ctx.restore();

    // 2. 计算当前循环节拍与偏移：与核心引擎一致（offset > 0 时谱面判定延后 offset 毫秒）
    const elapsedSec = this.currentMusicElapsedSec(nowMs);
    const offsetSec = (this.host.getOffset() || 0) / 1000;
    const contentWidth = Math.min(W, (H * 16) / 9);
    const noteScaleMul = Math.max(0.8, Math.min(1.4, this.host.getNoteSize() || 1));
    const noteWidth = contentWidth * NOTE_WIDTH_RATIO_BASE * noteScaleMul;
    const noteX = (maskRightX + W) * 0.52;
    const travelDist = lineY + 32 * dpr;

    // 当前周期计算：第三拍位于 cycle * 2.0 + 1.0 + offsetSec
    const activeCycle = Math.max(0, Math.floor((elapsedSec - offsetSec + 0.35) / LOOP_SEC));
    for (let k = Math.max(0, activeCycle - 1); k <= activeCycle + 1; k++) {
      const hitAt = k * LOOP_SEC + BEAT3_SEC + offsetSec;
      const dt = elapsedSec - hitAt; // < 0 正在下落，>= 0 已到达判定线

      if (dt >= 0 && dt < 0.18 && k > this.firedCycle) {
        this.firedCycle = k;
        this.playClickSound();
        this.spawnBurst(nowMs);
      }

      if (dt >= -FALL_SEC && dt < 0) {
        const progress = 1 + dt / FALL_SEC; // 0 -> 1
        const y = lineY - (1 - progress) * travelDist;
        this.drawTapNote(ctx, noteX, y, noteWidth);
      }
    }

    // 3. 绘制材质包的 HitFX 动画帧与方形飞散粒子
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      const age = nowMs - b.bornMs;
      if (age >= HIT_FX_MS) {
        this.bursts.splice(i, 1);
        continue;
      }
      const tick = Math.max(0, Math.min(1, age / HIT_FX_MS));
      this.drawHitBurst(ctx, noteX, lineY, noteWidth, H, tick, b);
    }

    this.raf = requestAnimationFrame(this.tick);
  };

  private drawTapNote(ctx: CanvasRenderingContext2D, x: number, y: number, width: number): void {
    const img = this.packAssets?.tapImage;
    if (img != null && img.width > 0) {
      const height = width * (img.height / img.width);
      ctx.drawImage(img, x - width / 2, y - height / 2, width, height);
      return;
    }
    // 材质包尚未解码完时的极简兜底
    const h = width * 0.105;
    ctx.save();
    ctx.fillStyle = '#0ac3ff';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.5, h * 0.18);
    ctx.fillRect(x - width * 0.44, y - h / 2, width * 0.88, h);
    ctx.strokeRect(x - width * 0.44, y - h / 2, width * 0.88, h);
    ctx.restore();
  }

  private drawHitBurst(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    noteWidth: number,
    screenH: number,
    tick: number,
    burst: HitBurst
  ): void {
    const frames = this.packAssets?.hitFxFrames;
    const fxScale = this.packAssets?.hitFxScale ?? 1;
    ctx.save();
    if (frames != null && frames.length > 0) {
      const idx = Math.min(frames.length - 1, Math.floor(tick * frames.length));
      const frame = frames[idx];
      const fw = noteWidth * HIT_FX_SIZE * fxScale;
      const fh = fw * (frame.height / Math.max(1, frame.width));
      ctx.globalAlpha = 1;
      ctx.drawImage(frame, x - fw / 2, y - fh / 2, fw, fh);
    }

    // 4 颗金色方形飞散粒子（参数完全对齐 engine/src/index.ts 的 hitImageList）
    const sizeCurve = tick < 0.5
      ? 1 - 0.2 * tick
      : tick < 0.8
        ? 0.9 - (0.1 * (tick - 0.5)) / 0.3
        : 0.8 - (0.1 * (tick - 0.8)) / 0.2;
    // 与 engine/src/index.ts 的 HIT_PARTICLE_SIZE / HIT_PARTICLE_SPREAD 保持一致（3.2/1.1 → 1.6/0.55）
    const pSize = (screenH / 44) * 1.6 * sizeCurve;
    const baseTravel = screenH * 0.55 * hitParticleTravel(tick) * (HIT_FX_MS / 1000);
    ctx.fillStyle = 'rgba(255, 236, 160, 0.92)';
    ctx.globalAlpha = Math.max(0, 1 - tick);
    for (const p of burst.particles) {
      const dist = baseTravel * p.speedMul;
      const px = x + dist * Math.cos(p.angle) - pSize / 2;
      const py = y + dist * Math.sin(p.angle) - pSize / 2;
      ctx.fillRect(px, py, pSize, pSize);
    }
    ctx.restore();
  }
}
