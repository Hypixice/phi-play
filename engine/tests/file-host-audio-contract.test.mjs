import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';

const audioSource = await readFile(new URL('../src/utils/AudioTools.ts', import.meta.url), 'utf8');
const externalSource = await readFile(new URL('../src/external.ts', import.meta.url), 'utf8');
const indexSource = await readFile(new URL('../src/index.ts', import.meta.url), 'utf8');

test('embedded host uses a relative interaction module path', () => {
  assert.match(externalSource, /from '\.\.\/public\/utils\/interact\.js'/);
  assert.doesNotMatch(externalSource, /from '\/utils\/interact\.js'/);
});

test('stable audio avoids the low-latency interval scheduler', () => {
  assert.match(audioSource, /export type AudioPlaybackMode = 'lowLatency' \| 'stable'/);
  assert.match(audioSource, /if \(playbackMode === 'lowLatency' && isFinite\(interval\) && interval > 0\)/);
  assert.match(audioSource, /setPlaybackMode\(mode: AudioPlaybackMode\)/);
  assert.match(indexSource, /name === 'audioStable'/);
});
