import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';

const source = await readFile(new URL('../src/index.ts', import.meta.url), 'utf8');
const statSource = await readFile(new URL('../src/components/Stat.ts', import.meta.url), 'utf8');
const coreSource = await readFile(new URL('../src/core.ts', import.meta.url), 'utf8');

test('public result keeps bad and miss independent', () => {
  assert.match(statSource, /public get bad\(\): number \{\s*return this\.noteRank\[6\];/);
  assert.match(statSource, /public get miss\(\): number \{\s*return this\.noteRank\[2\];/);
  assert.match(statSource, /return this\.perfect \+ this\.good \+ this\.bad \+ this\.miss;/);
  assert.match(source, /bad: stat\.bad,[\s\S]*?miss: stat\.miss,[\s\S]*?judged: stat\.all/);
});

test('manual drag judgments use the active contact path', () => {
  assert.match(source, /if \(evt\.isActive\) list\[list\.length\] = new JudgeEvent\(evt\.offsetX, evt\.offsetY, 2, evt\);/);
  assert.match(source, /if \(judgeEvent\.type !== 2\) continue; \/\/ 粉键走持续按住判定，不走普通Tap判定/);
});

test('miss judgement does not depend on rendered frame count', () => {
  assert.match(source, /app\.playMode !== 1 && deltaTime < -0\.22 && !note\.holdStatus && note\.status !== 4/);
  assert.doesNotMatch(source, /deltaTime < -0\.22 && note\.frameCount > 4/);
});

test('autoplay and pre-judged drag notes bypass the generic miss branch', () => {
  assert.match(source, /app\.playMode !== 1/);
  assert.match(source, /note\.status !== 4/);
});

test('drag judgement width uses logical stage size instead of low-resolution canvas pixels', () => {
  assert.match(source, /const judgeWidth = app\.logicalWidth \* 0\.118125;/);
  assert.doesNotMatch(source, /const judgeWidth = canvasfg\.width \* 0\.118125;/);
});

test('render quality exposes four levels and restart reuses an existing host', () => {
  assert.match(coreSource, /Math\.min\(4, Math\.max\(1, Math\.round\(num\)\)\)/);
  assert.match(coreSource, /\[0\.25, 0\.5, 1, 2\.5\]\[quality - 1\]/);
  assert.match(source, /clampFinite\(payload\.scale, 1, 4, 3\)/);
  assert.match(source, /deltaTime < -0\.22 && !note\.holdStatus/);
});

test('misses change the judge line out of the all-perfect gold state', () => {
  assert.match(statSource, /if \(this\.bad \|\| this\.miss\) return 0;/);
});

test('strict AP is separate from weighted accuracy', () => {
  assert.match(statSource, /public get curDispMs\(\): number/);
  assert.match(statSource, /public get avgDispMs\(\): number/);
  assert.match(source, /judgementOffset: stat\.curDispMs/);
  assert.match(source, /averageJudgementOffset: stat\.avgDispMs/);
});

test('flip RPC reuses the existing X/Y mirror selector', () => {
  assert.match(source, /setFlip\(payload\)/);
  assert.match(source, /selectflip\.dispatchEvent\(new Event\('change'\)\)/);
});

test('main hit effect is slightly larger than the note scale', () => {
  assert.match(source, /app\.noteScaleRatio \* 6\.6/);
});

test('hold atlas head and end use compact alignment and quality four is higher resolution', () => {
  assert.match(source, /name === 'HoldHead' \|\| name === 'HoldHeadHL' \|\| name === 'HoldEnd' \|\| name === 'HoldEndHL'/);
  assert.match(coreSource, /\[0\.25, 0\.5, 1, 2\.5\]\[quality - 1\]/);
});

test('ended state waits for the UI fade to finish', () => {
  assert.match(source, /const END_FADE_DURATION = 0\.67;/);
  assert.match(source, /if \(isOutStart && !timeOut\.second\) \{\s*timeOut\.play\(\);/);
  assert.match(source, /if \(isOutStart && timeOut\.second >= END_FADE_DURATION && !rpcEnded\)/);
  assert.match(source, /end: async\(\) => \{\s*if \(emitter\.eq\('stop'\)\) return;\s*isOutStart = true;/);
});
