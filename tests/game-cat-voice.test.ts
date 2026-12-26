import { afterEach, expect, it, vi } from "vitest";
import { listenForCall, listenForVoice, playVoice, stopVoice } from "@/components/game/cat-voice";
import { quiet, releaseSound } from "@/components/game/foley";

function booth() {
  const clock = vi.spyOn(performance, "now").mockReturnValue(0);
  const tracks: Clip[] = [];
  class Clip {
    paused = true;
    volume = 1;
    onplaying?: () => void;
    onwaiting?: () => void;
    onended?: () => void;
    onerror?: () => void;
    constructor(public src: string) { tracks.push(this); }
    async play() { this.paused = false; }
    pause() { this.paused = true; }
  }
  let next: (() => void) | undefined;
  const page = { hidden: false };
  vi.stubGlobal("document", page);
  vi.stubGlobal("Audio", Clip);
  vi.stubGlobal("window", {
    setTimeout(cb: () => void) { next = cb; return 1; },
    clearTimeout() { next = undefined; },
  });
  const advance = (ms: number) => {
    clock.mockReturnValue(ms);
    const tick = next;
    next = undefined;
    tick?.();
  };
  return { tracks, advance, page };
}

afterEach(() => {
  stopVoice();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("responds to a fast first stroke, releases the old syllable before starting and ignores rapid repeats", () => {
  const { tracks, advance } = booth();
  const changes: boolean[] = [];
  const calls: string[] = [];
  const stop = listenForVoice(playing => changes.push(playing));
  playVoice("coins");
  expect(changes).toEqual([]);
  tracks[0].onplaying!();
  const stopJaw = listenForCall("coins", call => calls.push(call.clip));
  advance(300);
  playVoice("coins", "purr");
  playVoice("coins", "chirp");
  expect(tracks).toHaveLength(2);
  advance(330);
  expect(tracks[0].volume).toBeCloseTo(.39);
  expect(tracks[1].paused).toBe(true);
  advance(360);
  expect(tracks[0].paused).toBe(true);
  expect(tracks[1].paused).toBe(false);
  expect(tracks[1].src).toMatch(/coins-purr.wav$/);
  tracks[1].onplaying!();
  tracks[0].onended!();
  expect(changes).toEqual([true, false, true]);
  expect(calls).toEqual(["coins"]);
  tracks[1].onwaiting!();
  tracks[1].onplaying!();
  tracks[1].onerror!();
  expect(changes).toEqual([true, false, true, false, true, false]);
  stop();
  stopJaw();
});

it("cancels pending sounds on exit and greets the same visitor again on immediate re-entry", () => {
  const { tracks, advance } = booth();
  playVoice("tarot");
  tracks[0].onplaying!();
  advance(220);
  playVoice("tarot", "chirp");
  stopVoice();
  advance(500);
  expect(tracks.every(clip => clip.paused)).toBe(true);
  playVoice("tarot");
  tracks[2].onplaying!();
  const changes: boolean[] = [];
  const stop = listenForVoice(playing => changes.push(playing));
  tracks[0].onerror!();
  expect(changes).toEqual([true]);
  stopVoice();
  expect(changes).toEqual([true, false]);
  stop();
});

it("releases an interrupted greeting continuously on the way to the table", () => {
  const { tracks, advance } = booth();
  playVoice("coins");
  tracks[0].onplaying!();
  advance(700);
  quiet();
  const levels = [700, 716, 740, 764].map(ms => {
    advance(ms);
    expect(tracks[0].paused).toBe(false);
    return tracks[0].volume;
  });
  expect(levels[0]).toBe(.78);
  expect(levels[2]).toBeCloseTo(.39);
  expect(levels.every((v, i) => i === 0 || v < levels[i - 1])).toBe(true);
  advance(780);
  expect(tracks[0]).toMatchObject({ paused: true, volume: 0 });
});

it("cancels the outgoing tail on mute or hide and never overlaps it with a new greeting", () => {
  const { tracks, advance, page } = booth();
  playVoice("coins");
  tracks[0].onplaying!();
  quiet();
  advance(20);
  playVoice("lot");
  expect(tracks[1].paused).toBe(true);
  advance(80);
  expect(tracks.map(t => t.paused)).toEqual([true, false]);
  tracks[1].onplaying!();
  quiet();
  advance(85);
  releaseSound();
  expect(tracks[1].paused).toBe(true);
  playVoice("tarot");
  tracks[2].onplaying!();
  playVoice("tarot", "chirp");
  page.hidden = true;
  quiet();
  expect(tracks.every(t => t.paused)).toBe(true);
  advance(600);
  expect(tracks.every(t => t.paused)).toBe(true);
});
