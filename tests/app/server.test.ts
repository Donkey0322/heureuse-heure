import { afterEach, beforeEach, expect, it, vi } from "vitest";

const load = () => import("../../src/app/lib/server");
let answer: (ok: boolean) => void;
const fetch = vi.fn(
  () =>
    new Promise((resolve, reject) => {
      answer = (ok) => (ok ? resolve({}) : reject(new Error("offline")));
    })
);

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  fetch.mockClear();
  vi.stubGlobal("fetch", fetch);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("calls a server asleep only when its answer takes long", async () => {
  const { readAsleepSince, wakeServer } = await load();
  const startedAt = Date.now();
  const awake = wakeServer();
  await vi.advanceTimersByTimeAsync(2900);
  expect(readAsleepSince()).toBeNull();
  await vi.advanceTimersByTimeAsync(200);
  expect(readAsleepSince()).toBe(startedAt);
  answer(true);
  expect(await awake).toBe(true);
  expect(readAsleepSince()).toBeNull();
});

it("asks once for everyone who waits, and again when it may have fallen asleep", async () => {
  const { serverAnswered, wakeServer } = await load();
  const waiting = [wakeServer(), wakeServer()];
  answer(true);
  expect(await Promise.all(waiting)).toEqual([true, true]);
  await vi.advanceTimersByTimeAsync(10 * 60_000);
  serverAnswered();
  await vi.advanceTimersByTimeAsync(10 * 60_000);
  expect(await wakeServer()).toBe(true);
  expect(fetch).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(5 * 60_000);
  void wakeServer();
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("tries again after a failure", async () => {
  const { wakeServer } = await load();
  const failed = wakeServer();
  answer(false);
  expect(await failed).toBe(false);
  const next = wakeServer();
  answer(true);
  expect(await next).toBe(true);
});
