import { describe, it, expect } from "vitest";
import { approachPose } from "../src/components/game/approach";
import { counterCorners, liftPose, projection, tables } from "../src/components/game/card-camera";
import { fanLayout } from "../src/components/game/tarot-deck";

describe("the counter and the table use the same starting camera", () => {
  for (const [width, height] of [[1440, 900], [1024, 768], [1280,720], [390,844], [430,932]]) {
    const mobile = height > width;
    const scale = Math.max(width / 1672, height * (mobile ? 0.535 : 1) / 941);
    const photoOffset = (width - 1672 * scale) * (mobile ? 0.11 : 0.29);
    const row = { x: 510 * scale + photoOffset, y: 799 * scale, width: 329 * scale, height: 94 * scale };
    const trayWidth = Math.min(735, width * (mobile ? 0.92 : 0.8), (height * .77 - 118) * 1.17);
    const tray = { width: trayWidth, height: trayWidth / 1.22 };
    it(`keeps the coin row registered at ${width} × ${height} and leaves room for the rim`, () => {
      const start = approachPose("coins", row, tray, {width, height});
      const gap = trayWidth * 0.214 * .9346 * 1.28 * start.scale * start.spread;
      for (const side of [-1, 0, 1]) {
        const target = (510 + side * 90) * scale + photoOffset;
        expect(Math.abs(start.x + gap * side - target)).toBeLessThan(4);
      }
      expect(start.y + start.halfHeight + 12).toBeLessThanOrEqual(height + 0.01);
      expect(start.x - start.halfWidth).toBeGreaterThanOrEqual(0);
      expect(start.x + start.halfWidth).toBeLessThanOrEqual(width);
      expect(start.angle).toBeGreaterThan(1);
    });
  }

  it("lifts a low deck just enough to stay on the counter at the first frame", () => {
    const start = approachPose("tarot", { x: 280,y: 667,width: 243,height: 75 },
      { width: 214, height: 325 }, { width: 1280, height: 720 });
    expect(start.y + start.halfHeight).toBeLessThanOrEqual(708);
    expect(start.x).toBe(280);
  });

  for (const [width, height, scale] of [[1440, 900, 900 / 941], [1024, 768, 768 / 941], [390, 844, 844 * 0.535 / 941]]) {
    it(`registers all twelve printed corners at the instant of the cut at ${width} × ${height}`, () => {
      const [left, top, w, h] = tables.tarot.bounds;
      const offset = (width - 1672 * scale) * (width < height ? .15 : .29);
      const source = { x: offset + (left + w / 2) * scale, y: (top + h / 2) * scale, width: w * scale, height: h * scale };
      const area = { x: width / 2, y: height * 0.52, width: width * 0.86, height: height * 0.64 };
      const {cardWidth} = fanLayout(area.width, area.height);
      for (const face of tables.tarot.faces) {
        const quad = counterCorners(face, source, area);
        const matrix = projection(quad, cardWidth);
        const pose = liftPose(quad, cardWidth);
        for (const [i, [u, v]] of [[0,0], [1,0], [1,1], [0,1]].entries()) {
          const x = u * cardWidth;
          const y = v * cardWidth * 1.5;
          const distance = x * matrix[3] + y * matrix[7] + matrix[15];
          expect(distance).toBeGreaterThan(0);
          const a = (x * matrix[0] + y * matrix[4] + matrix[12]) / distance + area.x;
          const b = (x * matrix[1] + y * matrix[5] + matrix[13]) / distance + area.y;
          expect(a).toBeCloseTo(offset + (left + face[i * 2]) * scale, 5);
          expect(b).toBeCloseTo((top + face[i * 2 + 1]) * scale, 5);
          const dx = x - cardWidth / 2, dy = y - cardWidth * .75;
          const plane = 1 + pose.p * dx + pose.q * dy;
          expect(plane).toBeGreaterThan(.70);
          const X = Math.cos(pose.yaw) * dx - Math.sin(pose.yaw) * dy;
          const Y = (Math.sin(pose.yaw) * dx + Math.cos(pose.yaw) * dy) * Math.cos(pose.tilt);
          const projected = pose.scale / plane;
          expect(pose.x + projected * (Math.cos(pose.bank) * X - Math.sin(pose.bank) * Y)).toBeCloseTo(a - area.x, 5);
          expect(pose.y + projected * (Math.sin(pose.bank) * X + Math.cos(pose.bank) * Y)).toBeCloseTo(b - area.y, 5);
        }
      }
    });
  }
});
