import { afterEach, beforeEach, expect, it, vi } from "vitest";

const load = () => import("@/app/lib/server");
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

it("keeps waiting while the host of a starting server refuses requests", async () => {
  const { readAsleepSince, wakeServer } = await load();
  const awake = wakeServer();
  for (let i = 0; i < 4; i++) {
    // The page may not read the refusal, but learns that something answered.
    answer(false);
    await vi.advanceTimersByTimeAsync(0);
    expect(fetch).toHaveBeenLastCalledWith(
      expect.any(String),
      expect.objectContaining({ mode: "no-cors" })
    );
    answer(true);
    await vi.advanceTimersByTimeAsync(1000);
  }
  expect(readAsleepSince()).not.toBeNull();
  answer(true);
  expect(await awake).toBe(true);
  expect(readAsleepSince()).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(9);
});

it("gives up at once when nothing answers, and tries again later", async () => {
  const { wakeServer } = await load();
  const failed = wakeServer();
  answer(false);
  await vi.advanceTimersByTimeAsync(0);
  answer(false);
  expect(await failed).toBe(false);
  const next = wakeServer();
  answer(true);
  expect(await next).toBe(true);
});
