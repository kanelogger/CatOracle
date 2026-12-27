/* Center the visible letterforms as well as their line boxes. */
(async () => {
  await document.fonts.load('500 100px "Tarot Card Song"');
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return;

  for (const label of document.querySelectorAll(".face .number, .face .title")) {
    const text = label.textContent.trim();
    const style = getComputedStyle(label);
    context.font = `${style.fontStyle} ${style.fontWeight} 100px ${style.fontFamily}`;
    const metrics = context.measureText(text);
    const ink = document.createElement("span");
    ink.className = "card-label-text";
    ink.textContent = text;
    const x = (metrics.width + metrics.actualBoundingBoxLeft - metrics.actualBoundingBoxRight) / 200;
    const y = (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent
      - metrics.fontBoundingBoxAscent + metrics.fontBoundingBoxDescent) / 200;
    ink.style.setProperty("--ink-x", `${x}em`);
    ink.style.setProperty("--ink-y", `${y}em`);
    label.replaceChildren(ink);
  }
})();
