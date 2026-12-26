// A small curved muscular surface, evaluated only for the fraction of a
// second when the tabby licks a whisker pad. Coordinates are calibrated to
// the closed mouth on lot-rest.webp. No resampling of the portrait.
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const muzzle = { x: 519, y: 383, width: 84, height: 76 };

const lip = { x: 506.5, y: 387.5, angle: 0.31 };
const c = Math.cos(lip.angle), s = Math.sin(lip.angle);

// Follow the midline from lip to tip in the cat's own frame. A segment
// turns up around the lower lip before the tip curls back against the nose.
// The sideways bend lags behind, sweeping the pad on the return stroke.
export function lickPose(t: number) {
  const reach = smooth(0, 0.42, t) * (1 - smooth(0.55, 1, t));
  const curl = smooth(0.03, 0.41, t) * (1 - smooth(0.61, 1, t));
  const sweep = smooth(0.36, 0.82, t);
  const arc = [{ across: 0, up: 0, out: 0, bend: 0 }];
  const step = (42.5 * reach) / 36;
  let fold = 0;
  for (let i = 0; i < 36; i++) {
    const v = (i + 0.5) / 36;
    const bend = -0.93 + (1 - (1 - v) ** 3) * (0.98 + 1.89 * curl);
    const turn = (0.13 + 0.75 * sweep) * Math.sin(v * Math.PI) + 0.26 * curl * Math.cos(v * Math.PI);
    const advance = step * Math.cos(turn);
    const point = {
      across: arc[i].across + step * Math.sin(turn),
      up: arc[i].up + advance * Math.sin(bend),
      out: arc[i].out + advance * Math.cos(bend),
      bend,
    };
    if (point.up < arc[fold].up) fold = i + 1;
    arc.push(point);
  }
  const tip = arc[36];
  return {
    x: lip.x - 1.5 * reach,
    y: lip.y + 3.6 * reach,
    length: Math.hypot(tip.across, tip.up),
    radius: (10.4 + 0.8 * curl) * Math.sqrt(reach),
    reach,
    yaw: lip.angle + Math.atan2(tip.across, tip.up),
    arc,
    fold,
    tip,
  };
}

function render(data: ImageData, t: number) {
  const { x, y, radius, reach, arc, fold, tip } = lickPose(t);
  const { width, height, data: pixels } = data;
  pixels.fill(0);
  if (reach < 0.01) return;
  const left = muzzle.x - muzzle.width / 2 - x,
    top = muzzle.y - muzzle.height / 2 - y;
  const bottom = arc[fold].up;
  const heightOnFace = tip.up - bottom;
  const lipWidth = radius * 1.36;
  const offset = c * (x - lip.x) + s * (y - lip.y);
  const opening = c * (y - lip.y) - s * (x - lip.x);
  // The arc is monotone in screen height after its lowest point. Only
  // this side is visible. Walk the visible sections along each scanline.
  for (let j = 0; j < height; j++) {
    const dy = top + (j + 0.5) / 2;
    let section = fold;
    for (let i = 0; i < width; i++) {
      const dx = left + (i + 0.5) / 2;
      const across = dx * c + dy * s;
      const up = dx * s - dy * c;
      const k = 4 * (j * width + i);
      // The lip seam is a shallow inverted V, fixed to the portrait.
      // Feather the contact shadow out into the fur at both corners.
      const side = (across + offset) / lipWidth;
      if (Math.abs(side) < 1.2) {
        const seam = opening - up - Math.abs(side) * 5;
        const shade = (1 - smooth(0.3, 1.2, Math.abs(side))) * (1 - smooth(0, 5, Math.abs(seam - reach * 2)));
        pixels[k] = 49;
        pixels[k + 1] = 14;
        pixels[k + 2] = 12;
        pixels[k + 3] = 183 * shade * Math.min(1, reach * 4);
      }
      if (up < bottom || up >= tip.up) continue;
      while (arc[section + 1].up < up) section++;
      const a = arc[section], b = arc[section + 1];
      const p = (up - a.up) / (b.up - a.up);
      const centre = a.across + p * (b.across - a.across);
      const v = (up - bottom) / heightOnFace;
      const u = (across - centre) / (radius * (0.66 + 0.37 * smooth(0, 0.47, v) - 0.08 * v));
      // Broad, flat muscle with a thin rolled edge and a short, soft tip.
      const cap = Math.max(0, (v - 0.72) / 0.28);
      const root = Math.max(0, 1 - v / 0.16);
      const edge = 1 - u * u - cap * cap - root * root;
      if (edge <= 0) continue;
      const bend = a.bend + p * (b.bend - a.bend);
      const contact = smooth(0.1, 0.9, (a.out - tip.out) / 6);
      const crease = u + 0.044 * Math.cos(v * 5);
      const groove = Math.exp(-84 * crease * crease);
      const nx = u ** 3 - 3.8 * groove * crease;
      const ny = -Math.cos(bend) + 0.28 * cap + 0.14 * u;
      const nz = Math.sin(bend) * (1 - 0.2 * cap);
      const lit = Math.max(0, -0.48 * nx + 0.36 * ny + 0.8 * nz);
      const damp = smooth(0, 0.32, v) * (1 - 0.19 * contact);
      const grain = 0.02 * Math.sin(21 * crease + v * 3) + 0.048 * Math.sin(75 * u + 21 * v) * Math.sin(111 * v);
      const tone = (0.56 + 0.44 * lit - 0.11 * groove - 0.16 * u ** 4 + grain) * (0.59 + 0.41 * damp);
      const shine = 66 * damp * Math.exp(-60 * ((nx + 0.18) ** 2 + (ny - 0.27) ** 2));
      pixels[k] = 214 * tone + shine;
      pixels[k + 1] = 90 * tone * tone + shine;
      pixels[k + 2] = 89 * tone * tone + shine;
      pixels[k + 3] = 255 * Math.min(1, edge * 4, (up - bottom) * 0.53, reach * 4);
    }
  }
}

export function lick(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const pixels = ctx.createImageData(canvas.width, canvas.height);
  const start = performance.now() + 155;
  let frame = 0;
  function draw(now: number) {
    if (!ctx) return;
    const t = (now - start) / 480;
    if (t >= 1) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    if (t >= 0) {
      render(pixels, t);
      ctx.putImageData(pixels, 0, 0);
    }
    frame = requestAnimationFrame(draw);
  }
  const delay = window.setTimeout(() => {
    frame = requestAnimationFrame(draw);
  }, 145);
  return () => {
    clearTimeout(delay);
    cancelAnimationFrame(frame);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
}
