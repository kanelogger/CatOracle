import type { Method } from "@/lib/game";
import { jawArc, mouths } from "./rig-motion";
import { listenForCall } from "./cat-voice";

// Measured 50 ms RMS windows of the four local calls, normalized per clip.
// No microphone input. The quiet tail of the black cat's call is a purr.
const levels = {
  lot: [2, 4, 8, 7, 8, 9, 10, 10, 9, 10, 8, 6, 1, 0],
  coins: [0, 2, 4, 6, 8, 10, 10, 9, 9, 8, 8, 8, 8, 8, 7, 6, 6, 3, 0],
  tarot: [1, 3, 3, 2, 2, 2, 1, 2, 2, 1, 2, 1, 1, 1, 1, 0, 1, 0, 0, 0, 8, 10, 8, 7, 6, 4, 6, 7, 5, 6, 4, 1, 0],
  chirp: [0, 0, 1, 1, 2, 2, 4, 6, 7, 10, 7, 4, 3, 2, 2, 2, 2, 1, 0],
};
type Clip = keyof typeof levels;
// Lead-in is embedded in the WAVs so playback can start in the original
// user gesture. Keep the first syllable clear of the camera's focus pull.
const lead = { lot: 0.25, coins: 0.25, tarot: 0.35, chirp: 0 };
export function callAperture(clip: Clip, seconds: number) {
  seconds -= lead[clip];
  if (seconds <= 0) return 0;
  const sample = levels[clip];
  const position = seconds * 20;
  const i = Math.floor(position);
  const w = position - i;
  // The jaw moves more slowly than small fluctuations in a syllable.
  function avg(j: number) {
    return ((sample[j - 1] ?? 0) + 2 * (sample[j] ?? 0) + (sample[j + 1] ?? 0)) / 40;
  }
  return (avg(i) * (1 - w) + avg(i + 1) * w) * (clip === "chirp" ? 0.72 : 1);
}

function paint(ctx: CanvasRenderingContext2D, method: Method, open: number) {
  // The jaw hinges behind the whisker pads. Keep the upper lip in place
  // while the lower rim follows a shallow arc down and back.
  const shape = mouths[method];
  const black = method === "coins";
  // The lower curve reaches 1.28 h. Allow two pixels of exposed inner
  // lip at full opening, above the chin's projected arc.
  const w = shape.width * (0.63 + 0.37 * open),
    h = black ? (jawArc(open).opening + 2 * open) / 1.28 : 57 * Math.sin(0.295 * open);
  ctx.save();
  ctx.scale(2, 2);
  ctx.translate(method === "lot" ? 29.5 : 42, method === "lot" ? 42.5 : 29);
  ctx.rotate(shape.angle);
  ctx.globalAlpha = Math.min(1, open * 4);
  const corners = h * (black ? 0.31 : 0.44);
  ctx.beginPath();
  ctx.moveTo(-w, corners);
  ctx.quadraticCurveTo(-w * 0.4, h * 0.47, 0, 0);
  ctx.quadraticCurveTo(w * 0.35, h * 0.47, w, corners);
  ctx.bezierCurveTo(w * 0.6, h * 0.75, w * 0.5, h * 1.28, 0, h * 1.28);
  ctx.bezierCurveTo(-w * 0.48, h * 1.28, -w * 0.7, h * 0.75, -w, corners);
  const shade = ctx.createLinearGradient(0, 0, 0, h * 1.3);
  shade.addColorStop(0, black ? "#060406" : "#0e0303");
  shade.addColorStop(0.55, black ? "#180c0f" : "#290c0e");
  shade.addColorStop(1, black ? "#361c20" : "#6e3536");
  ctx.fillStyle = shade;
  ctx.fill();
  ctx.strokeStyle = method === "coins" ? "#090507" : "#462018d6";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.clip();
  // A short view of the tongue inside the mouth. Its rounded top catches
  // a little reflected light; the rest is shaded by the upper lip.
  const tongue = ctx.createRadialGradient(-0.15 * w, h * 1.1, 0, 0, h * 1.28, w * 0.57);
  tongue.addColorStop(0, black ? "#965651" : "#d58184");
  tongue.addColorStop(0.58, black ? "#673433" : "#98444e");
  tongue.addColorStop(1, black ? "#32181b" : "#42131c");
  ctx.fillStyle = tongue;
  ctx.beginPath();
  if (black) {
    // On the dark muzzle only the top of the tongue clears the lower lip.
    // Let it recede into shadow before the jaw closes.
    ctx.globalAlpha *= Math.max(0, Math.min(1, (open - 0.14) / 0.56));
    ctx.ellipse(0, 1.38 * h, 0.59 * w, (0.38 + 0.18 * open) * h, 0, 0, 2 * Math.PI);
  } else ctx.ellipse(0, 1.34 * h, 0.62 * w, 0.55 * h, 0, 0, 2 * Math.PI);
  ctx.fill();
  if (open > 0.48) {
    ctx.globalAlpha = Math.min(black ? 0.52 : 0.86, (open - 0.48) * 1.9);
    ctx.fillStyle = "#f3d8aa";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * w * 0.73, 0);
      ctx.quadraticCurveTo(side * w * 0.69, h * 0.49, side * w * 0.5, h * 0.68);
      ctx.lineTo(side * w * 0.48, 0);
      ctx.fill();
    }
  }
  if (black) {
    // The whisker pads shade the roots of the teeth, while the lower lip
    // occludes the underside of the tongue. Reuse the mouth's clip.
    const lip = ctx.createLinearGradient(0, 0, 0, 1.28 * h);
    lip.addColorStop(0, "#050305e6");
    lip.addColorStop(0.49, "#0e06081a");
    lip.addColorStop(0.82, "#12070a00");
    lip.addColorStop(1, "#090405e0");
    ctx.globalAlpha = Math.min(1, open * 4);
    ctx.fillStyle = lip;
    ctx.fillRect(-w, 0, 2 * w, 1.28 * h);
  }
  ctx.restore();
}

export function animateCall(
  canvas: HTMLCanvasElement,
  method: Method,
  onStart: () => void,
  moveJaw: (open: number) => void,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  let frame = 0;
  const clear = () => ctx.clearRect(0, 0, canvas.width, canvas.height);
  const unsubscribe = listenForCall(method, ({ audio, clip }) => {
    cancelAnimationFrame(frame);
    onStart();
    const draw = () => {
      clear();
      if (audio.paused || audio.ended || audio.currentTime > lead[clip] + levels[clip].length / 20) {
        moveJaw(0);
        return;
      }
      const open = callAperture(clip, audio.currentTime);
      moveJaw(open);
      if (open > 0.045) paint(ctx, method, open);
      frame = requestAnimationFrame(draw);
    };
    draw();
  });
  return () => {
    unsubscribe();
    moveJaw(0);
    cancelAnimationFrame(frame);
    clear();
  };
}
