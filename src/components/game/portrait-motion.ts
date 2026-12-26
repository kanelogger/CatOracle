import type { Method } from "@/lib/game";
import { bounds, neutral, posture, strokeReach, type Gesture, type Pose } from "./rig-motion";

type Plate = Pick<ImageData, "width" | "data">;
export type PortraitLayers = {
  reflection?: Plate;
  pendant?: Plate;
  lids?: Plate[];
  material: Method | "local";
};
type Frame =
  | { image: ImageBitmap; attachments: number[]; renderer: string }
  | { ready: true }
  | { layers: PortraitLayers }
  | { failed: "photo" | "sheet" };
type Preparation = {
  x: number;
  y: number;
  sheet?: HTMLImageElement;
  onLayers: (layers: PortraitLayers) => void;
  fallback: (failed: "photo" | "sheet") => void;
};

// All attachment positions are in the 1672 x 941 camera. Expressing the
// translations as percentages keeps them aligned through a cover crop/resize.
function attach(el: HTMLElement) {
  const width = parseFloat(el.style.width) * 16.72;
  const height = parseFloat(el.style.height) * 9.41;
  const x = parseFloat(el.style.left) * 16.72 + width / 2;
  const y = parseFloat(el.style.top) * 9.41 + height / 2;
  return { el, x, y, width, height };
}

// A decoded HTMLImageElement can still require a synchronous readback
// before transfer. Decode the compressed bytes asynchronously when the
// browser has them. A cache miss must never start another network request.
async function portraitBitmap(image: HTMLImageElement, signal: AbortSignal) {
  try {
    const response = await fetch(image.currentSrc || image.src, {
      mode: "same-origin",
      cache: "only-if-cached",
      signal,
    });
    if (response.ok) {
      const file = await response.blob();
      if (!signal.aborted) return await createImageBitmap(file);
    }
  } catch {
    // Some browsers reject only-if-cached or cannot decode WebP blobs.
  }
  return signal.aborted ? undefined : createImageBitmap(image);
}

export function portraitMotion(holder: HTMLElement, image: HTMLImageElement, method: Method, prep: Preparation) {
  const panel = holder.querySelector<HTMLCanvasElement>("[data-body]");
  if (!panel || !window.Worker || !window.OffscreenCanvas || !window.createImageBitmap) return;
  const target = panel.getContext("2d");
  if (!target) return;
  const [, , w, h] = bounds[method];
  panel.width = w;
  panel.height = h;
  const pieces = Array.from(
    holder.querySelectorAll<HTMLElement>(
      "[data-muzzle],[data-gaze],[data-lid],[data-catch],[data-pendant],[data-reflection-plane]",
    ),
    attach,
  );
  const anchors = pieces.flatMap(({ x, y }) => [x, y]);
  const loading = new AbortController();
  let worker: Worker;
  try {
    worker = new Worker(new URL("./rig-worker.ts", import.meta.url));
  } catch {
    return;
  }
  let stopped = false,
    ready = false,
    waiting = false;
  let next = 0,
    timer = 0,
    lastTick = -Infinity;
  let action: Gesture = "greet",
    started = performance.now(),
    direction = method === "tarot" ? -1 : 1;
  let startPose = neutral,
    displayed = neutral;
  let pending: Pose = neutral;
  let pendingAction: Gesture = "greet";
  let aperture = 0;
  let reach = 1, nextReach = 1;
  function reset() {
    target!.clearRect(0, 0, w, h);
    for (const { el } of pieces) el.style.removeProperty("transform");
    displayed = neutral;
  }
  function update(time: number) {
    next = 0;
    if (stopped || !ready || waiting || document.hidden) return;
    const t = Math.max(0, (time - started) / 1000);
    if (t >= 3.65 && !aperture) {
      reset();
      panel!.dataset.body = "idle";
      timer = window.setTimeout(() => react("rest", 1), 270 + 310 * Math.random());
      return;
    }
    // One outstanding frame at most. When just breathing, the longest
    // feature travels less than 4 image pixels in over a second.
    const interval = !aperture && !displayed.aperture && (action === "rest" || t > 1.8) ? 80 : 15.5;
    if (time - lastTick < interval) {
      next = requestAnimationFrame(update);
      return;
    }
    lastTick = time;
    waiting = true;
    pendingAction = action;
    pending = posture(method, action, t, direction, startPose, reach);
    pending.aperture = aperture;
    worker.postMessage({ pose: pending });
  }
  function schedule() {
    if (!stopped && ready && !next && !waiting) next = requestAnimationFrame(update);
  }
  function react(gesture: Gesture, side: number) {
    const now = performance.now();
    if (stopped || document.hidden) return;
    if (action === "pet" && now - started < (gesture === "pet" && side !== direction ? 150 : 750)) return;
    if (gesture === "read" && action === "read" && now - started < 2400) return;
    clearTimeout(timer);
    // The worker will present its outstanding frame before this gesture.
    startPose = waiting ? pending : displayed;
    reach = gesture === "pet" ? nextReach : 1;
    direction = side;
    started = now;
    action = gesture;
    schedule();
  }
  // Read the position before the existing pet action changes the prompt
  // layout. The regular click handler remains the only gesture trigger.
  function aim(event: MouseEvent) {
    nextReach = 1;
    if (!event.detail || !(event.target instanceof Element)) return;
    const face = event.target.closest("[data-pet]");
    if (!face || face.closest("[data-light]")?.getAttribute("data-light") !== method) return;
    const rect = face.getBoundingClientRect();
    if (rect.width && rect.height) {
      nextReach = strokeReach((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
    }
  }
  function read(e: Event) {
    if (e.target instanceof HTMLTextAreaElement && e.target.id === "question") react("read", 1);
  }
  function stop() {
    if (stopped) return;
    stopped = true;
    loading.abort();
    worker.terminate();
    cancelAnimationFrame(next);
    clearTimeout(timer);
    document.removeEventListener("click", aim, true);
    document.removeEventListener("focusin", read);
    document.removeEventListener("input", read);
    reset();
  }
  function fail(part: "photo" | "sheet") {
    if (stopped) return;
    if (part === "photo") {
      panel!.dataset.body = "fallback";
      stop();
    }
    prep.fallback(part);
  }
  worker.onerror = (e) => {
    e.preventDefault();
    fail("photo");
  };
  worker.onmessageerror = () => fail("photo");
  worker.onmessage = ({ data }: MessageEvent<Frame>) => {
    if (stopped) {
      if ("image" in data) data.image.close();
      return;
    }
    if ("failed" in data) return fail(data.failed);
    if ("layers" in data) {
      try {
        prep.onLayers(data.layers);
      } catch {
        fail(data.layers.reflection ? "photo" : "sheet");
      }
      return;
    }
    if ("ready" in data) {
      ready = true;
      const now = performance.now();
      // A stroke can arrive while the photo and rig are being prepared.
      // Keep its side and pressure, and send the first moving pose now.
      started = action === "pet" ? Math.max(started, now - 50) : now;
      if (action === "pet" && now - started >= 15.5) update(now);
      else schedule();
      return;
    }
    try {
      target.clearRect(0, 0, w, h);
      target.drawImage(data.image, 0, 0);
      if (panel.dataset.renderer !== data.renderer) panel.dataset.renderer = data.renderer;
      // Settle into the unlit, neutral plate as velocity approaches zero.
      const rotation =
        Math.abs(pending.yaw) + Math.abs(pending.pitch) + Math.abs(pending.roll) + Math.abs(pending.crescent);
      const flex = pending.leftWrist + pending.rightWrist;
      panel.style.opacity = String(Math.min(1, rotation * 80 + flex * 5 + pending.inhale * 3 + (pending.aperture ?? 0) * 6));
      const m = data.attachments;
      for (let i = 0; i < pieces.length; i++) {
        const { el, width, height } = pieces[i],
          k = i * 6;
        const dx = (m[k] * 100) / width,
          dy = (m[k + 1] * 100) / height;
        el.style.transform = `translate(${dx}%,${dy}%) matrix(${m[k + 2]},${m[k + 3]},${m[k + 4]},${m[k + 5]},0,0)`;
      }
      displayed = pending;
      waiting = false;
      if (panel.dataset.body !== pendingAction) panel.dataset.body = pendingAction;
      schedule();
    } finally {
      data.image.close();
    }
  };
  document.addEventListener("click", aim, true);
  document.addEventListener("focusin", read);
  document.addEventListener("input", read);
  // Only transfer decoded image handles. The worker owns them on success;
  // a late decode or an unsuccessful transfer still belongs to this page.
  let sentSheet = false;
  async function send(source: HTMLImageElement, part: "photo" | "sheet") {
    if (stopped || (part === "sheet" && sentSheet)) return;
    if (part === "sheet") sentSheet = true;
    let bitmap: ImageBitmap | undefined;
    try {
      bitmap = part === "photo" ? await portraitBitmap(source, loading.signal) : await createImageBitmap(source);
      if (stopped || !bitmap) return;
      const request = part === "photo"
        ? { photo: bitmap, method, anchors, x: prep.x, y: prep.y }
        : { sheet: bitmap, method };
      worker.postMessage(request, [bitmap]);
      bitmap = undefined;
    } catch {
      fail(part);
    } finally {
      bitmap?.close();
    }
  }
  if (prep.sheet) void send(prep.sheet, "sheet");
  void send(image, "photo");
  function speak(open: number) {
    if (aperture === open) return;
    aperture = open;
    clearTimeout(timer);
    schedule();
  }
  return { stop, speak, pet: (side: number) => react("pet", side), texture: (sheet: HTMLImageElement) => send(sheet, "sheet") };
}
