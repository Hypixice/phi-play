export const PRACTICE_SPEED_MIN = 0.5;
export const PRACTICE_SPEED_MAX = 1.5;

const finiteNumber = (value, name) => {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new RangeError(`Practice ${name} must be finite`);
  return number;
};

export const createPracticeState = duration => {
  const finiteDuration = finiteNumber(duration, 'duration');
  if (finiteDuration <= 0) throw new RangeError('Practice duration must be positive');
  return { mode: 'inactive', duration: finiteDuration, start: 0, end: finiteDuration, speed: 1, loop: true };
};

export const openPracticeSelector = state => ({ ...state, mode: 'selecting' });

export const updatePracticeSelection = (state, selection) => {
  const start = Math.min(state.duration, Math.max(0, finiteNumber(selection.start, 'start')));
  const end = Math.min(state.duration, Math.max(0, finiteNumber(selection.end, 'end')));
  const speed = Math.min(PRACTICE_SPEED_MAX, Math.max(PRACTICE_SPEED_MIN, finiteNumber(selection.speed, 'speed')));
  if (start >= end) throw new RangeError('Invalid practice range');
  if (typeof selection.loop !== 'boolean') throw new TypeError('Practice loop must be boolean');
  return { ...state, start, end, speed, loop: selection.loop };
};

export const startPractice = state => {
  if (state.mode !== 'selecting') throw new Error('Practice selector is not open');
  return { ...state, mode: 'playing' };
};

export const completePracticeInterval = state => {
  if (state.mode !== 'playing') throw new Error('Practice is not playing');
  return { ...state, mode: state.loop ? 'playing' : 'selecting' };
};

export const stopPractice = state => ({ ...state, mode: 'inactive' });
