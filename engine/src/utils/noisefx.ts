// 噪域渲染：直接使用 daogemm 噪域画笔（Phira-Pro block_shader_full.frag，GPL-3.0）的
// GLSL 原文与官方材质参数，通过 6 张贴图（场景 / 遮罩 / 位移 / 火花 / 辅助 / 噪声）绘制。
import { FRAG_SRC, VERT_BLOCK } from './noiseShader';
import { NOISE_DISPLACE_SRC, NOISE_SPARK_SRC, NOISE_TEXTURE_SRC } from './noiseTextures';

const BASE_FLOATS: Record<string, number> = {
  _EdgeOpacity: 0.8, _FillStrength: 0.667, _FillOpacity: 0.667, _GlowIntensity: 0.8,
  _SparkMapOpacity: 5.69, _SparkHueShiftAmount: 0.2, _SparkDisplaceIntensity: 2.39,
  // 官方材质值（materials.json 键 "5"）：_DisplaceStrength 0.15 作用在**场景采样**上，
  // 遮罩边缘的位移由 CPU 侧 compose（index.ts 的 makeRagged）用同一张位移贴图烘焙好，
  // 两边用同一套位移场，边框与填充才会一起蠕动（之前压到 0.02 是为了掩盖两者不贴合）。
  _DisplaceBlendIntensity: 0.411, _DisplaceSpeed: 1.5, _DisplaceStrength: 0.15,
  _TouchPosShine: 1, _TouchPosRadius: 0.5, _TouchPosSDFSmoothness: 0.47, _TouchPosSDFFalloff: 0.41,
  _BackgroundPixelScale: 6, uDisabledFillOpacity: 0.4, uDisabledSparkOpacity: 3.5,
  uDisabledSparkIntensity: 2.29, uDisabledSpeed: 0.3, _ShineSpeed: 37.9, _ShineBrightness: 0.12,
  _TouchDisplaceSpeed: 2.9, _TouchDisplaceStrength: 0.08, _NoiseEvoSpeed: 0.03,
    // 回退：官方材质 key 5 写 1.0，但该 uniform 直接加在**场景采样 UV** 上（noiseShader.ts:499-503），
  // 1.0 时域内的谱面（尤其长 Hold）会被按 _SDFCellSize*2 位移到约 100px 级别，整条 Hold 被切碎/错位。
  // 恢复 0.08：噪点仍在流动，但不再破坏谱面几何。
  _NoiseDirChangeSpeed: 60, _NoiseDisplaceStrength: 0.08, _NoiseRadius: 0.48, _NoiseSmoothness: 1,
  _SDFCellSize: 0.11, _SDFSmoothness: 0.63, _SDFFalloff: 0.34, _SDFMoveSpeed: 9.3,
  _TouchBackgroundPixelScale: 8
};
const BASE_COLORS: Record<string, number[]> = {
  _EdgeColor: [1, 0.33018857, 0.33018857, 1], _FillColor: [0.7132075, 0.23549296, 0.23549296, 1],
  _GlowColor: [1, 0.17924517, 0.17924517, 1], _DisplaceDirection: [1, 1, 0, 0],
  uDisabledFillColor: [0.497, 0.13766898, 0.13766898, 1], _ShineColor: [1, 1, 1, 1],
  _TouchDisplaceDirection: [1, 1, 0, 0], _NoiseTint: [1, 0, 0, 1], _TouchGlowColor: [1, 0, 0, 1]
};
const SPARK_TINT = [1, 0.28490567, 0.28490567];
const DISABLED_SPARK_TINT = [0.31132078, 0.077830195, 0.077830195];

const SHADER_PREFIX = `#version 100
precision highp float;
`;

export class NoiseBlocks {
  private canvas: HTMLCanvasElement | null = null;
  private gl: WebGLRenderingContext | null = null;
  private quad: WebGLBuffer | null = null;
  private adaptiveWidth = 1280;
  private slowFrames = 0;
  private program: WebGLProgram | null = null;
  private uniforms = new Map<string, WebGLUniformLocation | null>();
  private textures: (WebGLTexture | null)[] = [null, null, null, null, null, null];
  private fallback = false;

  private ensure(): boolean {
    if (this.gl != null) return true;
    if (this.fallback) return false;
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, depth: false, stencil: false });
    if (gl == null) {
      this.fallback = true;
      console.warn('[NoiseBlocks] no webgl context');
      return false;
    }
    const compile = (type: number, source: string): WebGLShader | null => {
      const shader = gl.createShader(type);
      if (shader == null) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (gl.getShaderParameter(shader, gl.COMPILE_STATUS) !== true) {
        console.warn('[NoiseBlocks] shader compile failed:', gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };
    const fragment = FRAG_SRC.replace('#version 100', SHADER_PREFIX);
    const vs = compile(gl.VERTEX_SHADER, VERT_BLOCK);
    const fs = compile(gl.FRAGMENT_SHADER, fragment);
    if (vs == null || fs == null) {
      this.fallback = true;
      return false;
    }
    const program = gl.createProgram();
    if (program == null) {
      this.fallback = true;
      return false;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (gl.getProgramParameter(program, gl.LINK_STATUS) !== true) {
      console.warn('[NoiseBlocks] link failed:', gl.getProgramInfoLog(program));
      this.fallback = true;
      return false;
    }
    this.canvas = canvas;
    this.gl = gl;
    this.program = program;
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(program, i);
      if (info == null) continue;
      this.uniforms.set(info.name.replace(/\[0\]$/, ''), gl.getUniformLocation(program, info.name));
    }
    this.quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const images = [NOISE_DISPLACE_SRC, NOISE_SPARK_SRC, NOISE_TEXTURE_SRC];
    for (let i = 0; i < 3; i++) {
      const texture = gl.createTexture();
      this.textures[i === 0 ? 3 : i === 1 ? 4 : 5] = texture;
      const image = new Image();
      image.onload = () => {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        // 官方这三张贴图都是 Linear + Repeat、**不带 mipmap**（PhiraiAd render.rs:1167-1175）。
        // 之前为压摩尔纹开了 mipmap，但位移采样会跳到很粗的 mip 层，把粒子糊成沿位移方向的
        // 长条（用户报的"粒子变长、有明显拉伸感"），所以这里回到官方的单层 Linear。
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      };
      image.src = images[i];
    }
    for (let i = 0; i < 2; i++) if (this.textures[i] == null) this.textures[i] = gl.createTexture();
    const blank = gl.createTexture();
    this.textures[2] = blank;
    gl.bindTexture(gl.TEXTURE_2D, blank);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return true;
  }

  public render(target: HTMLCanvasElement, mask: HTMLCanvasElement, maskW: number, maskH: number, time: number, maxWidth = 384, clip: HTMLCanvasElement | null = null, touches: Array<{ x: number; y: number; scale?: number }> = [], opts: { layer?: number; displaceStrength?: number; backgroundPixelScale?: number; fillOpacity?: number; sparkMapOpacity?: number; disabledFillOpacity?: number; disabledSparkOpacity?: number; removeDistortion?: boolean } = {}): void {
    this.calls++;
    if (!this.ensure()) return;
    const gl = this.gl;
    const canvas = this.canvas;
    if (gl == null || canvas == null || this.program == null) return;
    const sourceW = target.width;
    const sourceH = target.height;
    if (sourceW <= 0 || sourceH <= 0) return;
    // 噪域着色器非常重（官方 600 行、多次采样），分辨率是主要性能杠杆；它就是噪点，降采样几乎看不出。
    // 自适应：上一帧太慢就自动降档，够快再慢慢升回去。
    if (this.slowFrames > 4 && this.adaptiveWidth > 512) {
      this.adaptiveWidth = Math.round(this.adaptiveWidth * 0.85);
      this.slowFrames = 0;
    } else if (this.slowFrames < -30 && this.adaptiveWidth < maxWidth) {
      this.adaptiveWidth = Math.min(maxWidth, Math.round(this.adaptiveWidth * 1.15));
      this.slowFrames = 0;
    }
    const budget = Math.min(maxWidth, Math.max(512, this.adaptiveWidth));
    const startedAt = performance.now();
    const scale = Math.min(1, budget / Math.max(1, sourceW));
    const width = Math.max(1, Math.round(sourceW * scale));
    const height = Math.max(1, Math.round(sourceH * scale));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.disable(gl.BLEND);
    // 清为完全透明：噪域着色器只输出噪域与外溢光效层（不把底图 blit 到低分辨率 GL 画布），
    // 因此后续不再需要 destination-in 裁切，噪域外发光/触摸光晕/粒子可自由溢出框外且不糊底图。
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    // 场景（LINEAR 采样，消除分块马赛克）
    gl.bindTexture(gl.TEXTURE_2D, this.textures[0]);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, target);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    // 遮罩（NEAREST 采样，与 PhiraiAd Targets::new 一致：保留 1/8 分辨率噪域的锯齿马赛克轮廓）
    gl.bindTexture(gl.TEXTURE_2D, this.textures[1]);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.useProgram(this.program);
    gl.disable(gl.BLEND);
    for (const [name, value] of Object.entries(BASE_FLOATS)) this.uniform1f(name, value);
    // 官方把 active / ready / disabled 拆成三遍：ready 变体把位移与环境采样都置 0（render.rs:212-229），
    // disabled 走 uLayer==0 的独立分支（DisabledBlock_program_0）。这里用同一套程序按参数区分。
    if (opts.fillOpacity != null) this.uniform1f('_FillOpacity', opts.fillOpacity);
    if (opts.sparkMapOpacity != null) this.uniform1f('_SparkMapOpacity', opts.sparkMapOpacity);
    if (opts.disabledFillOpacity != null) this.uniform1f('uDisabledFillOpacity', opts.disabledFillOpacity);
    if (opts.disabledSparkOpacity != null) this.uniform1f('uDisabledSparkOpacity', opts.disabledSparkOpacity);
    if (opts.displaceStrength != null) this.uniform1f('_DisplaceStrength', opts.displaceStrength);
    // _BackgroundPixelScale=6 是按 1080p/高分屏原生像素定义的；当 GL 画布降采样时按比例缩放，避免内部马赛克块被放大
    const bgScaleRatio = width / Math.max(1920, sourceW);
    const effectiveBgPixelScale = Math.max(2.0, (opts.backgroundPixelScale ?? BASE_FLOATS._BackgroundPixelScale) * bgScaleRatio);
    this.uniform1f('_BackgroundPixelScale', effectiveBgPixelScale);
    this.uniform1f('_RemoveDistortion', opts.removeDistortion === true ? 1 : 0);
    for (const [name, value] of Object.entries(BASE_COLORS)) this.uniform4f(name, value);
    this.uniform3f('_SparkTint', SPARK_TINT);
    this.uniform3f('uDisabledSparkTint', DISABLED_SPARK_TINT);
    this.uniform4f('uUnityTime', [time / 20, time, time * 2, time * 3]);
    this.uniform4f('_ScreenParams', [width, height, 1 + 1 / width, 1 + 1 / height]);
    // basePixelUV 用 _EffectRT_TexelSize.zw*0.5 作为遮罩逻辑分辨率
    this.uniform4f('_EffectRT_TexelSize', [1 / Math.max(1, maskW), 1 / Math.max(1, maskH), maskW * 2, maskH * 2]);
    const layer = this.uniforms.get('uLayer');
    if (layer != null) gl.uniform1i(layer, opts.layer ?? 3);
    this.uniform1f('uClipHalfWidth', 1);
    // 手指光晕：官方用 (w/8,h/8) 的 hover RT 存 touch.png 光斑，我们直接传触摸点，
    // 由 shader 的 hoverSample() 按半径 0.253 屏高算软圆覆盖。
    // 坐标与官方一致：占位空间是「x 乘 W/H、y 为 0..1」，所以 x = 像素 x / 画布高、y = 1 - 像素 y / 画布高。
    const touchCount = this.uniforms.get('_TouchPosCount');
    const touchList = touches.slice(0, 10);
    if (touchCount != null) gl.uniform1i(touchCount, touchList.length);
    const touchPos = gl.getUniformLocation(this.program, '_TouchPos[0]');
    if (touchPos != null) {
      const touchBuf = new Float32Array(20);
      for (let i = 0; i < touchList.length; i++) {
        touchBuf[i * 2] = touchList[i].x;
        touchBuf[i * 2 + 1] = touchList[i].y;
      }
      gl.uniform2fv(touchPos, touchBuf);
    }
    const touchScale = gl.getUniformLocation(this.program, '_TouchScale[0]');
    if (touchScale != null) {
      const scaleBuf = new Float32Array(10);
      for (let i = 0; i < touchList.length; i++) {
        scaleBuf[i] = touchList[i].scale ?? 1;
      }
      gl.uniform1fv(touchScale, scaleBuf);
    }
    const bindTexture = (unit: number, index: number, name: string): void => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, this.textures[index]);
      const location = this.uniforms.get(name);
      if (location != null) gl.uniform1i(location, unit);
    };
    bindTexture(0, 3, 'uDisplaceTex');
    bindTexture(1, 4, 'uSparkTex');
    bindTexture(2, 1, 'uMasks');
    bindTexture(3, 0, 'uScene');
    bindTexture(4, 2, 'uAuxMasks');
    bindTexture(5, 5, 'uNoiseTex');
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    const position = gl.getAttribLocation(this.program, 'aPos');
    if (position >= 0) {
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
    // 直接用 premultiplied source-over 叠回原画面（不做 clip 裁切，允许发光与触摸光晕自由溢出噪域框外）：
    // Active（预乘 alpha）正常覆盖；Ready/Disabled（alpha=0 的纯光效）自动等效加色混合，且框外透明区域完全不碰原画面。
    void clip;
    const ctx = target.getContext('2d');
    if (ctx == null) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(canvas, 0, 0, sourceW, sourceH);
    ctx.restore();
    const cost = performance.now() - startedAt;
    if (cost > 8) this.slowFrames++;
    else if (cost < 3) this.slowFrames--;
  }

  public calls = 0;
  public debugState(): Record<string, unknown> {
    return { fallback: this.fallback, adaptiveWidth: this.adaptiveWidth, calls: this.calls, gl: this.gl != null, program: this.program != null };
  }

  private uniform1f(name: string, value: number): void {
    const location = this.uniforms.get(name);
    if (location != null && this.gl != null) this.gl.uniform1f(location, value);
  }
  private uniform3f(name: string, value: number[]): void {
    const location = this.uniforms.get(name);
    if (location != null && this.gl != null) this.gl.uniform3f(location, value[0], value[1], value[2]);
  }
  private uniform4f(name: string, value: number[]): void {
    const location = this.uniforms.get(name);
    if (location != null && this.gl != null) this.gl.uniform4f(location, value[0], value[1], value[2], value[3]);
  }
}

export const noiseBlocks = new NoiseBlocks();
