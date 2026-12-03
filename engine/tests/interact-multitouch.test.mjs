import assert from 'node:assert/strict';
import test from 'node:test';

const listeners = new Map();
const selfTarget = {
  addEventListener(type, handler) {
    listeners.set(type, handler);
  },
  removeEventListener(type, handler) {
    if (listeners.get(type) === handler) listeners.delete(type);
  },
};
globalThis.self = selfTarget;

const {Interact} = await import('../public/utils/interact.js');

const target = () => {
  const targetListeners = new Map();
  return {
    addEventListener(type, handler) {
      targetListeners.set(type, handler);
    },
    removeEventListener(type, handler) {
      if (targetListeners.get(type) === handler) targetListeners.delete(type);
    },
    dispatch(type, event) {
      targetListeners.get(type)?.(event);
    },
  };
};

const touchEvent = (changedTouches) => ({
  changedTouches,
  preventDefault() {},
});

test('continues a multitouch contact on the window after it starts on the canvas', () => {
  const element = target();
  const events = [];
  const interact = new Interact(element);
  interact.setTouchEvent({
    touchstartCallback: event => events.push(['start', [...event.changedTouches].map(touch => touch.identifier)]),
    touchmoveCallback: event => events.push(['move', [...event.changedTouches].map(touch => touch.identifier)]),
    touchendCallback: event => events.push(['end', [...event.changedTouches].map(touch => touch.identifier)]),
    touchcancelCallback: event => events.push(['cancel', [...event.changedTouches].map(touch => touch.identifier)]),
  });

  element.dispatch('touchstart', touchEvent([{identifier: 11}, {identifier: 22}]));
  listeners.get('touchmove')?.(touchEvent([{identifier: 22}]));
  listeners.get('touchend')?.(touchEvent([{identifier: 11}]));

  assert.deepEqual(events, [
    ['start', [11, 22]],
    ['move', [22]],
    ['end', [11]],
  ]);
});

test('clears every window touch listener', () => {
  const element = target();
  const interact = new Interact(element);
  const id = interact.setTouchEvent({});

  interact.clearTouchEvent(id);

  assert.equal(listeners.size, 0);
});
