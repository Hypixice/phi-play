import Type from './Type';
export class SpeedEvent {
  public startTime: number;
  public endTime: number;
  public value: number;
  public constructor(event: Record<string, unknown>) {
    this.startTime = Type.int(event.startTime);
    this.endTime = Type.int(event.endTime);
    this.value = Type.float(event.value);
  }
}
export class Note {
  /** 自定义打击音（RPE hitsound）；空表示用默认音 */
  public hitsound: string | null;
  /** RPE 音符宽度倍率（size） */
  public size: number;
  /** RPE 纵向偏移 */
  public yOffset: number;
  /** RPE 提前可见时间（秒），999999 = 无限 */
  public visibleTime: number;
  /** RPE 贴图颜色混合（tint） */
  public tint: [number, number, number] | null;
  /** RPE 不透明度 0-255 */
  public noteAlpha: number;
  /** RPE 打击特效染色：RGB 颜色（tintHitEffects 为布尔 true 时表示沿用 tint） */
  public tintHitEffects: [number, number, number] | null;
  /** 判定区域（横向）倍率，RPE note.judgeArea；默认 1 */
  public judgeArea: number;
  /** 假音符（isFake）：不计分、不能被打击、永远处于“打击状态” */
  public isFake: boolean;
  public type: number;
  public time: number;
  public positionX: number;
  public holdTime: number;
  public speed: number;
  public floorPosition: number;
  /** 可变速 Hold：转换器积分的「尾巴所在 floorPosition」（单位同 floorPosition）；非 Hold 等于 floorPosition */
  public holdEndFloor: number | null;
  public holdTravelFloor: number | null;
  public constructor(note: Record<string, unknown>) {
    this.type = Type.int(note.type);
    this.isFake = (note as { isFake?: unknown }).isFake === true || Number((note as { isFake?: unknown }).isFake) === 1;
    {
      // 注意 Number(null) === 0：Chart 会被二次构造（core.ts 对 main.modify 的结果再 new 一次），
      // 第一遍算出来的 null 在第二遍会被读成 0，于是 Hold 的 holdEndFloor 变成 0、
      // 几何长度爆成几十屏。这里必须先判 null/undefined 再转数值。
      const rawEnd = (note as { holdEndFloor?: unknown }).holdEndFloor;
      const endNum = rawEnd == null ? NaN : Number(rawEnd);
      this.holdEndFloor = Number.isFinite(endNum) ? endNum : null;
      const rawTravel = (note as { holdTravelFloor?: unknown }).holdTravelFloor;
      const travelNum = rawTravel == null ? NaN : Number(rawTravel);
      this.holdTravelFloor = Number.isFinite(travelNum) ? travelNum : null;
    }
    this.time = Type.int(note.time);
    this.positionX = Type.float(note.positionX);
    {
      const raw = (note as { hitsound?: unknown; hitSound?: unknown }).hitsound ?? (note as { hitSound?: unknown }).hitSound;
      this.hitsound = typeof raw === 'string' && raw.trim() ? raw.trim() : null;
    }
    {
      const rawSize = Number((note as { size?: unknown }).size);
      this.size = Number.isFinite(rawSize) && rawSize > 0 ? rawSize : 1;
      const rawY = Number((note as { yOffset?: unknown }).yOffset);
      this.yOffset = Number.isFinite(rawY) ? rawY : 0;
      const rawVisible = Number((note as { visibleTime?: unknown }).visibleTime);
      this.visibleTime = Number.isFinite(rawVisible) ? rawVisible : 999999;
      const rawTint = (note as { tint?: unknown }).tint;
      this.tint = Array.isArray(rawTint) && rawTint.length >= 3
        ? [Number(rawTint[0]), Number(rawTint[1]), Number(rawTint[2])]
        : null;
      const rawAlpha = Number((note as { noteAlpha?: unknown; alpha?: unknown }).noteAlpha ?? (note as { alpha?: unknown }).alpha);
      this.noteAlpha = Number.isFinite(rawAlpha) ? Math.max(0, Math.min(255, rawAlpha)) : 255;
      const rawJudgeArea = Number((note as { judgeArea?: unknown }).judgeArea);
      this.judgeArea = Number.isFinite(rawJudgeArea) && rawJudgeArea > 0 ? rawJudgeArea : 1;
      const rawTintFx = (note as { tintHitEffects?: unknown }).tintHitEffects;
      if (Array.isArray(rawTintFx) && rawTintFx.length >= 3) {
        this.tintHitEffects = [Number(rawTintFx[0]), Number(rawTintFx[1]), Number(rawTintFx[2])];
      } else if (rawTintFx === true || Number(rawTintFx) === 1) {
        // 旧数据只有布尔：表示特效染色沿用 note.tint
        this.tintHitEffects = this.tint;
      } else {
        this.tintHitEffects = null;
      }
    }
    this.holdTime = Type.int(note.holdTime);
    this.speed = Type.float(note.speed);
    this.floorPosition = Type.float(note.floorPosition);
  }
}
export class JudgeLineEvent {
  public startTime: number;
  public endTime: number;
  public start: number;
  public end: number;
  public start2: number;
  public end2: number;
  public constructor(event: Record<string, unknown>) {
    this.startTime = Type.int(event.startTime);
    this.endTime = Type.int(event.endTime);
    this.start = Type.float(event.start);
    this.end = Type.float(event.end);
    this.start2 = Type.float(event.start2);
    this.end2 = Type.float(event.end2);
  }
}
export class TextEvent {
  public startTime: number[];
  public endTime: number[];
  public start: string;
  public end: string;
  public startSeconds: number | null;
  public endSeconds: number | null;
  /** 事件自带字号（RPE textEvents[].size）；没写时为 1 */
  public size: number;
  /** 事件自带字体文件名（RPE textEvents[].font）；空 = 默认字体（cmdysj / 不写） */
  public font: string | null;
  public constructor(event: Record<string, unknown>) {
    this.startTime = Array.isArray(event.startTime) ? event.startTime.map(Number) : [0, 0, 1];
    this.endTime = Array.isArray(event.endTime) ? event.endTime.map(Number) : this.startTime;
    this.start = String(event.start ?? '');
    this.size = Number.isFinite(Number(event.size)) && Number(event.size) > 0 ? Number(event.size) : 1;
    const rawFont = typeof event.font === 'string' ? event.font.trim() : '';
    // "cmdysj..." = 谱面制作者标记的默认字体（phire 同样当作默认字体处理）
    this.font = rawFont.length > 0 && !rawFont.startsWith('cmdysj') ? rawFont : null;
    this.end = String(event.end ?? this.start);
    this.startSeconds = Number.isFinite(Number(event.startSeconds)) ? Number(event.startSeconds) : null;
    this.endSeconds = Number.isFinite(Number(event.endSeconds)) ? Number(event.endSeconds) : null;
  }
}
const toRgb = (value: unknown, fallback: number[]): number[] => {
  if (!Array.isArray(value) || value.length < 3) return fallback;
  return [0, 1, 2].map(i => {
    const n = Number(value[i]);
    return Number.isFinite(n) ? Math.max(0, Math.min(255, Math.round(n))) : fallback[i];
  });
};
const toSeconds = (value: unknown): number | null => {
  if (value == null) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};
/** RPE extended.colorEvents：判定线 / 文本颜色动画 */
export class LineColorEvent {
  public startSeconds: number | null;
  public endSeconds: number | null;
  public start: number[];
  public end: number[];
  public constructor(event: Record<string, unknown>) {
    this.startSeconds = toSeconds(event.startSeconds);
    this.endSeconds = toSeconds(event.endSeconds);
    this.start = toRgb(event.start, [255, 255, 255]);
    this.end = toRgb(event.end ?? event.start, this.start);
  }
}
/** RPE extended.scaleXEvents / scaleYEvents：判定线宽度与文本大小动画 */
export class LineScaleEvent {
  public startSeconds: number | null;
  public endSeconds: number | null;
  public start: number;
  public end: number;
  public constructor(event: Record<string, unknown>) {
    this.startSeconds = toSeconds(event.startSeconds);
    this.endSeconds = toSeconds(event.endSeconds);
    const start = Number(event.start);
    const end = Number(event.end ?? event.start);
    this.start = Number.isFinite(start) ? start : 1;
    this.end = Number.isFinite(end) ? end : this.start;
  }
}
export class JudgeLine {
  public numOfNotes: number;
  public numOfNotesAbove: number;
  public numOfNotesBelow: number;
  public bpm: number;
  public speedEvents: SpeedEvent[];
  public notesAbove: Note[];
  public notesBelow: Note[];
  public judgeLineDisappearEvents: JudgeLineEvent[];
  public judgeLineMoveEvents: JudgeLineEvent[];
  public judgeLineRotateEvents: JudgeLineEvent[];
  public textEvents: TextEvent[];
  /** RPE attachUI：HUD 元素锚点（score/bar/level/combonumber/combo/name/pause 或 1..7） */
  public attachUi: string | null;
  /** RPE isCover：false 时越过判定线的音符要淡出隐藏（phire 的 show_below） */
  public showBelow: boolean;
  public texture: string | null;
  /** RPE 贴图控制曲线（沿高度/位置的 keyframe 数组，原样保留） */
  public alphaControl: Record<string, unknown>[] | null;
  public sizeControl: Record<string, unknown>[] | null;
  public posControl: Record<string, unknown>[] | null;
  public yControl: Record<string, unknown>[] | null;
  public skewControl: Record<string, unknown>[] | null;
  /** RPE anchor：贴图/文字锚点（0–1，0.5=居中）；只影响纹理摆放 */
  public anchor: [number, number];
  /** RPE father：父判定线下标（-1 表示无） */
  public father: number;
  /** 子线是否继承父线旋转（RPEVersion >= 163 缺省 true） */
  public rotateWithFather: boolean;
  public colorEvents: LineColorEvent[];
  public scaleXEvents: LineScaleEvent[];
  public scaleYEvents: LineScaleEvent[];
  /**
   * RPE zOrder：判定线绘制层级（小的先画、在下；attachUI 线除外）。
   * phire 在 chart.rs:56 用 (z_index, 下标) 升序排序后依次绘制，等价于「zOrder 大的盖在上面」。
   */
  public zOrder: number;
  public constructor(line: Record<string, unknown>) {
    this.numOfNotes = Type.int(line.numOfNotes);
    this.numOfNotesAbove = Type.int(line.numOfNotesAbove);
    this.numOfNotesBelow = Type.int(line.numOfNotesBelow);
    this.bpm = Type.float(line.bpm);
    this.speedEvents = Type.arr(line.speedEvents, SpeedEvent);
    this.notesAbove = Type.arr(line.notesAbove, Note);
    this.notesBelow = Type.arr(line.notesBelow, Note);
    if (line.numOfNotesAbove == null) this.numOfNotesAbove = this.notesAbove.length;
    if (line.numOfNotesBelow == null) this.numOfNotesBelow = this.notesBelow.length;
    if (line.numOfNotes == null) this.numOfNotes = this.numOfNotesAbove + this.numOfNotesBelow;
    this.judgeLineDisappearEvents = Type.arr(line.judgeLineDisappearEvents, JudgeLineEvent);
    this.judgeLineMoveEvents = Type.arr(line.judgeLineMoveEvents, JudgeLineEvent);
    this.judgeLineRotateEvents = Type.arr(line.judgeLineRotateEvents, JudgeLineEvent);
    const extended = line.extended as Record<string, unknown> | undefined;
    const textEvents = Array.isArray(line.textEvents) ? line.textEvents : extended?.textEvents;
    this.textEvents = Type.arr(textEvents, TextEvent);
    const events = <T>(value: unknown, ctor: new(event: Record<string, unknown>) => T): T[] => (
      Array.isArray(value) ? value.map(item => new ctor(item as Record<string, unknown>)) : []
    );
    const raw = line as Record<string, unknown>;
    // RPE 官方字段名是 attachUI（大写 UI），部分工具导出成 attachUi；两种都要认（enchanted love 用 attachUI）
    const attachRaw = raw.attachUI ?? raw.attachUi ?? extended?.attachUI ?? extended?.attachUi;
    const attachNames: Record<number, string> = { 1: 'pause', 2: 'combonumber', 3: 'combo', 4: 'score', 5: 'bar', 6: 'name', 7: 'level' };
    this.attachUi = attachRaw == null ? null
      : (typeof attachRaw === 'number' ? attachNames[attachRaw] ?? null : String(attachRaw).trim().toLowerCase() || null);
    {
      const pick = (key: string): Record<string, unknown>[] | null => {
        const value = (raw as Record<string, unknown>)[key] ?? (extended as Record<string, unknown> | undefined)?.[key];
        return Array.isArray(value) ? value as Record<string, unknown>[] : null;
      };
      this.alphaControl = pick('alphaControl');
      this.sizeControl = pick('sizeControl');
      this.posControl = pick('posControl');
      this.yControl = pick('yControl');
      this.skewControl = pick('skewControl');
    }
    {
      const fatherValue = Number(raw.father ?? extended?.father ?? -1);
      this.father = Number.isFinite(fatherValue) ? fatherValue : -1;
    const showBelowRaw = (raw.extended as { showBelow?: unknown } | undefined)?.showBelow;
    this.showBelow = showBelowRaw == null ? true : showBelowRaw !== false;
    // RPE 把 Texture 放在判定线顶层（line.png / 皮肤图名），Phigros 的扩展字段才叫 extended.texture。
    // 之前只读 extended.texture，导致 RPE 谱的每条线 texture 都是 null、被当成标准判定线：
    // 贴图线会去套「AP/FC 指示器」的 MP/FC 染色（全完美时整屏金黄），还跳过了程序化白条分支。
    const textureRaw = raw.Texture ?? raw.texture ?? (raw.extended as { texture?: unknown } | undefined)?.texture;
    const textureStr = typeof textureRaw === 'string' ? textureRaw.replace(/\0/g, '').trim() : '';
    this.texture = textureStr.length > 0 ? textureStr : null;
      const inherit = raw.rotateWithFather ?? extended?.rotateWithFather;
      // 官方文档：不存在该字段时应视为 false（兼容 RPE 163 以前的版本）
      this.rotateWithFather = inherit == null ? false : inherit === true || Number(inherit) !== 0;
    }
    {
      const rawAnchor = raw.anchor;
      const values = Array.isArray(rawAnchor) ? rawAnchor.map(Number) : [0.5, 0.5];
      this.anchor = [Number.isFinite(values[0]) ? values[0] : 0.5, Number.isFinite(values[1]) ? values[1] : 0.5];
    }
    this.colorEvents = events(Array.isArray(raw.colorEvents) ? raw.colorEvents : extended?.colorEvents, LineColorEvent);
    this.scaleXEvents = events(Array.isArray(raw.scaleXEvents) ? raw.scaleXEvents : extended?.scaleXEvents, LineScaleEvent);
    this.scaleYEvents = events(Array.isArray(raw.scaleYEvents) ? raw.scaleYEvents : extended?.scaleYEvents, LineScaleEvent);
    {
      // 转换器（re/extends-main/src/pec/rpe2json.ts:648）会把 RPE 的 zOrder 缺省补 0 并原样保留，
      // 但这里以前没有拷贝它，于是运行时 287 条线的 zOrder 全是 undefined，
      // drawLine 只能按数组逆序画 —— 负 zOrder 的装饰线就盖住了本该在上层的线（enchanted love 显示错乱）。
      const zRaw = raw.zOrder ?? extended?.zOrder;
      const z = Number(zRaw);
      this.zOrder = Number.isFinite(z) ? z : 0;
    }
  }
}
export class Chart {
  public formatVersion: number;
  public offset: number;
  public numOfNotes: number;
  public judgeLineList: JudgeLine[];
  /** PGS/官谱噪域（blockAreaList）原始数据，由渲染层解析 */
  public blockAreaList: Record<string, unknown>[];
  /** 来源为 RPE 谱时的 RPEVersion（0 表示 PEC/PGS 谱） */
  public rpeVersion: number;
  /** RPE-Next 噪域选项（noiseAreaOptions），目前只消费 ignoreTripleInversion（三重反转判定） */
  public noiseAreaOptions: Record<string, unknown> | null;
  /** RPE-Next 全局事件（RPEVersion ≥ 240）：暂无模组实现，原样保留不渲染 */
  public globalEvents: Record<string, unknown>[];
  /** RPE-Next 编辑器标记：播放期无语义，仅保留 */
  public markers: unknown[];
  public constructor(input?: Record<string, unknown>) {
    const chart = input || {};
    this.formatVersion = Type.int(chart.formatVersion);
    this.offset = Type.float(chart.offset);
    this.numOfNotes = Type.int(chart.numOfNotes);
    this.judgeLineList = Type.arr(chart.judgeLineList, JudgeLine);
    this.blockAreaList = Array.isArray(chart.blockAreaList) ? (chart.blockAreaList as Record<string, unknown>[]) : [];
    this.rpeVersion = Type.int(chart.rpeVersion);
    // 转换器把 RPE-Next 的 noiseAreaOptions/globalEvents/markers 原样透传（rpe2json.ts 的 extras 块），
    // 但 Type 解析只挑声明过的字段，不在这里接住就会被丢掉。
    this.noiseAreaOptions = chart.noiseAreaOptions != null && typeof chart.noiseAreaOptions === 'object'
      ? chart.noiseAreaOptions as Record<string, unknown>
      : null;
    this.globalEvents = Array.isArray(chart.globalEvents) ? chart.globalEvents as Record<string, unknown>[] : [];
    this.markers = Array.isArray(chart.markers) ? chart.markers : [];
    if (chart.numOfNotes == null) this.numOfNotes = this.judgeLineList.reduce((a, b) => a + b.numOfNotes, 0);
  }
  public duplicate(): Chart {
    return Type.obj(this, Chart);
  }
}
interface ChartData {
  data: Chart;
  messages: BetterMessage[];
}
export function structChart(chart: ChartPGS, filename: string): ChartData {
  const result = Type.obj(chart, Chart);
  switch (result.formatVersion) {
    case 1:
      for (const line of result.judgeLineList) {
        for (const evt of line.judgeLineMoveEvents) {
          evt.start2 = evt.start % 1000 / 520;
          evt.end2 = evt.end % 1000 / 520;
          evt.start = Math.floor(evt.start / 1000) / 880;
          evt.end = Math.floor(evt.end / 1000) / 880;
        }
      } // fallthrough
    case 3:
    case 3473:
      break;
    default:
      throw new Error(`Unsupported formatVersion: ${result.formatVersion}`);
  }
  const errors = [];
  const messages: BetterMessage[] = [];
  const numOfLines = result.judgeLineList.length;
  // if (result.offset < 0) throw new Error('Offset must be non-negative');
  // if (result.numOfNotes <= 0) throw new Error('At least one note is required');
  const warn = (code: number, name: string, message: string) => messages.push({ host: 'Core', code, name, message, target: filename });
  if (numOfLines > 100) warn(1, 'LineCountWarning', `Expected at most 100 items in judgeLineList, but got ${numOfLines}`);
  let maxNoteSeconds = 0;
  for (const { bpm, notesAbove, notesBelow } of result.judgeLineList) {
    for (const { type, time, holdTime } of notesAbove) {
      const seconds = (time % 1e9 + (type === 3 && holdTime > 0 ? holdTime : 0)) / bpm * 1.875;
      if (seconds > maxNoteSeconds) maxNoteSeconds = seconds;
    }
    for (const { type, time, holdTime } of notesBelow) {
      const seconds = (time % 1e9 + (type === 3 && holdTime > 0 ? holdTime : 0)) / bpm * 1.875;
      if (seconds > maxNoteSeconds) maxNoteSeconds = seconds;
    }
  }
  for (let i = 0; i < numOfLines; i++) {
    const line = result.judgeLineList[i];
    const subErrors = [];
    if (line.bpm > 0) {
      const maxNoteTime = Math.ceil(maxNoteSeconds * line.bpm / 1.875);
      type KeyOfType<T, U> = { [K in keyof T]: T[K] extends U ? K : never }[keyof T];
      type KeyOfJudgeLine = KeyOfType<JudgeLine, (JudgeLineEvent | SpeedEvent)[]>;
      const checkMaxEventTime = (key: KeyOfJudgeLine) => {
        if (line[key].length) {
          let maxEndTime = 0;
          for (const { endTime } of line[key]) {
            if (endTime > maxEndTime) maxEndTime = endTime;
          }
          if (maxEndTime < maxNoteTime) subErrors.push(`Maximum time for ${key} is too small`);
        } else subErrors.push(`Expected at least 1 item in ${key}`);
      };
      checkMaxEventTime('speedEvents');
      checkMaxEventTime('judgeLineDisappearEvents');
      checkMaxEventTime('judgeLineMoveEvents');
      checkMaxEventTime('judgeLineRotateEvents');
    } else subErrors.push(`Expected bpm > 0, but got ${line.bpm}`);
    if (subErrors.length) errors.push(`JudgeLine ${i}:\n${subErrors.map(e => `  ${e}`).join('\n')}`);
  }
  if (errors.length) throw new Error(`Invalid chart input\n${errors.map(e => `  ${e.split('\n').join('\n  ')}`).join('\n')}`);
  if (!numOfLines) throw new Error('No judge lines available');
  return { data: result, messages };
}
