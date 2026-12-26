// These are astronomical motifs in a local ±120 space, aligned with the
// rising light. The landscape supplies the Tower, Star, Moon and Sun directly.
type Ctx = CanvasRenderingContext2D;
const gold = "#ffdca0",
  ivory = "#fff7d6",
  ink = "#172038";
const tau = Math.PI * 2;

function line(c: Ctx, path: string, color = gold, weight = 3, fill?: string) {
  const p = new Path2D(path);
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  c.lineWidth = weight;
  c.strokeStyle = color;
  c.stroke(p);
}

function ring(c: Ctx, x: number, y: number, r: number, color: string, weight = 1.7) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.lineWidth = weight;
  c.strokeStyle = color;
  c.stroke();
}

function glow(c: Ctx, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "transparent");
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

function star(c: Ctx, x: number, y: number, size: number, color = ivory) {
  c.save();
  c.translate(x, y);
  c.scale(size / 100, size / 100);
  glow(c, 0, 0, 180, color);
  line(c, "M0 -100 Q7 -9 86 0 Q7 9 0 100 Q-7 9 -86 0 Q-7 -9 0 -100Z", color, 1, color);
  c.restore();
}

function stars(c: Ctx) {
  c.save();
  c.rotate(-0.46);
  for (const side of [-1, 1]) {
    c.beginPath();
    c.ellipse(side * 41, 0, 84, 62, 0, 0, tau);
    c.lineWidth = 1.8;
    c.strokeStyle = side < 0 ? "#ffd4a5" : "#c6f4ff";
    c.stroke();
  }
  star(c, -67, 0, 55, "#ffda95");
  star(c, 67, 0, 45, "#edfcff");
  c.restore();
}

function lamp(c: Ctx) {
  glow(c, 0, 0, 170, "#ff9e3688");
  ring(c, 0, -90, 29, "#f8c574", 6);
  line(c, "M-67 -64 L-49 67 L49 67 L67 -64 Z", gold, 4, "#60260a");
  const pane = c.createLinearGradient(0, -64, 0, 63);
  pane.addColorStop(0, "#b14d1d");
  pane.addColorStop(0.5, "#ffd679");
  pane.addColorStop(1, "#a2401a");
  c.fillStyle = pane;
  c.fill(new Path2D("M-55 -53L-38 55H38L55 -53Z"));
  line(c, "M-74 -63Q-46 -71 0 -98Q46 -71 74 -63Z M-49 67H49L65 82H-65Z", gold, 4, ink);
  line(c, "M0 -34L32 20H-32Z M0 34L-32 -20H32Z", ink, 3);
  star(c, 0, 0, 18);
}

function cup(c: Ctx, x: number, y: number, angle: number) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  const metal = c.createLinearGradient(-54, 0, 54, 0);
  for (const [i, s] of ["#6c330d", "#d78325", "#fae5a2", "#ad6526", "#683512"].entries())
    metal.addColorStop(i / 4, s);
  const bowl = new Path2D("M-44 -15Q-39 26 -6 29L-4 49L-28 59H28L4 49L6 29Q39 26 44 -15Z");
  c.fillStyle = metal;
  c.fill(bowl);
  c.strokeStyle = gold;
  c.lineWidth = 2.2;
  c.stroke(bowl);
  c.beginPath();
  c.ellipse(0, -15, 44, 10, 0, 0, tau);
  c.fillStyle = "#195860";
  c.fill();
  c.stroke();
  line(c, "M-35 -14Q0 -3 35 -14", "#c7ffff", 3);
  c.restore();
}

function pour(c: Ctx) {
  cup(c, -65, -68, 0.96);
  line(c, "M-28 -42 C44 -9 -4 17 63 59", "#82f6ff97", 15);
  line(c, "M-28 -42 C42 -10 -3 19 63 59", "#dcfffb", 5);
  line(c, "M-17 -43 C56 -14 10 15 71 49", "#fff9b2", 2);
  cup(c, 65, 69, -0.09);
  glow(c, 60, 50, 27, "#cdfff7d6");
}

// The bell on Judgement points down to the left. Keep the pennant
// hanging vertically, independent of the instrument's angle.
function trumpet(c: Ctx) {
  c.save();
  c.translate(4, -19);
  line(c, "M-17 10L49 -26L49 87Q19 80 -17 108Z", gold, 3.5, "#d7ba8c");
  line(c, "M-11 16L43 -14V78Q17 74 -11 96Z", ivory, 1.6, "#f6e6c5");
  line(c, "M15 18V75M-3 51L34 37", "#a2412c", 10);
  c.rotate(-0.55);
  const brass = c.createLinearGradient(0, -22, 0, 22);
  brass.addColorStop(0, "#98602c");
  brass.addColorStop(0.3, "#ffe194");
  brass.addColorStop(0.42, ivory);
  brass.addColorStop(0.6, "#daa255");
  brass.addColorStop(1, "#633013");
  const body = new Path2D("M-78 -45Q-46 -9 -9 -9L93 -6V6L-9 9Q-46 9 -78 45Z");
  c.fillStyle = brass;
  c.fill(body);
  c.lineWidth = 3;
  c.strokeStyle = gold;
  c.stroke(body);
  line(c, "M-10 -12V12 M45 -10V10 M93 -6L106 -13V13L93 6Z", ivory, 4, "#d29340");
  c.beginPath();
  c.ellipse(-78, 0, 16, 45, 0, 0, tau);
  c.fillStyle = "#65311b";
  c.fill();
  c.strokeStyle = gold;
  c.lineWidth = 6;
  c.stroke();
  line(c, "M-79 -37Q-96 0 -79 37", "#d39342", 3);
  line(c, "M-48 -14Q-28 -25 -10 -13", ivory, 2.5);
  c.restore();
}

// Each drawing is baked into the vista after the initial rise.
export function emblem(c: Ctx, card: number, radius: number) {
  c.save();
  c.scale(radius / 120, radius / 120);
  c.lineJoin = "round";
  c.lineCap = "round";
  switch (card) {
    case 0: // A feather carried away from the cliff.
      line(
        c,
        "M-101 93 Q-49 78 44 -57 M-59 60 Q-61 -79 90 -98 L78 -42 L55 -21 L71 -25 Q23 74 -59 60Z",
        gold,
        3.5,
        "#7b5536",
      );
      line(c, "M-63 62 Q-10 37 74 -83 M-13 22L22 11 M9 -4L20 -53", ivory, 3);
      break;
    case 1:
      line(c, "M0 0C-165 -194 -165 194 0 0S165 194 0 0", gold, 9);
      star(c, 0, 0, 32);
      break;
    case 2:
      line(c, "M15 -83A84 84 0 1 0 72 43A76 76 0 0 1 15 -83Z", ivory, 2, ivory);
      for (const x of [-110, 110]) {
        c.save();
        c.translate(x, 0);
        line(c, "M-9 -96V96H9V-96ZM-16 -97H16M-16 97H16", gold, 4, ink);
        c.restore();
      }
      star(c, 48, -32, 19);
      break;
    case 3: // Wheat, ripe and bending.
      for (const dir of [-1, 0, 1]) {
        c.save();
        c.translate(dir * 16, 88);
        c.rotate(dir * 0.54);
        line(c, "M0 0V-183", gold, 5);
        for (let i = 0; i < 6; i++) {
          c.translate(0, -25);
          line(c, "M0 0 Q-24 -5 -22 -31Q-1 -23 0 0Q24 -5 22 -31Q1 -23 0 0", ivory, 1, gold);
        }
        c.restore();
      }
      break;
    case 4:
      line(c, "M-79 44L-108 -58L-39 -16L0 -91L39 -16L108 -58L79 44ZM-79 63H79", gold, 6, "#984022");
      star(c, 0, 5, 24);
      break;
    case 5:
      for (const dir of [-1, 1]) {
        c.save();
        c.rotate(dir * 0.78);
        ring(c, 0, -78, 28, gold, 8);
        line(c, "M0 -48V98M0 94H28V76H0", gold, 8);
        c.restore();
      }
      break;
    case 6:
      stars(c);
      break;
    case 7:
    case 10:
      ring(c, 0, 0, 102, gold, 5);
      ring(c, 0, 0, 87, ivory);
      for (let i = 0; i < 8; i++) {
        c.rotate(tau / 8);
        line(c, "M0 21V89", gold, 4);
        star(c, 0, 96, 11);
      }
      ring(c, 0, 0, 20, gold, 5);
      if (card === 7)
        line(
          c,
          "M-125 -32L-88 0L-125 32 M-149 -32L-112 0L-149 32 M125 -32L88 0L125 32 M149 -32L112 0L149 32",
          ivory,
          4,
        );
      break;
    case 8: // A lion, calm under the infinity sign.
      line(
        c,
        "M0 -65L36 -60L78 -71L76 -26L101 16L71 21L83 58L0 117L-83 58L-71 21L-101 16L-76 -26L-78 -71L-36 -60Z",
        gold,
        3,
        "#81401e",
      );
      line(c, "M-58 -36Q0 -65 58 -36L45 23L18 71H-18L-45 23Z", ivory, 3, "#d4853c");
      line(c, "M-39 -12L-16 -5L-11 25M39 -12L16 -5L11 25M-11 25L0 34L11 25Z", ink, 5, ink);
      line(c, "M0 -93 C-56 -146 -56 -40 0 -93 S56 -40 0 -93", ivory, 5);
      break;
    case 9:
      lamp(c);
      break;
    case 11:
      line(c, "M-105 -38H105 M0 -77V89 M-46 90H46", gold, 6);
      for (const x of [-85, 85]) {
        c.save();
        c.translate(x, 0);
        line(c, "M-37 37L0 -38L37 37 M-37 37Q0 88 37 37Z", ivory, 3, gold);
        c.restore();
      }
      star(c, 0, -70, 27);
      break;
    case 12:
      line(c, "M-73 -101H75M0 -101V-41 M-46 -42L0 9L46 -42Z", gold, 5);
      ring(c, 0, 45, 52, gold);
      ring(c, 0, 45, 63, gold);
      star(c, 0, 45, 34);
      break;
    case 13:
      for (const dir of [-1, 1]) {
        c.save();
        c.scale(dir, 1);
        line(c, "M0 20Q-9 -42 111 -75Q130 -8 56 15Q98 41 62 78Q25 80 0 20Z", ivory, 3, "#3d4772");
        line(c, "M3 13L83 -40M4 17L68 9M9 28L51 59M0 0Q7 -48 26 -52", gold, 2);
        c.restore();
      }
      break;
    case 14:
      pour(c);
      break;
    case 15:
      for (const dir of [-1, 1]) {
        c.save();
        c.rotate(-0.73);
        c.scale(dir, dir);
        line(c, "M96 0A34 34 0 1 1 122 33H70A34 34 0 0 1 70 -33H90", gold, 9);
        line(c, "M13 7L-2 20M14 -5L0 -15", ivory, 4);
        c.restore();
      }
      break;
    case 20:
      trumpet(c);
      break;
    case 21:
      ring(c, 0, 0, 106, gold, 2);
      for (let i = 0; i < 24; i++) {
        c.rotate(tau / 24);
        line(c, "M-9 -106Q0 -119 12 -104Q-6 -94 -9 -106Z", ivory, 1, gold);
      }
      star(c, 0, 0, 75);
      break;
  }
  c.restore();
}

export function glints(
  c: Ctx,
  card: number | null,
  t: number,
  x: number,
  y: number,
  radius: number,
  ratio: number,
) {
  if (card !== 6 && card !== 9 && card !== 14 && card !== 1 && card !== 20) return;
  c.save();
  c.translate(x, y);
  c.scale((radius * ratio) / 120, radius / 120);
  const phase = t * 1.64;
  if (card === 20) {
    star(c, 41, -51, 12 + Math.sin(phase * 2) * 5);
    c.translate(4, -19);
    c.rotate(-0.55);
    for (let i = 0; i < 2; i++) {
      const u = (t * 0.66 + i / 2) % 1;
      c.save();
      c.globalAlpha *= Math.sin(u * Math.PI) * 0.85;
      c.translate(-98 - u * 38, 0);
      line(c, "M0 -30Q-15 0 0 30", ivory, 3);
      c.restore();
    }
  } else if (card === 6) {
    for (const side of [-1, 1]) star(c, side * 60, -side * 30, 20 + Math.sin(phase * 2 + side) * 9);
  } else if (card === 9) {
    glow(c, 0, 0, 98 + Math.sin(phase) * 14, "#ffe5948a");
    star(c, 0, 0, 13 + Math.sin(phase * 3) * 6);
  } else if (card === 14) {
    for (let i = 0; i < 6; i++) {
      const v = (t * 1.06 + i / 6) % 1,
        u = 1 - v;
      const sx = -28 * u * u * u + 132 * u * u * v - 12 * u * v * v + 63 * v * v * v;
      star(c, sx, -42 + 101 * v, 4 + Math.sin(Math.PI * v) * 4);
    }
  } else star(c, 123 * Math.sin(phase), -56 * Math.sin(phase * 2), 14);
  c.restore();
}
