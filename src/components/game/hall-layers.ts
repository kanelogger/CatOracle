import { portraitSrc } from "./hosts";
import type { PortraitLayers } from "./portrait-motion";

// The hall background already owns the image. Reuse that resource once
// for all three seats, without another download or per-cat readback.
function prepareHall() {
  const image = new Image();
  const ready = new Promise<boolean>(resolve => {
    image.onerror = () => resolve(false);
    image.onload = async () => {
      try {
        await image.decode();
      } catch {
        // Some browsers support onload but not decode.
      }
      resolve(image.naturalWidth === 1672 && image.naturalHeight === 941);
    };
    image.src = portraitSrc("hall");
  });
  let stopped = false;
  let cancel: (() => void) | undefined;
  const layers = ready.then(valid => {
    if (stopped || !valid || !window.Worker || !window.OffscreenCanvas || !window.createImageBitmap) return;
    return new Promise<PortraitLayers[] | undefined>(resolve => {
      let worker: Worker | undefined;
      const finish = (result?: PortraitLayers[]) => {
        clearTimeout(timeout);
        worker?.terminate();
        cancel = undefined;
        resolve(result);
      };
      // Only a cache miss needs a snapshot of the visible photo. Taking
      // it unconditionally would block the opening doors on the main thread.
      async function snapshot() {
        let bitmap: ImageBitmap | undefined;
        try {
          bitmap = await createImageBitmap(image);
          if (!worker || !cancel) return;
          worker.postMessage(bitmap, [bitmap]);
          bitmap = undefined;
        } catch {
          finish();
        } finally {
          bitmap?.close();
        }
      }
      // Keep enough time for the local fallback before the first blink.
      const timeout = window.setTimeout(finish, 950);
      cancel = () => finish();
      try {
        worker = new Worker(new URL("./hall-worker.ts", import.meta.url));
        worker.onmessage = ({ data }) => {
          if (data === "snapshot") void snapshot();
          else finish(data ?? undefined);
        };
        worker.onmessageerror = cancel;
        worker.onerror = e => {
          e.preventDefault();
          finish();
        };
        worker.postMessage(image.currentSrc || image.src);
      } catch {
        finish();
      }
    });
  }).catch(() => undefined);
  return { image, ready, layers, stop() { stopped = true; cancel?.(); } };
}

let task: ReturnType<typeof prepareHall> | undefined;
let users = 0;
const cache: PortraitLayers[] = [];

// Share the hall's photo and its prepared layers between visits. The last
// departing seat cancels any unfinished bake on hide and reduced motion.
export function hallLayers(seat: number) {
  const shared = task ??= prepareHall();
  users++;
  return {
    image: shared.image,
    ready: shared.ready,
    async get() {
      const saved = cache[seat];
      return saved?.lids && saved.reflection ? saved : (await shared.layers)?.[seat];
    },
    remember(layers: PortraitLayers) {
      cache[seat] = { ...cache[seat], ...layers };
    },
    release() {
      if (--users === 0 && ![0, 1, 2].every(i => cache[i]?.lids && cache[i]?.reflection)) {
        shared.stop();
        task = undefined;
      }
    },
  };
}
