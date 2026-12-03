export class ScaledNote {
  public full: (ctx: CanvasRenderingContext2D) => void;
  public head: (ctx: CanvasRenderingContext2D) => void;
  public body: (ctx: CanvasRenderingContext2D, offset: number, length: number) => void;
  public tail: (ctx: CanvasRenderingContext2D, offset: number) => void;
  /** 贴图按 scale 缩放后的绘制宽度/高度（供头尾对齐条身用） */
  public readonly width: number;
  public readonly height: number;
  /** 去掉透明边距后的实际内容宽度（按 scale 缩放后） */
  public readonly contentWidth: number;
  /** 原始贴图（供染色缓存使用） */
  public readonly source: ImageBitmap;
  /** 头/尾按指定宽度绘制（保持自身宽高比）：让三个部件的左右边缘对齐 */
  public headSized: (ctx: CanvasRenderingContext2D, width: number) => void;
  public tailSized: (ctx: CanvasRenderingContext2D, offset: number, width: number) => void;
  /** 条身平铺绘制：按贴图高度分段重复，避免长条被拉伸成一整块（phire 的 hold_repeat 语义）。
   *  offset = 头部一端的局部 y，length = 长度（正），dir = -1 向局部 -y 延伸、+1 向 +y。 */
  public bodyTiled: (ctx: CanvasRenderingContext2D, offset: number, length: number, dir: number) => void;
  // private readonly img: ImageBitmap;
  // private readonly scale: number;
  public constructor(img: ImageBitmap, scale: number, compacted = false) {
    this.source = img;
    // this.img = img;
    // this.scale = scale;
    const dx = -img.width / 2 * scale;
    const dy = -img.height / 2 * scale;
    const dw = img.width * scale;
    const dh = img.height * scale;
    this.width = dw;
    this.height = dh;
    this.full = ctx => ctx.drawImage(img, dx, dy, dw, dh);
    this.head = ctx => ctx.drawImage(img, dx, 0, dw, dh);
    this.body = (ctx, offset, length) => ctx.drawImage(img, dx, offset, dw, length);
    this.tail = (ctx, offset) => ctx.drawImage(img, dx, offset - dh, dw, dh);

    this.bodyTiled = (ctx, offset, length, dir) => {
      const len = Number.isFinite(length) ? Math.abs(length) : 0;
      if (!(len > 0)) return;
      // 贴图高度可能极大（默认皮肤的 Hold 就是一整块），此时平铺等于整块画，直接走 body()。
      const tile = Number.isFinite(dh) && dh > 0 ? dh : len;
      const n = Math.max(1, Math.min(512, Math.ceil(len / tile)));
      if (n <= 1) { this.body(ctx, dir < 0 ? offset - len : offset, len); return; }
      const tileLen = len / n;
      // 相邻片重叠 1px：浮点坐标下不重叠会露出抗锯齿接缝（93s 那串 Hold 会画成一节节虚线）。
      const overlap = tileLen > 2 ? 1 : 0;
      for (let i = 0; i < n; i++) {
        const y = dir < 0 ? offset - (i + 1) * tileLen : offset + i * tileLen;
        ctx.drawImage(img, 0, 0, img.width, img.height, dx, dir < 0 ? y : y - overlap * 0, dw, tileLen + overlap);
      }
    };

    // 计算贴图的"实际内容"矩形（去掉四周透明边距），用于让头/尾与条身的边框对齐
    let cx = 0;
    let cy = 0;
    let cw = img.width;
    let ch = img.height;
    try {
      const probe = document.createElement('canvas');
      probe.width = Math.max(1, img.width);
      probe.height = Math.max(1, img.height);
      const pctx = probe.getContext('2d', { willReadFrequently: true });
      if (pctx != null) {
        pctx.drawImage(img, 0, 0);
        const data = pctx.getImageData(0, 0, probe.width, probe.height).data;
        let minX = probe.width;
        let minY = probe.height;
        let maxX = -1;
        let maxY = -1;
        for (let y = 0; y < probe.height; y++) {
          for (let x = 0; x < probe.width; x++) {
            if (data[(y * probe.width + x) * 4 + 3] > 8) {
              if (x < minX) minX = x;
              if (y < minY) minY = y;
              if (x > maxX) maxX = x;
              if (y > maxY) maxY = y;
            }
          }
        }
        if (maxX >= minX && maxY >= minY) {
          cx = minX;
          cy = minY;
          cw = maxX - minX + 1;
          ch = maxY - minY + 1;
        }
      }
    } catch {
      // 忽略：拿不到像素就用整张贴图
    }
    this.contentWidth = cw * scale;
    const contentHeight = ch * scale;
    // 按目标宽度绘制"内容矩形"（透明边距被裁掉，边框因此能和条身对齐）
    this.headSized = (ctx, width) => {
      const w = width;
      const h = contentHeight * (width / this.contentWidth);
      const offsetY = compacted ? -h / 2 : -h;
      ctx.drawImage(img, cx, cy, cw, ch, -w / 2, offsetY, w, h);
    };
    this.tailSized = (ctx, offset, width) => {
      const w = width;
      const h = contentHeight * (width / this.contentWidth);
      const offsetY = compacted ? offset - h / 2 : offset - h;
      ctx.drawImage(img, cx, cy, cw, ch, -w / 2, offsetY, w, h);
    };
    if (compacted) {
      this.head = ctx => ctx.drawImage(img, dx, dy, dw, dh);
      this.tail = (ctx, offset) => ctx.drawImage(img, dx, offset - dh - dy, dw, dh);
    }
  }
}
