import { createSurface } from "./rig-render";
import type { Method } from "@/lib/game";
import { bounds, type Pose } from "./rig-motion";
import { eyelid, portraits } from "./eyelids";
import { reflectedLight, sources } from "./portrait-light";
import { pendantCrop } from "./pendant";
import type { PortraitLayers } from "./portrait-motion";

type Message =
  | { photo: ImageBitmap; method: Method; anchors: number[]; x: number; y: number }
  | { sheet: ImageBitmap; method: Method }
  | { pose: Pose };

let surface: ReturnType<typeof createSurface> | undefined;
let anchors: number[] = [];
let textured = false;

// Transfer only the finished RGBA buffers. The photo and lid sheet arrive
// independently; a late sheet upgrades both eyes without rebuilding the rig.
function prepare(data: Exclude<Message, { pose: Pose }>) {
  const { method } = data;
  const scratch = new OffscreenCanvas(1, 1);
  const layers: PortraitLayers = { material: "sheet" in data ? method : "local" };
  const transfer: ArrayBuffer[] = [];
  function plate({ width, data }: ImageData) {
    transfer.push(data.buffer);
    return { width, data };
  }
  if (!textured) {
    layers.lids = portraits[method][0].map((lid, index) =>
      plate("sheet" in data
        ? eyelid(scratch, data.sheet, lid, { method, index })
        : eyelid(scratch, data.photo, lid)),
    );
  }
  if ("photo" in data) {
    layers.reflection = plate(reflectedLight(scratch, data.photo, data.x, data.y, sources[method][0]));
  }
  if ("sheet" in data) {
    self.postMessage({ layers }, { transfer });
    textured = true;
    return;
  }
  const [x, y, w, h] = bounds[method];
  scratch.width = w;
  scratch.height = h;
  const ctx = scratch.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Cannot prepare the portrait");
  ctx.drawImage(data.photo, x, y, w, h, 0, 0, w, h);
  if (method === "coins") {
    const { left, top, width, height } = pendantCrop;
    layers.pendant = plate(ctx.getImageData(left - x, top - y, width, height));
  }
  self.postMessage({ layers }, { transfer });
  return ctx.getImageData(0, 0, w, h).data;
}

self.onmessage = ({ data }: MessageEvent<Message>) => {
  if (!("pose" in data)) {
    let source;
    try {
      source = prepare(data);
    } catch {
      self.postMessage({ failed: "photo" in data ? "photo" : "sheet" });
      return;
    } finally {
      ("photo" in data ? data.photo : data.sheet).close();
    }
    if (source && "photo" in data) {
      anchors = data.anchors;
      surface = createSurface(data.method, source);
      self.postMessage({ ready: true });
    }
    return;
  }
  if (!surface) return;
  const frame = surface(data.pose, anchors);
  self.postMessage(frame, { transfer: [frame.image] });
};
