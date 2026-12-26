import { clamp, type CoinPose } from "./physical-motion";

// Same 33-degree view as the CSS projection. In the simulation +Y is up,
// +Z points towards us and +X points to the right of the plate.
const viewY = Math.cos((33 * Math.PI) / 180);
const viewZ = Math.sin((33 * Math.PI) / 180);
const flatHead = { x: 0, y: 0, z: 0, w: 1 };
const flatTail = { x: 1, y: 0, z: 0, w: 0 };
// The WebP disc occupies 87.2% of the source square. The rounded collider
// has a half-height of .054 and radius .469 in the same world units.
export const coinThickness = (0.872 * 0.054) / 0.469;

export function bronze(atX: number, height: number, atZ: number, q: CoinPose["q"] = flatHead) {
  const { x, y, z, w } = q;
  // Rotate the local up vector by the current rigid-body quaternion.
  const nx = 2 * (x * y - z * w);
  const ny = 1 - 2 * (x * x + z * z);
  const nz = 2 * (y * z + x * w);
  const facing = ny * viewY + nz * viewZ;
  const side = facing < 0 ? -1 : 1;
  const cosine = Math.min(1, Math.abs(facing));
  const slope = Math.sqrt(1 - cosine * cosine);

  // A broad, off-axis light above the left corner of the stone table.
  const dx = -2.4 - atX,
    dy = 4.6 - height,
    dz = -1.95 - atZ;
  const distance = Math.hypot(dx, dy, dz);
  const lx = dx / distance,
    ly = dy / distance,
    lz = dz / distance;
  const ndl = Math.max(0, side * (nx * lx + ny * ly + nz * lz));
  const falloff = clamp(26 / (distance * distance), 0.6, 1.55);
  const lift = clamp(height - 0.055, 0, 3.2);
  const bounce = 0.073 * Math.min(lift, 1);
  const exposure = clamp(0.58 + ndl * (0.24 + 0.24 * falloff) + bounce, 0.63, 1.16);

  // Project the half vector into local XZ. Even when the coin merely spins
  // flat on the table, its highlight stays pointed at the same window.
  const hx = lx,
    hy = ly + viewY,
    hz = lz + viewZ;
  const ux = 1 - 2 * (y * y + z * z),
    uy = 2 * (x * y + w * z),
    uz = 2 * (x * z - w * y);
  const vx = 2 * (x * z + w * y),
    vy = 2 * (y * z - w * x),
    vz = 1 - 2 * (x * x + y * y);
  const tx = hx * ux + hy * uy + hz * uz;
  const tz = hx * vx + hy * vy + hz * vz;
  const ndh = clamp((side * (nx * hx + ny * hy + nz * hz)) / Math.hypot(hx, hy, hz), 0, 1);
  const sheen = Math.min(0.53, (0.12 * ndl + 0.41 * ndh ** 18) * falloff);
  const grazing = Math.atan2(nx * side, (ny * viewZ - nz * viewY) * side);
  // A cylinder's silhouette is two translated elliptical caps joined by
  // straight sides. At grazing angles the caps collapse, not the edge.
  const profile = cosine + (coinThickness / 0.872) * slope;
  const rayX = lx / Math.max(0.45, ly),
    rayZ = lz / Math.max(0.45, ly);

  return {
    side,
    exposure,
    sheen,
    // Avoid an unstable azimuth at the very centre of the reflection.
    highlightX: 50 + clamp(tx * 45, -38, 38),
    highlightY: 50 + clamp(tz * 45, -38, 38),
    grazing,
    profile,
    cap: Math.max(0.01, (50 * cosine) / profile),
    // Project both tangent axes down the light rays onto the stone. The
    // mask rotates with the square opening instead of painting over it.
    shadow: [ux - uy * rayX, (uz - uy * rayZ) * viewY, vx - vy * rayX, (vz - vy * rayZ) * viewY],
    shadowX: (-height * rayX * 70) / (1 + lift * 0.5),
    shadowY: (-height * rayZ * 70 * viewY) / (1 + lift * 0.5),
    // Relative light on the two pairs of opposing faces inside the bore.
    wallX: lx * ux + ly * uy + lz * uz,
    wallZ: lx * vx + ly * vy + lz * vz,
  };
}

export function coinLight(pose: CoinPose | undefined, index: number, head: boolean) {
  return bronze(
    pose?.x ?? (index - 1) * 1.28,
    pose?.y ?? 0.055,
    pose?.z ?? 0,
    pose?.q ?? (head ? flatHead : flatTail),
  );
}

export function lacquer(angle: number, dx: number, dy: number) {
  const tilt = Math.sin((angle * Math.PI) / 180);
  const lift = clamp(-dy / 43, 0, 1);
  return {
    // Shift the soft reflection across the barrel as the wrist turns.
    beam: clamp(31 - tilt * 66 - dx * 0.12, 17, 57),
    exposure: clamp(0.97 - tilt * 0.27 - dx * 0.00165 + lift * 0.058, 0.83, 1.1),
    shadow: 1 - lift * 0.5 - Math.abs(tilt) * 0.76,
    separation: lift * 41 + Math.abs(tilt) * 73,
  };
}

// Different rows have different leverage against the inside of the tube.
// The projected widths narrow when a slip turns its thin edge towards us.
const rows = [0.55, 0.1, 0.82, 0.32, 0.98, 0.02, 0.65, 0.36, 0.93, 0.15, 0.7, 0.44];
const heights = [4, 0, 11, 2, 7, -6, 5, -2, 8, 0, 11, 4];

export function bambooPose(index: number, lift: number, tilt: number) {
  const front = rows[index];
  const fan = index - 5.5;
  const pivot = fan * 1.88;
  const angle = fan * 2.62 - (0.13 + (1 - front) * 0.21) * tilt + fan * lift * 0.004;
  const yaw = 0.37 * Math.sin(index * 6.7) + fan * 0.056 - tilt * 0.023;
  return {
    pivot,
    angle,
    top: heights[index] + front * 3,
    rise: -lift * 0.156,
    breadth: (0.78 + 0.09 * front) * Math.cos(yaw),
    edge: Math.sin(yaw) * 22,
    light: 0.72 + front * 0.3 - 0.12 * Math.sin(yaw),
    order: Math.round(front * 100),
  };
}
