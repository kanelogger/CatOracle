import { eyelid, portraits } from "./eyelids";
import { lightCenter } from "./gaze";
import { reflectedLight, sources } from "./portrait-light";

// One photograph, one readback per crop. Only the six small animation
// strips and three light masks leave this short-lived worker.
self.onmessage = async ({ data }: MessageEvent<string | ImageBitmap>) => {
  let photo: ImageBitmap;
  if (typeof data === "string") {
    try {
      const response = await fetch(data, { mode: "same-origin", cache: "only-if-cached" });
      if (!response.ok) throw new Error("Hall not cached");
      photo = await createImageBitmap(await response.blob());
    } catch {
      self.postMessage("snapshot");
      return;
    }
  } else photo = data;
  try {
    const scratch = new OffscreenCanvas(1, 1);
    const transfer: ArrayBuffer[] = [];
    function plate({ data, width }: ImageData) {
      transfer.push(data.buffer);
      return { data, width };
    }
    const layers = portraits.hall.map((pair, seat) => {
      const { x, y } = lightCenter(pair);
      return {
        material: "local",
        lids: pair.map(lid => plate(eyelid(scratch, photo, lid))),
        reflection: plate(reflectedLight(scratch, photo, x, y, sources.hall[seat])),
      };
    });
    self.postMessage(layers, { transfer });
  } catch {
    self.postMessage(null);
  } finally {
    photo.close();
  }
};
