import { flush } from 'solid-js';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { getNow, startClock } from '#src/time';

describe('startClock', () => {
  const cleanups = new Set<() => void>();

  const start = () => {
    const stop = startClock();
    cleanups.add(stop);
    return () => {
      cleanups.delete(stop);
      stop();
    };
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(globalThis, 'requestAnimationFrame');
  });

  afterEach(() => {
    cleanups.forEach((stop) => {
      stop();
    });
    cleanups.clear();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  test('schedules one rAF loop for the first subscriber', () => {
    const stop = start();

    expect(vi.mocked(globalThis.requestAnimationFrame)).toHaveBeenCalledTimes(
      1,
    );

    const before = getNow();
    vi.advanceTimersToNextFrame();
    flush();
    expect(getNow()).not.toBe(before);

    stop();
  });

  test('reuses the same loop for additional subscribers', () => {
    const stopFirst = start();
    const stopSecond = start();
    const stopThird = start();

    expect(vi.mocked(globalThis.requestAnimationFrame)).toHaveBeenCalledTimes(
      1,
    );

    stopFirst();
    stopSecond();
    stopThird();
  });

  test('stops updating the instant after unmount', () => {
    const stop = start();

    vi.advanceTimersToNextFrame();
    flush();
    const afterRun = getNow();
    expect(afterRun).toBeGreaterThan(0);

    stop();
    vi.advanceTimersToNextFrame();

    expect(getNow()).toBe(afterRun);
  });

  test('keeps the loop running while any subscriber remains', () => {
    const stopFirst = start();
    const stopSecond = start();
    const stopThird = start();

    vi.advanceTimersToNextFrame();
    flush();
    const before = getNow();
    expect(before).toBeGreaterThan(0);

    stopFirst();
    stopSecond();

    vi.advanceTimersToNextFrame();
    flush();
    expect(getNow()).not.toBe(before);

    stopThird();
  });

  test('restarts the loop when a new subscriber mounts after unmount', () => {
    const stop = start();
    stop();

    start()();
    expect(vi.mocked(globalThis.requestAnimationFrame)).toHaveBeenCalledTimes(
      2,
    );
  });

  test('calling stop more than once does not prevent a later clock from starting', () => {
    const stop = start();
    stop();
    stop();

    const stopNext = start();

    expect(vi.mocked(globalThis.requestAnimationFrame)).toHaveBeenCalledTimes(
      2,
    );

    stopNext();
  });
});
