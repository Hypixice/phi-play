import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';

const runtimeSource = await readFile(new URL('../src/index.ts', import.meta.url), 'utf8');
const metadataSource = await readFile(new URL('../src/utils/structInfo.ts', import.meta.url), 'utf8');
const declarationsSource = await readFile(new URL('../src/lib.d.ts', import.meta.url), 'utf8');
const converterSource = await readFile(new URL('../../re/extends-main/src/pec/rpe2json.ts', import.meta.url), 'utf8');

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

test('logical judge width remains independent of render resolution', () => {
  // Given / When / Then
  assert.match(runtimeSource, /const judgeWidth = app\.logicalWidth \* 0\.118125;/);
  assert.doesNotMatch(runtimeSource, /const judgeWidth = canvasfg\.width \* 0\.118125;/);
});

test('touch coordinates are normalized before judgment distance checks', () => {
  // Given / When / Then
  assert.match(runtimeSource, /const renderScale = canvasfg\.width \/ app\.logicalWidth;/);
  assert.match(runtimeSource, /x: backingX \/ renderScale/);
  assert.match(runtimeSource, /y: backingY \/ renderScale/);
});
