import assert from 'node:assert/strict';
import test from 'node:test';

import {
  completePracticeInterval,
  createPracticeState,
  openPracticeSelector,
  startPractice,
  updatePracticeSelection
} from '../src/practice-state.js';

test('practice is inactive by default', () => {
  // Given
  const duration = 120;

  // When
  const state = createPracticeState(duration);

  // Then
  assert.deepEqual(state, {
    mode: 'inactive',
    duration,
    start: 0,
    end: 120,
    speed: 1,
    loop: true
  });
});

test('practice selection accepts a finite ordered range and speed limits', () => {
  // Given
  const selector = openPracticeSelector(createPracticeState(120));

  // When
  const state = updatePracticeSelection(selector, { start: 15, end: 45, speed: 1.5, loop: false });

  // Then
  assert.deepEqual(state, {
    mode: 'selecting',
    duration: 120,
    start: 15,
    end: 45,
    speed: 1.5,
    loop: false
  });
});

test('practice selection clamps range bounds and speed', () => {
  // Given
  const selector = openPracticeSelector(createPracticeState(120));

  // When
  const state = updatePracticeSelection(selector, { start: -15, end: 150, speed: 2, loop: true });

  // Then
  assert.deepEqual(state, {
    mode: 'selecting',
    duration: 120,
    start: 0,
    end: 120,
    speed: 1.5,
    loop: true
  });
});

test('practice selection rejects non-finite, unordered, and non-boolean input', () => {
  // Given
  const selector = openPracticeSelector(createPracticeState(120));

  // When / Then
  assert.throws(() => updatePracticeSelection(selector, { start: Number.NaN, end: 45, speed: 1, loop: true }), /finite/);
  assert.throws(() => updatePracticeSelection(selector, { start: 45, end: 45, speed: 1, loop: true }), /range/);
  assert.throws(() => updatePracticeSelection(selector, { start: 0, end: 45, speed: 1, loop: 'yes' }), /loop/);
});

test('practice interval loops or returns to the selector at its end', () => {
  // Given
  const looping = startPractice(updatePracticeSelection(openPracticeSelector(createPracticeState(120)), {
    start: 15,
    end: 45,
    speed: 1.25,
    loop: true
  }));
  const returning = startPractice({ ...looping, mode: 'selecting', loop: false });

  // When
  const loopResult = completePracticeInterval(looping);
  const returnResult = completePracticeInterval(returning);

  // Then
  assert.equal(loopResult.mode, 'playing');
  assert.equal(returnResult.mode, 'selecting');
});
