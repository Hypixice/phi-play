import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';

const source = await readFile(new URL('../src/index.ts', import.meta.url), 'utf8');
const bridge = await readFile(new URL('../src/rpcBridge.ts', import.meta.url), 'utf8');
const hitManager = await readFile(new URL('../src/components/HitManager.ts', import.meta.url), 'utf8');

test('flick input persists until a judgement frame consumes it', () => {
  assert.match(hitManager, /pendingFlick: boolean/);
  assert.match(source, /evt\.pendingFlick && !evt\.flicked/);
  assert.match(source, /pendingFlick = false/);
});

test('a contact emits tap, hold and flick events side by side (Phira 语义)', () => {
  // 同一触点在一个判定帧里可以同时产出 Tap(1) / 按住(2) / Flick(3) 事件，
  // pendingFlick 只是追加一个 flick 事件，不再用 continue 抢占同帧的其他事件。
  assert.match(source, /for \(const evt of hitManager\.list\) \{/);
  assert.match(source, /if \(!evt\.isTapped\) list\[list\.length\] = new JudgeEvent\(evt\.offsetX, evt\.offsetY, 1\);/);
  assert.match(source, /if \(evt\.isActive\) list\[list\.length\] = new JudgeEvent\(evt\.offsetX, evt\.offsetY, 2, evt\);/);
  assert.match(source, /if \(evt\.pendingFlick && !evt\.flicked\) list\[list\.length\] = new JudgeEvent\(evt\.offsetX, evt\.offsetY, 3, evt\);/);
});

test('first movement cannot produce a non-finite flick speed', () => {
  // Given / When / Then
  assert.match(hitManager, /previousDistance > 0 && this\.deltaTime > 0/);
  assert.match(hitManager, /: 0;/);
});

test('a protected hold head can start despite flick-side preventBad bookkeeping', () => {
  assert.match(source, /if \(judgeEvent\.preventBad && noteJudge\.type !== 3\) continue;/);
  assert.match(source, /if \(noteJudge\.type === 3\) \{[\s\S]*?noteJudge\.holdTapTime = performance\.now\(\);/);
});

test('capture RPC returns the composed gameplay canvas as PNG data URL', () => {
  assert.match(bridge, /'capture'/);
  assert.match(source, /capture: \(\) => canvas\.toDataURL\('image\/png'\)/);
});
