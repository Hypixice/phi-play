type HitType = 'keyboard' | 'mouse' | 'touch';
/**
 * phira 的 flick 速度阈值。
 * phira prpr/src/judge.rs:99-123 的阈值是 FLICK_SPEED_THRESHOLD(0.8) * dpi(275) / 386 = 0.5699，
 * 单位是「窗口宽度的一半/秒」（judge.rs:473-475 的 to_local 把 x 归一化到 ±1，正好铺满窗口宽度），
 * 触发判定 = 停手阈值的 2 倍 = 1.1399。换算成「屏幕宽度/秒」要再除以 2：
 *   停手 0.28495 屏宽/秒、触发 0.5699 屏宽/秒。
 * 之前直接拿 1.1399 当屏宽/秒用，等于要求 2 倍的甩手速度，红键(Flick)「偏紧」就是这个原因。
 */
const FLICK_STOP_SPEED = 0.28495;
const FLICK_START_SPEED = 0.5699;
class HitEvent {
  public type: HitType;
  public id: number | string;
  public offsetX: number;
  public offsetY: number;
  public isActive: boolean;
  public isTapped: boolean;
  public isMoving: boolean;
  public pendingFlick: boolean;
  public lastDeltaX: number;
  public lastDeltaY: number;
  public nowDeltaX: number;
  public nowDeltaY: number;
  public deltaTime: number;
  public currentTime: number;
  public flicking: boolean;
  public flicked: boolean;
  public constructor(type: HitType, id: number | string, offsetX: number, offsetY: number) {
    this.type = type;
    this.id = id;
    this.offsetX = offsetX;
    this.offsetY = offsetY;
    this.isActive = true; // 是否标记为按下，若false则可以移除
    this.isTapped = false; // 是否触发过Tap判定
    this.isMoving = false; // 是否正在移动
    this.pendingFlick = false;
    // flick(speed)
    this.lastDeltaX = 0;
    this.lastDeltaY = 0;
    this.nowDeltaX = 0;
    this.nowDeltaY = 0;
    this.deltaTime = 0; // 按下时间差
    this.currentTime = performance.now(); // 按下时间
    this.flicking = false; // 是否触发Flick判定
    this.flicked = false; // 是否触发过Flick判定
  }
  public move(offsetX: number, offsetY: number, unitScale = 1): void {
    this.lastDeltaX = this.nowDeltaX;
    this.lastDeltaY = this.nowDeltaY;
    this.nowDeltaX = offsetX - this.offsetX;
    this.nowDeltaY = offsetY - this.offsetY;
    this.offsetX = offsetX;
    this.offsetY = offsetY;
    const time = performance.now();
    this.deltaTime = time - this.currentTime;
    this.currentTime = time;
    this.isMoving = true;
    const previousDistance = Math.sqrt(this.lastDeltaX ** 2 + this.lastDeltaY ** 2);
    // unitScale 把「像素/毫秒」换算成 Phira 的「屏幕宽度/秒」：unitScale = 视口宽(px) / 1000。
    // 阈值因此与分辨率、DPR、画布放大倍数全部无关（以前按逻辑像素标定，画布一放大就变得过于灵敏）。
    const scale = unitScale > 0 ? unitScale : 1;
    // 投影速度：和上一次位移方向的夹角（Phira 用它判断"手停了"）
    const flickSpeed = previousDistance > 0 && this.deltaTime > 0
      ? (this.nowDeltaX * this.lastDeltaX + this.nowDeltaY * this.lastDeltaY) / previousDistance / this.deltaTime / scale
      : 0;
    // 位移速度：只看这一次位移的大小（Phira 用 |delta|/dt 来触发 flick）。
    // 之前触发也用投影，方向稍有偏折就达不到阈值，平板上"甩不准"就是这个原因。
    const moveSpeed = this.deltaTime > 0
      ? Math.sqrt(this.nowDeltaX ** 2 + this.nowDeltaY ** 2) / this.deltaTime / scale
      : 0;
    // phira prpr/src/judge.rs:99-123 + 4.2 节：阈值按「屏幕宽度/秒」标定，
    // 停手判定 0.5699（= 0.8×275/386），触发判定 1.1399（= 停手阈值×2，即"先停后甩"）。
    if (this.flicking && flickSpeed < FLICK_STOP_SPEED) {
      this.flicking = false;
      this.flicked = false;
    } else if (!this.flicking && moveSpeed > FLICK_START_SPEED) this.flicking = true;
    if (this.flicking) this.pendingFlick = true;
  }
}
export class HitManager {
  public list: HitEvent[];
  public unitScale: () => number;
  public constructor(unitScale: () => number = () => 1) {
    this.list = [];
    this.unitScale = unitScale;
  }
  public activate(type: HitType, id: number | string, offsetX: number, offsetY: number): void {
    const { list } = this;
    const idx = list.findIndex(hit => hit.type === type && hit.id === id);
    if (idx !== -1) list.splice(idx, 1);
    list.push(new HitEvent(type, id, offsetX, offsetY));
  }
  public moving(type: HitType, id: number | string, offsetX: number, offsetY: number): void {
    const hitEl = this.list.find(hit => hit.type === type && hit.id === id);
    if (hitEl) hitEl.move(offsetX, offsetY, this.unitScale());
  }
  public deactivate(type: HitType, id: number | string): void {
    const hitEl = this.list.find(hit => hit.type === type && hit.id === id);
    if (hitEl) hitEl.isActive = false;
  }
  public update(): void {
    const { list } = this;
    for (let i = 0; i < list.length; i++) {
      const hitEl = list[i];
      if (hitEl.isActive) {
        hitEl.isTapped = true;
        hitEl.isMoving = false;
      } else list.splice(i--, 1);
    }
  }
  public clear(type: HitType): void {
    for (const i of this.list) if (i.type === type) this.deactivate(type, i.id);
  }
}
export class JudgeEvent {
  public offsetX: number;
  public offsetY: number;
  public type: number;
  public judged: boolean;
  public event?: HitEvent;
  public preventBad: boolean;
  // 自动演示专用：这条事件属于哪个音符（有值时只判定它自己的音符）
  public owner?: unknown;
  public constructor(offsetX: number, offsetY: number, type: number, event?: HitEvent, owner?: unknown) {
    this.offsetX = offsetX;
    this.offsetY = offsetY;
    this.type = type | 0; // 1-Tap,2-Hold/Drag,3-Move
    this.judged = false; // 是否被判定
    this.event = event; // Flick专用回调
    this.preventBad = false; // 是否阻止判定为Bad
    this.owner = owner;
  }
}
