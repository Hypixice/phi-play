import type { Renderer } from '@/core';
import type { ScaledNote } from './ScaledNote';
export class HitImage {
  public offsetX: number;
  public offsetY: number;
  public time: number;
  public duration: number;
  public effects: ScaledNote[];
  public direction: number[][];
  public color: string;
  /** tintHitEffects 的 RGB 颜色（rgb(...)），null 表示不染色 */
  public tint: string | null;
  public constructor(offsetX: number, offsetY: number, n1: string, n3: string) {
    const packs = hook.noteRender.hitFX[n1]; // TODO: Refactor
    this.offsetX = offsetX || 0;
    this.offsetY = offsetY || 0;
    this.time = performance.now();
    this.duration = packs.duration;
    this.effects = packs.effects;
    this.direction = Array(packs.numOfParts || 0).fill(0).map(() => [Math.random() * 80 + 185, Math.random() * 2 * Math.PI]);
    this.color = n3;
    this.tint = null;
  }
  /** tintHitEffects 的 RGB 颜色（RPE 里是颜色数组，不是布尔） */
  private static fxColor(note: Renderer.Note): string | null {
    const raw = note as unknown as { tintHitEffects?: [number, number, number] | null };
    const rgb = raw.tintHitEffects;
    if (rgb == null || rgb.length < 3) return null;
    return `rgb(${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])})`;
  }
  /** 用 tintHitEffects 的颜色替代默认打击特效色 */
  private static tintOf(note: Renderer.Note, fallback: string): string {
    return HitImage.fxColor(note) ?? fallback;
  }
  public static perfect(offsetX: number, offsetY: number, note: Renderer.Note): HitImage {
    const image = new HitImage(offsetX, offsetY, 'Perfect', HitImage.tintOf(note, '#ffeca0'));
    image.tint = HitImage.fxColor(note);
    return image;
  }
  public static good(offsetX: number, offsetY: number, note: Renderer.Note): HitImage {
    const image = new HitImage(offsetX, offsetY, 'Good', HitImage.tintOf(note, '#b4e1ff'));
    image.tint = HitImage.fxColor(note);
    return image;
  }
}
