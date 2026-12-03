// Phira chart effects ("extra.json" -> effects[]) as a WebGL post-process pass.
//
// Phira renders each global effect as a full-screen fragment shader over the chart render target.
// SimPhi draws with Canvas2D, so the same effect chain is emulated: the finished 2D frame is
// uploaded as a texture, N passes ping-pong through framebuffers, and the result is composited back.
// Shader ABI matches prpr/src/core/effect.rs: `screenTexture`, `time`, `screenSize`, `UVScale`,
// plus `uniform <type> <name>; // %default%` declarations and animated `vars`.
import { SHADER_PRESETS } from './shaders/presets';
import { RPE_PRESETS } from './shaders/rpe';

type Triple = [number, number, number];
type VarValue = number | [number, number] | [number, number, number] | [number, number, number, number];

interface Keyframe {
  start: number;
  end: number;
  from: VarValue;
  to: VarValue;
}

interface EffectVar {
  fixed: VarValue | null;
  frames: Keyframe[];
}

interface EffectSpec {
  start: number;
  end: number;
  key: string;
  source: string;
  heavy: boolean;
  vars: Map<string, EffectVar>;
}

/**
 * GLSL ES 1.0 要求 for 循环上界是常量表达式（Phira 用原生 GL，可以接受 uniform 上界）。
 * 这里把 uniform 上界替换成它 // %default% 里的默认值，顺带估出循环规模。
 */
const prepareSource = (source: string): { source: string; loopCount: number; unresolved: string[] } => {
  const defaults = new Map<string, number>();
  const defaultRe = /uniform\s+(?:lowp|mediump|highp)?\s*(?:float|vec2|vec3|vec4|int)\s+(\w+)\s*;\s*\/\/\s*%([^%]*)%/g;
  let match: RegExpExecArray | null;
  while ((match = defaultRe.exec(source)) != null) {
    const first = Number(match[2].split(",")[0]);
    if (Number.isFinite(first)) defaults.set(match[1], first);
  }
  let loopCount = 0;
  const unresolved: string[] = [];
  const loopRe = /for\s*\(\s*(int|float)\s+(\w+)\s*=\s*([^;]+);\s*\2\s*<=?\s*([A-Za-z_]\w*)\s*;/g;
  const rewritten = source.replace(loopRe, (whole: string, kind: string, _name: string, _start: string, bound: string) => {
    const value = defaults.get(bound);
    if (value == null) {
      unresolved.push(bound);
      return whole;
    }
    loopCount = Math.max(loopCount, value);
    const capped = Math.min(value, HEAVY_LOOP_MAX);
    // GLSL ES 1.0 不做 int/float 隐式转换：float 循环变量要写 400.0，int 写 400
    const literal = kind === "float" ? (Number.isInteger(capped) ? capped.toFixed(1) : String(capped)) : String(Math.round(capped));
    return whole.replace(new RegExp("\\b" + bound + "\\b", "g"), literal);
  });
  return { source: rewritten, loopCount, unresolved };
};

interface UniformInfo {
  type: number;
  location: WebGLUniformLocation;
}

interface EffectProgram {
  program: WebGLProgram;
  uniforms: Map<string, UniformInfo>;
  defaults: Map<string, number[]>;
}

interface RenderTarget {
  framebuffer: WebGLFramebuffer;
  texture: WebGLTexture;
}

const MAX_EFFECT_WIDTH = 1600; // 后处理分辨率上限：效果本身就是模糊/畸变，降采样不明显但快很多
const HEAVY_EFFECT_WIDTH = 800; // 含大循环的着色器（如 snow 的 400 次迭代）再降一档
const HEAVY_LOOP_COUNT = 100;
const HEAVY_LOOP_MAX = 64; // 常量循环上界的截断值（snow 的 400 次迭代会被截到这里）
const toNumber = (value: unknown, fallback = 0): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};
const toTriple = (value: unknown): Triple => {
  const arr = Array.isArray(value) ? value : [];
  const div = toNumber(arr[2], 1) || 1;
  return [toNumber(arr[0], 0), toNumber(arr[1], 0), div];
};
// Phira 的 Triple::beats() = i + n/d（RPE 时间三元组的第一项本身已按拍计），
// 与 extends-main 转换器的 calc2 一致；早先这里多乘了 4，导致效果整体晚 4 倍。
const beatsOf = ([bar, beat, div]: Triple): number => bar + beat / div;

/** Phira BpmList：把 [bar, beat, div] 换算成秒（分段累计 BPM） */
class BpmTimeline {
  private readonly beats: number[] = [];
  private readonly bpms: number[] = [];
  private readonly seconds: number[] = [];
  public constructor(input: unknown) {
    const list: { beat: number; bpm: number }[] = [];
    if (Array.isArray(input)) {
      for (const item of input) {
        if (item == null || typeof item !== 'object') continue;
        const rec = item as Record<string, unknown>;
        list.push({ beat: beatsOf(toTriple(rec.time)), bpm: toNumber(rec.bpm, 120) || 120 });
      }
    } else {
      list.push({ beat: 0, bpm: toNumber(input, 120) || 120 });
    }
    list.sort((a, b) => a.beat - b.beat);
    if (list.length === 0) list.push({ beat: 0, bpm: 120 });
    let elapsed = 0;
    for (let i = 0; i < list.length; i++) {
      const bpm = list[i].bpm > 0 ? list[i].bpm : 120;
      if (i > 0) elapsed += (list[i].beat - this.beats[i - 1]) * 60 / this.bpms[i - 1];
      this.beats.push(list[i].beat);
      this.bpms.push(bpm);
      this.seconds.push(elapsed);
    }
  }
  public timeOf(value: Triple): number {
    const beats = beatsOf(value);
    let index = 0;
    while (index + 1 < this.beats.length && beats >= this.beats[index + 1]) index++;
    return this.seconds[index] + (beats - this.beats[index]) * 60 / this.bpms[index];
  }
}

const toValue = (value: unknown): VarValue | null => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (!Array.isArray(value)) return null;
  const nums = value.map(item => Number(item)).filter(item => Number.isFinite(item));
  if (nums.length >= 4) return [nums[0], nums[1], nums[2], nums[3]];
  if (nums.length === 3) return [nums[0], nums[1], nums[2]];
  if (nums.length === 2) return [nums[0], nums[1]];
  if (nums.length === 1) return nums[0];
  return null;
};

const lerpValue = (from: VarValue, to: VarValue, t: number): VarValue => {
  if (typeof from === 'number' && typeof to === 'number') return from + (to - from) * t;
  if (typeof from === 'number' || typeof to === 'number') return t < 1 ? from : to;
  const length = Math.min(from.length, to.length);
  const out: number[] = [];
  for (let i = 0; i < length; i++) out.push(from[i] + (to[i] - from[i]) * t);
  return out.length === 4
    ? [out[0], out[1], out[2], out[3]]
    : out.length === 3
      ? [out[0], out[1], out[2]]
      : [out[0] ?? 0, out[1] ?? 0];
};

const parseVar = (value: unknown, timeline: BpmTimeline): EffectVar => {
  if (Array.isArray(value) && value.length > 0 && value[0] != null && typeof value[0] === 'object') {
    const frames: Keyframe[] = [];
    for (const item of value) {
      const rec = item as Record<string, unknown>;
      const from = toValue(rec.start);
      const to = toValue(rec.end ?? rec.start);
      if (from == null || to == null) continue;
      frames.push({
        start: timeline.timeOf(toTriple(rec.startTime)),
        end: timeline.timeOf(toTriple(rec.endTime)),
        from,
        to
      });
    }
    return { fixed: null, frames };
  }
  return { fixed: toValue(value), frames: [] };
};

const evaluateVar = (spec: EffectVar, time: number): VarValue | null => {
  if (spec.frames.length === 0) return spec.fixed;
  let current: VarValue = spec.frames[0].from;
  for (const frame of spec.frames) {
    if (time < frame.start) return current;
    const span = frame.end - frame.start;
    const t = span > 0 ? Math.min(1, Math.max(0, (time - frame.start) / span)) : 1;
    current = lerpValue(frame.from, frame.to, t);
  }
  return current;
};

export class ShaderEffects {
  private canvas: HTMLCanvasElement | null = null;
  private gl: WebGLRenderingContext | null = null;
  private programs = new Map<string, EffectProgram | null>();
  private effects: EffectSpec[] = [];
  private targets: RenderTarget[] = [];
  private sourceTexture: WebGLTexture | null = null;
  private quad: WebGLBuffer | null = null;
  private copyProgram: EffectProgram | null = null;
  private noiseProgram: EffectProgram | null = null;
  private maskTexture: WebGLTexture | null = null;
  private width = 0;
  private height = 0;
  private disabled = false;

  public get count(): number {
    return this.effects.length;
  }

  public clear(): void {
    this.effects = [];
  }

  /** 解析 extra.json（Phira 谱面附加文件），返回警告列表 */
  public setExtra(text: string, external: (name: string) => string | null): string[] {
    const warnings: string[] = [];
    this.effects = [];
    if (text.trim() === '') return warnings;
    let data: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(text);
      if (parsed == null || typeof parsed !== 'object') throw new TypeError('extra.json 不是对象');
      data = parsed as Record<string, unknown>;
    } catch (error) {
      warnings.push(`extra.json 解析失败：${error instanceof Error ? error.message : String(error)}`);
      return warnings;
    }
    const timeline = new BpmTimeline(data.bpm);
    const list = Array.isArray(data.effects) ? data.effects : [];
    let skippedLineEffects = 0;
    for (const item of list) {
      if (item == null || typeof item !== 'object') continue;
      const effect = item as Record<string, unknown>;
      const shaderName = typeof effect.shader === 'string' ? effect.shader : '';
      if (shaderName === '') continue;
      if (effect.global !== true) {
        skippedLineEffects++;
        continue;
      }
      let source: string | null;
      if (shaderName.startsWith('/')) {
        const path = shaderName.replace(/^\/+/, '');
        const base = path.replace(/^.*\//, '').replace(/\.(glsl|fs|frag)$/i, '');
        source = external(path) ?? external(path.replace(/^.*\//, ''))
          ?? RPE_PRESETS[base] ?? SHADER_PRESETS[base] ?? null;
        if (source == null) {
          warnings.push(`缺少 shader 文件：${shaderName}`);
          continue;
        }
      } else {
        source = SHADER_PRESETS[shaderName] ?? RPE_PRESETS[shaderName] ?? null;
        if (source == null) {
          warnings.push(`未知 shader：${shaderName}`);
          continue;
        }
      }
      const vars = new Map<string, EffectVar>();
      const rawVars = effect.vars;
      if (rawVars != null && typeof rawVars === 'object') {
        for (const [name, value] of Object.entries(rawVars as Record<string, unknown>)) {
          vars.set(name, parseVar(value, timeline));
        }
      }
      const prepared = prepareSource(source);
      if (prepared.unresolved.length > 0) {
        warnings.push(shaderName + " 的循环上界不是常量（" + prepared.unresolved.join("/") + "），GLSL ES 可能拒绝编译");
      }
      this.effects.push({
        start: timeline.timeOf(toTriple(effect.start)),
        end: timeline.timeOf(toTriple(effect.end)),
        key: shaderName,
        source: prepared.source,
        heavy: prepared.loopCount >= HEAVY_LOOP_COUNT,
        vars
      });
    }
    if (skippedLineEffects > 0) warnings.push(`已跳过 ${skippedLineEffects} 个逐判定线 shader 效果（仅支持 global）`);
    this.effects.sort((a, b) => a.start - b.start);
    if (this.effects.length > 0) this.prepare();
    return warnings;
  }

  /** 每帧调用：把当前 2D 画面按生效的 shader 链后处理并写回画布 */
  public render(canvas: HTMLCanvasElement, time: number): void {
    if (this.effects.length === 0 || this.disabled) return;
    const active: EffectSpec[] = [];
    for (const effect of this.effects) if (time >= effect.start && time < effect.end) active.push(effect);
    if (active.length === 0) return;
    try {
      this.draw(canvas, time, active);
    } catch (error) {
      this.disabled = true;
      console.warn('[ShaderEffects] disabled after error:', error);
    }
  }

  private prepare(): void {
    if (this.gl != null) return;
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const gl = canvas.getContext('webgl', { premultipliedAlpha: false, alpha: true, antialias: false, depth: false, stencil: false });
    if (gl == null) {
      this.disabled = true;
      console.warn('[ShaderEffects] WebGL is not available');
      return;
    }
    this.canvas = canvas;
    this.gl = gl;
    this.sourceTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.sourceTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    for (let i = 0; i < 2; i++) {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const framebuffer = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      this.targets.push({ framebuffer, texture });
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  private ensureSize(width: number, height: number): boolean {
    const gl = this.gl;
    if (gl == null || this.canvas == null) return false;
    if (width === this.width && height === this.height) return true;
    this.width = width;
    this.height = height;
    this.canvas.width = width;
    this.canvas.height = height;
    for (const target of this.targets) {
      gl.bindTexture(gl.TEXTURE_2D, target.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    return true;
  }

  private programOf(source: string): EffectProgram | null {
    const cached = this.programs.get(source);
    if (cached !== undefined) return cached;
    const gl = this.gl;
    if (gl == null) return null;
    const built = this.buildProgram(source);
    this.programs.set(source, built);
    return built;
  }

  private buildProgram(source: string): EffectProgram | null {
    const gl = this.gl;
    if (gl == null) return null;
    const varyingDeclaration = /varying\s+(lowp|mediump|highp)\s+vec2\s+(\w+)\s*;/.exec(source);
    const plainVarying = /varying\s+vec2\s+(\w+)\s*;/.exec(source);
    const name = varyingDeclaration?.[2] ?? plainVarying?.[1] ?? 'uv';
    const declaredPrecision = /precision\s+(lowp|mediump|highp)\s+float\s*;/.exec(source)?.[1];
    const precision = varyingDeclaration?.[1] ?? declaredPrecision ?? 'mediump';
    const vertexSource = `#version 100\nprecision highp float;\nvarying ${precision} vec2 ${name};\nattribute vec2 aPos;\nvoid main() {\n  ${name} = aPos * 0.5 + 0.5;\n  gl_Position = vec4(aPos, 0.0, 1.0);\n}`;
    const compile = (type: number, text: string): WebGLShader | null => {
      const shader = gl.createShader(type);
      if (shader == null) return null;
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      if (gl.getShaderParameter(shader, gl.COMPILE_STATUS) !== true) {
        console.warn('[ShaderEffects] shader compile failed:', gl.getShaderInfoLog(shader), '\n', text.slice(0, 400));
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };
    const vertex = compile(gl.VERTEX_SHADER, vertexSource);
    const fragment = vertex == null ? null : compile(gl.FRAGMENT_SHADER, source);
    if (vertex == null || fragment == null) {
      if (vertex != null) gl.deleteShader(vertex);
      return null;
    }
    const program = gl.createProgram();
    if (program == null) return null;
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (gl.getProgramParameter(program, gl.LINK_STATUS) !== true) {
      console.warn('[ShaderEffects] link failed:', gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      return null;
    }
    const uniforms = new Map<string, UniformInfo>();
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(program, i);
      if (info == null) continue;
      const location = gl.getUniformLocation(program, info.name);
      if (location == null) continue;
      uniforms.set(info.name, { type: info.type, location });
    }
    // `uniform float x; // %1.0%` 默认值
    const defaults = new Map<string, number[]>();
    const defaultRe = /uniform\s+(?:lowp|mediump|highp)?\s*(float|vec2|vec3|vec4)\s+(\w+)\s*;\s*\/\/\s*%([^%]*)%/g;
    let match: RegExpExecArray | null;
    while ((match = defaultRe.exec(source)) != null) {
      const values = match[3].split(',').map(item => toNumber(item.trim(), 0));
      if (values.length > 0) defaults.set(match[2], values);
    }
    return { program, uniforms, defaults };
  }

  private copyProgramOf(): EffectProgram | null {
    if (this.copyProgram != null) return this.copyProgram;
    const source = [
      "#version 100",
      "precision mediump float;",
      "varying lowp vec2 uv;",
      "uniform sampler2D screenTexture;",
      "void main() { gl_FragColor = vec4(texture2D(screenTexture, uv).rgb, 1.0); }"
    ].join("\n");
    this.copyProgram = this.buildProgram(source);
    return this.copyProgram;
  }

  private setUniform(gl: WebGLRenderingContext, info: UniformInfo, value: VarValue): void {
    if (typeof value === 'number') {
      gl.uniform1f(info.location, value);
      return;
    }
    if (info.type === gl.FLOAT_VEC2) {
      gl.uniform2f(info.location, value[0] ?? 0, value[1] ?? 0);
      return;
    }
    if (info.type === gl.FLOAT_VEC3) {
      gl.uniform3f(info.location, value[0] ?? 0, value[1] ?? 0, value[2] ?? 0);
      return;
    }
    if (info.type === gl.FLOAT_VEC4) {
      const isColor = value.some(item => item > 1);
      const scale = isColor ? 1 / 255 : 1;
      gl.uniform4f(info.location, (value[0] ?? 0) * scale, (value[1] ?? 0) * scale, (value[2] ?? 0) * scale, (value[3] ?? 0) * scale);
      return;
    }
    gl.uniform1f(info.location, value[0] ?? 0);
  }

  private draw(canvas: HTMLCanvasElement, time: number, active: EffectSpec[]): void {
    if (this.gl == null) this.prepare();
    const context = this.gl;
    const glCanvas = this.canvas;
    if (context == null || glCanvas == null) return;
    const sourceWidth = canvas.width;
    const sourceHeight = canvas.height;
    if (sourceWidth <= 0 || sourceHeight <= 0) return;
    const budget = active.some(effect => effect.heavy) ? HEAVY_EFFECT_WIDTH : MAX_EFFECT_WIDTH;
    const scale = Math.min(1, budget / Math.max(1, sourceWidth));
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));
    if (!this.ensureSize(width, height)) return;

    context.viewport(0, 0, width, height);
    context.disable(context.BLEND);
    context.disable(context.DEPTH_TEST);
    context.disable(context.SCISSOR_TEST);
    context.pixelStorei(context.UNPACK_FLIP_Y_WEBGL, true);
    context.bindTexture(context.TEXTURE_2D, this.sourceTexture);
    context.texImage2D(context.TEXTURE_2D, 0, context.RGBA, context.RGBA, context.UNSIGNED_BYTE, canvas);

    let sourceTexture = this.sourceTexture;
    let targetIndex = 0;
    let passIndex = 0;
    for (const effect of active) {
      const built = this.programOf(effect.source);
      if (built == null) continue;
      const target = this.targets[targetIndex % this.targets.length];
      context.bindFramebuffer(context.FRAMEBUFFER, target.framebuffer);
      context.clearColor(0, 0, 0, 0);
      context.clear(context.COLOR_BUFFER_BIT);
      context.useProgram(built.program);
      for (const [uniformName, info] of built.uniforms) {
        if (uniformName === 'screenTexture') {
          context.uniform1i(info.location, 0);
          continue;
        }
        if (uniformName === 'time') {
          context.uniform1f(info.location, time);
          continue;
        }
        if (uniformName === 'screenSize') {
          context.uniform2f(info.location, width, height);
          continue;
        }
        if (uniformName === 'UVScale') {
          context.uniform2f(info.location, 1, 1);
          continue;
        }
        const animated = effect.vars.get(uniformName);
        if (animated != null) {
          const value = evaluateVar(animated, time);
          if (value != null) this.setUniform(context, info, value);
          continue;
        }
        const fallback = built.defaults.get(uniformName);
        if (fallback != null && fallback.length > 0) {
          this.setUniform(context, info, fallback.length === 1 ? fallback[0] : toValue(fallback) ?? fallback[0]);
        }
      }
      context.activeTexture(context.TEXTURE0);
      context.bindTexture(context.TEXTURE_2D, sourceTexture);
      const positionLocation = context.getAttribLocation(built.program, 'aPos');
      if (positionLocation >= 0) {
        context.bindBuffer(context.ARRAY_BUFFER, this.quad);
        context.enableVertexAttribArray(positionLocation);
        context.vertexAttribPointer(positionLocation, 2, context.FLOAT, false, 0, 0);
      }
      context.drawArrays(context.TRIANGLE_STRIP, 0, 4);
      sourceTexture = target.texture;
      targetIndex++;
      passIndex++;
    }
    if (passIndex === 0) return;
    // 把最后一个 FBO 的结果画进默认帧缓冲：drawImage 读的是默认帧缓冲
    const copy = this.copyProgramOf();
    if (copy == null) return;
    context.bindFramebuffer(context.FRAMEBUFFER, null);
    context.clearColor(0, 0, 0, 0);
    context.clear(context.COLOR_BUFFER_BIT);
    context.useProgram(copy.program);
    const copyPosition = context.getAttribLocation(copy.program, "aPos");
    if (copyPosition >= 0) {
      context.bindBuffer(context.ARRAY_BUFFER, this.quad);
      context.enableVertexAttribArray(copyPosition);
      context.vertexAttribPointer(copyPosition, 2, context.FLOAT, false, 0, 0);
    }
    const copyTexture = copy.uniforms.get("screenTexture");
    if (copyTexture != null) context.uniform1i(copyTexture.location, 0);
    context.activeTexture(context.TEXTURE0);
    context.bindTexture(context.TEXTURE_2D, sourceTexture);
    context.drawArrays(context.TRIANGLE_STRIP, 0, 4);
    const ctx = canvas.getContext("2d");
    if (ctx == null) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // source-in：用原帧的不透明区域裁切后处理结果，保持透明覆盖层语义
    ctx.globalCompositeOperation = 'source-in';
    ctx.globalAlpha = 1;
    ctx.drawImage(glCanvas, 0, 0, sourceWidth, sourceHeight);
    ctx.restore();
  }

  private noiseProgramOf(): EffectProgram | null {
    if (this.noiseProgram != null) return this.noiseProgram;
    const source = [
      "#version 100",
      "precision mediump float;",
      "varying lowp vec2 uv;",
      "uniform sampler2D screenTexture;",
      "uniform sampler2D maskTexture;",
      "uniform float time;",
      "uniform vec2 screenSize;",
      "float hash(vec2 p) {",
      "  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);",
      "}",
      "void main() {",
      "  vec4 base = texture2D(screenTexture, uv);",
      "  float m = texture2D(maskTexture, uv).a;",
      "  if (m < 0.02) { gl_FragColor = vec4(base.rgb, 1.0); return; }",
      // 官谱噪域观感：粗网格 + 随机点阵闪烁（暗底 + 亮点）
      "  vec2 cellSize = vec2(10.0) * max(screenSize / vec2(1280.0, 720.0), vec2(0.35));",
      "  vec2 g = uv * screenSize / cellSize;",
      "  vec2 cell = floor(g);",
      "  vec2 f = fract(g);",
      "  vec2 centerUV = clamp((cell + 0.5) * cellSize / screenSize, vec2(0.0), vec2(1.0));",
      "  vec3 src = texture2D(screenTexture, centerUV).rgb;",
      "  float rnd = hash(cell + floor(time * 12.0));",
      "  float keep = step(0.42, rnd);",
      "  float shape = step(0.18, f.x) * step(f.x, 0.82) * step(0.18, f.y) * step(f.y, 0.82);",
      "  float dotMask = keep * shape;",
      "  vec3 noisy = base.rgb * 0.16 + src * dotMask * 1.5;",
      "  gl_FragColor = vec4(mix(base.rgb, noisy, clamp(m, 0.0, 1.0)), 1.0);",
      "}"
    ].join("\n");
    this.noiseProgram = this.buildProgram(source);
    return this.noiseProgram;
  }

  /** 噪域：只扭曲 mask 白色区域内的画面（PGS blockAreaList） */
  public distort(canvas: HTMLCanvasElement, mask: HTMLCanvasElement, time: number): void {
    if (this.disabled) return;
    if (this.gl == null) this.prepare();
    const gl = this.gl;
    const glCanvas = this.canvas;
    if (gl == null || glCanvas == null) return;
    const sourceWidth = canvas.width;
    const sourceHeight = canvas.height;
    if (sourceWidth <= 0 || sourceHeight <= 0 || mask.width <= 0 || mask.height <= 0) return;
    const scale = Math.min(1, MAX_EFFECT_WIDTH / Math.max(1, sourceWidth));
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));
    if (!this.ensureSize(width, height)) return;
    const program = this.noiseProgramOf();
    if (program == null) return;
    if (this.maskTexture == null) {
      this.maskTexture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.maskTexture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    gl.viewport(0, 0, width, height);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.SCISSOR_TEST);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.bindTexture(gl.TEXTURE_2D, this.sourceTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.bindTexture(gl.TEXTURE_2D, this.maskTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask);
    const target = this.targets[0];
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program.program);
    for (const [name, info] of program.uniforms) {
      if (name === 'screenTexture') { gl.uniform1i(info.location, 0); continue; }
      if (name === 'maskTexture') { gl.uniform1i(info.location, 1); continue; }
      if (name === 'time') { gl.uniform1f(info.location, time); continue; }
      if (name === 'screenSize') { gl.uniform2f(info.location, width, height); continue; }
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sourceTexture);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.maskTexture);
    const position = gl.getAttribLocation(program.program, 'aPos');
    if (position >= 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // 结果拷贝到默认帧缓冲（drawImage 读默认帧缓冲）
    const copy = this.copyProgramOf();
    if (copy == null) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(copy.program);
    const copyPosition = gl.getAttribLocation(copy.program, 'aPos');
    if (copyPosition >= 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      gl.enableVertexAttribArray(copyPosition);
      gl.vertexAttribPointer(copyPosition, 2, gl.FLOAT, false, 0, 0);
    }
    const copyTexture = copy.uniforms.get('screenTexture');
    if (copyTexture != null) gl.uniform1i(copyTexture.location, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, target.texture);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.activeTexture(gl.TEXTURE0);
    const ctx = canvas.getContext('2d');
    if (ctx == null) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.globalAlpha = 1;
    ctx.drawImage(glCanvas, 0, 0, sourceWidth, sourceHeight);
    ctx.restore();
  }
}

export const shaderEffects = new ShaderEffects();
