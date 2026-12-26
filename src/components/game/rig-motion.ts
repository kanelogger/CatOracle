import type { Method } from "@/lib/game";
import { pendulum, pins } from "./pendant";

type Pair = readonly [number, number];
type Ellipsoid = readonly [number, number, number, number];
type Foreleg = {
  palm: Ellipsoid;
  shoulder: Ellipsoid;
};
export type Paw = Foreleg & {
  // The lower contour is a shallow arc. Stop before the first foreground
  // object, even if that cuts off the far edge of the penumbra.
  contact: { x: number; y: number; radius: number; rise: number; stop: number };
};
export type Ear = {
  base: Pair;
  tip: Pair;
  side: -1 | 1;
  width: number;
  outline: string;
};
export type Rig = {
  silhouette: string;
  whiskers?: string;
  head: Ellipsoid;
  neck: Pair;
  ears: readonly Ear[];
  chest: Ellipsoid;
  paws: readonly Paw[];
  grip?: Foreleg & { wrist: Pair; fingers: Pair; farEdge: number };
  hat?: string;
};
export const mouths = {
  lot: { x: 506.5, y: 387.5, angle: 0.31, width: 24 },
  coins: { x: 464, y: 373, angle: 0.02, width: 19 },
  tarot: { x: 501, y: 398, angle: -0.01, width: 21 },
};

export type Gesture = "greet" | "pet" | "read" | "rest";
export type Pose = {
  yaw: number;
  pitch: number;
  roll: number;
  inhale: number;
  left: number;
  right: number;
  crescent: number;
  lean: number;
  press: number;
  leftWrist: number;
  rightWrist: number;
  aperture?: number;
};
export const neutral: Pose = {
  yaw: 0, pitch: 0, roll: 0, inhale: 0, left: 0, right: 0, crescent: 0,
  lean: 0, press: 0, leftWrist: 0, rightWrist: 0,
};
export const bounds = {
  lot: [186, 48, 632, 776],
  coins: [184, 30, 584, 744],
  tarot: [92, 0, 752, 800],
} as const;

function smooth(t: number) {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
}
function pulse(t: number, peak: number, end: number) {
  return t < peak ? smooth(t / peak) : 1 - smooth((t - peak) / (end - peak));
}

// Coordinates within the face button, independent of the camera crop.
// A high touch near the ear prompts a bigger reach than a chin scratch.
export function strokeReach(u: number, v: number) {
  return 0.66 + 0.23 * smooth(1 - v) + 0.11 * smooth(Math.abs(u * 2 - 1));
}

// Unload the near wrist before pressing. The tabby kneads twice, the
// black cat listens before leaning in, the white cat reaches slowly.
function wristLift(method: Method, t: number) {
  if (method === "lot") return pulse(t, 0.165, 0.4) + 0.62 * pulse(t - 0.73, 0.15, 0.39);
  if (method === "coins") return pulse(t - 0.08, 0.225, 0.535);
  return pulse(t, 0.29, 0.64);
}

// Both the paw volume and its ambient occlusion respond to this load. The
// tabby has just one supporting foreleg. The others shift between the two.
export function pawLoad(rig: Rig, p: Pose, side: number) {
  const share = rig.paws.length === 1 ? 0.84 : 0.62;
  const shift = rig.paws.length === 1 ? 0 : side * 14 * p.lean * smooth(p.press / 0.26);
  const lifted = side < 0 ? p.leftWrist : p.rightWrist;
  return Math.max(0, Math.min(1, share * p.press + shift)) * (1 - 0.82 * lifted);
}

// As the wrist rolls, the contact widens towards the loaded edge. Keep
// the entire shadow inside the original clearance from the foreground.
export function contactInsets(load: number, lean: number) {
  const inset = (1 - load) * 5;
  const shift = Math.max(-inset, Math.min(inset, lean * 90));
  return { left: inset + shift, right: inset - shift };
}

// Additional occlusion as the toes spread. The photograph already includes
// the contact shadow at rest. Concentrate the change at the outer toes.
export function contactShade({ contact }: Paw, x: number, y: number) {
  const u = (x - contact.x) / contact.radius;
  const gap = y - (contact.y - contact.rise * u * u);
  const v = gap / (gap < 0 ? 12 : 9);
  const envelope = smooth((1 - u * u) * 1.65) * smooth(1 - v * v);
  return (0.26 + 0.35 * u * u) * envelope * smooth((contact.stop - y) / 3);
}

// The tabby nudges twice. Xuanji listens with one ear before bowing.
// Yuejian tips her chin up as her hat settles.
export const strokes = {
  lot: { blink: 820, delay: 0, close: 0.31, open: 0.62, tilt: 0.046 },
  coins: { blink: 755, delay: 180, close: 0.42, open: 0.53, tilt: 0.023 },
  tarot: { blink: 1170, delay: 42, close: 0.34, open: 0.68, tilt: 0.049 },
};
function nuzzle(method: Method, t: number) {
  if (method === "lot") return pulse(t, 0.36, 1.02) + 0.48 * pulse(t - 0.65, 0.39, 0.97);
  if (method === "coins") return pulse(t - 0.15, 0.56, 1.78);
  return pulse(t, 0.53, 1.49);
}

// All times in seconds. Each movement settles into the measured pose.
// The ear nearer the touch turns first; the opposite one follows later.
export function posture(method: Method, action: Gesture, t: number, side: number, start: Pose = neutral, reach = 1): Pose {
  const still = action === "rest";
  const pet = action === "pet";
  const read = action === "read";
  const gentle = method === "tarot" ? 0.72 : method === "coins" ? 0.92 : 1;
  const tilt = pet ? nuzzle(method, t) : read ? pulse(t, 0.42, 2.25) : pulse(t, 0.38, 1.45);
  const lift = pet && method === "tarot" ? 2.8 * pulse(t - 0.52, 0.76, 1.86) : pulse(t - 0.68, 0.42, 1.4);
  const flick = (ear: number) => {
    const u = t - (ear === side ? 0.04 : 0.32);
    return (
      ear *
      (pet ? 0.122 : 0.07) *
      (ear === side ? 1 : 0.58) *
      (pulse(u, 0.14, 0.42) - 0.29 * pulse(u - 0.28, 0.22, 0.64))
    );
  };
  const returning = 1 - smooth(t / 0.32);
  const wrist = pet ? reach * wristLift(method, t) : 0;
  const follow = (prior: number, lift: number) => prior * returning * (1 - lift) + lift;
  return {
    yaw: start.yaw * returning + gentle * (still ? 0 : side * tilt * (pet ? 0.034 : read ? 0.043 : 0.018)),
    pitch:
      start.pitch * returning +
      (still ? 0 : gentle * ((pet ? 0.077 : read ? 0.048 : -0.029) * tilt - (pet ? 0.026 : -0.012) * lift)),
    roll: start.roll * returning + (still ? 0 : gentle * side * (pet ? strokes[method].tilt : read ? 0.008 : 0.015) * tilt),
    inhale: start.inhale * returning + gentle * pulse(t, pet ? 1.23 : 1.53, 3.65) * (1 - returning),
    // The shoulders follow the cheek, then carry a little weight back.
    lean: start.lean * returning + (pet
      ? side * gentle * (0.028 * nuzzle(method, t - 0.115) - 0.006 * pulse(t - 1.26, 0.49, 1.14))
      : 0),
    // The load reaches the wrists just after the shoulders start to turn.
    press: start.press * returning + (pet ? gentle * nuzzle(method, t - 0.17) : 0),
    leftWrist: follow(start.leftWrist, side < 0 ? wrist : 0),
    rightWrist: follow(start.rightWrist, side > 0 ? wrist : 0),
    left: start.left * returning + (still ? 0 : flick(-1)),
    right: start.right * returning + (still ? 0 : flick(1)),
    crescent:
      start.crescent * returning +
      (method === "tarot" && !still ? side * pendulum("tarot", t) * (pet ? 1 : 0.29) : 0),
  };
}

export type Vertex = {
  x: number;
  y: number;
  z: number;
  head: number;
  chest: number;
  ear?: Ear;
  crescent?: boolean;
  flex: number;
  jaw?: { weight: number; across: number; down: number; length: number; reach: number };
  cheek?: { weight: number; side: number; lateral: number; depth: number };
  shoulder?: { weight: number; side: number; height: number; depth: number };
  paw?: { weight: number; side: number; lateral: number; height: number; depth: number; toe: number; held: boolean };
  nx: number;
  ny: number;
  nz: number;
};

// Fit a rounded skull, a forward muzzle, a separate ear shell and an upper
// rib cage. Texture coordinates are calibrated at the neutral camera pose.
export function bind(rig: Rig, x: number, y: number, ear?: Ear, hat = false): Vertex {
  const [cx, cy, rx, ry] = rig.head;
  const [tx, ty, tr, th] = rig.chest;
  const ax = (x - cx) / rx,
    ay = (y - cy) / ry;
  const bx = (x - tx) / tr,
    by = (y - ty) / th;
  const neck = rig.neck[1];
  const head = hat || ear ? 1 : 1 - smooth((y - neck + ry * 0.24) / (ry * 0.72));
  const chest = (1 - head) * (1 - smooth((y - ty + th * 0.14) / (th * 0.83)));
  const u = head * ax + (1 - head) * bx,
    v = head * ay + (1 - head) * by;
  const depth = Math.sqrt(Math.max(0.055, 1 - 0.78 * (u * u + v * v)));
  const snout = rx * 0.18 * Math.exp(-5 * ax * ax - 9 * (ay - 0.39) ** 2);
  let z = depth * (head * 0.83 * rx + (1 - head) * tr * 0.54) + head * snout;
  let flex = 0;
  if (hat) z = rx * (0.4 - 0.12 * ax * ax + 0.055 * ay);
  if (ear) {
    const dx = ear.tip[0] - ear.base[0],
      dy = ear.tip[1] - ear.base[1];
    const along = ((x - ear.base[0]) * dx + (y - ear.base[1]) * dy) / (dx * dx + dy * dy);
    const across = ((x - ear.base[0]) * dy - (y - ear.base[1]) * dx) / Math.hypot(dx, dy) / ear.width;
    flex = smooth((along - 0.07) / 0.55);
    const cup = rx * 0.34 - ear.width * (0.18 * Math.cos(across * 4) + along * 0.31);
    z += flex * (cup - z);
  }
  const point: Vertex = { x, y, z, head, chest, ear, flex, nx: u, ny: v, nz: depth };
  if (rig.grip && y > rig.grip.wrist[1] - 36) {
    // Pin the lifted paw at the sticks, blending the chest weight across
    // the sloping wrist instead of cutting it off at a vertical seam.
    const { wrist, fingers, farEdge } = rig.grip;
    const slope = smooth((x - wrist[0]) / (fingers[0] - wrist[0]));
    const limit = wrist[1] + (fingers[1] - wrist[1]) * slope;
    point.chest *= Math.max(smooth((limit - y) / 36), smooth((x - farEdge) / 42));
  }
  if (y > neck - 40) {
    function limb({ palm: [px, py, width, height], shoulder: [sx, sy, sw, sh] }: Foreleg, held: boolean) {
      const side = Math.sign(px - tx);
      const shoulder = 1 - ((x - sx) / sw) ** 2 - ((y - sy) / sh) ** 2;
      if (shoulder > 0) {
        point.shoulder = {
          side,
          weight: smooth(shoulder / 0.9),
          height: py - y,
          depth: 0.58 * sw * Math.sqrt(shoulder),
        };
      }
      const u = (x - px) / width, v = (y - py) / height;
      const d = 1 - u * u - v * v;
      if (d <= 0) return;
      const weight = smooth(d / 0.78);
      const crown = 0.66 * width * Math.sqrt(d);
      // The proximal toes fan out over the pad. Both the tips and the
      // outline stay on their original pixels at the table.
      const toe = Math.tanh(3.4 * u) * smooth((v - 0.04) / 0.43) * smooth(d / 0.54);
      if (!held) point.z += crown * weight;
      point.paw = { weight, side, lateral: x - px, height: py + height - y, depth: crown, toe, held };
    }
    for (const paw of rig.paws) limb(paw, false);
    if (rig.grip) limb(rig.grip, true);
  }
  return point;
}

// The black cat's narrow muzzle leaves the lower jaw fully exposed. Use
// the same hinge and moment arm for the chin and the visible mouth lining.
const blackJaw = 76;
export function jawArc(open: number) {
  const angle = 0.21 * open;
  const drop = Math.sin(angle), recoil = Math.cos(angle) - 1;
  return { drop, recoil, opening: blackJaw * drop + 14 * recoil };
}

// Attach the jaw and whisker pads to the fur only. The separate eyes and
// mouth lining are anchored to the skull so they don't move twice.
export function bindJaw(v: Vertex, method: Method) {
  const m = mouths[method];
  const dx = v.x - m.x, dy = v.y - m.y;
  if (Math.abs(dx) > 145 || dy < -67 || dy > 92) return;
  const across = -Math.sin(m.angle), down = Math.cos(m.angle);
  const offset = dx * down - dy * across;
  const below = dx * across + dy * down;
  if (method === "coins") {
    // Each whisker pad rolls out and upwards from behind the nostril.
    // Taper through the roots into the leading whiskers, clear of the
    // nose, lower eyelid and robe. The long free tips keep their profile.
    const distance = Math.abs(offset);
    const pad = smooth((distance - 10) / 24) * (1 - smooth((distance - 50) / 87))
      * smooth((below + 65) / 39) * (1 - smooth((below + 10) / 33));
    if (pad > 0) {
      v.cheek = { weight: pad, side: Math.sign(offset), lateral: distance - 58, depth: v.z - 57 };
    }
  }
  if (below <= 2) return;
  const span = m.width * 3.5;
  const black = method === "coins";
  const weight = smooth((below - 2) / (black ? 20 : 16))
    * (1 - smooth((below - span * 0.39) / (span * (black ? 0.86 : 0.65))))
    * (1 - smooth((Math.abs(offset) - m.width * 0.45) / (span * 0.89)));
  if (weight > 0) v.jaw = { weight, across, down, length: below + 14, reach: black ? blackJaw : 57 };
}

export function projector(rig: Rig, p: Pose) {
  const [ox, oy] = rig.neck;
  const open = p.aperture ?? 0;
  const { drop, recoil } = jawArc(open);
  const fan = Math.sin(0.064 * open), retract = Math.cos(0.064 * open) - 1;
  const cy = Math.cos(p.yaw),
    sy = Math.sin(p.yaw);
  const cp = Math.cos(p.pitch),
    sp = Math.sin(p.pitch);
  const cr = Math.cos(p.roll),
    sr = Math.sin(p.roll);
  const cs = Math.cos(p.lean), ss = Math.sin(p.lean);
  const bank = Math.sin(p.lean * 0.59), flat = Math.cos(p.lean * 0.59);
  const [cx, cyChest] = rig.chest;
  const dip = Math.sin(0.036 * p.press), settle = Math.cos(0.036 * p.press) - 1;
  const wrist = p.lean * smooth(p.press / 0.26);
  function foreleg(side: number, lift: number) {
    const held = side < 0 && !!rig.grip;
    const pitch = lift * (held ? 0.092 : 0.153);
    const roll = (held ? 0 : wrist) + side * 0.046 * lift;
    return {
      lift,
      bend: Math.sin(pitch), fold: Math.cos(pitch) - 1,
      turn: Math.sin(roll), flat: Math.cos(roll) - 1,
      load: held ? p.press * 0.34 : pawLoad(rig, p, side),
    };
  }
  const nearLeft = foreleg(-1, p.leftWrist), nearRight = foreleg(1, p.rightWrist);
  const pinna = (a: number) => [Math.cos(a), Math.sin(a), Math.cos(1.6 * a), Math.sin(1.6 * a)];
  const left = pinna(p.left),
    right = pinna(p.right);
  const cosMoon = Math.cos(p.crescent),
    sinMoon = Math.sin(p.crescent);
  return (v: Vertex) => {
    let x = v.x - ox,
      y = v.y - oy,
      z = v.z;
    if (open && v.jaw) {
      const { weight, length, across, down, reach } = v.jaw;
      const sweep = weight * (reach * drop + length * recoil);
      x += across * sweep;
      y += down * sweep;
      z += weight * (reach * recoil - length * drop);
    }
    if (open && v.cheek) {
      const { weight, side, lateral, depth } = v.cheek;
      x += side * weight * (depth * fan + lateral * retract);
      y -= weight * (depth * fan * 0.52 + 0.6 * open);
      z += weight * (depth * retract - lateral * fan);
    }
    if (v.ear && v.flex) {
      const [c, s, ct, st] = v.ear.side < 0 ? left : right;
      const dx = v.x - v.ear.base[0],
        dy = v.y - v.ear.base[1];
      const turn = dy * ct + (v.z - rig.head[2] * 0.34) * st;
      x += v.flex * ((c - 1) * dx - s * turn);
      y += v.flex * (s * dx + c * turn - dy);
      z += v.flex * ((ct - 1) * (v.z - rig.head[2] * 0.34) - st * dy);
    }
    // The chain and crescent are separate islands of the hat mesh, including
    // the holes between links. The sky seen through the crescent stays put.
    if (v.crescent) {
      const dx = v.x - pins.tarot.x,
        dy = v.y - pins.tarot.y;
      x += (cosMoon - 1) * dx - sinMoon * dy;
      y += sinMoon * dx + (cosMoon - 1) * dy;
      z += 0.32 * dx * sinMoon;
    }
    // Turn the rib cage about the spine and dip the shoulder under the
    // nearer ear. Sleeve and pendant follow the same weight as the chest.
    if (p.lean) {
      const weight = v.chest + v.head * 0.55;
      const lateral = cs * x + ss * z;
      z += weight * ((cs - 1) * z - ss * x);
      y += weight * (bank * lateral + (flat - 1) * y);
      x += weight * (flat * lateral - bank * (v.y - oy) - x);
    }
    let pawLight = 0;
    if (p.press || p.leftWrist || p.rightWrist) {
      // Pitch the shoulders around the spine. At the table the toes stay
      // put and the pad widens as it compresses, conserving its volume.
      const shoulder = v.chest + v.head * 0.42;
      const dy = v.y - cyChest;
      y += shoulder * (dip * z + settle * dy);
      z += shoulder * (settle * z - dip * dy);
      if (v.shoulder) {
        // Retract the sleeve towards the touched cheek. Its shorter lever
        // follows the wrist without disturbing the breast pin or pendant.
        const { side, weight, height, depth } = v.shoulder;
        const arm = side < 0 ? nearLeft : nearRight;
        const flex = weight * 0.74;
        x += flex * arm.turn * height;
        y -= flex * (arm.bend * depth + arm.fold * height);
        z += flex * (arm.fold * depth - arm.bend * height);
        pawLight += flex * arm.lift * (0.068 - side * 0.02);
      }
      if (v.paw) {
        const { weight, side, lateral, height, depth, toe, held } = v.paw;
        const { turn, flat, bend, fold, load, lift } = side < 0 ? nearLeft : nearRight;
        const strain = weight * 0.076 * load;
        const spread = 1 / Math.sqrt(1 - strain) - 1;
        // Flex about the planted knuckles before shifting into the press.
        // Only the two table paws can splay. The gripping toes stay closed.
        const fan = held ? 0 : toe * (2.3 * load - 1.35 * lift);
        x += weight * (turn * height + flat * lateral) + lateral * spread + fan;
        y += weight * (turn * lateral - (flat + fold) * height - bend * depth) + height * strain;
        z += weight * (fold * depth - bend * height) + depth * spread;
        pawLight += strain * ((height - lateral * 0.55) / 55 - 1.15) - load * toe * 0.036
          + weight * lift * (0.084 - 0.0008 * lateral);
      }
    }
    // Yaw, nod, then roll around the cervical joint. Breathing raises the
    // neck, expands the rib cage and fades to zero at the planted paws.
    const a = cy * x + sy * z,
      b = cy * z - sy * x;
    const d = cp * y + sp * b;
    const h = v.head,
      c = v.chest;
    const rib = c * p.inhale;
    const px = ox + x + h * (cr * a - sr * d - x) + (v.x - cx) * 0.008 * rib;
    const py = oy + y + h * (sr * a + cr * d - y) - 2.5 * p.inhale * h - 3.3 * rib;
    const dz = z - v.z + h * (cp * b - sp * y - z) + 5.1 * rib;
    // Compensate for the perspective already present in the reference.
    const lens = 1550 - v.z;
    const perspective = lens / (lens - dz);
    const normalChange = (p.pitch * v.ny - p.yaw * v.nx) * v.nz;
    const light =
      1 +
      h * 0.41 * normalChange +
      rib * 0.017 - c * p.lean * v.nx + pawLight +
      (v.cheek?.weight ?? 0) * fan * (0.82 - 0.57 * (v.cheek?.side ?? 0)) -
      (v.jaw?.weight ?? 0) * drop * 0.47 +
      v.flex * (v.ear?.side === -1 ? p.left : p.right) * 0.48 +
      (v.crescent ? sinMoon * 0.36 : 0);
    return { x: ox + (px - ox) * perspective, y: oy + (py - oy) * perspective, z: v.z + dz, light };
  };
}
