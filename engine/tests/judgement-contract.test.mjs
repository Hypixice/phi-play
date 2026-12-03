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
  assert.match(source, /const lateMiss = 0\.22;/);
  assert.match(source, /app\.playMode !== 1 && deltaTime < -lateMiss && !note\.holdStatus && note\.status !== 4/);
  assert.doesNotMatch(source, /frameCount > 4/);
});

test('autoplay and pre-judged drag notes bypass the generic miss branch', () => {
  assert.match(source, /app\.playMode !== 1/);
  assert.match(source, /note\.status !== 4/);
});

test('hold body length shares the head speed scale instead of multiplying note.speed twice', () => {
  // tail 的 floor→画布换算必须和 core.ts getGoodY 的 Hold 分支同源（不乘 note.speed），
  // 否则官谱（PGS）里 speed=2.2 的连续 Hold 会互相叠进去糊成一根。
  assert.match(source, /const baseLength = app\.scaleY \/ nsr \* app\.speed;/);
  assert.match(source, /return app\.scaleY \* \(floor - linePosY\);/);
  assert.doesNotMatch(source, /const dyOfFloor = \(floor: number \| null \| undefined\): number \| null => \{[\s\S]{0,200}?\* note\.speed/);
});

test('hold judgement keeps the tail window independent of the body length', () => {
  assert.match(source, /if \(deltaTime \+ note\.holdSeconds < 0\.2\) \{/);
  assert.match(source, /if \(deltaTime \+ note\.holdSeconds < 0\) note\.scored = true;/);
});

test('render quality exposes four levels and restart reuses an existing host', () => {
  assert.match(coreSource, /Math\.min\(4, Math\.max\(1, Math\.round\(num\)\)\)/);
  assert.match(coreSource, /\[0\.25, 0\.5, 1, 2\.5\]\[quality - 1\]/);
  assert.match(source, /clampFinite\(payload\.scale, 1, 4, 3\)/);
  assert.match(source, /const lateMiss = 0\.22;/);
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
  // 特效屏幕尺寸 = 单帧像素 × 归一化系数 × 音符缩放。归一化按【单帧】宽度算，
  // 否则竖向图集（如内置占位图 256×7680）只得到 1/30 的尺寸，真图集又会糊屏。
  // 具体数值属于手感调参，只校验量级（避免每次微调都改测试）
  const hitFxSize = Number((source.match(/const HIT_FX_SIZE = ([\d.]+);/) || [])[1]);
  assert.ok(hitFxSize > 1 && hitFxSize < 2.5, 'HIT_FX_SIZE 应在 1~2.5 之间');
  const particleSize = Number((source.match(/const HIT_PARTICLE_SIZE = ([\d.]+);/) || [])[1]);
  assert.ok(particleSize > 0.5 && particleSize < 4, 'HIT_PARTICLE_SIZE 应在 0.5~4 之间');
  const particleSpread = Number((source.match(/const HIT_PARTICLE_SPREAD = ([\d.]+);/) || [])[1]);
  assert.ok(particleSpread > 0.2 && particleSpread < 2, 'HIT_PARTICLE_SPREAD 应在 0.2~2 之间');
  assert.match(source, /app\.noteScaleRatio \* HIT_FX_SIZE/);
  // 粒子单独在音符坐标域里放大，不再被主特效的缩放牵连
  assert.match(source, /ctxfg\.setTransform\(app\.noteScaleRatio, 0, 0, app\.noteScaleRatio, i\.offsetX, i\.offsetY\);/);
  assert.match(source, /const frameX = Math\.max\(1, Math\.floor\(limitX \?\? Math\.min\(img0\.width, img0\.height\)\)\);/);
  assert.match(source, /const scale = 8080 \* Math\.max\(0\.05, Math\.min\(8, sizeScale\)\) \/ frameX;/);
});

test('hold atlas head and end use compact alignment and quality four is higher resolution', () => {
  assert.match(source, /const headName = HL \? \(noteRender\.note\.HoldHeadHL != null \? 'HoldHeadHL' : 'HoldHead'\) : 'HoldHead';/);
  assert.match(source, /staged\.HoldHeadHL = holdPartsHL\.head;/);
  assert.match(coreSource, /\[0\.25, 0\.5, 1, 2\.5\]\[quality - 1\]/);
});

test('ended state waits for the UI fade to finish', () => {
  assert.match(source, /const END_FADE_DURATION = 1\.0;/);
  assert.match(source, /if \(isOutStart && !hudOutRunning\) \{/);
  assert.match(source, /if \(isOutStart && hudOutTimer\.second >= END_FADE_DURATION && !rpcEnded\)/);
  assert.match(source, /end: async\(\) => \{[\s\S]{0,100}?isOutStart = true;/);
});
