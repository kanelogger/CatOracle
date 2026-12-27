(() => {
  const data = window.SHANGXUANYUE_MATERIALS;
  const deck = document.getElementById("deck");
  for (const card of data.cards) {
    const figure = document.createElement("figure");
    const face = document.createElement("div");
    face.className = "face";
    for (const [kind, center] of [["number", card.numberCenter], ["title", card.titleCenter]]) {
      face.style.setProperty(`--${kind}-x`, `${center[0] / 1024 * 100}%`);
      face.style.setProperty(`--${kind}-y`, `${center[1] / 1536 * 100}%`);
    }
    const link = document.createElement("a");
    link.href = `tarot/${card.file}`;
    const image = document.createElement("img");
    image.src = link.href;
    image.width = 1024;
    image.height = 1536;
    image.alt = `${card.name}猫塔罗卡面`;
    link.append(image);
    face.append(link);
    for (const [kind, text] of [["number", card.numeral], ["title", card.name]]) {
      const label = document.createElement("span");
      label.className = kind;
      label.textContent = text;
      face.append(label);
    }
    const caption = document.createElement("figcaption");
    caption.textContent = card.english;
    const links = document.createElement("div");
    links.className = "card-links";
    for (const [label, path] of [["图意", card.analysis], ["提示词", card.promptSidecar]]) {
      const anchor = document.createElement("a");
      anchor.href = `tarot/${path}`;
      anchor.textContent = label;
      links.append(anchor);
    }
    figure.append(face, caption, links);
    deck.append(figure);
  }

  const sticks = document.getElementById("sticks");
  const stickHeights = [1, 6, -2, 8, -5, 2, -4, 5, -1, 7, 3, 10];
  for (let index = 0; index < 12; index++) {
    const rod = document.createElement("span");
    rod.className = "rod";
    rod.style.cssText = `--i:${index};--left:${6 + index * 3.05}%;--top:${stickHeights[index]}%;--angle:${(index - 5.5) * 3.2}deg`;
    const image = document.createElement("img");
    image.src = "../../../public/art/ritual-v1/lot-stick.webp";
    image.alt = "";
    rod.append(image);
    sticks.append(rod);
  }
  const layerFiles = document.getElementById("layer-files");
  const layerNames = {"lot-tube-body":"空筒后层", "lot-tube-front":"筒口前层", "lot-stick":"独立签条", "coin-head":"铜钱字面", "coin-tail":"铜钱背面", "coin-edge":"铜钱侧边", "card-back":"双向牌背"};
  for (const asset of data.ritual) {
    const anchor = document.createElement("a");
    anchor.href = `ritual-v1/${asset.file}`;
    anchor.textContent = layerNames[asset.id];
    layerFiles.append(anchor);
  }

  const status = document.getElementById("sound-status");
  const enabled = document.getElementById("sound-enabled");
  const audio = new Map();
  let currentAudio;
  function play(id) {
    if (!enabled.checked) {
      status.textContent = "音效默认关闭，开启后可试听。";
      return;
    }
    currentAudio?.pause();
    let sound = audio.get(id);
    if (!sound) {
      sound = new Audio(`../audio/ritual/${id}.wav`);
      sound.volume = 0.7;
      audio.set(id, sound);
    }
    currentAudio = sound;
    sound.currentTime = 0;
    sound.play().then(() => { status.textContent = "正在试听，所有声音均为短促合成音效。"; }).catch(() => { status.textContent = "声音未能播放，可在音效清单中打开原文件。"; });
    sound.onended = () => { status.textContent = "试听完成。"; };
  }
  enabled.addEventListener("change", () => { if (!enabled.checked) currentAudio?.pause(); status.textContent = enabled.checked ? "音效已开启，仅在点击预览时播放。" : "音效已关闭。"; });
  document.querySelectorAll("[data-sound]").forEach(button => button.addEventListener("click", () => play(button.dataset.sound)));
  const shake = document.getElementById("shake");
  const tube = document.getElementById("tube-stack");
  shake.addEventListener("click", () => {
    shake.disabled = true;
    tube.classList.add("playing");
    if (enabled.checked) play("bamboo-shake");
    setTimeout(() => { tube.classList.remove("playing"); shake.disabled = false; }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 50 : 1800);
  });
  let rotated = false;
  document.getElementById("rotate-back").addEventListener("click", () => {
    rotated = !rotated;
    document.getElementById("card-back").style.transform = rotated ? "rotate(180deg)" : "rotate(0deg)";
    if (enabled.checked) play("card-turn");
  });
})();
