/* eslint-disable @typescript-eslint/no-unnecessary-condition */
/* eslint-disable @typescript-eslint/naming-convention */
import { type BeatArray, BpmList } from './BpmList';
import { easing } from './easing.js';
import { cubicBezier } from './cubicBezier.js';
import { parse as parsePGS } from './pgs2json';
import { sampleTrajectory } from './trajectory';
import type { BetterMessage, ChartPGS, JudgeLineEventPGS, JudgeLinePGS, NotePGS, SpeedEventPGS } from '../format';
interface BpmEventRPE {
  startTime: BeatArray;
  bpm: number;
}
interface BpmEventRPEExtends extends BpmEventRPE {
  time: number;
}
interface LineEventPec {
  startTime: number;
  endTime: number;
  start: number;
  end: number;
}
interface LineEventPec2 extends LineEventPec {
  start2: number;
  end2: number;
}
interface LineEventPecDelta extends LineEventPec {
  delta: number;
}
interface SpeedEventPec {
  time: number;
  value: number;
}
interface LineEventRPE {
  startTime: BeatArray;
  endTime: BeatArray;
  start: number;
  end: number;
  easingType: number;
  linkgroup?: number;
  easingLeft?: number;
  easingRight?: number;
  bezier?: number;
  bezierPoints?: [number, number, number, number];
}
interface LineEventRPE2 {
  startTime: number;
  endTime: number;
  start: number;
  end: number;
  easingFn?: (t: number) => number;
}
const enum EasingCode {
  NoError = 0,
  EqualsLinear = 1,
  LeftEqualsRight = -1,
  TypeNotSupported = -2,
  ValueNotFinite = -3
}
interface EasingResult {
  code: EasingCode;
  fn?: (t: number) => number;
}
function getEasingFn(le: LineEventRPE, startTime: number, endTime: number): EasingResult {
  const { start, end, bezier = 0 } = le;
  if (Math.floor(bezier) === 1) return bezierFn();
  return clipFn();
  function clipFn() {
    const { easingType, easingLeft = 0, easingRight = 1 } = le;
    if (easingLeft === easingRight) return { code: EasingCode.LeftEqualsRight };
    if (start === end) return { code: EasingCode.EqualsLinear };
    const easingFn = easing(easingType);
    if (easingFn == null) return { code: easingType === 1 ? EasingCode.EqualsLinear : EasingCode.TypeNotSupported };
    const eHead = easingFn(easingLeft);
    const eTail = easingFn(easingRight);
    const eSpeed = (easingRight - easingLeft) / (endTime - startTime);
    const e1Delta = (end - start) / (eTail - eHead);
    if (!isFinite(e1Delta)) return { code: EasingCode.ValueNotFinite };
    return { code: EasingCode.NoError, fn: (t: number) => (easingFn((t - startTime) * eSpeed + easingLeft) - eHead) * e1Delta };
  }
  function bezierFn() {
    if (start === end) return { code: EasingCode.EqualsLinear };
    const { bezierPoints: [p1x, p1y, p2x, p2y] = [0, 0, 0, 0] } = le;
    if (p1x === p1y && p2x === p2y) return { code: EasingCode.EqualsLinear };
    const eSpeed = 1 / (endTime - startTime);
    const e1Delta = end - start;
    const easingFn = cubicBezier(p1x, p1y, p2x, p2y);
    return { code: EasingCode.NoError, fn: (t: number) => easingFn((t - startTime) * eSpeed) * e1Delta };
  }
}
function pushLineEvent(ls: LineEventPecDelta[], le: LineEventRPE2) {
  const { startTime, endTime, start, end, easingFn } = le;
  const delta = (end - start) / (endTime - startTime);
  // 插入之前考虑事件时间的相互关系
  for (let i = ls.length - 1; i >= 0; i--) {
    const e = ls[i];
    if (e.endTime < startTime) { // 相离：补全空隙
      ls[i + 1] = { startTime: e.endTime, endTime: startTime, start: e.end, end: e.end, delta: 0 };
      break;
    }
    if (e.startTime === startTime) { // 相切：直接截断
      ls.length = i;
      break;
    }
    if (e.startTime < startTime) { // 相交：截断交点以后的部分
      e.end = e.start + (startTime - e.startTime) * e.delta;
      e.endTime = startTime;
      e.delta = (e.end - e.start) / (startTime - e.startTime);
      ls.length = i + 1;
      break;
    }
  }
  // 插入新事件
  if (startTime >= endTime) {
    ls.push({ startTime, endTime: startTime, start: end, end, delta: 0 });
    return;
  }
  if (easingFn == null) {
    ls.push({ startTime, endTime, start, end, delta });
  } else {
    let v1 = 0;
    let v2 = 0;
    for (let j = startTime; j < endTime; j++) {
      v1 = v2;
      v2 = easingFn(j + 1);
      ls.push({ startTime: j, endTime: j + 1, start: start + v1, end: start + v2, delta: v2 - v1 });
    }
  }
}
function toSpeedEvent(le: LineEventRPE2[]) {
  const result = [];
  if (!le.length || le[0].startTime > 0) result.push({ time: 0, value: 0 });
  for (const i of le) {
    const { startTime, endTime, start, end } = i;
    result.push({ time: startTime, value: start });
    if (start !== end) { // 暂未考虑开始时间大于结束时间的情况
      const t1 = (end - start) / (endTime - startTime);
      for (let j = startTime; j < endTime; j++) {
        const x = j + 0.5 - startTime;
        result.push({ time: j, value: start + x * t1 });
      }
      result.push({ time: endTime, value: end });
    }
  }
  return result;
}
function getEventsValue(e: LineEventPecDelta[], t: number, d: boolean) {
  let result = e[0]?.start ?? 0;
  for (const i of e) {
    const { startTime, endTime, start, end, delta } = i;
    if (t < startTime) break;
    if (d && t === startTime) break;
    if (t >= endTime) result = end;
    else result = start + (t - startTime) * delta;
  }
  return result;
}
function getMoveValue(e: LineEventPec2[], t: number, d: boolean) {
  let result = e[0]?.start ?? 0;
  let result2 = e[0]?.start2 ?? 0;
  for (const i of e) {
    const { startTime, endTime, start, end, start2, end2 } = i;
    if (t < startTime) break;
    if (d && t === startTime) break;
    if (t >= endTime) {
      result = end;
      result2 = end2;
    } else {
      result = start + (t - startTime) * (end - start) / (endTime - startTime);
      result2 = start2 + (t - startTime) * (end2 - start2) / (endTime - startTime);
    }
  }
  return [result, result2];
}
function getRotateValue(e: LineEventRPE2[], t: number, d: boolean) {
  let result = e[0]?.start ?? 0;
  for (const i of e) {
    const { startTime, endTime, start, end } = i;
    if (t < startTime) break;
    if (d && t === startTime) break;
    if (t >= endTime) result = end;
    else result = start + (t - startTime) * (end - start) / (endTime - startTime);
  }
  return result;
}
function combineXYEvents(xe: LineEventPecDelta[], ye: LineEventPecDelta[]) {
  const le = [];
  const splits = [];
  for (const i of xe) splits.push(i.startTime, i.endTime);
  for (const i of ye) splits.push(i.startTime, i.endTime);
  splits.sort((a, b) => a - b);
  for (let i = 0; i < splits.length - 1; i++) {
    const startTime = splits[i];
    const endTime = splits[i + 1];
    if (startTime === endTime) continue;
    const startX = getEventsValue(xe, startTime, false);
    const endX = getEventsValue(xe, endTime, true);
    const startY = getEventsValue(ye, startTime, false);
    const endY = getEventsValue(ye, endTime, true);
    le.push({ startTime, endTime, start: startX, end: endX, start2: startY, end2: endY });
  }
  return le;
}
function combineMultiEvents(es: LineEventPecDelta[][]) {
  const le = [];
  const splits = [];
  for (const e of es) {
    for (const i of e) splits.push(i.startTime, i.endTime);
  }
  splits.sort((a, b) => a - b);
  for (let i = 0; i < splits.length - 1; i++) {
    const startTime = splits[i];
    const endTime = splits[i + 1];
    if (startTime === endTime) continue;
    const start = es.reduce((n, e) => n + getEventsValue(e, startTime, false), 0);
    const end = es.reduce((n, e) => n + getEventsValue(e, endTime, true), 0);
    le.push({ startTime, endTime, start, end, delta: (end - start) / (endTime - startTime) });
  }
  return le;
}
/** BeatArray（[拍, 分子, 分母]）→ 小数拍 */
function beatValue(beat: BeatArray | undefined): number {
  if (beat == null) return 0;
  const whole = Number(beat[0]) || 0;
  const num = Number(beat[1]) || 0;
  const den = Number(beat[2]) || 1;
  return whole + num / den;
}
/** 在拍区间内按比例插值，返回可直接交给 BpmList.calc2 的 BeatArray */
function lerpBeat(from: BeatArray | undefined, to: BeatArray | undefined, f: number): BeatArray {
  const b0 = beatValue(from);
  const b1 = beatValue(to);
  return [b0 + (b1 - b0) * f, 0, 1];
}
function mergeFather(child: LineRPE1, father: LineRPE1) {
  const moveEvents = [];
  const splits = [];
  for (const i of father.moveEvents!) splits.push(i.startTime, i.endTime);
  for (const i of father.rotateEvents!) splits.push(i.startTime, i.endTime);
  for (const i of child.moveEvents!) splits.push(i.startTime, i.endTime);
  splits.sort((a, b) => a - b);
  for (let i = splits[0]; i < splits[splits.length - 1]; i++) {
    const startTime = i;
    const endTime = i + 1;
    if (startTime === endTime) continue;
    // 计算父级移动和旋转
    const [fatherX, fatherY] = getMoveValue(father.moveEvents!, startTime, false);
    const fatherR = getRotateValue(father.rotateEvents!, startTime, false) * -Math.PI / 180;
    const [fatherX2, fatherY2] = getMoveValue(father.moveEvents!, endTime, true);
    const fatherR2 = getRotateValue(father.rotateEvents!, endTime, true) * -Math.PI / 180;
    // 计算子级移动
    const [childX, childY] = getMoveValue(child.moveEvents!, startTime, false);
    const [childX2, childY2] = getMoveValue(child.moveEvents!, endTime, true);
    // 坐标转换
    const start = fatherX + childX * Math.cos(fatherR) - childY * Math.sin(fatherR);
    const end = fatherX2 + childX2 * Math.cos(fatherR2) - childY2 * Math.sin(fatherR2);
    const start2 = fatherY + childX * Math.sin(fatherR) + childY * Math.cos(fatherR);
    const end2 = fatherY2 + childX2 * Math.sin(fatherR2) + childY2 * Math.cos(fatherR2);
    moveEvents.push({ startTime, endTime, start, end, start2, end2 });
  }
  child.moveEvents = moveEvents;
}
interface EventLayer {
  moveXEvents?: LineEventRPE[];
  moveYEvents?: LineEventRPE[];
  rotateEvents?: LineEventRPE[];
  alphaEvents?: LineEventRPE[];
  speedEvents?: LineEventRPE[];
}
class EventLayer1 {
  public moveXEvents: LineEventRPE2[];
  public moveYEvents: LineEventRPE2[];
  public rotateEvents: LineEventRPE2[];
  public alphaEvents: LineEventRPE2[];
  public speedEvents: LineEventRPE2[];
  public constructor() {
    this.moveXEvents = [];
    this.moveYEvents = [];
    this.rotateEvents = [];
    this.alphaEvents = [];
    this.speedEvents = [];
  }
  public pushMoveXEvent(startTime: number, endTime: number, start: number, end: number, easingFn?: (t: number) => number) {
    this.moveXEvents.push({ startTime, endTime, start, end, easingFn });
  }
  public pushMoveYEvent(startTime: number, endTime: number, start: number, end: number, easingFn?: (t: number) => number) {
    this.moveYEvents.push({ startTime, endTime, start, end, easingFn });
  }
  public pushRotateEvent(startTime: number, endTime: number, start: number, end: number, easingFn?: (t: number) => number) {
    this.rotateEvents.push({ startTime, endTime, start, end, easingFn });
  }
  public pushAlphaEvent(startTime: number, endTime: number, start: number, end: number, easingFn?: (t: number) => number) {
    this.alphaEvents.push({ startTime, endTime, start, end, easingFn });
  }
  public pushSpeedEvent(startTime: number, endTime: number, start: number, end: number) {
    this.speedEvents.push({ startTime, endTime, start, end });
  }
}
interface NoteRPE {
  type: number;
  startTime: BeatArray;
  endTime: BeatArray;
  positionX: number;
  above: number;
  isFake: number;
  speed: number;
  size: number;
  yOffset: number;
  visibleTime: number;
  alpha: number;
}
interface NoteRPE1 {
  type: number;
  time: number;
  positionX: number;
  holdTime: number;
  speed: number;
  isAbove: boolean;
  isFake: boolean;
  isHidden: boolean;
  hitsound?: string;
  size?: number;
  yOffset?: number;
  visibleTime?: number;
  tint?: [number, number, number];
  noteAlpha?: number;
  tintHitEffects?: boolean | [number, number, number];
  judgeArea?: number;
}
class LineRPE1 {
  public bpm: number;
  public bpmFactor: number = 1;
  public notes: NoteRPE1[];
  public eventLayers: EventLayer1[];
  public id?: number;
  public father: LineRPE1 | null;
  public moveEvents?: LineEventPec2[];
  public rotateEvents?: LineEventPec[];
  public alphaEvents?: LineEventPec[];
  public speedEvents?: SpeedEventPec[];
  private settled: boolean;
  private merged: boolean;
  public constructor(bpm: number) {
    this.bpm = 120;
    this.notes = [];
    this.eventLayers = [];
    this.father = null;
    this.settled = false;
    this.merged = false;
    if (!isNaN(bpm)) this.bpm = bpm;
  }
  public pushNote(type: number, time: number, positionX: number, holdTime: number, speed: number, isAbove: boolean, isFake: boolean, isHide: boolean, hitsound?: string, size?: number, yOffset?: number, visibleTime?: number, tint?: [number, number, number], noteAlpha?: number, tintHitEffects?: boolean | [number, number, number], judgeArea?: number) {
    this.notes.push({ type, time, positionX, holdTime, speed, isAbove, isFake, isHidden: isHide, hitsound, size, yOffset, visibleTime, tint, noteAlpha, tintHitEffects, judgeArea });
  }
  public setBpmFactor(factor: number) {
    this.bpmFactor = Number.isFinite(factor) && factor > 0 ? factor : 1;
  }
  public setId(id = NaN) {
    this.id = id;
  }
  public setFather(fatherLine: LineRPE1 | null) {
    this.father = fatherLine;
  }
  public preset() {
    const sortFn2 = (a: { startTime: number }, b: { startTime: number }) => a.startTime - b.startTime;
    const events = [];
    for (const e of this.eventLayers) {
      const moveXEvents: LineEventPecDelta[] = [];
      const moveYEvents: LineEventPecDelta[] = [];
      const rotateEvents: LineEventPecDelta[] = [];
      const alphaEvents: LineEventPecDelta[] = [];
      const speedEvents: LineEventPecDelta[] = [];
      for (const i of e.moveXEvents.sort(sortFn2)) pushLineEvent(moveXEvents, i);
      for (const i of e.moveYEvents.sort(sortFn2)) pushLineEvent(moveYEvents, i);
      for (const i of e.rotateEvents.sort(sortFn2)) pushLineEvent(rotateEvents, i);
      for (const i of e.alphaEvents.sort(sortFn2)) pushLineEvent(alphaEvents, i);
      for (const i of e.speedEvents.sort(sortFn2)) pushLineEvent(speedEvents, i); // TODO: 特殊处理
      events.push({ moveXEvents, moveYEvents, rotateEvents, alphaEvents, speedEvents });
    }
    const moveXEvents = combineMultiEvents(events.map(i => i.moveXEvents));
    const moveYEvents = combineMultiEvents(events.map(i => i.moveYEvents));
    this.moveEvents = combineXYEvents(moveXEvents, moveYEvents);
    this.rotateEvents = combineMultiEvents(events.map(i => i.rotateEvents));
    this.alphaEvents = combineMultiEvents(events.map(i => i.alphaEvents));
    this.speedEvents = toSpeedEvent(combineMultiEvents(events.map(i => i.speedEvents)));
    this.settled = true;
  }
  public fitFather(stack: LineRPE1[] = [], onwarning = console.warn) {
    if (!this.settled) this.preset();
    if (stack.includes(this)) {
      onwarning(`检测到循环继承：${stack.concat(this).map(i => i.id).join('->')}(对应的father将被视为-1)`);
      stack.map(i => i.setFather(null));
      return;
    }
    if (this.father) this.father.fitFather(stack.concat(this), onwarning);
    // this.father可能会在上一行被修改成null
    if (this.father && !this.merged) {
      mergeFather(this, this.father);
      this.merged = true;
    }
  }
  public format({ onwarning = console.warn } = {}) {
    this.fitFather([], onwarning);
    const result = {
      bpm: this.bpm / (this.bpmFactor ?? 1),
      speedEvents: [] as SpeedEventPGS[],
      numOfNotes: 0,
      numOfNotesAbove: 0,
      numOfNotesBelow: 0,
      notesAbove: [] as NotePGS[],
      notesBelow: [] as NotePGS[],
      judgeLineDisappearEvents: [] as JudgeLineEventPGS[],
      judgeLineMoveEvents: [] as JudgeLineEventPGS[],
      judgeLineRotateEvents: [] as JudgeLineEventPGS[]
    };
    for (const i of this.moveEvents!) {
      result.judgeLineMoveEvents.push({
        startTime: i.startTime,
        endTime: i.endTime,
        start: (i.start + 675) / 1350,
        end: (i.end + 675) / 1350,
        start2: (i.start2 + 450) / 900,
        end2: (i.end2 + 450) / 900
      });
    }
    for (const i of this.rotateEvents!) {
      result.judgeLineRotateEvents.push({
        startTime: i.startTime,
        endTime: i.endTime,
        start: -i.start,
        end: -i.end,
        start2: 0,
        end2: 0
      });
    }
    for (const i of this.alphaEvents!) {
      result.judgeLineDisappearEvents.push({
        startTime: i.startTime,
        endTime: i.endTime,
        // 负数 alpha 必须原样保留：RPE 用 alpha<0 表示「整条线连同其上的音符都不绘制」
        // （prpr core/line.rs:365-373 在 alpha<0 且未开启 pe_alpha_extension 时直接 return，
        //  连 notes 的绘制循环都不执行）。以前这里 max(0) 抹平成 0，线身虽然不画了，
        //  但音符照旧显示 —— 「甜甜饕餮糖糖」37s 左右两侧的蓝色按键就是这么冒出来的。
        start: i.start / 255,
        end: i.end / 255,
        start2: 0,
        end2: 0
      });
    }
    // 添加floorPosition
    let floorPos = 0;
    let minPos = 0;
    const speedEvents = this.speedEvents!;
    for (let i = 0; i < speedEvents.length; i++) {
      const startTime = Math.max(speedEvents[i].time, 0);
      const endTime = i < speedEvents.length - 1 ? speedEvents[i + 1].time : 1e9;
      const value = speedEvents[i].value * 2 / 9;
      result.speedEvents.push({ startTime, endTime, value, floorPosition: floorPos, floorPositionMin: minPos });
      floorPos += (endTime - startTime) * value / result.bpm * 1.875;
      floorPos = Math.fround(floorPos);
      minPos = Math.min(minPos, floorPos);
    }
    // 处理notes
    const sortFn = (a: { time: number }, b: { time: number }) => a.time - b.time;
    // 与渲染端 core.ts 完全同一条规则：取「最后一个 startTime <= time 的事件」，
    // 再用 picked.floorPosition + (time - picked.startTime) * value / bpm * 1.875。
    // 旧实现只在事件区间内部赋值，遇到事件之间的空隙（甜甜饕餮糖糖 line2 在 beat 21 的
    // 9999 传送事件之后就是空隙）会返回 0，音符 floorPosition 与判定线 positionY 从此分家，
    // 差值高达 47 万像素 —— Hold 就是这样整条飞出画布的。
    const getPositionValues = (time: number) => {
      const evts = result.speedEvents;
      let picked: (typeof evts)[number] | null = null;
      for (let k = 0; k < evts.length; k++) {
        if (evts[k].startTime <= time) picked = evts[k];
        else break;
      }
      if (picked == null && evts.length > 0) picked = evts[0];
      if (picked == null) return { v1: 0, v4: 0, vmin: 0 };
      const v3 = time - picked.startTime;
      return { v1: picked.floorPosition!, v4: picked.value * v3, vmin: picked.floorPositionMin! };
    };
    // 变速 Hold：绝对路程积分 ∫|v|dt（与 floorPosition 同单位）。
    // 速度为负时带符号积分会互相抵消，导致 Hold 看起来变短；
    // 而 Phi 的语义是「头常速下落、长度变化来补偿」。
    const getHoldTravelFloor = (time: number, holdTime: number) => {
      const end = time + holdTime;
      let travel = 0;
      for (const e of result.speedEvents) {
        const s0 = Math.max(time, e.startTime);
        const s1 = Math.min(end, e.endTime);
        if (s1 <= s0) continue;
        travel += Math.abs(e.value) * (s1 - s0) / result.bpm * 1.875;
      }
      return travel;
    };
    for (const i of this.notes.sort(sortFn)) {
      const { v1, v4, vmin } = getPositionValues(i.time);
      const baseSec = i.time;
      // 绝对路程换算回「speed 单位」（与 getPositionValues 同量纲：floor * bpm / 1.875）
      // 乘进 speed 是刻意的：让 Hold 的头以「线速平均值」匀速下落，长度再用 holdTravelFloor 补偿。
      const travelAvg = i.type === 3
        ? getHoldTravelFloor(baseSec, i.holdTime) * result.bpm / 1.875 / Math.max(1e-6, i.holdTime)
        : 1;
      // 注意：hold 的 speed 必须是谱面原本的值，不能乘 travelAvg。
      // 乘上去之后 floorPosition 会被放大成「45 倍速」的量级，渲染端用它算出的屏幕 y 能到 -47 万像素，
      // 甜甜饕餮糖糖 13.66s 的两个长 Hold 就是这么整条飞出画布的（dump: y=-477720）。
      // 变速补偿交给 holdTravelFloor / floor 跨度就够了（它们在长度里用）。
      const speedFactor = 1;
      const floorPosition = Math.fround(v1 + v4 / result.bpm * 1.875);
      const note: Record<string, unknown> = {
        type: i.type,
        time: i.time,
        positionX: i.positionX,
        holdTime: i.holdTime,
        speed: i.speed * speedFactor,
        floorPosition
      };
      // 透传 RPE 音符的扩展控制字段（此前在这里被丢掉，导致 size/alpha/tint 等全部失效）
      if (i.hitsound != null) note.hitsound = i.hitsound;
      if (i.size != null) note.size = i.size;
      if (i.yOffset != null) note.yOffset = i.yOffset;
      if (i.visibleTime != null) note.visibleTime = i.visibleTime;
      if (i.tint != null) note.tint = i.tint;
      if (i.noteAlpha != null) note.noteAlpha = i.noteAlpha;
      if (i.tintHitEffects != null) note.tintHitEffects = i.tintHitEffects;
      // judgeArea: 横向判定区域倍率（默认 1，phira judge.rs 用 |x-pos.x| / judge_area）
      const rawJudgeArea = Number((i as unknown as { judgeArea?: unknown }).judgeArea);
      if (Number.isFinite(rawJudgeArea) && rawJudgeArea > 0) note.judgeArea = rawJudgeArea;
      // 假音符（isFake）：RPE 里用 time+1e9 编码，渲染端需要知道它永远处于“打击状态”（无头 Hold 等）
      if (i.isFake) note.isFake = true;
      if (i.type === 3) {
        // 变速 Hold：结束时刻的 floorPosition（按 speedEvents 积分），供渲染端算真实长度
        const baseTime = i.time;
        const endPos = getPositionValues(baseTime + i.holdTime);
        const startPos = getPositionValues(baseTime);
        note.holdEndFloor = Math.fround(endPos.v1 + endPos.v4 / result.bpm * 1.875);
        note.holdStartFloor = Math.fround(startPos.v1 + startPos.v4 / result.bpm * 1.875);
        note.holdTravelFloor = Math.fround(getHoldTravelFloor(baseTime, i.holdTime));
        // 该 Hold 窗口内的线速平均值（单位 floor/s：∫|v|dt / 持续秒数）。
        // 只用于日志/调试：条身长度一律用几何跨度（phire core/note.rs:385-434），
        // 乘 travelAvg 会放大 floor、把整条 Hold 甩出画布，渲染端也不再读这个值。
        void travelAvg;
      }
      if (i.isHidden) {
        note.speed = 0;
        note.floorPosition = Math.min(vmin, floorPosition) - 1;
      }
      if (i.isAbove) {
        result.notesAbove.push(note as unknown as NotePGS);
        if (i.isFake) continue;
        result.numOfNotes++;
        result.numOfNotesAbove++;
      } else {
        result.notesBelow.push(note as unknown as NotePGS);
        if (i.isFake) continue;
        result.numOfNotes++;
        result.numOfNotesBelow++;
      }
    }
    // 假音符现在保留真实时间，不再可以依赖「最后抨」的顺序；判定侧会提前 break，必须按时间升序
    result.notesAbove.sort((x, y) => x.time - y.time);
    result.notesBelow.sort((x, y) => x.time - y.time);
    return result;
  }
}
interface RPEMeta {
  RPEVersion: string;
  song: string;
  background: string;
  name: string;
  composer: string;
  charter: string;
  level: string;
  offset: number;
}
interface RPEDataBase {
  BPMList: BpmEventRPEExtends[];
  judgeLineList: JudgeLineRPEExtends[];
}
type RPEDataLegacy = RPEDataBase & RPEMeta & { META: undefined };
type RPEDataCurrent = RPEDataBase & { META: RPEMeta };
type RPEData = RPEDataCurrent | RPEDataLegacy;
interface JudgeLineRPE {
  numOfNotes: number;
  isCover: number;
  Texture: string;
  eventLayers: (EventLayer | null)[];
  extended?: {
    scaleXEvents: LineEventRPE[];
    scaleYEvents: LineEventRPE[];
    textEvents?: Record<string, unknown>[];
    colorEvents?: LineEventRPE[];
  } | null;
  notes: NoteRPE[] | null;
  Group: number;
  Name: string;
  zOrder: number;
  bpmfactor: number;
  father: number;
  /** RPE 1.7 UI 锚点：score / bar / level / combonumber / combo / name / pause，或数字 1..7 */
  attachUI?: string | number | null;
}
interface JudgeLineRPEExtends extends JudgeLineRPE {
  LineId: number;
  judgeLineRPE: LineRPE1;
}
export function parse(pec: string, pathname: string, filename: string): {
  data: ChartPGS;
  messages: BetterMessage[];
  info: Record<string, string>;
  line: Record<string, string>[];
  format: string;
} {
  const data = JSON.parse(pec) as RPEData;
  const meta = data.META || data;
  if (!meta?.RPEVersion) {
    // 官谱（PGS / formatVersion 3）没有 RPEVersion，直接按 PGS 直通（含噪域 blockAreaList）
    if (Array.isArray((data as unknown as { judgeLineList?: unknown }).judgeLineList)) {
      return parsePGS(pec, pathname, filename);
    }
    throw new Error('Invalid rpe file');
  }
  // rpeVersion：给渲染端一个可靠的「这是 RPE 谱」标记。转换后的谱面是 PGS 结构，
  // 原始 META 会被丢掉，渲染端因此无法区分 RPE/PEC，只能靠字段猜测（判定线长度等语义不同）。
  const result = { formatVersion: 3, offset: 0, numOfNotes: 0, judgeLineList: [], rpeVersion: Number(meta.RPEVersion) || 0 } as ChartPGS;
  const warnings = [] as BetterMessage[];
  const warn = (code: number, name: string, message: string) => warnings.push({ host: 'RPE2JSON', code, name, message, target: pathname });
  warn(0, 'RPEVersionNotice', `RPE谱面兼容建设中...\n检测到RPE版本:${meta.RPEVersion}`);
  const format = `RPE(${meta.RPEVersion})`;
  // 谱面信息
  const info: Record<string, string> = {};
  info.Chart = filename;
  info.Music = meta.song;
  info.Image = meta.background;
  info.Name = meta.name;
  info.Artist = meta.composer;
  info.Charter = meta.charter;
  info.Level = meta.level;
  result.offset = meta.offset / 1e3;
  // 判定线贴图(WIP)
  const line: Record<string, string>[] = [];
  data.judgeLineList.forEach((i: JudgeLineRPEExtends, index: number) => {
    i.LineId = index;
    const texture = String(i.Texture).replace(/\0/g, '');
    if (texture === 'line.png') return;
    const { extended } = i;
    const scaleX = extended?.scaleXEvents ? extended.scaleXEvents[extended.scaleXEvents.length - 1].end : 1;
    const scaleY = extended?.scaleYEvents ? extended.scaleYEvents[extended.scaleYEvents.length - 1].end : 1;
    line.push({
      Chart: filename,
      LineId: index.toString(),
      Image: texture,
      Scale: scaleY.toString(),
      Aspect: (scaleX / scaleY).toString(),
      UseBackgroundDim: '0',
      UseLineScale: '1'
    });
  });
  // bpm变速
  const bpmList = new BpmList(data.BPMList[0].bpm);
  for (const i of data.BPMList) i.time = i.startTime[0] + i.startTime[1] / i.startTime[2];
  data.BPMList.sort((a: { time: number }, b: { time: number }) => a.time - b.time).forEach((i, idx, arr) => {
    if (arr[idx + 1]?.time <= 0) return; // 过滤负数
    bpmList.push(i.time < 0 ? 0 : i.time, arr[idx + 1]?.time ?? 1e9, i.bpm);
  });
  for (const i of data.judgeLineList) {
    if (i.zOrder === undefined) i.zOrder = 0;
    if (i.bpmfactor === undefined) i.bpmfactor = 1;
    if (i.father === undefined) i.father = -1;
    if (i.isCover !== 1) warn(1, 'ImplementionWarning', `未兼容isCover=${i.isCover}(可能无法正常显示)\n位于${i.LineId}号判定线`);
    if (i.zOrder !== 0) warn(1, 'ImplementionWarning', `未兼容zOrder=${i.zOrder}(可能无法正常显示)\n位于${i.LineId}号判定线`);
    // bpmfactor：该线自己的时间换算整体乘以该倍率（rpe-next-spec.md §5）。
    // 实现方式：LineRPE1.format() 把 bpm 写成 bpm/factor，而事件/音符时间都是「以 baseBpm 计的 tick」，
    // 渲染端一律用 line.bpm 把 tick 折成秒（core.ts:335 addSeconds / :468 addNote），于是该线所有时间自动 ×factor。
    if (!(Number(i.bpmfactor) > 0)) {
      warn(1, 'ImplementionWarning', `bpmfactor=${i.bpmfactor} 非法(必须大于0)，已按1处理\n位于${i.LineId}号判定线`);
      i.bpmfactor = 1;
    }
    const lineRPE = new LineRPE1(bpmList.baseBpm);
  lineRPE.setBpmFactor(i.bpmfactor);
    lineRPE.setId(i.LineId);
    if (i.notes) {
      for (const note of i.notes) {
        if (note.alpha === undefined) note.alpha = 255;
        if (note.above !== 1 && note.above !== 2) warn(1, 'NoteSideWarning', `检测到非法方向:${note.above}(将被视为2)\n位于:"${JSON.stringify(note)}"`);
        if (note.isFake !== 0) warn(1, 'NoteFakeWarning', `检测到Fake音符(可能无法正常显示)\n位于:"${JSON.stringify(note)}"`);
                    if (note.alpha !== 255 && note.alpha !== 0) warn(1, 'ImplementionWarning', `未兼容alpha=${note.alpha}(可能无法正常显示)\n位于:"${JSON.stringify(note)}"`);
        const type = [0, 1, 4, 2, 3].indexOf(note.type);
        const time = bpmList.calc2(note.startTime);
        const holdTime = bpmList.calc2(note.endTime) - time;
        const { speed } = note;
        const positionX = note.positionX / 75.375;
        const rawHitsound = (note as unknown as { hitsound?: unknown; hitSound?: unknown }).hitsound ?? (note as unknown as { hitSound?: unknown }).hitSound;
    const hitsound = typeof rawHitsound === 'string' && rawHitsound.trim() ? rawHitsound.trim() : undefined;
    const rawSize = Number((note as unknown as { size?: unknown }).size);
    const rawYOffset = Number((note as unknown as { yOffset?: unknown }).yOffset);
    const rawVisible = Number((note as unknown as { visibleTime?: unknown }).visibleTime);
    const rawTint = (note as unknown as { tint?: unknown }).tint;
    const tint = Array.isArray(rawTint) && rawTint.length >= 3
      ? [Number(rawTint[0]), Number(rawTint[1]), Number(rawTint[2])] as [number, number, number]
      : undefined;
    const rawAlpha = Number((note as unknown as { alpha?: unknown }).alpha);
    // RPE 的 tintHitEffects 是打击特效的 RGB 颜色（不是布尔），沿用 note.tint 作为兜底
    const rawJudgeArea = Number((note as unknown as { judgeArea?: unknown }).judgeArea);
    const rawTintHit = (note as unknown as { tintHitEffects?: unknown }).tintHitEffects;
    const tintHitEffects: boolean | [number, number, number] | undefined =
      Array.isArray(rawTintHit) && rawTintHit.length >= 3
        ? ([Number(rawTintHit[0]), Number(rawTintHit[1]), Number(rawTintHit[2])] as [number, number, number])
        : rawTintHit === true || Number(rawTintHit) === 1
          ? true
          : undefined;
    lineRPE.pushNote(
      type, time, positionX, holdTime, speed, note.above === 1, note.isFake !== 0, note.alpha === 0, hitsound,
      Number.isFinite(rawSize) && rawSize > 0 ? rawSize : 1,
      Number.isFinite(rawYOffset) ? rawYOffset : 0,
      Number.isFinite(rawVisible) ? rawVisible : 999999,
      tint,
      Number.isFinite(rawAlpha) ? Math.max(0, Math.min(255, rawAlpha)) : 255,
      tintHitEffects,
      Number.isFinite(rawJudgeArea) && rawJudgeArea > 0 ? rawJudgeArea : 1
    );
      }
    }
    for (const evts of i.eventLayers) {
      if (!evts) continue; // 有可能是null
      const layer = new EventLayer1();
      for (const evt of evts.moveXEvents || []) {
        // RPE-Next 整体曲线轨迹：把表达式曲线采样成普通事件（文档 §7 / rpe-next-spec.md §7）
        const trajectoryRaw = (evt as { trajectory?: unknown }).trajectory;
        if (trajectoryRaw != null && typeof trajectoryRaw === 'object') {
          const frames = sampleTrajectory({
            trajectory: trajectoryRaw as Record<string, unknown>,
            baseX: Number(evt.start) || 0,
            baseY: 0
          });
          if (frames != null && frames.length > 1) {
            for (let k = 0; k < frames.length - 1; k++) {
              const a = frames[k];
              const b = frames[k + 1];
              const sa = bpmList.calc2(lerpBeat(evt.startTime, evt.endTime, a.f));
              const sb = bpmList.calc2(lerpBeat(evt.startTime, evt.endTime, b.f));
              if (!(sb > sa)) continue;
              layer.pushMoveXEvent(sa, sb, a.x, b.x);
              layer.pushMoveYEvent(sa, sb, a.y, b.y);
              layer.pushRotateEvent(sa, sb, a.rot, b.rot);
            }
            continue;
          }
        }
        const startTime = bpmList.calc2(evt.startTime);
        const endTime = bpmList.calc2(evt.endTime);
        const { fn, code } = getEasingFn(evt, startTime, endTime);
        getEasingWarning(code, evt);
        layer.pushMoveXEvent(startTime, endTime, evt.start, evt.end, fn);
      }
      for (const evt of evts.moveYEvents || []) {
        const startTime = bpmList.calc2(evt.startTime);
        const endTime = bpmList.calc2(evt.endTime);
        const { fn, code } = getEasingFn(evt, startTime, endTime);
        getEasingWarning(code, evt);
        layer.pushMoveYEvent(startTime, endTime, evt.start, evt.end, fn);
      }
      for (const evt of evts.rotateEvents || []) {
        const startTime = bpmList.calc2(evt.startTime);
        const endTime = bpmList.calc2(evt.endTime);
        const { fn, code } = getEasingFn(evt, startTime, endTime);
        getEasingWarning(code, evt);
        layer.pushRotateEvent(startTime, endTime, evt.start, evt.end, fn);
      }
      for (const evt of evts.alphaEvents || []) {
        const startTime = bpmList.calc2(evt.startTime);
        const endTime = bpmList.calc2(evt.endTime);
        const { fn, code } = getEasingFn(evt, startTime, endTime);
        if (evt.start < 0 || evt.end < 0) warn(1, 'LineAlphaWarning', `检测到负数alpha(将被视为0)\n位于:"${JSON.stringify(evt)}"`);
        getEasingWarning(code, evt);
        layer.pushAlphaEvent(startTime, endTime, evt.start, evt.end, fn);
      }
      for (const evt of evts.speedEvents || []) {
        const startTime = bpmList.calc2(evt.startTime);
        const endTime = bpmList.calc2(evt.endTime);
        layer.pushSpeedEvent(startTime, endTime, evt.start, evt.end);
      }
      lineRPE.eventLayers.push(layer);
    }
    i.judgeLineRPE = lineRPE;
  }
  for (const i of data.judgeLineList) {
    const lineRPE = i.judgeLineRPE; // TODO: 待优化
    const father = data.judgeLineList[i.father];
    lineRPE.setFather(father?.judgeLineRPE);
  }
  for (const i of data.judgeLineList) {
    const lineRPE = i.judgeLineRPE; // TODO: 待优化
    const judgeLine = lineRPE.format({ onwarning: (msg: string) => warn(1, 'OtherWarning', msg) });
    // 保留 RPE 的文本 / 颜色 / 缩放事件（附上按 BpmList 折算的规范秒数）
    const { textEvents, colorEvents, scaleXEvents, scaleYEvents } = i.extended ?? {};
    // 该线的时间换算倍率（bpmfactor）：核心事件走 line.bpm 自然带出，
    // 但这些 extended 事件是「预算好的秒数」，渲染端不会再乘 line.bpm，必须自己乘上去，
    // 否则 bpmfactor≠1 时文字/染色/缩放/gif 会与判定线本体错位。
    const lineFactor = lineRPE.bpmFactor ?? 1;
    const secOfBeat = (beats: BeatArray | undefined): number =>
      (bpmList.calc2(beats as BeatArray) / bpmList.baseBpm * 1.875) * lineFactor;
    const toCanonical = (raw: unknown) => {
      const event = raw as { startTime?: BeatArray; endTime?: BeatArray };
      return {
        ...(raw as object),
        startSeconds: secOfBeat(event.startTime),
        endSeconds: secOfBeat(event.endTime)
      };
    };
    const extendedOut: Record<string, unknown> = {};
    // RPE 父子线
    if (i.father != null) extendedOut.father = i.father;
    const rwfRaw = (i as unknown as { rotateWithFather?: unknown }).rotateWithFather ?? (i.extended as unknown as { rotateWithFather?: unknown } | undefined)?.rotateWithFather;
    // 缺省值保持 false（只有谱面显式写了才透传）：phire parse/rpe.rs:222-223 就是
    // `#[serde(default)] rotate_with_parent: bool`，与 RPEVersion 无关；之前按
    // 「≥163 默认 true」补齐缺省，会让省略该字段的谱面子线凭空跟随父线旋转，
    // 挂在子线上的 Hold 随即被扭成诡异角度（已回退）。
    if (rwfRaw != null) extendedOut.rotateWithFather = rwfRaw === true || Number(rwfRaw) !== 0;
    // RPE attachUI：把判定线当作 HUD 元素（score/bar/level/combonumber/...）的锚点
    if (i.attachUI != null) extendedOut.attachUi = i.attachUI;
    if (textEvents?.length) extendedOut.textEvents = textEvents.map(toCanonical);
    if (colorEvents?.length) extendedOut.colorEvents = colorEvents.map(toCanonical);
    if (scaleXEvents?.length) extendedOut.scaleXEvents = scaleXEvents.map(toCanonical);
    if (scaleYEvents?.length) extendedOut.scaleYEvents = scaleYEvents.map(toCanonical);
    // RPE inclineEvents：判定线倾斜（角度），让音符/长条随高度向外倾斜
    const inclineRaw = (i.extended as unknown as { inclineEvents?: LineEventRPE[] } | undefined)?.inclineEvents;
    if (Array.isArray(inclineRaw) && inclineRaw.length > 0) extendedOut.inclineEvents = inclineRaw.map(toCanonical);
    // RPE gifEvents：GIF 播放速率（start/end 为倍率），拍 -> 秒
    const gifEventsRaw = (i.extended as unknown as { gifEvents?: unknown[] } | undefined)?.gifEvents;
    if (Array.isArray(gifEventsRaw) && gifEventsRaw.length > 0) {
      extendedOut.gifEvents = gifEventsRaw
        .filter((e): e is Record<string, unknown> => e != null && typeof e === 'object')
        .map((e) => {
          const toBeat = (v: unknown): number =>
            Array.isArray(v) ? Number(v[0]) + Number(v[1]) / (Number(v[2]) || 1) : Number(v) || 0;
          // bpmList.calc 返回「以 baseBpm 计的 tick」，不是秒：必须再折成秒（×1.875/baseBpm），
          // 并乘该线 bpmfactor，才能和判定线本体的时间轴对齐（旧实现直接把 tick 当秒，gif 速率整体错位）。
          const tickToSec = 1.875 / bpmList.baseBpm;
          return {
            startSeconds: bpmList.calc(toBeat(e.startTime)) * tickToSec * lineFactor,
            endSeconds: bpmList.calc(toBeat(e.endTime)) * tickToSec * lineFactor,
            start: Number(e.start) || 0,
            end: Number(e.end) || 0
          };
        })
        .sort((a, b) => a.startSeconds - b.startSeconds);
    }
    // RPE 判定线贴图控制曲线：必须原样带出去，否则渲染端永远采到默认值（曾经整条链路白做）
    for (const key of ['alphaControl', 'sizeControl', 'posControl', 'yControl', 'skewControl']) {
      const value = (i as unknown as Record<string, unknown>)[key]
        ?? (i.extended as unknown as Record<string, unknown> | undefined)?.[key];
      if (Array.isArray(value) && value.length > 0) {
        (judgeLine as unknown as Record<string, unknown>)[key] = value;
      }
    }
    if (Object.keys(extendedOut).length) {
      // isCover = 1 表示「不显示越过判定线的音符」（phire: show_below = is_cover != 1）
      // phire: non-line.png line textures are sized by factor = 2 / RPE_WIDTH (parse/rpe.rs:652).
      if (typeof i.Texture === 'string' && i.Texture.length > 0) extendedOut.texture = i.Texture;
      if (i.isCover != null) extendedOut.showBelow = Number(i.isCover) !== 1;
      (judgeLine as JudgeLinePGS & { extended: Record<string, unknown> }).extended = extendedOut;
    }
    // RPE zOrder：判定线绘制层级。以前只打警告、没有把数值带出去，渲染端只能按数组顺序画，
    // 于是 zOrder 为负的装饰线会把本该在上层的线盖住（enchanted love 满屏色块就是这个原因）。
    // phire 语义：chart.rs:56 按 (z_index, 下标) 升序绘制，zOrder 小的在下、大的在上。
    (judgeLine as unknown as Record<string, unknown>).zOrder = Number(i.zOrder) || 0;
    result.judgeLineList.push(judgeLine);
    result.numOfNotes! += judgeLine.numOfNotes;
  }
  // RPE-Next 噪域：绝对坐标（±675 / ±450）+ 拍数 + activeIntervals + 分离的 move/scale 轨道
  const rawAreas = (data as unknown as { blockAreaList?: unknown }).blockAreaList;
  if (Array.isArray(rawAreas) && rawAreas.length > 0) {
    // 时间基准说明：内部谱面时间单位是「1/32 拍 × 基准 BPM」（BpmList.calc 的输出），
    // 渲染端噪域直接拿它和 timeBgm（秒）比较，所以这里必须换算成秒：
    //   seconds = ticks / baseBpm * 1.875      （1.875 = 60 / 32，见 utils/Chart.ts 的同一换算）
    const tickToSec = 1.875 / bpmList.baseBpm;
    const toSec = (value: unknown): number => {
      if (Array.isArray(value) && value.length >= 3) {
        const beat = Number(value[0]) + Number(value[1]) / (Number(value[2]) || 1);
        return bpmList.calc(beat) * tickToSec;
      }
      const raw = Number(value);
      return Number.isFinite(raw) ? raw : 0;
    };
    // 缓动：RPE 谱的噪域 easingType 与判定线同表（1..29），渲染端 chartIsRpe() 时按同表查，
    // 因此这里保持原值透传（旧实现压成 0..14 会让曲线错位/反向）。
    const easeOf = (type: unknown): number => {
      const value = Math.trunc(Number(type));
      return Number.isFinite(value) && value >= 1 && value <= 29 ? value : 1;
    };
    const normX = (value: unknown): number => Number(value) / 1350 + 0.5;
    const normY = (value: unknown): number => Number(value) / 900 + 0.5;
    const point = (value: unknown): { x: number; y: number } => {
      const obj = (value ?? {}) as { x?: unknown; y?: unknown };
      return { x: normX(obj.x ?? 0), y: normY(obj.y ?? 0) };
    };
    /** 把"区间型事件"拆成关键帧（起止各一帧），供 SimPhi 的关键帧插值使用 */
    const keyframes = (events: unknown, pick: (evt: Record<string, unknown>, isEnd: boolean) => number): { time: number; value: number; ease: number }[] => {
      if (!Array.isArray(events)) return [];
      const out: { time: number; value: number; ease: number }[] = [];
      for (const evt of events as Record<string, unknown>[]) {
        const startTime = toSec(evt.startTime);
        const endTime = toSec(evt.endTime ?? evt.startTime);
        out.push({ time: startTime, value: pick(evt, false), ease: easeOf(evt.easingType) });
        if (endTime > startTime) out.push({ time: endTime, value: pick(evt, true), ease: easeOf(evt.easingType) });
      }
      out.sort((a, b) => a.time - b.time);
      const merged: { time: number; value: number; ease: number }[] = [];
      for (const frame of out) {
        const last = merged[merged.length - 1];
        if (last != null && Math.abs(last.time - frame.time) < 1e-6) merged[merged.length - 1] = frame;
        else merged.push(frame);
      }
      return merged;
    };
    const num = (value: unknown, fallback = 0): number => (Number.isFinite(Number(value)) ? Number(value) : fallback);

    const areas = rawAreas as Record<string, unknown>[];
    // RPE-Next 噪域分层（rpe-next-spec.md §10）：每个噪域属于某一层（layerId 缺省 default），
    // 层之间互不抵消，按 noiseAreaLayers 的列表顺序叠加。层号随噪域一起带给渲染端。
    const rawLayers = (data as unknown as { noiseAreaLayers?: unknown }).noiseAreaLayers;
    const layerOrder = new Map<string, number>();
    if (Array.isArray(rawLayers)) {
      rawLayers.forEach((item, idx) => {
        const id = typeof (item as { id?: unknown } | null)?.id === 'string' ? ((item as { id: string }).id) : '';
        if (id.length > 0 && !layerOrder.has(id)) layerOrder.set(id, idx);
      });
    }
    const layerOf = (area: Record<string, unknown>): { layerId: string; layer: number } => {
      const id = typeof area.layerId === 'string' && area.layerId.length > 0 ? area.layerId : 'default';
      return { layerId: id, layer: layerOrder.get(id) ?? 0 };
    };
    const converted = areas.map(area => {
      const intervals = Array.isArray(area.activeIntervals) ? area.activeIntervals as Record<string, unknown>[] : [];
      const moveX = keyframes(area.moveXEvents, (evt, isEnd) => normX(isEnd ? evt.end : evt.start));
      const moveY = keyframes(area.moveYEvents, (evt, isEnd) => normY(isEnd ? evt.end : evt.start));
      const scaleX = keyframes(area.scaleXEvents, (evt, isEnd) => num(isEnd ? evt.end : evt.start, 1));
      const scaleY = keyframes(area.scaleYEvents, (evt, isEnd) => num(isEnd ? evt.end : evt.start, 1));
      const rot = keyframes(area.rotateEvents, (evt, isEnd) => num(isEnd ? evt.end : evt.start, 0));

      // moveX / moveY 合成 endPosition 关键帧
      const moveTimes = [...new Set([...moveX.map(f => f.time), ...moveY.map(f => f.time)])].sort((a, b) => a - b);
      const sampleAt = (frames: { time: number; value: number }[], time: number, fallback: number): number => {
        if (frames.length === 0) return fallback;
        let value = frames[0].value;
        for (const frame of frames) {
          if (frame.time <= time + 1e-6) value = frame.value;
          else break;
        }
        return value;
      };
      const moveEvents = moveTimes.length === 0 ? [] : moveTimes.map(time => {
        const fx = moveX.find(f => Math.abs(f.time - time) < 1e-6) ?? [...moveX].reverse().find(f => f.time <= time);
        const fy = moveY.find(f => Math.abs(f.time - time) < 1e-6) ?? [...moveY].reverse().find(f => f.time <= time);
        return {
          endPosition: { x: sampleAt(moveX, time, 0.5), y: sampleAt(moveY, time, 0.5) },
          time,
          easeTypeX: fx?.ease ?? 0,
          easeTypeY: fy?.ease ?? 0
        };
      });

      const scaleTimes = [...new Set([...scaleX.map(f => f.time), ...scaleY.map(f => f.time)])].sort((a, b) => a - b);
      const scaleAnchor = point((area.scaleXEvents as Record<string, unknown>[] | undefined)?.[0]?.anchor);
      const scaleEvents = scaleTimes.length === 0 ? [] : scaleTimes.map(time => {
        const fx = scaleX.find(f => Math.abs(f.time - time) < 1e-6) ?? [...scaleX].reverse().find(f => f.time <= time);
        const fy = scaleY.find(f => Math.abs(f.time - time) < 1e-6) ?? [...scaleY].reverse().find(f => f.time <= time);
        return {
          anchor: scaleAnchor,
          time,
          scale: { x: sampleAt(scaleX, time, 1), y: sampleAt(scaleY, time, 1) },
          easeTypeX: fx?.ease ?? 0,
          easeTypeY: fy?.ease ?? 0
        };
      });
      const rotateAnchor = point((area.rotateEvents as Record<string, unknown>[] | undefined)?.[0]?.anchor);
      const rotateEvents = rot.map(frame => ({
        anchor: rotateAnchor,
        time: frame.time,
        rotation: frame.value,
        easeType: frame.ease
      }));

      return {
        ...layerOf(area),
        topRightPercentage: point(area.topRight),
        bottomLeftPercentage: point(area.bottomLeft),
        appearTime: toSec(area.appearTime),
        disappearTime: toSec(area.disappearTime),
        isSubtract: area.isInvert === true || area.isSubtract === true,
        activeIntervals: intervals.map(iv => ({
          startTime: toSec(iv.startTime),
          endTime: toSec(iv.endTime),
          readyFlash: iv.readyFlash
        })),
        rotateEvents,
        moveEvents,
        scaleEvents
      };
    });
    (result as unknown as { blockAreaList?: unknown }).blockAreaList = converted;
    warn(0, 'RPEBlockArea', `噪域(RPE-Next): ${converted.length} 个区域`);
  }
  // 其余 RPE-Next 顶层数据原样保留（渲染端按需消费；至少保证转换过程不丢信息）：
  //   markers          —— 编辑器时间点标记，播放期无语义
  //   globalEvents     —— 全局事件（≥240），只有实现了对应模组的播放器才消费
  //   noiseAreaLayers  —— 噪域层定义（皮肤/参数/通道），渲染端用它的顺序给噪域分层
  //   noiseAreaOptions —— 噪域选项，目前只有 ignoreTripleInversion（三重反转判定）
  const extras: Record<string, unknown> = {};
  for (const key of ['markers', 'globalEvents', 'noiseAreaLayers', 'noiseAreaOptions']) {
    const value = (data as unknown as Record<string, unknown>)[key];
    if (value != null) extras[key] = value;
  }
  if (Object.keys(extras).length > 0) Object.assign(result as unknown as Record<string, unknown>, extras);

  return { data: result, messages: warnings, info, line, format };
  function getEasingWarning(code: EasingCode, le: LineEventRPE) {
    if (code === EasingCode.TypeNotSupported) warn(1, 'EasingTypeWarning', `未知的缓动类型:${le.easingType}(将被视为1)\n位于:"${JSON.stringify(le)}"`);
    if (code === EasingCode.LeftEqualsRight) warn(1, 'EasingClipWarning', `检测到easingLeft等于easingRight(将被视为线性)\n位于:"${JSON.stringify(le)}"`);
    if (code === EasingCode.ValueNotFinite) warn(1, 'EasingClipWarning', `非法的缓动函数(将被视为线性)\n位于:"${JSON.stringify(le)}"`);
  }
}
