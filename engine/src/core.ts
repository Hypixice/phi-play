import { easeProgress } from './utils/easing';

interface SpeedEventExtends extends SpeedEvent {
  floorPosition: number;
  floorPosition2: number;
  startSeconds: number;
  endSeconds: number;
}
interface NoteExtends extends Note {
  maxVisiblePos: number;
  offsetX: number;
  offsetY: number;
  alpha: number;
  seconds: number;
  holdSeconds: number;
  line: JudgeLine;
  lineId: number;
  noteId: number;
  isAbove: boolean;
  name: string;
  isMulti: boolean;
  nearNotes: NoteExtends[];
  badTime?: number;
  badY?: number;
  projectX: number;
  projectY: number;
  cosr: number;
  sinr: number;
  visible: boolean;
  showPoint: boolean;
  frameCount: number;
  status: number;
  scored: boolean;
  holdTapTime: number;
  holdStatus: number;
  holdBroken: boolean;
  holdUpTime: number;
  statOffset: number;
}
interface LineEventExtends extends JudgeLineEvent {
  startSeconds: number;
  endSeconds: number;
}
interface JudgeLineExtends extends JudgeLine {
  lineId: number;
  offsetX: number;
  offsetY: number;
  alpha: number;
  rotation: number;
  positionY: number;
  positionY2: number;
  speedEvents: SpeedEventExtends[];
  notesAbove: NoteExtends[];
  notesBelow: NoteExtends[];
  judgeLineDisappearEvents: LineEventExtends[];
  judgeLineMoveEvents: LineEventExtends[];
  judgeLineRotateEvents: LineEventExtends[];
  color: number[];
  scaleX: number;
  scaleY: number;
  colorEventsIndex: number;
  scaleXEventsIndex: number;
  scaleYEventsIndex: number;
  disappearEventsIndex: number;
  moveEventsIndex: number;
  rotateEventsIndex: number;
  speedEventsIndex: number;
  cosr: number;
  sinr: number;
  imageW: number;
  imageH: number;
  imageD: boolean;
  imageU: boolean;
  imageS: number;
  imageA: number;
  imageL: [ImageBitmap, ImageBitmap, null, ImageBitmap];
  imageC: boolean;
}
interface ChartExtends extends Chart {
  maxSeconds: number;
  judgeLineList: JudgeLineExtends[];
}
interface EventSeconds {
  startTime: number;
  endTime: number;
  startSeconds: number;
  endSeconds: number;
}
function canvasfgShape(app: { canvasfg: { width: number; height: number } }): string {
  return app.canvasfg.width + 'x' + app.canvasfg.height;
}

export class Renderer {
  // 容器和画布上下文
  public stage: HTMLDivElement;
  public canvas: HTMLCanvasElement;
  public ctx: CanvasRenderingContext2D;
  public canvasfg: HTMLCanvasElement;
  public ctxfg: CanvasRenderingContext2D;
  /** Half of the width of the canvas. */
  public wlen: number;
  /** Half of the height of the canvas. */
  public hlen: number;
  public scaleX: number;
  public scaleY: number;
  private width: number;
  private height: number;
  public matX: (x: number) => number;
  public matY: (y: number) => number;
  public matR: (r: number) => number;
  // 用户设置项
  public speed: number;
  public lineScale: number;
  public noteScale: number;
  public noteScaleRatio: number;
  public brightness: number;
  public multiHint: boolean;
  public playMode: number;
  public musicVolume: number;
  public soundVolume: number;
  public enableFR: boolean;
  public enableVP: boolean;
  public lowResFactor: number;
  public renderScale: number;
  // 谱面数据
  public readonly lines: JudgeLineExtends[];
  public readonly notes: NoteExtends[];
  public readonly taps: NoteExtends[];
  public readonly drags: NoteExtends[];
  public readonly flicks: NoteExtends[];
  public readonly holds: NoteExtends[];
  public linesReversed: JudgeLineExtends[];
  public notesReversed: NoteExtends[];
  public tapsReversed: NoteExtends[];
  public dragsReversed: NoteExtends[];
  public flicksReversed: NoteExtends[];
  public holdsReversed: NoteExtends[];
  public readonly tapholds: NoteExtends[];
  // 资源数据
  public chart: ChartExtends | null;
  public bgMusic: AudioBuffer | null;
  public bgVideo: HTMLVideoElement | null;
  private _mirrorType: number;
  private initialized: boolean;
  public constructor(stage: unknown) {
    if (!(stage instanceof HTMLDivElement)) throw new Error('Not a container');
    const fail = () => { throw new Error('Failed to initialize canvas') };
    this.stage = stage;
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d', { alpha: true }) || fail();
    this.canvasfg = document.createElement('canvas'); // 绘制游戏主界面(OffscreenCanvas会使Safari崩溃)
    this.ctxfg = this.canvasfg.getContext('2d') || fail();
    this.stage.appendChild(this.canvas);
    this.canvas.style.cssText = ';position:absolute;top:0px;left:0px;right:0px;bottom:0px';
    console.log('Hello, Phi\x67ros Simulator!');
    // config
    this.speed = 1;
    this.lineScale = 57.6;
    this.noteScale = 0.1; // note缩放设定值
    this.noteScaleRatio = 8e3; // note缩放比率，由noteScale计算而来
    this.brightness = 0.6;
    // this.songName = '';
    // this.chartLevel = '';
    // this.illustrator = '';
    // this.chartDesign = '';
    // this.feedback = true;
    // this.imageBlur = true;
    this.multiHint = true;
    // this.hitSound = true;
    // this.anchorPoint = false;
    // this.coloredLine = true;
    // this.perfectLine = '#feffa9';
    // this.goodLine = '#a2eeff';
    // this.perfectNote = '#ffeca0';
    // this.goodNote = '#b4e1ff';
    // this.badNote = '#6c4343';
    this.playMode = 0; // 0:game,1:auto,2:hyper,3:auto&hyper
    this.musicVolume = 1;
    this.soundVolume = 1;
    // this.showTransition = true;
    // this.chartOffset = 0;
    this._mirrorType = 0;
    this.enableFR = false;
    this.enableVP = false;
    // chart
    this.chart = null;
    this.bgMusic = null;
    this.bgVideo = null;
    this.lines = [];
    this.notes = [];
    this.taps = [];
    this.drags = [];
    this.flicks = [];
    this.holds = [];
    this.linesReversed = [];
    this.notesReversed = [];
    this.tapsReversed = [];
    this.dragsReversed = [];
    this.flicksReversed = [];
    this.holdsReversed = [];
    this.tapholds = [];
    // canvas
    this.lowResFactor = 1;
    this.renderScale = 1;
    this.width = 0;
    this.height = 0;
    this.wlen = 0;
    this.hlen = 0;
    this.scaleX = 0;
    this.scaleY = 0;
    this.matX = x => x;
    this.matY = y => y;
    this.matR = r => r;
    this.initialized = false;
    // event
    this._setLowResFactor(1);
    this.resizeCanvas();
  }
  public get duration(): number {
    if (this.bgMusic) return this.bgMusic.duration;
    if (this.chart) return this.chart.maxSeconds + 0.5;
    throw new TypeError('Illegal state');
  }
  public get logicalWidth(): number {
    return this.width;
  }
  public get logicalHeight(): number {
    return this.height;
  }
  // config
  public setNoteScale(num = 1): void {
    this.noteScale = num;
    const contentWidth = Math.min(this.canvasfg.width, this.canvasfg.height * 16 / 9);
    // Phigros/Phira 的默认音符宽度是屏幕宽的 13.175%（phire core.rs:3 NOTE_WIDTH_RATIO_BASE = 0.13175016，
    // 同时也是判定宽度的基准）。这里的 noteScale 仍按「屏幕宽的倍数」使用（默认 0.1），
    // 换算到 Phigros 基准后音符才不会小一圈（旧公式直接乘 0.1，音符只有 Phigros 的 76%）。
    const NOTE_SCALE_REFERENCE = 0.1;
    const NOTE_WIDTH_RATIO_BASE = 0.13175016;
    this.noteScaleRatio = contentWidth * this.noteScale / NOTE_SCALE_REFERENCE * NOTE_WIDTH_RATIO_BASE / 8080; // note、特效缩放
  }
  /** 调试：当前渲染/翻转状态（给 HUD 覆盖层用） */
  public debugSnapshot(): Record<string, unknown> {
    return {
      mirror: this._mirrorType,
      renderScale: this.renderScale,
      lowResFactor: this.lowResFactor,
      canvasfg: canvasfgShape(this),
      wlen: this.wlen,
      hlen: this.hlen
    };
  }

  public setLowResFactor(num = 1): void {
    this._setLowResFactor(num);
    this._resizeCanvas();
  }
  public setRenderScale(num = 1): void {
    const quality = Number.isFinite(num) ? Math.min(4, Math.max(1, Math.round(num))) : 3;
    this.renderScale = [0.25, 0.5, 1, 2.5][quality - 1];
    this._resizeCanvas();
  }
  public resizeCanvas(): void {
    const rect = this.stage?.getBoundingClientRect?.();
    // 练习模式弹层、切谱瞬间 stage 可能被隐藏/拿到 0 尺寸；此时把宽高写进 canvas 会得到 0x0 画布，
    // 后面 drawImage(canvasfg) 就会抛 "image argument is a canvas element with a width or height of 0"。
    if (rect == null || !(rect.width > 0) || !(rect.height > 0)) return;
    const { width, height } = rect;
    if (this.width === width && this.height === height) return;
    this.width = width;
    this.height = height;
    this.canvas.style.cssText += `;width:${width.toFixed(3)}px;height:${height.toFixed(3)}px`; // 只有inset还是会溢出
    this._resizeCanvas();
  }
  public mirrorView(code = this._mirrorType): void {
    const n = 3 & code;
    this._mirrorType = n;
    this.transformView(1 & n ? -1 : 1, 2 & n ? -1 : 1, 0, 0);
  }
  public transformView(scaleX = 1, scaleY = 1, offsetX = 0, offsetY = 0): void {
    const { canvasfg } = this;
    const xa = canvasfg.width * scaleX;
    const xb = (canvasfg.width - xa) * 0.5;
    const ya = -canvasfg.height * scaleY;
    const yb = (canvasfg.height - ya) * 0.5;
    const ra = -Math.sign(scaleX * scaleY) * Math.PI / 180;
    const rb = scaleY > 0 ? 0 : Math.PI;
    const tx = Math.sign(scaleY) * xa * 0.05625;
    const ty = Math.sign(scaleY) * -ya * 0.6; // 控制note流速
    this.matX = x => xb + xa * (x - offsetX);
    this.matY = y => yb + ya * (y - offsetY);
    this.matR = r => rb + ra * r;
    this.scaleX = tx;
    this.scaleY = ty;
    this.initialized = true;
  }
  // note预处理
  public prerenderChart(chart: Chart): void {
    this.lines.length = 0;
    this.notes.length = 0;
    this.taps.length = 0;
    this.drags.length = 0;
    this.flicks.length = 0;
    this.holds.length = 0;
    this.tapholds.length = 0;
    const chartNew = chart.duplicate() as ChartExtends;
    for (const line of chartNew.judgeLineList) {
      let y = Math.fround(line.speedEvents[0].startTime / line.bpm * 1.875);
      let y2 = y; // float32
      for (const evt of line.speedEvents) {
        evt.floorPosition = y;
        evt.floorPosition2 = y2;
        const dy = (evt.endTime - evt.startTime) / line.bpm * 1.875;
        y += dy * evt.value;
        y2 += Math.fround(Math.fround(dy) * evt.value);
        y = Math.fround(y);
        y2 = Math.fround(y2);
      }
    }
    const ss = {
      aniStart: 1e9,
      aniEnd: 0,
      hitStart: 1e9,
      hitEnd: 0
    };
    const aniUpdate = (seconds: number) => {
      if (seconds < ss.aniStart) ss.aniStart = seconds;
      if (seconds > ss.aniEnd) ss.aniEnd = seconds;
    };
    const hitUpdate = (seconds: number) => {
      aniUpdate(seconds);
      if (seconds < ss.hitStart) ss.hitStart = seconds;
      if (seconds > ss.hitEnd) ss.hitEnd = seconds;
    };
    // 添加seconds
    const addSeconds = (events: EventSeconds[], bpm: number) => {
      for (const evt of events) {
        evt.startSeconds = evt.startTime / bpm * 1.875;
        evt.endSeconds = evt.endTime / bpm * 1.875;
        if (evt.startTime > 1 - 1e6) aniUpdate(evt.startSeconds);
        if (evt.endTime < 1e9 && evt.endTime !== events[events.length - 1].endTime) aniUpdate(evt.endSeconds);
      }
    };
    // 获取note最大可见位置
    const getMaxVisiblePos = (x: number) => {
      const n = Math.fround(x);
      if (!isFinite(n)) throw new TypeError('Argument must be a finite number');
      const magic = 11718.75;
      const prime = n >= magic ? 2 ** Math.floor(1 + Math.log2(n / magic)) : 1;
      const a = n / prime + 0.001;
      const r = Math.fround(a);
      if (r <= a) return r * prime;
      const a_ = new Float32Array([a]);
      new Uint32Array(a_.buffer)[0] += a_[0] <= 0 ? 1 : -1;
      return a_[0] * prime;
    };
    // 向Renderer添加Note
    const addNote = (note: NoteExtends, beat32: number, line: JudgeLineExtends, noteId: number, isAbove: boolean) => {
      note.offsetX = 0;
      note.offsetY = 0;
      note.alpha = 0;
      note.holdUpTime = 0;
      note.seconds = note.time * beat32;
      note.holdSeconds = note.holdTime * beat32;
      // 每秒多少拍：给 index.ts 的 appear_before 剔除用（prpr core/note.rs:198-205 是按拍比较的）
      (note as unknown as { secPerBeat?: number }).secPerBeat = beat32 * 32;
      note.maxVisiblePos = getMaxVisiblePos(note.floorPosition);
      // 可变速 Hold：尾部与头部的 floorPosition 之差才是真实长度。
      // speedEvents 自带 startSeconds（已经是秒域），必须直接在秒域积分：
      // 用 line.bpm 把拍换算成秒时，bpm 变化后换算系数是错的，会算出 -200 这类垃圾跨度。
      {
        const events = line.speedEvents as { startSeconds?: number; endSeconds?: number; value: number; floorPosition?: number }[];
        // 假音符的 time 带 +1e9 编码，取 floor 时必须先取模。
        const noteSec = (note.time % 1e9) * beat32;
        // 官方 PGS 的 chart.json 里 speedEvents 只有 {startTime,endTime,value}，没有 floorPosition，
        // 段内相对值（从 0 起算）被当成绝对 floor 时，Hold 尾巴会算到 floor≈0，
        // 几何长度爆成几十屏。所以一律从音符自身的 floorPosition 出发按时间段积分速度。
        const speedIntegral = (fromSec: number, toSec: number): number => {
          if (events.length === 0 || !(toSec > fromSec)) return 0;
          let total = 0;
          for (const evt of events) {
            const start = evt.startSeconds ?? 0;
            const end = evt.endSeconds ?? start;
            if (!(end > fromSec)) continue;
            if (start >= toSec) break;
            const a = Math.max(start, fromSec);
            const b = Math.min(end, toSec);
            if (b > a) total += (b - a) * evt.value;
          }
          return total;
        };
        // RPE 转换器给的 speedEvents 自带 floorPosition（含 9999 传送、speed=0 冻结这类跳变），
        // 有它时必须按事件值走，否则积分会抹掉这些不连续点；只有官方 PGS（无 floorPosition）才用积分兜底。
        const hasEventFloor = events.some((e) => Number.isFinite(e.floorPosition as number));
        const floorAtSec = (sec: number): number => {
          if (!hasEventFloor) return note.floorPosition + speedIntegral(noteSec, sec);
          let chosen = events[0];
          for (const evt of events) {
            const start = evt.startSeconds ?? 0;
            if (start <= sec) chosen = evt; else break;
          }
          return (chosen.floorPosition ?? 0) + (sec - (chosen.startSeconds ?? 0)) * chosen.value;
        };
        // 假音符的 time 带 +1e9 编码，取 floor 时必须先取模。
        const endSec = (note.time % 1e9 + note.holdTime) * beat32;
        // 转换器已经按 Bpm 列表积分出 holdEndFloor（单位与 note.floorPosition 一致），优先用它；
        // 只有缺失时才在这里补算（speedEvents 在 SimPhi 里没有 startSeconds，补算只能兜底）。
        const providedEnd = (note as unknown as { holdEndFloor?: number }).holdEndFloor;
        const keepProvided = note.type === 3 && providedEnd != null && Number.isFinite(providedEnd) && providedEnd !== note.floorPosition;
        if (note.type !== 3) (note as unknown as { holdEndFloor: number }).holdEndFloor = note.floorPosition;
        else if (!keepProvided) (note as unknown as { holdEndFloor: number }).holdEndFloor = floorAtSec(endSec);
        (note as unknown as { floorAtTime: (sec: number) => number }).floorAtTime = floorAtSec;
      }
      if (note.time < 1e9) {
        hitUpdate(note.seconds);
        hitUpdate(note.seconds + note.holdSeconds);
      }
      note.line = line;
      note.lineId = line.lineId;
      note.noteId = noteId;
      note.isAbove = isAbove;
      note.name = `${line.lineId}${isAbove ? '+' : '-'}${noteId}${'?tdhf'[note.type]}`;
      this.notes.push(note);
      if (note.type === 1) this.taps.push(note);
      else if (note.type === 2) this.drags.push(note);
      else if (note.type === 3) this.holds.push(note);
      else if (note.type === 4) this.flicks.push(note);
      if (note.type === 1 || note.type === 3) this.tapholds.push(note);
    };
    const sortNote = (a: NoteExtends, b: NoteExtends) => a.seconds - b.seconds || a.lineId - b.lineId || a.noteId - b.noteId;
    // 优化events
    chartNew.judgeLineList.forEach((i, lineId) => i.lineId = lineId);
    for (const line of chartNew.judgeLineList) {
      line.bpm *= this.speed;
      line.offsetX = 0;
      line.offsetY = 0;
      line.alpha = 0;
      line.rotation = 0;
      line.color = [255, 255, 255];
      line.scaleX = 1;
      line.scaleY = 1;
      line.colorEventsIndex = 0;
      line.scaleXEventsIndex = 0;
      line.scaleYEventsIndex = 0;
      line.positionY = 0; // 临时过渡用
      line.positionY2 = 0;
      // line.speedEvents = normalizeSpeedEvent(line.speedEvents) as SpeedEventExtends[];
      // line.judgeLineDisappearEvents = normalizeLineEvent(line.judgeLineDisappearEvents) as LineEventExtends[];
      // line.judgeLineMoveEvents = normalizeLineEvent(line.judgeLineMoveEvents) as LineEventExtends[];
      // line.judgeLineRotateEvents = normalizeLineEvent(line.judgeLineRotateEvents) as LineEventExtends[];
      line.disappearEventsIndex = 0;
      line.moveEventsIndex = 0;
      line.rotateEventsIndex = 0;
      line.speedEventsIndex = 0;
      addSeconds(line.speedEvents, line.bpm);
      addSeconds(line.judgeLineDisappearEvents, line.bpm);
      addSeconds(line.judgeLineMoveEvents, line.bpm);
      addSeconds(line.judgeLineRotateEvents, line.bpm);
      {
        // 控制曲线随线一起带过来（否则 noteControl 永远采到默认值 1）
        const chartLine = line as unknown as Record<string, unknown>;
        for (const key of ['alphaControl', 'sizeControl', 'posControl', 'yControl', 'skewControl']) {
          if (chartLine[key] != null) (line as unknown as Record<string, unknown>)[key] = chartLine[key];
        }
        // isCover：false 时越过判定线的音符淡出隐藏
        (line as unknown as { showBelow?: boolean }).showBelow = chartLine.showBelow !== false;
        const chartTexture = (chartLine as unknown as { texture?: string | null }).texture;
        (line as unknown as { texture?: string | null }).texture = typeof chartTexture === 'string' ? chartTexture : null;
      }
      this.lines.push(line); // TODO: 可以定义新类避免函数在循环里定义
      line.notesAbove.forEach((j, noteId) => addNote(j, 1.875 / line.bpm, line, noteId, true));
      line.notesBelow.forEach((j, noteId) => addNote(j, 1.875 / line.bpm, line, noteId, false));
    }
    this.notes.sort(sortNote);
    this.taps.sort(sortNote);
    this.drags.sort(sortNote);
    this.holds.sort(sortNote);
    this.flicks.sort(sortNote);
    this.notesReversed = this.notes.toReversed();
    this.tapsReversed = this.taps.toReversed();
    this.dragsReversed = this.drags.toReversed();
    this.holdsReversed = this.holds.toReversed();
    this.flicksReversed = this.flicks.toReversed();
    // RPE 的 zOrder 决定绘制层级：phire 在 core/chart.rs:56 按 (z_index, 下标) 升序绘制，
    // zOrder 小的先画（在下）、大的盖在上面。之前一律按数组逆序画，忽略了 zOrder，
    // 于是带负 zOrder 的装饰线会把本该在上层的线整个盖住（enchanted love 那种满屏色块）。
    // 同一 zOrder 内部按「下标升序绘制」（下标大的后画、盖在上面）：
    // phire 是 order.sort_unstable_by_key(|it| (lines[*it].z_index, *it))（core/chart.rs:56），
    // phira 同款（prpr/src/core/chart.rs:56），都是「下标大 = 在上」。
    // 旧实现按下标逆序画，于是「cover」遮罩线（谱里用同色大线号遮盖前一条线，
    // 比如 enchanted love 的 HeartBeatLine_cover 盖住心跳基线）反而被压在下面，
    // 表现为「图案中间一直有一根多余的线」。
    this.linesReversed = this.lines.slice().sort((a, b) => {
      const za = Number((a as unknown as { zOrder?: number }).zOrder);
      const zb = Number((b as unknown as { zOrder?: number }).zOrder);
      return (Number.isFinite(za) ? za : 0) - (Number.isFinite(zb) ? zb : 0) || a.lineId - b.lineId;
    });
    this.tapholds.sort(sortNote);
    // 多押标记
    const timeOfMulti: Record<string, number> = {};
    for (const note of this.notes) timeOfMulti[note.seconds.toFixed(6)] = timeOfMulti[note.seconds.toFixed(6)] ? 2 : 1;
    // 双押高亮（HL 皮肤）只在谱面显式标记时启用：phire 对 RPE/PEC/PGR 一律 multiple_hint = false
    // （phire/src/parse/rpe.rs:533），之前按「同一时刻恰好两个音符」自动判定会把 Introduction_2
    // 这种多判定线同时出招的谱面整片染成 HL（黄色描边），与 phire 完全不同。
    void timeOfMulti;
    for (const note of this.notes) note.isMulti = (note as unknown as { isMulti?: boolean }).isMulti === true;
    // 分析邻近Note(0.01s内标记，用于预处理Flick,TapHold重叠判定)
    for (let i = 0; i < this.flicks.length; i++) {
      const note = this.flicks[i];
      note.nearNotes = [];
      for (let j = i + 1; j < this.flicks.length; j++) {
        const note2 = this.flicks[j];
        if (Math.fround(note2.seconds - note.seconds) > 0.01) break;
        note.nearNotes.push(note2);
      }
    }
    for (let i = 0; i < this.tapholds.length; i++) {
      const note = this.tapholds[i];
      note.nearNotes = [];
      for (let j = i + 1; j < this.tapholds.length; j++) {
        const note2 = this.tapholds[j];
        if (Math.fround(note2.seconds - note.seconds) > 0.01) break;
        note.nearNotes.push(note2);
      }
    }
    this.chart = chartNew;
    this.chart.maxSeconds = ss.aniEnd;
  }
  /** 从0开始，将事件index定位到正确位置 */
  public seekLineEventIndex(time?: number): void {
    if (!this.initialized) throw new Error('Not initialized');
    for (const line of this.lines) {
      line.speedEventsIndex = 0;
      line.disappearEventsIndex = 0;
      line.moveEventsIndex = 0;
      line.rotateEventsIndex = 0;
      line.colorEventsIndex = 0;
      line.scaleXEventsIndex = 0;
      line.scaleYEventsIndex = 0;
      if (time == null) continue;
      while (line.speedEventsIndex < line.speedEvents.length && line.speedEvents[line.speedEventsIndex].endSeconds < time) line.speedEventsIndex++;
      while (line.disappearEventsIndex < line.judgeLineDisappearEvents.length && line.judgeLineDisappearEvents[line.disappearEventsIndex].endSeconds < time) line.disappearEventsIndex++;
      while (line.moveEventsIndex < line.judgeLineMoveEvents.length && line.judgeLineMoveEvents[line.moveEventsIndex].endSeconds < time) line.moveEventsIndex++;
      while (line.rotateEventsIndex < line.judgeLineRotateEvents.length && line.judgeLineRotateEvents[line.rotateEventsIndex].endSeconds < time) line.rotateEventsIndex++;
    }
  }
  public updateByTime(time: number): void {
    if (!this.initialized) throw new Error('Not initialized');
    for (const line of this.lines) {
      // 事件插值语义与 phire core/anim.rs:83-114（set_time + now_opt_inner）一致：
      // 取「最后一个已经开始的事件」（startSeconds <= time）在其中线性插值，事件之间保持前一条事件的 end 值。
      // 旧实现用 `time > evt.endSeconds` 过滤，会把「还没开始的下一条事件」当成当前事件，dt 因此为负：
      // 判定线会提前跳到下一个关键帧（line29 的 scaleY 在 62.17s 之前就被算成 0.6 ⇒ HUD combo 被压扁）、
      // alpha 被外插成负数（drawLine 会因 alpha<=0 整条跳过）、位移/旋转也会提前跳变。
      for (let i = line.disappearEventsIndex, len = line.judgeLineDisappearEvents.length; i < len; i++) {
        const evt = line.judgeLineDisappearEvents[i];
        const start = evt.startSeconds ?? 0;
        const end = evt.endSeconds ?? start;
        if (start > time) break;
        const dt = end > start ? Math.min(1, Math.max(0, (time - start) / (end - start))) : 1;
        line.alpha = evt.start + (evt.end - evt.start) * dt;
        if (line.alpha > 1) line.alpha = 1;
        line.disappearEventsIndex = i;
      }
      for (let i = line.moveEventsIndex, len = line.judgeLineMoveEvents.length; i < len; i++) {
        const evt = line.judgeLineMoveEvents[i];
        const start = evt.startSeconds ?? 0;
        const end = evt.endSeconds ?? start;
        if (start > time) break;
        const dt = end > start ? Math.min(1, Math.max(0, (time - start) / (end - start))) : 1;
        line.offsetX = this.matX(evt.start + (evt.end - evt.start) * dt);
        line.offsetY = this.matY(evt.start2 + (evt.end2 - evt.start2) * dt);
        line.moveEventsIndex = i;
      }
      for (let i = line.rotateEventsIndex, len = line.judgeLineRotateEvents.length; i < len; i++) {
        const evt = line.judgeLineRotateEvents[i];
        const start = evt.startSeconds ?? 0;
        const end = evt.endSeconds ?? start;
        if (start > time) break;
        const dt = end > start ? Math.min(1, Math.max(0, (time - start) / (end - start))) : 1;
        line.rotation = this.matR(evt.start + (evt.end - evt.start) * dt);
        line.cosr = Math.cos(line.rotation);
        line.sinr = Math.sin(line.rotation);
        line.rotateEventsIndex = i;
      }
      // RPE extended：判定线颜色 / 宽度 / 文本大小（与 Phira 一致，按线的事件插值）
      // 与上面的 alpha/move/rotate 同一套语义：只在事件真正开始之后才应用它；
      // 事件之间保持前一条的 end 值（旧实现遇到「还没开始的下一条事件」直接用它 start 值，scale 会提前跳）。
      // 进度必须过一遍事件自带的 easing：RPE 的生长动画基本都用缓动，
      // 按匀速插值会让线长在动画中段明显偏短（enchanted love 开头圆点和线端出现缝隙就是这个）。
      const lineScaleAt = (events: { startSeconds: number | null; endSeconds: number | null; start: number; end: number; easing?: unknown }[], index: number) => {
        const prev = index > 0 ? events[index - 1] : undefined;
        let value = prev != null ? prev.end : events[0] != null ? events[0].start : 1;
        let applied = index;
        for (let i = index, len = events.length; i < len; i++) {
          const evt = events[i];
          const start = evt.startSeconds ?? 0;
          const end = evt.endSeconds ?? start;
          if (start > time) break;
          const raw = end > start ? Math.min(1, Math.max(0, (time - start) / (end - start))) : 1;
          value = evt.start + (evt.end - evt.start) * easeProgress(evt.easing, raw);
          applied = i;
        }
        return { value, index: applied };
      };
      if (line.scaleXEvents.length) {
        const next = lineScaleAt(line.scaleXEvents, line.scaleXEventsIndex);
        line.scaleX = next.value;
        line.scaleXEventsIndex = next.index;
      }
      if (line.scaleYEvents.length) {
        const next = lineScaleAt(line.scaleYEvents, line.scaleYEventsIndex);
        line.scaleY = next.value;
        line.scaleYEventsIndex = next.index;
      }
      if (line.colorEvents.length) {
      // 取「最后一个 startSeconds <= time」的事件。旧实现从上次下标继续往后找，遇到下一条还没开始的事件
      // 就直接用它的 start 色，于是两条染色事件之间颜色会跳回白色（30s 的 UI 染色看起来没生效就是这个）。
      // 现在语义与 Phira 一致：事件之间保持上一条的 end 色。
      const evs = line.colorEvents;
      let idx = 0;
      for (let i = 0; i < evs.length; i++) {
        if ((evs[i].startSeconds ?? 0) <= time) idx = i; else break;
      }
      const evt = evs[idx];
      const start = evt.startSeconds ?? 0;
      const end = evt.endSeconds ?? start;
      if (time >= end) {
        line.color = [evt.end[0], evt.end[1], evt.end[2]];
      } else if (time <= start) {
        line.color = [evt.start[0], evt.start[1], evt.start[2]];
      } else {
        const dt = (time - start) / (end - start);
        line.color = [0, 1, 2].map(k => evt.start[k] + (evt.end[k] - evt.start[k]) * dt);
      }
      line.colorEventsIndex = idx;
    }
      {
        // 事件数最多几百个：不再依赖单调游标（seek/预渲染会把游标推过末尾，
        // 之后 positionY 永远停在初值 0，整条线上的音符会被甩到画布外几十万像素）。
        const evts = line.speedEvents;
        let picked: (typeof evts)[number] | null = null;
        for (let i = 0; i < evts.length; i++) {
          if ((evts[i].startSeconds ?? 0) <= time) { picked = evts[i]; line.speedEventsIndex = i; }
          else break;
        }
        if (picked == null && evts.length > 0) { picked = evts[0]; line.speedEventsIndex = 0; }
        if (picked != null) {
          line.positionY = (time - picked.startSeconds) * this.speed * picked.value + (this.enableFR ? picked.floorPosition2 : picked.floorPosition);
          line.positionY2 = (time - picked.startSeconds) * this.speed * picked.value + picked.floorPosition2;
        }
      }
      const getGoodY = (i: NoteExtends) => {
        if (i.type !== 3) return (i.floorPosition - line.positionY) * i.speed;
        if (i.seconds >= time) return i.floorPosition - line.positionY;
        // 已命中：真 Hold 钉在判定线上（phire core/note.rs:402 bottom = h - line_height = 0）；
        // 假 Hold 不会真被按住，保持时间漂移。
        if ((i as unknown as { isFake?: boolean }).isFake === true) return (i.seconds - time) * this.speed * i.speed;
        return 0;
      };
      const getBadY = (i: NoteExtends) => {
        if (i.badTime == null) return getGoodY(i);
        if (performance.now() - i.badTime > 500) delete i.badTime;
        if (i.badY == null) i.badY = getGoodY(i);
        return i.badY;
      };
      const setAlpha = (i: NoteExtends, dx: number, dy: number) => {
        i.projectX = line.offsetX + dx * i.cosr;
        i.offsetX = i.projectX + dy * i.sinr;
        i.projectY = line.offsetY + dx * i.sinr;
        i.offsetY = i.projectY - dy * i.cosr;
        i.visible = (i.offsetX - this.wlen) ** 2 + (i.offsetY - this.hlen) ** 2 < (this.wlen * 1.23625 + this.hlen + this.scaleY * i.holdSeconds * this.speed * i.speed) ** 2; // Math.hypot实测性能较低
        // RPE visibleTime：提前可见时间（秒），999999 表示无限
        {
          const vt = (i as unknown as { visibleTime?: number }).visibleTime;
          if (vt != null && vt < 99999 && i.seconds > time && i.seconds - time > vt) i.visible = false;
        }
        i.showPoint = false;
        if (i.badTime != null) {
          // Not bad
        } else if (i.seconds > time) {
          i.showPoint = true;
          const isHidden = i.maxVisiblePos < line.positionY2;
          i.alpha = isHidden || this.enableVP && getGoodY(i) * 0.6 > 2 ? 0 : i.type === 3 && i.speed === 0 ? 0 : 1;
        } else {
          // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
          i.frameCount = i.frameCount == null ? 0 : i.frameCount + 1;
          if (i.type === 3) {
            i.showPoint = true;
            i.alpha = i.speed === 0 ? 0 : i.status % 4 === 2 ? 0.45 : 1;
          } else i.alpha = Math.max(1 - (time - i.seconds) / 0.16, 0); // 过线后0.16s消失
        }
      };
      for (const note of line.notesAbove) {
        note.cosr = line.cosr;
        note.sinr = line.sinr;
        setAlpha(note, this.scaleX * note.positionX, this.scaleY * getBadY(note));
      }
      for (const note of line.notesBelow) {
        note.cosr = -line.cosr;
        note.sinr = -line.sinr;
        setAlpha(note, -this.scaleX * note.positionX, this.scaleY * getBadY(note));
      }
    }
    // 父子线：子线跟随父线的位置与（默认）旋转。RPE 里 father 默认 -1，只有显式子线才处理。
    this.applyFatherTransforms();
  }
  /**
   * 子判定线只继承父线**旋转**；位置由转换器烘焙，这里绝不能再算一遍。
   *
   * 位置：re/extends-main/src/pec/rpe2json.ts:219-246 mergeFather 已经把
   *   childWorld = fatherPos + Rot(fatherRot) * childLocal
   * 按父子事件端点切时间片烘进子线的 moveX/moveY 事件，等式与 phire core/line.rs:257-264 的
   * fetch_pos（parent_translation + Rot(parent_rot) * self.now_translation）完全一致。
   * 旧实现在这里又绕父线原点转了一次子线、只把父位移当参考点，属于二次变换：
   * 大考试 t≈198.5 子线 0–6 整体偏移 35–105px（t=125–127 的 37 号子线同样偏）。
   *
   * 旋转：转换器不碰 rotateEvents，phire core/line.rs:266-274 fetch_rot 只在
   * rotateWithParent 时叠加父线旋转，所以这一半必须由渲染端补。
   */
  private applyFatherTransforms(): void {
    const lines = this.lines as (Renderer.JudgeLine & { father?: number; rotateWithFather?: boolean })[];
    // 不能用「合成后把 line.father 置 -1」来防重复叠加：渲染线对象常驻，父子关系会在第一帧后
    // 被永久抹掉，子线再也不跟父线（125s 多级父线事件就是这么坏的）。改用「本轮已处理」集合，
    // 并要求父线先合成，father 字段本身只读。
    const done = new Set<Renderer.JudgeLine>();
    const limit = Math.min(16, lines.length);
    for (let pass = 0; pass < limit; pass++) {
      let changed = false;
      for (const line of lines) {
        if (done.has(line)) continue;
        const father = line.father ?? -1;
        if (father < 0 || father >= lines.length || lines[father] === line) { done.add(line); continue; }
        const parent = lines[father];
        if ((parent.father ?? -1) >= 0 && !done.has(parent)) continue; // 等父线先合成
        if (line.rotateWithFather === true) {
          line.rotation += parent.rotation;
          line.cosr = Math.cos(line.rotation);
          line.sinr = Math.sin(line.rotation);
          for (const note of line.notesAbove) {
            note.cosr = line.cosr;
            note.sinr = line.sinr;
          }
          for (const note of line.notesBelow) {
            note.cosr = -line.cosr;
            note.sinr = -line.sinr;
          }
        }
        done.add(line);
        changed = true;
      }
      if (!changed) break;
    }
  }
  private _setLowResFactor(num = 1) {
    this.lowResFactor = num;
  }
  private _resizeCanvas() {
    const { canvas, canvasfg, width, height } = this;
    const devicePixelRatio = Number.isFinite(self.devicePixelRatio) ? self.devicePixelRatio : 1;
    const lowResFactor = this.lowResFactor * devicePixelRatio * this.renderScale;
    const widthLowRes = width * lowResFactor;
    const heightLowRes = height * lowResFactor;
    canvas.width = widthLowRes;
    canvas.height = heightLowRes;
    canvasfg.width = Math.min(widthLowRes, heightLowRes * 16 / 9);
    canvasfg.height = heightLowRes;
    this.wlen = canvasfg.width / 2;
    this.hlen = canvasfg.height / 2;
    // 注意：这里**不能**再调 mirrorView()。尺寸/清晰度变化时重建画布不该改变翻转语义，
    // 否则 setLowResFactor / setRenderScale 会顺带把整张谱镜像掉（"变糊的同时上下翻转"）。
    this.transformView(1 & this._mirrorType ? -1 : 1, 2 & this._mirrorType ? -1 : 1, 0, 0);
    this.setNoteScale(this.noteScale);
    this.lineScale = canvasfg.width > canvasfg.height * 0.75 ? canvasfg.height / 18.75 : canvasfg.width / 14.0625; // 判定线、文字缩放
  }
}
export namespace Renderer {
  export type Note = NoteExtends;
  export type JudgeLine = JudgeLineExtends;
}
// // 规范判定线事件
// function normalizeLineEvent(events: JudgeLineEvent[]) {
//   const oldEvents = events.map(i => new JudgeLineEvent(i as unknown as Record<string, unknown>)); // 深拷贝
//   if (!oldEvents.length) return [new JudgeLineEvent({ startTime: -999999, endTime: 1e9 })]; // 如果没有事件，添加一个默认事件(以后添加warning)
//   const newEvents = [
//     new JudgeLineEvent({
//       startTime: -999999,
//       endTime: 0,
//       start: oldEvents[0].start,
//       end: oldEvents[0].start,
//       start2: oldEvents[0].start2,
//       end2: oldEvents[0].start2
//     })
//   ]; // 以1-1e6开头
//   oldEvents.push(new JudgeLineEvent({
//     startTime: oldEvents[oldEvents.length - 1].endTime,
//     endTime: 1e9,
//     start: oldEvents[oldEvents.length - 1].end,
//     end: oldEvents[oldEvents.length - 1].end,
//     start2: oldEvents[oldEvents.length - 1].end2,
//     end2: oldEvents[oldEvents.length - 1].end2
//   })); // 以1e9结尾
//   for (const i2 of oldEvents) {
//     // 保证时间连续性
//     if (i2.startTime > i2.endTime) continue;
//     const i1 = newEvents[newEvents.length - 1];
//     if (i1.endTime > i2.endTime) {
//       // 忽略
//     } else if (i1.endTime === i2.startTime) newEvents.push(i2);
//     else if (i1.endTime < i2.startTime) {
//       newEvents.push(new JudgeLineEvent({
//         startTime: i1.endTime,
//         endTime: i2.startTime,
//         start: i1.end,
//         end: i1.end,
//         start2: i1.end2,
//         end2: i1.end2
//       }), i2);
//     } else if (i1.endTime > i2.startTime) {
//       newEvents.push(new JudgeLineEvent({
//         startTime: i1.endTime,
//         endTime: i2.endTime,
//         start: (i2.start * (i2.endTime - i1.endTime) + i2.end * (i1.endTime - i2.startTime)) / (i2.endTime - i2.startTime),
//         end: i1.end,
//         start2: (i2.start2 * (i2.endTime - i1.endTime) + i2.end2 * (i1.endTime - i2.startTime)) / (i2.endTime - i2.startTime),
//         end2: i1.end2
//       }));
//     }
//   }
//   // 合并相同变化率事件
//   const newEvents2 = [newEvents.shift()!];
//   for (const i2 of newEvents) {
//     const i1 = newEvents2[newEvents2.length - 1];
//     const d1 = i1.endTime - i1.startTime;
//     const d2 = i2.endTime - i2.startTime;
//     if (i2.startTime === i2.endTime) {
//       // 忽略
//     } else if (i1.end === i2.start && i1.end2 === i2.start2 && (i1.end - i1.start) * d2 === (i2.end - i2.start) * d1 && (i1.end2 - i1.start2) * d2 === (i2.end2 - i2.start2) * d1) {
//       i1.endTime = i2.endTime;
//       i1.end = i2.end;
//       i1.end2 = i2.end2;
//     } else newEvents2.push(i2);
//   }
//   return newEvents2;
// }
// // 规范speedEvents
// function normalizeSpeedEvent(events: SpeedEvent[]) {
//   const newEvents = [];
//   for (const i2 of events) {
//     const i1 = newEvents[newEvents.length - 1];
//     if (i1?.value === i2.value) i1.endTime = i2.endTime;
//     else newEvents.push(i2);
//   }
//   return newEvents;
// }

