/**
 * 设置页「打击测试区」。
 *
 * 复用设计稿的结构（`#set-note-preview` 蓝键 + `.set-judge-line` 黄线），
 * 而不是另画一块 canvas：
 *   - 蓝键从上方掉下来，落到黄线的那一瞬间自动打击（放材质包里的 click 音效）；
 *   - 玩家可以跟着节拍点一下，采到的延迟用来算「谱面延时」；
 *   - 只有「游玩」这个 tab 在前台时才跑，切到别的 tab / 关掉设置就停。
 *
 * 音效必须来自材质包（用户要求），所以由外部注入 playSound。
 */

const FALL_MS = 900;
const GAP_MS = 320;
const CYCLE_MS = FALL_MS + GAP_MS;
const HIT_WINDOW_MS = 260;
const MAX_SAMPLES = 40;

export interface HitTestHost {
  /** 当前的谱面延时的绝对值（ms），采样时用来对照显示 */
  getOffset: () => number;
  /** 应用采样得到的平均延迟 */
  applyOffset: (ms: number) => void;
  /** 放一次打击音效（来自材质包） */
  playSound: () => void;
}

export class SettingsHitTest {
  private area: HTMLElement | null = null;
  private note: HTMLElement | null = null;
  private line: HTMLElement | null = null;
  private meanEl: HTMLElement | null = null;
  private countEl: HTMLElement | null = null;

  private running = false;
  private raf = 0;
  private origin = 0;
  private samples: number[] = [];
  private landing = 0;
  private fallPx = 240;
  /** 已触发的周期序号，防止一帧里重复触发 */
  private firedCycle = -1;

  constructor(private host: HitTestHost) {}

  mount(): void {
    this.area = document.getElementById('set-hit-test-area');
    this.note = document.getElementById('set-note-preview');
    this.line = this.area?.querySelector('.set-judge-line') as HTMLElement | null;
    this.meanEl = document.getElementById('set-hit-mean');
    this.countEl = document.getElementById('set-hit-count');
    if (this.area == null || this.note == null) return;

    this.area.style.touchAction = 'manipulation';
    this.area.addEventListener('pointerdown', e => this.onPointerDown(e));

    document.getElementById('btn-hit-clear')?.addEventListener('click', e => {
      e.stopPropagation();
      this.samples = [];
      this.render();
      this.host.applyOffset(0);
    });
    document.getElementById('btn-hit-apply')?.addEventListener('click', e => {
      e.stopPropagation();
      const mean = this.mean();
      if (mean != null) {
        this.host.applyOffset(Math.round(mean));
        this.render();
      }
    });
  }

  start(): void {
    if (this.running || this.note == null) return;
    this.running = true;
    this.measure();
    this.origin = performance.now();
    this.firedCycle = -1;
    this.note.classList.add('is-falling');
    this.raf = requestAnimationFrame(this.tick);
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    if (this.note != null) {
      this.note.classList.remove('is-falling');
      this.note.classList.remove('hit');
      this.note.style.transform = '';
      this.note.style.opacity = '';
    }
  }

  isRunning(): boolean {
    return this.running;
  }

  /** 窗口尺寸变了要重算落点（判定线位置是相对布局的） */
  private measure(): void {
    if (this.note == null || this.line == null) return;
    const noteRect = this.note.getBoundingClientRect();
    const lineRect = this.line.getBoundingClientRect();
    this.landing = lineRect.top - noteRect.bottom;
    this.fallPx = Math.max(140, (window.innerHeight || 720) * 0.34);
  }

  private hitAt(cycle: number): number {
    return this.origin + cycle * CYCLE_MS + FALL_MS;
  }

  private tick = (): void => {
    if (!this.running || this.note == null) return;
    const now = performance.now();
    const cycle = Math.max(0, Math.floor((now - this.origin) / CYCLE_MS));
    const elapsed = now - (this.origin + cycle * CYCLE_MS);
    const p = Math.min(1, elapsed / FALL_MS);

    // 落地瞬间贴线：p=1 时底边正好在黄线上
    const y = this.landing - this.fallPx * (1 - p);
    this.note.style.transform = `translateY(${y.toFixed(2)}px)`;
    this.note.style.opacity = '1';

    if (p >= 1) {
      // 打击瞬间：黄线闪一下、音符弹一下；再等 GAP 进入下一轮
      if (this.firedCycle !== cycle) {
        this.firedCycle = cycle;
        this.flash();
        this.host.playSound();
      }
      const after = elapsed - FALL_MS;
      this.note.style.opacity = after > GAP_MS * 0.55 ? '0' : '1';
      if (after >= GAP_MS - 16) this.note.style.opacity = '0';
    }

    // 首轮之前什么都不画，避免音符停在半空
    this.raf = requestAnimationFrame(this.tick);
  };

  private flash(): void {
    if (this.note == null) return;
    this.note.classList.add('hit');
    window.setTimeout(() => this.note?.classList.remove('hit'), 120);
  }

  private onPointerDown(e: PointerEvent): void {
    if (!this.running) return;
    const target = e.target as HTMLElement | null;
    // 统计里的两个按钮自己有 click，别重复采样
    if (target != null && target.closest('.set-hit-stats') != null) return;

    this.host.playSound();
    const now = performance.now();
    // 找离这次点击最近的那次「落地」
    const cycle = Math.round((now - this.origin - FALL_MS) / CYCLE_MS);
    const delta = now - this.hitAt(Math.max(0, cycle));
    if (Math.abs(delta) > HIT_WINDOW_MS) return;
    this.samples.push(delta);
    if (this.samples.length > MAX_SAMPLES) this.samples.shift();
    this.render();
  }

  private mean(): number | null {
    if (this.samples.length === 0) return null;
    let sum = 0;
    for (const v of this.samples) sum += v;
    return sum / this.samples.length;
  }

  private render(): void {
    const mean = this.mean();
    if (this.meanEl != null) this.meanEl.textContent = mean == null ? '--' : (mean > 0 ? '+' : '') + mean.toFixed(0) + 'ms';
    if (this.countEl != null) this.countEl.textContent = String(this.samples.length);
  }
}
