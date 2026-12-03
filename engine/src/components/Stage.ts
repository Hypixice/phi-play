export class Stage {
  private aspectRatio: number;
  private isFull: boolean;
  private readonly stage: HTMLDivElement;
  public constructor(stage: HTMLDivElement) {
    this.aspectRatio = 0;
    this.isFull = false;
    this.stage = stage;
    this.resize();
  }
  public resize(ratio = 0): void {
    this.aspectRatio = ratio || this.aspectRatio || 16 / 9;
    const devicePixelRatio = self.devicePixelRatio || 1;
    const bodyWidth = document.body.getBoundingClientRect().width;
    const availableWidth = bodyWidth > 0 ? bodyWidth : window.innerWidth;
    // 舞台宽度跟着【容器】走（左右栏布局里是右栏），否则写死 854 会溢出栏宽
    const parentWidth = this.stage.parentElement?.getBoundingClientRect().width ?? 0;
    const rawWidth = this.isFull
      ? availableWidth
      : Math.min(parentWidth > 0 ? parentWidth : availableWidth, 854);
    const width = Math.round(rawWidth * devicePixelRatio);
    const height = Math.ceil(width / this.aspectRatio); // 保证实际宽高比不大于理论值，防止出现黑边
    const stageWidth = width / devicePixelRatio;
    const stageHeight = height / devicePixelRatio;
    if (this.isFull) this.stage.style.cssText = ';position:fixed;top:0;left:0;bottom:0;right:0';
    else this.stage.style.cssText = `;width:${stageWidth.toFixed(3)}px;height:${stageHeight.toFixed(3)}px`;
  }
  public getFull(): boolean {
    return this.isFull;
  }
  public setFull(isFull: boolean): boolean {
    return this.isFull = isFull;
  }
}
