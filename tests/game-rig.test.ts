import { describe, expect, it } from "vitest";
import {
  bind, bindJaw, bounds, contactInsets, contactShade, jawArc, mouths, neutral, pawLoad, posture, projector, strokeReach, type Rig,
} from "../src/components/game/rig-motion";
import { lotRig } from "../src/components/game/rig-lot";
import { coinsRig } from "../src/components/game/rig-coins";
import { tarotRig } from "../src/components/game/rig-tarot";

const models = { lot: lotRig, coins: coinsRig, tarot: tarotRig } as const;

// Visible contact points on the uncropped paintings. The lower edge of the
// old rib-cage ellipsoid crosses the white cat's knuckles, above the table.
const planted = {
  lot: [[642, 801], [338, 574], [401, 552], [472, 579], [711, 778]],
  coins: [[369, 749], [582, 749], [474, 752], [460, 736]],
  tarot: [[413, 774], [619, 774], [316, 731], [528, 756], [509, 792]],
} as const;

describe("portrait geometry", () => {
  it("gives a larger, symmetric reach near either ear than under the chin", () => {
    expect(strokeReach(0.18, 0.12)).toBeCloseTo(strokeReach(0.82, 0.12));
    expect(strokeReach(0.18, 0.12)).toBeGreaterThan(strokeReach(0.5, 0.85) + 0.2);
    expect(strokeReach(-0.1, -0.1)).toBeLessThanOrEqual(1);
    expect(strokeReach(0.5, 1.2)).toBeGreaterThan(0.6);
  });
  it("moves only the back of the tabby's raised paw, then gives a second nudge", () => {
    const paw = bind(lotRig, 312, 513);
    const project = (t: number) => projector(lotRig, posture("lot", "pet", t, -1));
    expect(project(0.165)(paw).y).toBeLessThan(paw.y - 3);
    expect(project(0.88)(paw).y).toBeLessThan(project(0.7)(paw).y - 2);
    for (const t of [0.165, 0.36, 0.7, 0.88, 1.23]) {
      for (const [x, y] of [[298, 574], [338, 575], [365, 570], [401, 563], [470, 577], [401, 712]]) {
        const fixed = bind(lotRig, x, y);
        expect(project(t)(fixed)).toMatchObject({ x, y, z: fixed.z, light: 1 });
      }
    }
  });
  it("rolls Xuanji's whisker pads during a call without lifting the nose or catching the collar", () => {
    const closed = projector(coinsRig, neutral);
    const open = projector(coinsRig, { ...neutral, aperture: 1 });
    const skin = (x: number, y: number) => {
      const v = bind(coinsRig, x, y);
      bindJaw(v, "coins");
      return v;
    };
    for (const side of [-1, 1]) {
      const cheek = skin(mouths.coins.x + side * 42, 353);
      const at = open(cheek);
      expect((at.x - cheek.x) * side).toBeGreaterThan(2);
      expect(at.y).toBeLessThan(cheek.y - 1);
      expect(at.z).toBeGreaterThan(cheek.z);
      expect(Math.abs(at.light - 1)).toBeLessThan(0.1);
    }
    for (const v of [skin(464, 344), skin(405, 277), skin(311, 350), skin(560, 420)]) {
      expect(open(v)).toEqual(closed(v));
    }
    for (const aperture of [0.2, 0.55, 1]) {
      const chin = skin(464, 395);
      const projected = projector(coinsRig, { ...neutral, aperture })(chin);
      expect(Math.abs(projected.y - chin.y - jawArc(aperture).opening)).toBeLessThan(1);
    }
  });
  it("separates the tabby's second nudge, the black cat's delayed nod and the white cat's lifted chin", () => {
    const stroke = (kind: keyof typeof models, t: number) => posture(kind, "pet", t, 1);
    expect(stroke("lot", 0.36).yaw).toBeGreaterThan(2 * stroke("coins", 0.36).yaw);
    expect(stroke("lot", 1.04).yaw).toBeGreaterThan(stroke("lot", 0.84).yaw);
    expect(stroke("coins", 0.71).pitch).toBeGreaterThan(stroke("lot", 0.71).pitch);
    expect(stroke("tarot", 1.28).pitch).toBeLessThan(-0.03);
  });
  it("swings the crescent from its pin without displacing sky or the pin itself", () => {
    const pose = posture("tarot", "pet", 0.12, 1);
    const withSwing = projector(tarotRig, pose);
    const withoutSwing = projector(tarotRig, { ...pose, crescent: 0 });
    const pin = { ...bind(tarotRig, 678.5, 105, undefined, true), crescent: true };
    const tip = { ...bind(tarotRig, 683, 178, undefined, true), crescent: true };
    const brim = bind(tarotRig, 602, 216, undefined, true);
    expect(withSwing(pin)).toMatchObject({ x: withoutSwing(pin).x, y: withoutSwing(pin).y });
    expect(Math.abs(withSwing(tip).x - withoutSwing(tip).x)).toBeGreaterThan(10);
    expect(withSwing(brim)).toEqual(withoutSwing(brim));
  });
  for (const kind of ["lot", "coins", "tarot"] as const) {
    const rig: Rig = models[kind];
    const [hx, hy] = rig.head,
      [cx, cy] = rig.chest;
    const [x, y, w, h] = bounds[kind];
    it(kind + " lifts the wrist and sleeve on the touched side before settling into a press", () => {
      const peak = { lot: 0.165, coins: 0.305, tarot: 0.29 }[kind];
      for (const { palm: [px, py], shoulder: [sx, sy] } of rig.paws) {
        const side = Math.sign(px - cx);
        const wrist = bind(rig, px, py), sleeve = bind(rig, sx, sy);
        const high = projector(rig, posture(kind, "pet", peak, side));
        const low = projector(rig, posture(kind, "pet", peak, side, neutral, strokeReach(0.5, 1)));
        const far = projector(rig, posture(kind, "pet", peak, -side));
        expect(high(wrist).y).toBeLessThan(py - 6);
        expect(high(wrist).y).toBeGreaterThan(py - 11);
        expect(high(sleeve).y).toBeLessThan(sy - 3);
        expect(low(wrist).y).toBeGreaterThan(high(wrist).y + 2);
        expect(Math.abs(far(wrist).y - py)).toBeLessThan(1);
        expect(high(wrist).z).toBeLessThan(wrist.z - 5);
        expect(projector(rig, posture(kind, "pet", 0.7, side))(wrist).y).toBeGreaterThan(py + 2);
      }
    });
    it(kind + " switches sides without snapping the wrists or moving a contact off the table", () => {
      for (const side of [-1, 1]) {
        const from = posture(kind, "pet", 0.23, side);
        const redirect = (t: number) => posture(kind, "pet", t, -side, from);
        expect(redirect(0)).toEqual(from);
        for (const t of [0.1, 0.165, 0.29, 0.64, 1.21]) {
          const pose = redirect(t), project = projector(rig, pose);
          for (const [x, y] of planted[kind]) {
            expect(project(bind(rig, x, y))).toMatchObject({ x, y, light: 1 });
          }
          for (const { palm: [px] } of rig.paws) {
            const load = pawLoad(rig, pose, Math.sign(px - cx));
            const margins = contactInsets(load, pose.lean);
            expect(margins.left).toBeGreaterThanOrEqual(0);
            expect(margins.right).toBeGreaterThanOrEqual(0);
            expect((margins.left - margins.right) * pose.lean).toBeGreaterThanOrEqual(0);
          }
        }
      }
    });
    it(kind + " transfers the weight of a nuzzle into the shoulders while the paws stay planted", () => {
      const shoulder = bind(rig, cx + 80, cy - 55);
      const left = projector(rig, posture(kind, "pet", 0.68, -1));
      const right = projector(rig, posture(kind, "pet", 0.68, 1));
      expect(Math.abs(left(shoulder).z - right(shoulder).z)).toBeGreaterThan(1);
      expect(Math.abs(left(shoulder).y - right(shoulder).y)).toBeGreaterThan(0.6);
      for (const [px, py] of planted[kind]) {
        const contact = bind(rig, px, py);
        expect(left(contact)).toEqual(right(contact));
        expect(left(contact)).toMatchObject({ x: px, y: py, light: 1 });
      }
    });
    it(kind + " compresses the loaded palm within the crop and releases it without a step", () => {
      for (const { palm: [px, py, rx, ry] } of rig.paws) {
        expect(px - rx - 12).toBeGreaterThan(x);
        expect(px + rx + 12).toBeLessThan(x + w);
        expect(py + ry + 12).toBeLessThan(y + h);
        const side = Math.sign(px - cx);
        const v = bind(rig, px, py);
        const pose = posture(kind, "pet", 0.7, side);
        const pressed = projector(rig, pose)(v);
        expect(pressed.y - py).toBeGreaterThan(2);
        expect(pressed.y - py).toBeLessThan(5);
        expect(pressed.z).toBeGreaterThan(v.z);
        if (rig.paws.length === 2) {
          const other = projector(rig, posture(kind, "pet", 0.7, -side))(v);
          expect(pressed.y - other.y).toBeGreaterThan(1.4);
        }
        const rim = bind(rig, px, py + ry);
        expect(projector(rig, pose)(rim)).toMatchObject({ x: px, y: py + ry });
        expect(projector(rig, posture(kind, "read", 0, 1, pose))(v)).toEqual(pressed);
        expect(projector(rig, posture(kind, "pet", 3.65, side))(v)).toEqual(projector(rig, neutral)(v));
      }
    });
    it(kind + " rolls the wrist and spreads the toes above a fixed contact line", () => {
      for (const { palm: [px, py, rx, ry] } of rig.paws) {
        const side = Math.sign(px - cx);
        const press = projector(rig, posture(kind, "pet", 0.7, side));
        const wrist = bind(rig, px, py - 0.28 * ry);
        expect((press(wrist).x - px) * side).toBeGreaterThan(0.75);
        const a = bind(rig, px - 0.33 * rx, py + 0.48 * ry);
        const b = bind(rig, px + 0.33 * rx, py + 0.48 * ry);
        const spread = press(b).x - press(a).x - (b.x - a.x);
        expect(spread).toBeGreaterThan(2);
        expect(spread).toBeLessThan(6);
        for (const offset of [-0.45, 0, 0.45]) {
          const edge = bind(rig, px + offset * rx, py + ry);
          expect(press(edge)).toEqual(projector(rig, neutral)(edge));
        }
      }
    });
    it(kind + " keeps the load shadow off the props and releases it with the wrist", () => {
      for (const paw of rig.paws) {
        const { x: x0, y: y0, radius, rise, stop } = paw.contact;
        const side = Math.sign(paw.palm[0] - cx);
        const load = (time: number, direction = side) => pawLoad(rig, posture(kind, "pet", time, direction), side);
        const shade = contactShade(paw, x0 + radius / 2, y0 - rise / 4);
        expect(load(0)).toBe(0);
        expect(load(3.65)).toBe(0);
        expect(load(0.7) * shade).toBeGreaterThan(0.16);
        if (rig.paws.length === 2) expect(load(0.7)).toBeGreaterThan(load(0.7, -side) * 2);
        expect(contactShade(paw, x0, stop)).toBe(0);
        expect(contactShade(paw, x0 + radius, y0 - rise)).toBe(0);
        expect(contactShade(paw, x0, y0 - 12)).toBe(0);
        expect(x0 - radius).toBeGreaterThan(x);
        expect(x0 + radius).toBeLessThan(x + w);
        expect(stop).toBeLessThan(y + h);
        if (kind === "coins") expect(stop).toBeLessThanOrEqual(750); // brass rim
        if (kind === "tarot") {
          expect(x0 - radius).toBeGreaterThan(322); // crystal ball
          expect(stop).toBeLessThan(783); // card backs
        }
        if (kind === "lot") expect(x0 + radius).toBeLessThan(697); // saucer
      }
    });
    it(kind + " keeps the jaw, whisker roots and paws front-facing at full pressure", () => {
      // Same winding and eight-pixel triangles as the software rasteriser.
      type Point = { x: number; y: number };
      const area = (a: Point, b: Point, c: Point) =>
        ((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 64;
      const vertex = (u: number, v: number) => {
        const point = bind(rig, u, v);
        bindJaw(point, kind);
        return point;
      };
      const nodes = Array.from({ length: h / 8 + 1 }, (_, j) =>
        Array.from({ length: w / 8 + 1 }, (_, i) => vertex(x + 8 * i, y + 8 * j)));
      let min = 1, max = 1;
      for (const side of [-1, 1]) {
        for (const t of [0.165, 0.29, 0.305, 0.36, 0.53, 0.71, 0.9, 1.28]) {
          const project = projector(rig, { ...posture(kind, "pet", t, side), aperture: 1 });
          for (let j = 1; j < nodes.length; j++) {
            for (let i = 1; i < nodes[j].length; i++) {
              const quad = [nodes[j - 1][i - 1], nodes[j - 1][i], nodes[j][i - 1], nodes[j][i]];
              if (!quad.some(v => v.paw || v.shoulder || v.jaw || v.cheek)) continue;
              const [a, b, c, d] = quad.map(project);
              const first = area(a, b, c), second = area(d, c, b);
              if (quad[0].paw || quad[0].shoulder) {
                if (a.light > 1.18 || a.light < 0.85 || Math.min(first, second) < 0.6 || Math.max(first, second) > 1.5) {
                  throw new Error(`Extreme foreleg deformation at ${quad[0].x},${quad[0].y} t=${t}`);
                }
              }
              min = Math.min(min, first, second);
              max = Math.max(max, first, second);
            }
          }
        }
      }
      expect(min).toBeGreaterThan(0.42);
      expect(max).toBeLessThan(2.4);
    });
    it(kind + " lowers and retracts its chin during a call while the upper lip and eyes stay put", () => {
      const m = mouths[kind];
      const chin = bind(rig, m.x - Math.sin(m.angle) * 22, m.y + Math.cos(m.angle) * 22);
      const lip = bind(rig, m.x, m.y);
      const eye = bind(rig, hx - 39, hy - 18);
      const collar = bind(rig, m.x, m.y + 100);
      for (const v of [chin, lip, eye, collar]) bindJaw(v, kind);
      const closed = projector(rig, neutral);
      const open = projector(rig, { ...neutral, aperture: 1 });
      expect(open(chin).y - closed(chin).y).toBeGreaterThan(8);
      expect(open(chin).z).toBeLessThan(chin.z - 5);
      expect(open(chin).light).toBeLessThan(1);
      for (const v of [lip, eye, collar]) expect(open(v)).toEqual(closed(v));
    });
    it(kind + " has a neutral projection and keeps the muzzle in front of the temples", () => {
      const face = bind(rig, hx, hy),
        temple = bind(rig, hx + rig.head[2] * 0.91, hy);
      expect(face.z).toBeGreaterThan(temple.z);
      const nose = projector(rig, neutral)(face);
      expect(nose).toMatchObject({ x: hx, y: hy, z: face.z, light: 1 });
      expect(w % 8).toBe(0);
      expect(h % 8).toBe(0);
    });
    it(kind + " leans into a stroke, lifts its chest, and comes to rest", () => {
      const centre = bind(rig, hx, hy);
      for (const side of [-1, 1]) {
        const project = projector(rig, posture(kind, "pet", 0.53, side));
        const p = project(centre);
        expect((p.x - hx) * side).toBeGreaterThan(2);
        expect(p.y - hy).toBeGreaterThan(1);
        const chest = bind(rig, cx, cy);
        const inhaling = projector(rig, posture(kind, "rest", 1.53, side))(chest);
        expect(inhaling.y).toBeLessThan(cy);
        expect(inhaling.z).toBeGreaterThan(chest.z);
        const table = bind(rig, cx, cy + rig.chest[3]);
        expect(project(table)).toMatchObject({ x: table.x, y: table.y });
        for (const action of ["greet", "pet", "read", "rest"] as const) {
          const stop = projector(rig, posture(kind, action, 3.65, side))(centre);
          expect(stop.x).toBeCloseTo(hx, 6);
          expect(stop.y).toBeCloseTo(hy, 6);
        }
      }
    });
    it(kind + " keeps each ear inside the crop while the tip turns around its base", () => {
      for (const ear of rig.ears) {
        const base = bind(rig, ...ear.base, ear),
          tip = bind(rig, ...ear.tip, ear);
        expect(base.flex).toBe(0);
        expect(tip.flex).toBe(1);
        for (const side of [-1, 1]) {
          for (let t = 0; t < 1.8; t += 0.04) {
            const pose = posture(kind, "pet", t, side);
            const p = projector(rig, pose)(tip);
            expect(p.x > x && p.x < x + w && p.y > y && p.y < y + h).toBe(true);
          }
        }
      }
    });
  }
  it("begins each gesture where the previous gesture was interrupted", () => {
    const from = posture("lot", "greet", 0.34, -1);
    expect(posture("lot", "pet", 0, 1, from)).toEqual(from);
    expect(posture("coins", "pet", 0.17, 1).right).toBeGreaterThan(0.11);
    expect(posture("coins", "pet", 0.17, 1).left).toBeCloseTo(0);
  });
});
