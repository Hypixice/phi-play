import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';

const runtimeSource = await readFile(new URL('../src/index.ts', import.meta.url), 'utf8');
const metadataSource = await readFile(new URL('../src/utils/structInfo.ts', import.meta.url), 'utf8');
const declarationsSource = await readFile(new URL('../src/lib.d.ts', import.meta.url), 'utf8');
const converterSource = await readFile(new URL('../../chart-converter/src/pec/rpe2json.ts', import.meta.url), 'utf8');

test('chart metadata no longer controls judge-line result colors', () => {
  // Given / When / Then
  assert.doesNotMatch(converterSource, /UseLineColor/);
  assert.doesNotMatch(metadataSource, /UseLineColor|useLineColor/);
  assert.doesNotMatch(declarationsSource, /useLineColor/);
  assert.doesNotMatch(runtimeSource, /data\.useLineColor/);
});

test('RPE text opacity is owned only by its judge line alpha', () => {
  // Given / When / Then
  assert.match(runtimeSource, /ctxfg\.globalAlpha = Math\.max\(0, Math\.min\(1, current\.line\.alpha\)\);/);
  assert.doesNotMatch(runtimeSource, /renderParameters\['lyric\.fade'\]/);
});

test('judge width and touch coordinates share the backing-canvas domain', () => {
  // 判定宽度、note.offsetX、触摸坐标必须在同一坐标系（后备画布像素），
  // 否则 devicePixelRatio / renderScale 会把判定手感一起缩放。
  assert.match(runtimeSource, /const judgeWidth = app\.canvasfg\.width \* 0\.118125;/);
  assert.doesNotMatch(runtimeSource, /const judgeWidth = app\.logicalWidth \* 0\.118125;/);
});

test('touch coordinates compensate letterboxing and stay in backing pixels', () => {
  assert.match(runtimeSource, /const backingX = \(obj\.clientX - rect\.left\) \/ rect\.width \* canvas\.width - \(canvas\.width - canvasfg\.width\) \/ 2;/);
  assert.match(runtimeSource, /x: backingX/);
  assert.doesNotMatch(runtimeSource, /x: backingX \/ renderScale/);
  assert.doesNotMatch(runtimeSource, /y: backingY \/ renderScale/);
});
