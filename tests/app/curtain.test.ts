import { afterEach, beforeEach, expect, it, vi } from "vitest";

const load = () => import("../../src/app/lib/curtain");
const reduceMotion = (matches: boolean) =>
  vi.stubGlobal("window", { matchMedia: () => ({ matches }) });

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  reduceMotion(false);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("covers the page before it changes and rests even when the work is quick", async () => {
  const { behindCurtain, readCurtain } = await load();
  let changed = false;
  void behindCurtain(() => undefined).then(() => (changed = true));
  await vi.advanceTimersByTimeAsync(390);
  expect([readCurtain(), changed]).toEqual(["closing", false]);
  await vi.advanceTimersByTimeAsync(400);
  expect([readCurtain(), changed]).toEqual(["closed", true]);
  await vi.advanceTimersByTimeAsync(1000);
  expect(readCurtain()).toBe("open");
});

it("stays closed from the request until the new page is ready", async () => {
  const { behindCurtain, holdCurtain, readCurtain } = await load();
  const wait = (ms: number) =>
    new Promise<void>((done) => setTimeout(done, ms));
  let ready = () => {};
  void behindCurtain(() => wait(2000)).then(() => (ready = holdCurtain()));
  await vi.advanceTimersByTimeAsync(5000);
  expect(readCurtain()).toBe("closed");
  ready();
  await vi.advanceTimersByTimeAsync(1000);
  expect(readCurtain()).toBe("open");
});

it("opens again after a failure", async () => {
  const { behindCurtain, readCurtain } = await load();
  const failed = expect(
    behindCurtain(() => Promise.reject(new Error("offline")))
  ).rejects.toThrow("offline");
  await vi.advanceTimersByTimeAsync(2000);
  await failed;
  expect(readCurtain()).toBe("open");
});

it("lets someone leave, whatever the unfinished work does later", async () => {
  const { behindCurtain, leaveCurtain, readCurtain } = await load();
  let answer = () => {};
  const work = new Promise<void>((resolve) => (answer = resolve));
  const left = expect(behindCurtain(() => work)).rejects.toThrow("Left");
  await vi.advanceTimersByTimeAsync(20_000);
  expect(readCurtain()).toBe("closed");
  leaveCurtain();
  await left;
  await vi.advanceTimersByTimeAsync(1000);
  expect(readCurtain()).toBe("open");
  answer();
  await vi.advanceTimersByTimeAsync(1000);
  expect(readCurtain()).toBe("open");
});

it("does not move for people who asked for less motion", async () => {
  reduceMotion(true);
  const { behindCurtain, readCurtain } = await load();
  await behindCurtain(() => undefined);
  expect(readCurtain()).toBe("open");
});
