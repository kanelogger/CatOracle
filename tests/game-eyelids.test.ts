import { describe, expect, it } from "vitest";
import { lidArc, lidBounds, portraits } from "../src/components/game/eyelids";

describe("portrait eyelids", () => {
  for (const [room, faces] of Object.entries(portraits)) {
    it("closes every " + room + " eye between the measured eyelid edges", () => {
      for (const face of faces) {
        const [left, right] = face.map(lidBounds);
        expect(left.x + left.width).toBeLessThan(right.x);
        for (const eye of face) {
          const box = lidBounds(eye);
          let prev = lidArc(eye, 0).join;
          for (let i = 0; i <= eye[1]; i++) {
            const { a, b, join } = lidArc(eye, i / eye[1]);
            expect(a <= join && join <= b).toBe(true);
            expect(Math.abs(join - prev)).toBeLessThan(1.5);
            expect(a > box.y && b < box.y + box.height).toBe(true);
            prev = join;
          }
        }
      }
    });
  }
});
