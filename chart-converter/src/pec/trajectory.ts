/* eslint-disable @typescript-eslint/no-unnecessary-condition */
import { easing } from './easing.js';
/**
 * RPE-Next 整体曲线轨迹（trajectory）展开。
 *
 * 文档：docs/RPE-Next-谱面格式.html（仓库内副本，§7）
 * 轨迹本身保存在 moveXEvents 的某个事件里，形如：
 *   { startTime, endTime, start, end, trajectory: { version, options, segments, split } }
 * 播放器若要显示，需要把表达式曲线采样成普通事件（文档 split 段即为此用途）。
 *
 * 这里只做数值采样，不依赖 eval/new Function（谱面 JSON 是外部数据，不能当代码执行）。
 * 表达式支持：数字、+ - * / % ^、括号、一元负号、常量 pi、变量 t / u / theta / seed / randomness
 * 与 parameters 字典里的自定义变量，以及常用数学函数。
 */

export interface TrajectoryFrame {
  /** 0..1 的曲线参数进度 */
  f: number;
  x: number;
  y: number;
  /** 角度（度，RPE 顺时针为正） */
  rot: number;
}

type Token = { k: 'num'; v: number } | { k: 'id'; v: string } | { k: 'op'; v: string };

const FUNCS: Record<string, { arity: number; fn: (...a: number[]) => number }> = {
  sin: { arity: 1, fn: Math.sin },
  cos: { arity: 1, fn: Math.cos },
  tan: { arity: 1, fn: Math.tan },
  asin: { arity: 1, fn: Math.asin },
  acos: { arity: 1, fn: Math.acos },
  atan: { arity: 1, fn: Math.atan },
  atan2: { arity: 2, fn: Math.atan2 },
  sinh: { arity: 1, fn: Math.sinh },
  cosh: { arity: 1, fn: Math.cosh },
  tanh: { arity: 1, fn: Math.tanh },
  sqrt: { arity: 1, fn: Math.sqrt },
  abs: { arity: 1, fn: Math.abs },
  floor: { arity: 1, fn: Math.floor },
  ceil: { arity: 1, fn: Math.ceil },
  round: { arity: 1, fn: Math.round },
  trunc: { arity: 1, fn: Math.trunc },
  sign: { arity: 1, fn: Math.sign },
  exp: { arity: 1, fn: Math.exp },
  log: { arity: 1, fn: Math.log },
  ln: { arity: 1, fn: Math.log },
  log10: { arity: 1, fn: Math.log10 },
  pow: { arity: 2, fn: Math.pow },
  min: { arity: 2, fn: Math.min },
  max: { arity: 2, fn: Math.max }
};

function tokenize(src: string): Token[] | null {
  const out: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r') { i++; continue; }
    if ((c >= '0' && c <= '9') || c === '.') {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j])) j++;
      if (src[j] === 'e' || src[j] === 'E') {
        j++;
        if (src[j] === '+' || src[j] === '-') j++;
        while (j < src.length && /[0-9]/.test(src[j])) j++;
      }
      const v = Number(src.slice(i, j));
      if (!Number.isFinite(v)) return null;
      out.push({ k: 'num', v });
      i = j;
      continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      let j = i;
      while (j < src.length && /[A-Za-z0-9_$.]/.test(src[j])) j++;
      out.push({ k: 'id', v: src.slice(i, j) });
      i = j;
      continue;
    }
    if ('+-*/%^(),'.includes(c)) { out.push({ k: 'op', v: c }); i++; continue; }
    return null;
  }
  return out;
}

/** 中缀 → 逆波兰（调度场算法），支持一元负号与函数调用 */
function toRpn(tokens: Token[]): Token[] | null {
  const out: Token[] = [];
  const stack: Token[] = [];
  const prec: Record<string, number> = { '+': 1, '-': 1, '*': 2, '/': 2, '%': 2, '^': 3 };
  const rightAssoc = new Set(['^']);
  let prev: Token | null = null;
  for (let idx = 0; idx < tokens.length; idx++) {
    const tk = tokens[idx];
    if (tk.k === 'id') {
      // 标识符后面紧跟 '(' 视为函数名，压栈等 ')' 时再移入输出
      const next = tokens[idx + 1];
      if (next != null && next.k === 'op' && next.v === '(') stack.push(tk);
      else out.push(tk);
      prev = tk;
      continue;
    }
    if (tk.k === 'num') {
      out.push(tk);
      prev = tk;
      continue;
    }
    const op = tk.v;
    if (op === '(') { stack.push(tk); prev = tk; continue; }
    if (op === ')') {
      while (stack.length && stack[stack.length - 1].v !== '(') out.push(stack.pop() as Token);
      if (!stack.length) return null;
      stack.pop();
      const top = stack[stack.length - 1];
      if (top && top.k === 'id') out.push(stack.pop() as Token); // 函数名移入输出
      prev = tk;
      continue;
    }
    if (op === ',' ) { 
      while (stack.length && stack[stack.length - 1].v !== '(') out.push(stack.pop() as Token);
      prev = tk;
      continue;
    }
    // 一元正负号
    if ((op === '-' || op === '+') && (prev == null || (prev.k === 'op' && prev.v !== ')'))) {
      out.push({ k: 'num', v: 0 });
      stack.push({ k: 'op', v: op });
      prev = tk;
      continue;
    }
    while (stack.length) {
      const top = stack[stack.length - 1];
      if (top.k !== 'op' || top.v === '(') break;
      const tp = prec[top.v] ?? 0;
      const cp = prec[op] ?? 0;
      if (tp > cp || (tp === cp && !rightAssoc.has(op))) out.push(stack.pop() as Token);
      else break;
    }
    stack.push(tk);
    prev = tk;
  }
  while (stack.length) {
    const top = stack.pop() as Token;
    if (top.v === '(') return null;
    out.push(top);
  }
  return out;
}

export type ExprFn = (env: Record<string, number>) => number;

export function compileExpression(src: string): ExprFn | null {
  if (typeof src !== 'string' || src.trim() === '') return null;
  const tokens = tokenize(src);
  if (tokens == null) return null;
  const rpn = toRpn(tokens);
  if (rpn == null) return null;
  return (env: Record<string, number>): number => {
    const st: number[] = [];
    for (const tk of rpn) {
      if (tk.k === 'num') { st.push(tk.v); continue; }
      if (tk.k === 'id') {
        const f = FUNCS[tk.v];
        if (f != null) {
          if (st.length < f.arity) return NaN;
          const args = st.splice(st.length - f.arity, f.arity);
          st.push(f.fn(...args));
          continue;
        }
        st.push(env[tk.v] ?? 0);
        continue;
      }
      const v = tk.v;
      if (v === '+') { const b = st.pop() ?? 0, a = st.pop() ?? 0; st.push(a + b); }
      else if (v === '-') { const b = st.pop() ?? 0, a = st.pop() ?? 0; st.push(a - b); }
      else if (v === '*') { const b = st.pop() ?? 0, a = st.pop() ?? 0; st.push(a * b); }
      else if (v === '/') { const b = st.pop() ?? 0, a = st.pop() ?? 0; st.push(a / b); }
      else if (v === '%') { const b = st.pop() ?? 0, a = st.pop() ?? 0; st.push(a % b); }
      else if (v === '^') { const b = st.pop() ?? 0, a = st.pop() ?? 0; st.push(a ** b); }
      else return NaN;
    }
    return st.length === 1 ? st[0] : NaN;
  };
}

const NUM_LIMIT = 1e6;

function num(raw: unknown, fallback: number): number {
  const v = Number(raw as number);
  return Number.isFinite(v) ? v : fallback;
}

function exprOrNull(raw: unknown): ExprFn | null {
  return typeof raw === 'string' ? compileExpression(raw) : null;
}

export interface TrajectoryRequest {
  trajectory: Record<string, unknown>;
  /** 事件自身的 start（轨迹表达式缺失时的兜底 X） */
  baseX?: number;
  /** 事件自身的 Y 兜底（一般 0） */
  baseY?: number;
}

/** 把一条 trajectory 采样成若干帧；返回 null 表示这条轨迹无法解析，应退回普通事件处理 */
export function sampleTrajectory(req: TrajectoryRequest): TrajectoryFrame[] | null {
  const traj = req.trajectory;
  if (traj == null || typeof traj !== 'object') return null;
  if (traj.version != null && Math.floor(num(traj.version, 1)) !== 1) return null;
  const options = (traj.options ?? {}) as Record<string, unknown>;
  const baseX = num(req.baseX, 0);
  const baseY = num(req.baseY, 0);
  const mode = typeof options.mode === 'string' ? options.mode : 'parametric';

  const xFn = exprOrNull(options.xExpression);
  const yFn = exprOrNull(options.yExpression);
  const rFn = exprOrNull(options.radiusExpression);
  const rotFn = exprOrNull(options.rotationExpression);
  const tangent = options.tangentRotation === true;
  if (xFn == null && rFn == null && rotFn == null) return null;

  const params: Record<string, number> = {};
  const rawParams = options.parameters;
  if (rawParams != null && typeof rawParams === 'object') {
    for (const [k, v] of Object.entries(rawParams as Record<string, unknown>)) {
      const n = Number(v);
      if (Number.isFinite(n) && params[k] === undefined) params[k] = n;
    }
  }

  const segmentsRaw = Math.floor(num(traj.segments, 128));
  const segments = Math.max(4, Math.min(512, Number.isFinite(segmentsRaw) ? segmentsRaw : 128));

  const trimStart = Math.max(0, Math.min(1, num(options.trimStart, 0)));
  const trimEnd = Math.max(trimStart, Math.min(1, num(options.trimEnd, 1)));

  const easingX = easing(num(options.easingX, 1) | 0);
  const easingY = easing(num(options.easingY, 1) | 0);

  const pStart = exprOrNull(options.parameterStart);
  const pEnd = exprOrNull(options.parameterEnd);
  const aStart = exprOrNull(options.angleStart);
  const aEnd = exprOrNull(options.angleEnd);
  const envBase: Record<string, number> = {
    pi: Math.PI,
    e: Math.E,
    seed: num(options.seed, 1),
    randomness: num(options.randomness, 0),
    ...params
  };
  const evalOr = (fn: ExprFn | null, env: Record<string, number>, fallback: number): number => {
    if (fn == null) return fallback;
    const v = fn(env);
    return Number.isFinite(v) ? Math.max(-NUM_LIMIT, Math.min(NUM_LIMIT, v)) : fallback;
  };
  const rangeStart = mode === 'polar' ? evalOr(aStart, envBase, 0) : evalOr(pStart, envBase, 0);
  const rangeEnd = mode === 'polar' ? evalOr(aEnd, envBase, Math.PI * 2) : evalOr(pEnd, envBase, 1);

  const frames: TrajectoryFrame[] = [];
  for (let k = 0; k <= segments; k++) {
    const f = k / segments;
    const q = trimStart + (trimEnd - trimStart) * f;
    const px = easingX == null ? q : easingX(q);
    const py = easingY == null ? q : easingY(q);
    const paramX = rangeStart + (rangeEnd - rangeStart) * px;
    const paramY = rangeStart + (rangeEnd - rangeStart) * py;
    const envX: Record<string, number> = { ...envBase, t: paramX, u: 1 - px, theta: paramX };
    const envY: Record<string, number> = { ...envBase, t: paramY, u: 1 - py, theta: paramY };
    let x: number;
    let y: number;
    if (mode === 'polar') {
      const radius = evalOr(rFn, envX, 0);
      x = radius * Math.cos(paramX);
      y = radius * Math.sin(paramX);
    } else {
      x = xFn == null ? baseX : evalOr(xFn, envX, baseX);
      y = yFn == null ? baseY : evalOr(yFn, envY, baseY);
    }
    frames.push({ f, x, y, rot: NaN });
  }

  // 整体旋转 / 缩放
  const rot0 = (num(options.rotation, 0) * Math.PI) / 180;
  const sx = num(options.scaleX, 1);
  const sy = num(options.scaleY, 1);
  if (rot0 !== 0 || sx !== 1 || sy !== 1) {
    const cos = Math.cos(rot0), sin = Math.sin(rot0);
    for (const fr of frames) {
      const x = fr.x * sx, y = fr.y * sy;
      fr.x = x * cos - y * sin;
      fr.y = x * sin + y * cos;
    }
  }
  // 起点对齐
  if (options.alignStart === true && frames.length > 0) {
    const dx = num(options.startX, 0) - frames[0].x;
    const dy = num(options.startY, 0) - frames[0].y;
    for (const fr of frames) { fr.x += dx; fr.y += dy; }
  }

  // 旋转（度，RPE 顺时针为正；屏幕坐标 y 向下，所以切线角度取 -atan2）
  for (let k = 0; k < frames.length; k++) {
    const fr = frames[k];
    if (rotFn != null) {
      fr.rot = evalOr(rotFn, { ...envBase, t: rangeStart + (rangeEnd - rangeStart) * (trimStart + (trimEnd - trimStart) * fr.f), theta: 0 }, 0);
      continue;
    }
    if (!tangent) { fr.rot = 0; continue; }
    const prev = frames[Math.max(0, k - 1)];
    const next = frames[Math.min(frames.length - 1, k + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    fr.rot = (-Math.atan2(dy, dx) * 180) / Math.PI;
  }
  // 自动切线需要连续（跨周不跳变）
  if (tangent && rotFn == null) {
    let prevRot = frames[0]?.rot ?? 0;
    for (const fr of frames) {
      while (fr.rot - prevRot > 180) fr.rot -= 360;
      while (fr.rot - prevRot < -180) fr.rot += 360;
      prevRot = fr.rot;
    }
  }
  return frames;
}
