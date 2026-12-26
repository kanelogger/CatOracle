// 印蜕正读，256 × 208。先列骨架，再由 Canvas 统一加粗。双字先右后左。
// 「上」弓曲竖、右短横、底长横。参照《说文解字》大徐本丄部「篆文」。
// https://dict.variants.moe.edu.tw/book_piece/001/1741806.png
const strokes = {
  上上: [
    "M180 39 C180 55 196 55 196 69 C196 84 180 83 180 100 L180 169",
    "M180 117 Q196 116 213 116",
    "M144 169 Q181 168 219 168",
    "M73 39 C73 54 89 54 89 69 C89 83 73 82 73 100 L73 169",
    "M73 117 Q89 116 106 116",
    "M37 169 Q74 168 112 168",
  ],
  上: [
    "M123 35 C123 51 148 53 148 69 C148 86 123 86 123 103 L123 170",
    "M123 119 Q153 118 184 118",
    "M51 170 Q127 168 205 169",
  ],
  // 「中」中竖贯穿，两侧出头，下缘圆转。
  // https://dict.variants.moe.edu.tw/book_piece/001/1741879.png
  中: [
    "M128 30 Q127 104 128 178",
    "M61 54 L61 108 Q61 132 87 132 L169 132 Q195 132 195 108 L195 54",
    "M61 78 Q128 76 195 78",
  ],
  // 「下」顶横、下行弓曲竖、右短横。末端向右微收。
  // https://dict.variants.moe.edu.tw/book_piece/001/1741799.png
  下: [
    "M51 40 Q127 38 205 39",
    "M123 39 L123 57 C123 69 137 66 137 79 C137 92 123 88 123 103 L123 138 Q123 155 135 172",
    "M123 115 Q154 113 184 121",
  ],
  下下: [
    "M144 40 Q181 38 219 39",
    "M180 39 L180 57 C180 68 191 67 191 79 C191 91 180 89 180 103 L180 138 Q180 154 189 169",
    "M180 115 Q198 114 215 119",
    "M37 40 Q74 38 112 39",
    "M73 39 L73 57 C73 69 84 67 84 79 C84 91 73 89 73 103 L73 138 Q73 154 82 169",
    "M73 115 Q91 114 108 119",
  ],
};

// A pressure gradient, small dry patches and narrow chips along the rim.
// Use a fixed sequence so reopening a slip never changes the imprint.
function ink(ctx, width, height) {
  let seed = 4817;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  ctx.globalCompositeOperation = "destination-out";
  for (let side = 0; side < 4; side++) {
    ctx.save();
    ctx.translate(128, 104);
    ctx.rotate(side * Math.PI / 2);
    const half = side % 2 ? 104 : 128;
    for (let i = 0; i < 11; i++) {
      const x = (random() * 2 - 1) * (half - 10);
      const y = -(232 - half) + 3;
      const depth = 1.2 + random() ** 3 * 6;
      ctx.beginPath();
      ctx.moveTo(x - 1 - random() * 6, y);
      ctx.lineTo(x - .7, y + depth * .74);
      ctx.lineTo(x + 1.4, y + depth);
      ctx.lineTo(x + 2.5, y + depth * .53);
      ctx.lineTo(x + 3 + random() * 2, y);
      ctx.fill();
    }
    ctx.restore();
  }
  const pixels = ctx.getImageData(0, 0, width, height);
  const data = pixels.data;
  const cut = new Uint8Array(width * height);
  for (let i = 0; i < cut.length; i++) cut[i] = data[4 * i + 3];
  const scale = width / 256;
  const density = Float32Array.from({ length: 33 * 27 }, random);
  // Tiny irregularities along the cut interrupt the perfect vector edges.
  // Sample the untouched mask so grain never propagates between pixels.
  for (let y = 0; y < height; y++) {
    const v = y / (8 * scale), dy = v % 1;
    const ridge = .27 * Math.sin(y / scale * 1.37);
    for (let x = 0; x < width; x++) {
      const k = (y * width + x) * 4;
      const rx = Math.round((ridge + (random() - .5) * .78) * scale);
      const ry = Math.round((.26 * Math.sin(x / scale * .94) + (random() - .5) * .78) * scale);
      data[k + 3] = cut[(y + ry) * width + x + rx] ?? 0;
      if (!data[k + 3]) continue;
      const u = x / (8 * scale), dx = u % 1;
      const p = Math.floor(v) * 33 + Math.floor(u);
      const wet = (1 - dy) * (density[p] * (1 - dx) + density[p + 1] * dx)
        + dy * (density[p + 33] * (1 - dx) + density[p + 34] * dx);
      const grain = random();
      const dust = (1 - wet) * 17 + grain * 14;
      data[k] = 173 + dust;
      data[k + 1] = 27 + dust * .6;
      data[k + 2] = 14 + dust * .36;
      data[k + 3] *= grain < .007 + .27 * (1 - wet) ** 6 ? .09 : .77 + .18 * wet + .08 * grain;
    }
  }
  ctx.putImageData(pixels, 0, 0);
}

/**
 * @param {HTMLCanvasElement} canvas Transparent stamp to place on the paper.
 * @param {import("../../lib/ritual/lots").LotLevel} grade
 * @param {number} [scale] Integer proofing scale.
 */
export function drawLotSeal(canvas, grade, scale = 1) {
  canvas.width = 256 * scale;
  canvas.height = 208 * scale;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return false;
  ctx.save();
  ctx.scale(scale, scale);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const border = new Path2D("M14 9 L86 8 Q172 10 242 8 Q248 9 247 18 L248 121 L246 194 Q246 200 238 199 L137 200 L15 199 Q8 198 9 188 L8 71 L9 16 Q9 10 14 9Z");
  ctx.lineWidth = 9;
  ctx.stroke(border);
  ctx.lineWidth = grade.length === 1 ? 16 : 14;
  for (const stroke of strokes[grade]) ctx.stroke(new Path2D(stroke));
  ink(ctx, canvas.width, canvas.height);
  ctx.restore();
  return true;
}
