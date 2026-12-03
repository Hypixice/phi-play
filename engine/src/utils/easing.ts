/**
 * RPE 缓动表（easing 0~29）。
 *
 * 谱面里的每个事件都带 `easing` 字段，语义与 Phira 的 `RPE_TWEEN_MAP` 一致：
 * 0/1 = 线性，2 正弦缓出、3 正弦缓入……29 = 弹性缓入缓出。
 * 之前只有 index.ts 里画判定线时用到它，core.ts 的 scale/alpha/move/rotate 都是线性插值，
 * 于是「谱面用缓动做的生长动画」在核心侧会算成匀速 —— enchanted love 开头判定线长度
 * 与音符位置对不上就是这个原因。
 */
export function rpeEase(easing: number, t: number): number {
  const e = Number.isFinite(easing) ? Math.max(0, Math.floor(easing)) : 1;
  const x = Math.min(1, Math.max(0, t));
  const s = 1.70158;
  const bounceOut = (v: number): number => {
    const n = 7.5625, d = 2.75;
    if (v < 1 / d) return n * v * v;
    if (v < 2 / d) return n * (v -= 1.5 / d) * v + 0.75;
    if (v < 2.5 / d) return n * (v -= 2.25 / d) * v + 0.9375;
    return n * (v -= 2.625 / d) * v + 0.984375;
  };
  switch (e) {
    case 0: case 1: return x;
    case 2: return Math.sin(x * Math.PI / 2);
    case 3: return 1 - Math.cos(x * Math.PI / 2);
    case 4: return 1 - (1 - x) * (1 - x);
    case 5: return x * x;
    case 6: return -(Math.cos(Math.PI * x) - 1) / 2;
    case 7: return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    case 8: return 1 - Math.pow(1 - x, 3);
    case 9: return x * x * x;
    case 10: return 1 - Math.pow(1 - x, 4);
    case 11: return x * x * x * x;
    case 12: return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case 13: return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
    case 14: return 1 - Math.pow(1 - x, 5);
    case 15: return Math.pow(x, 5);
    case 16: return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
    case 17: return x <= 0 ? 0 : Math.pow(2, 10 * x - 10);
    case 18: return Math.sqrt(1 - Math.pow(x - 1, 2));
    case 19: return 1 - Math.sqrt(1 - Math.pow(x, 2));
    case 20: return 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);
    case 21: return (s + 1) * x * x * x - s * x * x;
    case 22: return x < 0.5 ? (1 - Math.sqrt(1 - Math.pow(2 * x, 2))) / 2 : (1 + Math.sqrt(1 - Math.pow(-2 * x + 2, 2))) / 2;
    case 23: return x < 0.5
      ? (Math.pow(2 * x, 2) * ((s + 1) * 2 * x - s)) / 2
      : (Math.pow(2 * x - 2, 2) * ((s + 1) * (x * 2 - 2) + s) + 2) / 2;
    case 24: return x <= 0 ? 0 : x >= 1 ? 1 : Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * (2 * Math.PI / 3)) + 1;
    case 25: return x <= 0 ? 0 : x >= 1 ? 1 : -Math.pow(2, 10 * x - 10) * Math.sin((x * 10 - 0.75) * (2 * Math.PI / 3));
    case 26: return bounceOut(x);
    case 27: return 1 - bounceOut(1 - x);
    case 28: return x < 0.5 ? (1 - bounceOut(1 - 2 * x)) / 2 : (1 + bounceOut(2 * x - 1)) / 2;
    case 29: return x <= 0 ? 0 : x >= 1 ? 1
      : x < 0.5
        ? -(Math.pow(2, 20 * x - 10) * Math.sin((20 * x - 11.125) * (2 * Math.PI / 4.5))) / 2
        : (Math.pow(2, -20 * x + 10) * Math.sin((20 * x - 11.125) * (2 * Math.PI / 4.5))) / 2 + 1;
    default: return x;
  }
}

/** 按事件自带的 easing 把 0~1 的进度映射成缓动后的进度；没有 easing 就按线性。 */
export function easeProgress(easing: unknown, t: number): number {
  const code = Number(easing);
  return Number.isFinite(code) ? rpeEase(code, t) : Math.min(1, Math.max(0, t));
}
