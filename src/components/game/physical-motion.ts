import type { CoinLine } from "@/lib/ritual/iching";
import type { RigidBody } from "@dimforge/rapier3d-compat";
import { secureRandomInt, type RandomInt } from "@/lib/ritual/draw";
import { LOT_COUNT } from "@/lib/ritual/lots";

export interface Stroke {
  dx: number;
  dy: number;
  distance: number;
  ms: number;
}

export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** A fresh handful of unique bamboo slips. No slip is chosen until the tube moves. */
export function fillTube(random: RandomInt = secureRandomInt) {
  const numbers = Array.from({ length: LOT_COUNT }, (_, i) => i + 1);
  return Array.from({ length: 12 }, (_, i) => ({
    number: numbers.splice(random(numbers.length), 1)[0],
    position: (i - 5.5) / 5.5,
    looseness: 0.7 + random(100) / 100,
    phase: (random(100) * Math.PI) / 50,
  }));
}

export type Handful = ReturnType<typeof fillTube>;

/** Slips on the outside of a turn rise the most. Start each rebound with the
 * previous lift, so alternating directions does not simply cancel out. */
export function shake(sticks: Handful, lift: number[], dx: number, dy: number) {
  return sticks.map(({ position, looseness, phase }, i) => {
    const impulse = Math.max(0, dy * 0.45 + Math.abs(dx) * 0.35 - dx * position * 0.6);
    const rebound = 0.76 + 0.24 * Math.sin(phase + lift[i] * 0.07);
    return Math.min(100, lift[i] * 0.76 + impulse * looseness * rebound);
  });
}

export function highestSlip(lift: number[]) {
  return lift.indexOf(Math.max(...lift));
}

/** Project the existing release kick without feeding it back into the next shake.
 * The preview carries only the slot and pose, never the concealed number. */
export function previewSlip(sticks: Handful, lift: number[], stroke: Stroke) {
  if (stroke.distance <= 16) return null;
  const heights = shake(sticks, lift, clamp(stroke.dx * 0.12, -12, 12), clamp(-stroke.dy * 0.1, 1, 12));
  return { slot: highestSlip(heights), heights, dx: stroke.dx };
}

type Engine = typeof import("@dimforge/rapier3d-compat");
let engine: Engine | undefined;
let loading: Promise<void> | undefined;

/** Optional WASM. The first toss can still happen while the engine loads. */
export function warmPhysics() {
  return (loading ??= import("@dimforge/rapier3d-compat")
    .then(async (rapier) => {
      await rapier.init();
      engine = rapier;
    })
    .catch(() => {
      /* Use the ballistic fallback when WASM is unavailable. */
    }));
}

export type Face = "head" | "tail";
export interface CoinPose {
  x: number;
  y: number;
  z: number;
  q: { x: number; y: number; z: number; w: number };
  rotation: string;
  face: Face;
}

export interface Contact {
  coin: number;
  time: number;
  power: number;
  pan: number;
  edge: number;
  depth: number;
  rebound: boolean;
}

/** A single contact can arrive in the same display frame as two others.
 * Keep the dominant surface sound; spread the stereo image by impact energy. */
export function coinTimbre(contacts: Contact[]) {
  if (!contacts.length) return;
  let dominant = contacts[0], strongest = 0, total = 0, position = 0;
  for (const hit of contacts) {
    const power = hit.power * (hit.rebound ? 0.58 : 1);
    if (power > strongest) {
      dominant = hit;
      strongest = power;
    }
    const weight = power * power;
    position += hit.pan * weight;
    total += weight;
  }
  const { coin, depth, edge, rebound } = dominant;
  // The centre of the stone damps more of the upper partials than the
  // thin outer lip. Use the actual impact site even when stereo pans cancel.
  const lip = Math.min(1, Math.hypot(dominant.pan, depth));
  const brilliance = 0.57 * edge + 0.26 * lip + 0.17 * strongest;
  return {
    variant: coin,
    rim: edge > 0.62,
    rebound,
    pan: total > 0 ? clamp(position / total, -1, 1) : dominant.pan,
    power: clamp((strongest + 0.10 * (Math.sqrt(total) - strongest)) * (1 + depth * 0.12), 0, 1),
    distanceGain: 0.94 + 0.2 * depth - 0.08 * lip,
    cutoff: (1250 + 9800 * brilliance ** 2) * (1 + 0.23 * depth) * (rebound ? 0.75 : 1),
    rate: 0.817 + 0.106 * strongest + 0.183 * edge + 0.026 * lip + 0.02 * depth - (rebound ? 0.047 : 0),
    decay: rebound
      ? 0.05 + 0.054 * edge + 0.026 * strongest
      : 0.074 + 0.187 * edge + 0.052 * strongest + 0.035 * lip,
  };
}

export type CoinTimbre = NonNullable<ReturnType<typeof coinTimbre>>;

type ThrowOptions = {
  turn?: number;
  from?: CoinPose[] | null;
  onContact?: (contact: Contact) => void;
};

export function force(stroke: Stroke) {
  return clamp(stroke.distance / 290 + (stroke.distance / Math.max(48, stroke.ms)) * 0.27, 0, 1);
}

const gravity = 38;
const step = 1 / 120;

// The two front corners of the octagonal tray cut across X at a slope of
// .8 in table coordinates. Leave one flat coin radius inside each wall.
const radius = 0.469;
const wall = 2.32;
const slope = 0.8;
const sideLimit = wall - 0.1 - radius;
const bevelLimit = wall - (0.1 + radius) * Math.hypot(1, slope);
const xLimit = (z: number) => Math.min(sideLimit, bevelLimit - slope * z);

// Project the bronze rim onto the table view. Depth is foreshortened, so
// a staggered pair needs less horizontal room, except for the 字 / 背 marks.
function clearance(z: number, otherZ: number) {
  // Keep at least the physical diameter even where perspective shrinks it.
  const diameter = 0.96 * (1 + 0.055 * Math.max(0, z + otherZ) / 2);
  return Math.sqrt(Math.max(0.66 ** 2, diameter ** 2 - (0.82 * (z - otherZ)) ** 2));
}

/** A thin coin can land on another. Only separate overlapping footprints
 * near the table, using their current order and free space along the rim.
 * Never redirect a coin already moving apart faster than the correction. */
function separateOnLanding(bodies: RigidBody[]) {
  const positions = bodies.map((body) => body.translation());
  const speeds = [0, 0, 0];
  for (let i = 1; i < positions.length; i++) {
    const a = positions[i];
    for (let j = 0; j < i; j++) {
      const b = positions[j];
      if (a.y > 0.54 || b.y > 0.54) continue;
      const overlap = clearance(a.z, b.z) - Math.abs(a.x - b.x);
      if (overlap <= 0) continue;
      const sign = a.x < b.x ? -1 : 1;
      const speed = Math.min(4, overlap * 26);
      speeds[i] += sign * clamp((xLimit(a.z) - sign * a.x) * 12, 0, speed);
      speeds[j] -= sign * clamp((xLimit(b.z) + sign * b.x) * 12, 0, speed);
    }
  }
  bodies.forEach((body, i) => {
    const x = speeds[i];
    if (!x) return;
    const velocity = body.linvel();
    if (x > 0 ? velocity.x < x : velocity.x > x) body.setLinvel({ ...velocity, x }, true);
  });
}

export function countLine(faces: Face[]): CoinLine {
  if (faces.length !== 3) throw new Error("需要三枚铜钱");
  return (6 + faces.filter((face) => face === "head").length) as CoinLine;
}

/** The coin lies in XZ with its engraved face pointing up (+Y).
 * CSS uses X-right, Y-down and Z-towards-viewer, reversing the handedness. */
function pose(
  point: { x: number; y: number; z: number },
  q: { x: number; y: number; z: number; w: number },
): CoinPose {
  const angle = Math.acos(clamp(q.w, -1, 1)) * 2;
  return {
    x: point.x,
    y: point.y,
    z: point.z,
    q,
    rotation: `rotate3d(${-q.x},${-q.z},${-q.y},${angle}rad)`,
    face: 1 - 2 * (q.x ** 2 + q.z ** 2) >= 0 ? "head" : "tail",
  };
}

/** A toss starts at pointer release. Jitter changes launch conditions, not
 * the three answers. The caller advances time and reads the final normals. */
export function tossCoins(
  stroke: Stroke,
  previous: Face[],
  random: RandomInt = secureRandomInt,
  physics = engine,
  { turn = 0, from, onContact }: ThrowOptions = {},
) {
  if (previous.length !== 3) throw new Error("需要三枚铜钱");
  const fraction = () => random(10000) / 10000;
  const power = force(stroke);
  const direction = clamp(stroke.dx / 160, -1, 1);
  const starts = previous.map((face, i) => ({
    x: from?.[i].x ?? (i - 1) * 1.28,
    z: from?.[i].z ?? 0,
    yaw: (fraction() - 0.5) * 8,
    roll: (fraction() - 0.5) * 11 + direction * 6,
    pitch: (19 + fraction() * 27 + power * 13) * (stroke.dy > 0 ? -1 : 1),
    vx: (fraction() - 0.5) * 1.65 + direction * 1.4,
    vy: 9 + fraction() * 2 + power * 3.1 + (((i + turn + 1) % 3) - 1) * 0.85,
    vz: (fraction() - 0.5) * 1.7 - power * 0.72,
    face,
  }));
  // The coin leading the toss determines where the release is heard.
  const lead = starts.reduce((a, b) => a.vy > b.vy ? a : b);
  const release = {
    power: clamp((lead.vy - 8) / 6.9, 0.2, 1),
    pan: clamp((lead.x * 0.52 + lead.vx * 0.85) / 2.3, -1, 1),
  };
  const last = [-1, -1, -1];
  const impact = (coin: number, time: number, speed: number, x: number, z: number, normalY: number) => {
    if (speed < 1.05 || time - last[coin] < 0.085) return;
    const rebound = last[coin] >= 0;
    last[coin] = time;
    onContact?.({
      coin, time, rebound,
      power: clamp(speed / 13, 0, 1),
      pan: clamp(x / 2.3, -1, 1),
      depth: clamp(z, -1, 1),
      edge: Math.sqrt(Math.max(0, 1 - normalY * normalY)),
    });
  };

  if (!physics) {
    // Without WASM use each ballistic landing, leaving enough room on either
    // side of the middle coin. Sorting a copy preserves the three identities.
    const hit = starts.map(() => false);
    const rebound = (value: number, limit: number) => {
      const edge = clamp(value, -limit, limit);
      return edge + (edge - value) * 0.45;
    };
    const landings = starts.map(({ x, z, vx, vy, vz }) => {
      const end = (2 * vy) / gravity;
      const depth = rebound(z + vz * end * 0.65, 0.55);
      const limit = xLimit(depth);
      return { x: rebound(x + vx * end * 0.2, limit), z: depth, end, limit };
    });
    const [left, middle, right] = [...landings].sort((a, b) => a.x - b.x);
    const leftGap = clearance(left.z, middle.z);
    const rightGap = clearance(right.z, middle.z);
    middle.x = clamp(middle.x, -left.limit + leftGap, right.limit - rightGap);
    left.x = Math.min(left.x, middle.x - leftGap);
    right.x = Math.max(right.x, middle.x + rightGap);
    return {
      release,
      sample(seconds: number) {
        return starts.map(({ x, z, pitch, vy, face }, i) => {
          const landing = landings[i];
          const { end } = landing;
          const t = Math.min(seconds, end);
          const settle = clamp((seconds - end) / 0.27, 0, 1);
          const roll = t * pitch + (face === "head" ? 0 : Math.PI);
          const angle = (roll + (Math.round(roll / Math.PI) * Math.PI - roll) * settle) / 2;
          const bounce = Math.max(0, seconds - end);
          if (seconds >= end && !hit[i]) {
            hit[i] = true;
            impact(i, end, vy, landing.x, landing.z, Math.cos(roll));
          }
          return pose(
            {
              x: x + (landing.x - x) * t / end,
              y: 0.06 + t * (vy - (t * gravity) / 2) + Math.max(0, bounce * (vy * 0.24 - (bounce * gravity) / 2)),
              z: z + (landing.z - z) * t / end,
            },
            { x: Math.sin(angle), y: 0, z: 0, w: Math.cos(angle) },
          );
        });
      },
      dispose() {},
    };
  }

  const world = new physics.World({ x: 0, y: -gravity, z: 0 });
  world.timestep = step;
  const { ColliderDesc, RigidBodyDesc } = physics;
  world.createCollider(ColliderDesc.cuboid(3, 0.2, 2).setTranslation(0, -0.2, 0).setFriction(0.85));
  for (const side of [-1, 1]) {
    const angle = -side * Math.atan(slope) / 2;
    world.createCollider(ColliderDesc.cuboid(0.1, 2.5, 2).setTranslation(side * wall, 2.5, 0));
    world.createCollider(
      ColliderDesc.cuboid(0.1, 2.5, 3)
        .setTranslation(side * wall, 2.5, 0)
        .setRotation({ x: 0, y: Math.sin(angle), z: 0, w: Math.cos(angle) }),
    );
    world.createCollider(ColliderDesc.cuboid(3, 2.5, 0.1).setTranslation(0, 2.5, side * 1.12));
  }

  const bodies = starts.map(({ x, z, pitch, yaw, roll, vx, vy, vz, face }, i) => {
    const body = world.createRigidBody(
      RigidBodyDesc.dynamic()
        .setTranslation(x, from?.[i].y ?? 0.055, z)
        .setRotation(from?.[i].q ?? { x: face === "head" ? 0 : 1, y: 0, z: 0, w: face === "head" ? 1 : 0 })
        .setLinvel(vx, vy, vz)
        .setAngvel({ x: pitch, y: yaw, z: roll })
        .setCcdEnabled(true)
        .setAngularDamping(0.32),
    );
    world.createCollider(
      ColliderDesc.roundCylinder(0.035, 0.45, 0.019).setFriction(0.73).setRestitution(0.29),
      body,
    );
    return body;
  });
  const vertical = starts.map((s) => s.vy);
  let tick = 0;
  return {
    release,
    sample(seconds: number) {
      let target = Math.floor(seconds / step);
      while (tick < target) {
        if (tick >= 60) separateOnLanding(bodies);
        if (tick >= 102) {
          bodies.forEach((body) => {
            if (tick === 102) body.setAngularDamping(6);
            // An occasional coin rolls on its thin edge. Help gravity finish
            // tipping it toward the side it was already falling onto.
            if (tick >= 114 && body.translation().y > 0.08) {
              const { x, y, z, w } = body.rotation();
              const side = x * x + z * z < 0.5 ? 1 : -1;
              body.setAngvel({ x: -24 * side * (y * z + x * w), y: 0, z: 24 * side * (x * y - z * w) }, true);
            }
          });
        }
        world.step();
        tick++;
        // At the shared normal/reduced-motion deadline, a late rebound may
        // still be in flight. Allow a bounded settling pass before reading
        // the normals. A settled cast does no extra work.
        if (tick === Math.round(1.55 / step)) {
          const points = bodies.map((body) => body.translation());
          const crowded = points.some((p, i) =>
            p.y > 0.08 || points.some((q, j) =>
              j < i && Math.abs(p.x - q.x) < clearance(p.z, q.z) - 0.02,
            ),
          );
          if (crowded) target = Math.max(target, tick + 48);
        }
        // Measure the instantaneous velocity change on contact. CCD can
        // finish a bounce inside a single step without a persistent pair.
        if (onContact)
          bodies.forEach((body, i) => {
            const vy = body.linvel().y;
            const impulse = vy - vertical[i] + gravity * step;
            if (vertical[i] < -0.75 && impulse > 1.05) {
              const p = body.translation();
              if (p.y <= 0.54) {
                const q = body.rotation();
                impact(i, tick * step, impulse, p.x, p.z, 1 - 2 * (q.x * q.x + q.z * q.z));
              }
            }
            vertical[i] = vy;
          });
      }
      return bodies.map((body) => pose(body.translation(), body.rotation()));
    },
    dispose() {
      world.free();
    },
  };
}
