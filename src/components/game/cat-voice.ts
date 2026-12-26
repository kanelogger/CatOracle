import type { Method } from "@/lib/game";

type Call = { audio: HTMLAudioElement; clip: Method | "chirp" };
type Voice = { method: Method; audio: HTMLAudioElement; clip: Call["clip"] | "purr" };
let current: Voice | undefined;
let audible = false;
let lastPet = -Infinity;
let fade: number | undefined;
const listeners = new Set<(voice?: Voice) => void>();

function sound(playing: boolean) {
  if (playing === audible) return;
  audible = playing;
  for (const notify of listeners) notify(playing ? current : undefined);
}

/** The mix follows playback, including purring, buffering and early stops. */
export function listenForVoice(change: (playing: boolean) => void) {
  const notify = (voice?: Voice) => change(!!voice);
  listeners.add(notify);
  if (audible) notify(current);
  return () => listeners.delete(notify);
}

/** A close-up can finish decoding after the sound has already started. */
export function listenForCall(method: Method, onCall: (call: Call) => void) {
  const notify = (voice?: Voice) => {
    if (voice?.method === method && voice.clip !== "purr") onCall({ audio: voice.audio, clip: voice.clip });
  };
  listeners.add(notify);
  if (audible) notify(current);
  return () => listeners.delete(notify);
}

function cancelFade() {
  if (fade !== undefined) window.clearTimeout(fade);
  fade = undefined;
}

export function stopVoice() {
  cancelFade();
  current?.audio.pause();
  current = undefined;
  lastPet = -Infinity;
  sound(false);
}

// Keep a single owner of the tail. Scene changes can stall the animation
// clock while the new table is mounted, so release on small timer steps.
function release(duration: number, done: () => void) {
  cancelFade();
  const previous = current?.audio;
  if (!audible || !previous || previous.paused || previous.ended) return done();
  const start = performance.now(), initial = previous.volume;
  const step = () => {
    const t = Math.min(1, (performance.now() - start) / duration);
    previous.volume = initial * (1 - t * t * (3 - 2 * t));
    if (t < 1) fade = window.setTimeout(step, 8);
    else {
      fade = undefined;
      done();
    }
  };
  fade = window.setTimeout(step, 8);
}

export function leaveVoice() {
  lastPet = -Infinity;
  release(80, stopVoice);
}

export function playVoice(method: Method, response?: "purr" | "chirp") {
  const now = performance.now();
  // The greeting isn't a stroke. The very first touch should always get
  // an answer, even on the way into the room.
  if (response && current?.method === method && now - lastPet < 900) return;
  lastPet = response ? now : -Infinity;
  const clip = response ?? method;
  const file = clip === "purr" && method !== "lot" ? method + "-purr" : clip;
  const audio = new Audio("/audio/pavilion/" + file + ".wav");
  audio.volume =
    response === "purr" ? { lot: 0.67, coins: 0.55, tarot: 0.62 }[method] : response === "chirp" ? 0.47 : 0.78;
  if (response) {
    audio.preservesPitch = false;
    audio.playbackRate = { lot: 1, coins: 0.89, tarot: 1.08 }[method];
  }
  audio.onplaying = () => {
    if (current?.audio === audio && !audio.paused && !audio.ended) sound(true);
  };
  const silent = () => {
    if (current?.audio === audio) sound(false);
  };
  audio.onpause = audio.onended = audio.onwaiting = audio.onerror = silent;
  const start = () => {
    current?.audio.pause();
    sound(false);
    current = { method, audio, clip };
    if (!document.hidden) void audio.play().catch(silent);
  };

  release(60, start);
}
