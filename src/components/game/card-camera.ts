// A projective map from a 2:3 card to four measured corners in the
// photograph. Projecting inside a fixed viewBox keeps the vanishing points
// attached to the counter while the parent camera moves or the cover crop changes.
type Corners = readonly [number, number, number, number, number, number, number, number];
export function projection([x0, y0, x1, y1, x2, y2, x3, y3]: Corners, width: number) {
  const height = width * 1.5;
  const ax = x1 - x2,
    ay = y1 - y2,
    bx = x3 - x2,
    by = y3 - y2;
  const dx = x0 - x1 + x2 - x3,
    dy = y0 - y1 + y2 - y3;
  const det = ax * by - ay * bx;
  const p = (dx * by - dy * bx) / det,
    q = (dy * ax - dx * ay) / det;
  const matrix = [
    (x1 * (1 + p) - x0) / width,
    (y1 * (1 + p) - y0) / width,
    0,
    p / width,
    (x3 * (1 + q) - x0) / height,
    (y3 * (1 + q) - y0) / height,
    0,
    q / height,
    0,
    0,
    1,
    0,
    x0,
    y0,
    0,
    1,
  ];
  return matrix;
}

// Leave the original gilt edges and the soft contact shadows visible. In the
// close-up the middle card overlaps both of its neighbours, so paint it last.
export const tables = {
  hall: {
    bounds: [1150, 690, 395, 115],
    faces: [
      [43, 24, 125, 22, 134, 87, 24, 87],
      [139, 18, 220, 17, 254, 85, 155, 86],
      [239, 23, 308, 24, 370, 86, 279, 87],
    ],
  },
  tarot: {
    bounds: [312, 747, 565, 188],
    faces: [
      [56, 55, 162, 50, 251, 137, 109, 146],
      [246, 57, 369, 50, 510, 112, 399, 129],
      [170, 39, 269, 37, 380, 115, 248, 124],
    ],
  },
} as const;

export type CounterView = { x: number; y: number; width: number; height: number };

export const gatherMs = 470;

// A narrow hit strip starts at the full card's left edge. Rotate around
// the painted centre so the hit strip and the ink never slide apart.
export function tablePose(x: number, y: number, tilt: number, width: number, scale = 1) {
  return `translate(${x}px,${y}px) rotate(${tilt}deg) scale(${scale}) translate(${-width / 2}px,-50%)`;
}

export function pilePose(depth: number, width: number, closeWidth: number) {
  return tablePose(depth * 0.42, depth * -0.9, depth * 0.22, width, width ? closeWidth * 0.72 / width : 1);
}

// Project the original card through its measured viewBox into the new
// camera. Both coordinate systems use the centre of the play area as zero.
export function counterCorners(corners: Corners, plate: CounterView, area: CounterView): Corners {
  const [, , w, h] = tables.tarot.bounds;
  const x = (n: number) => plate.x - area.x + (n / w - 0.5) * plate.width;
  const y = (n: number) => plate.y - area.y + (n / h - 0.5) * plate.height;
  return [x(corners[0]), y(corners[1]), x(corners[2]), y(corners[3]),
    x(corners[4]), y(corners[5]), x(corners[6]), y(corners[7])];
}

// Put the origin at the optical centre of the card before tilting it.
// Interpolating an off-centre projective matrix directly with a rotation
// can send a corner through the camera. The two principal axes give us
// the rotation about the screen, foreshortening and in-plane rotation.
export function liftPose(quad: Corners, width: number) {
  const m = projection(quad, width);
  const u = width / 2, v = width * .75;
  const w = 1 + m[3] * u + m[7] * v;
  const x = (m[0] * u + m[4] * v + m[12]) / w;
  const y = (m[1] * u + m[5] * v + m[13]) / w;
  const a = (m[0] - x * m[3]) / w, b = (m[4] - x * m[7]) / w;
  const c = (m[1] - y * m[3]) / w, d = (m[5] - y * m[7]) / w;
  const bank = Math.atan2(2 * (a * c + b * d), a * a + b * b - c * c - d * d) / 2;
  const along = a * Math.cos(bank) + c * Math.sin(bank);
  const across = b * Math.cos(bank) + d * Math.sin(bank);
  const scale = Math.hypot(along, across);
  const tilt = Math.acos(Math.min(1, Math.max(0, (a * d - b * c) / (scale * scale))));
  return { x, y, bank, scale, tilt, yaw: Math.atan2(-across, along), p: m[3] / w, q: m[7] / w };
}

function poseTransform({ x, y, bank, scale, tilt, yaw, p, q }: ReturnType<typeof liftPose>, width: number) {
  return `translate(${x}px,${y}px) rotateZ(${bank}rad) scale(${scale}) rotateX(${tilt}rad) rotateZ(${yaw}rad) ` +
    `matrix3d(1,0,0,${p},0,1,0,${q},0,0,1,0,0,0,0,1) translate(${-width / 2}px,-50%)`;
}

// Only the three backs from the portrait move before the deal. The
// middle one rises last, above the two that slide beneath it.
export function gatherOnTable(
  cards: readonly HTMLElement[], plate: CounterView, area: CounterView, width: number, closeWidth: number,
) {
  const faces = tables.tarot.faces;
  return faces.map((corners, i) => {
    const quad = counterCorners(corners, plate, area);
    const pose = liftPose(quad, width);
    const initial = poseTransform(pose, width);
    const z = i === 2 ? 67 : 24 + i * 8;
    const scale = closeWidth * .72 / width;
    const flight = poseTransform({
      x: pose.x * .48, y: pose.y * .48 - Math.min(z, area.height * .1),
      bank: pose.bank * .5, tilt: pose.tilt * .45, yaw: pose.yaw * .5,
      scale: (pose.scale + scale) * .5 / (1 - z / 1180),
      p: pose.p * .4, q: pose.q * .4,
    }, width);
    const index = cards.length - faces.length + i;
    const depth = index - (cards.length - 1) / 2;
    const final = poseTransform({
      x: depth * .42, y: depth * -.9, bank: 0, scale, tilt: 0,
      yaw: depth * .22 * Math.PI / 180, p: 0, q: 0,
    }, width);
    return cards[index].animate([
      { transform: initial },
      { transform: initial, offset: 0.22 + i * 0.045, easing: "cubic-bezier(.44,0,.68,.38)" },
      { transform: flight, offset: 0.58 + i * 0.044, easing: "cubic-bezier(.19,.60,.32,1)" },
      { transform: final, offset: 0.91 + i * 0.045 },
      { transform: final },
    ], { duration: gatherMs });
  });
}
