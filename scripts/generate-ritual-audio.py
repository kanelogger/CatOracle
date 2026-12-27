"""Make quiet, original ritual Foley with modal synthesis; no external samples."""

from array import array
import json
import math
from pathlib import Path
import random
import wave

RATE = 44100
OUT = Path(__file__).resolve().parents[1] / "docs/art-reference/audio/ritual"
OUT.mkdir(parents=True, exist_ok=True)


def impact(track, start, gain, frequencies, decay, seed):
    rng = random.Random(seed)
    offset = round(start * RATE)
    for i in range(min(round(0.45 * RATE), len(track) - offset)):
        t = i / RATE
        onset = 1 - math.exp(-t / 0.00035)
        modes = sum(
            math.sin(math.tau * frequency * t) * math.exp(-t / (decay / (1 + j * 0.3))) / (j + 1)
            for j, frequency in enumerate(frequencies)
        )
        contact = rng.uniform(-1, 1) * math.exp(-t / 0.0016) * 0.2
        track[offset + i] += gain * onset * (modes + contact)


def save(name, samples, label, method):
    fade = min(round(0.025 * RATE), len(samples))
    for index in range(fade):
        samples[-1 - index] *= index / fade
    peak = max(abs(value) for value in samples) or 1
    # Modest asset peak; final playback still has its own user-controlled gain.
    gain = 0.24 / peak
    pcm = array("h", (round(value * gain * 32767) for value in samples))
    with wave.open(str(OUT / (name + ".wav")), "wb") as file:
        file.setnchannels(1)
        file.setsampwidth(2)
        file.setframerate(RATE)
        file.writeframes(pcm.tobytes())
    return {
        "id": name, "label": label, "file": name + ".wav",
        "durationSeconds": len(samples) / RATE, "sampleRate": RATE,
        "peakDbfs": round(20 * math.log10(0.24), 2),
        "origin": "Original procedural synthesis; no recordings or third-party samples",
        "method": method, "defaultEnabled": False,
    }


records = []
wood = [0.0] * round(1.05 * RATE)
for index, (time, gain) in enumerate([(0.03, 0.6), (0.14, 0.45), (0.23, 0.7), (0.35, 0.5), (0.48, 0.65), (0.61, 0.38), (0.73, 0.2)]):
    impact(wood, time, gain, [940, 1710, 2860, 4330], 0.028, 110 + index)
records.append(save("bamboo-shake", wood, "竹签轻响", "Seven irregular, rapidly damped wood-resonance contacts"))

coin = [0.0] * round(0.95 * RATE)
for index, (time, gain) in enumerate([(0.03, 0.8), (0.085, 0.55), (0.17, 0.7), (0.28, 0.4), (0.41, 0.23), (0.57, 0.1)]):
    impact(coin, time, gain, [2210, 3437, 5171, 7411, 9823], 0.105, 210 + index)
records.append(save("coin-settle", coin, "铜钱落定", "Six decreasing inharmonic bronze impacts; dry, short resonance"))

rng = random.Random(310)
paper = [0.0] * round(0.48 * RATE)
low = 0.0
for index in range(len(paper)):
    t = index / RATE
    white = rng.uniform(-1, 1)
    low = 0.79 * low + 0.21 * white
    envelope = math.sin(math.pi * min(t / 0.34, 1)) ** 2 if t < 0.34 else 0
    flutter = 0.75 + 0.25 * math.sin(math.tau * 36 * t)
    paper[index] = low * envelope * flutter + (white - low) * envelope * 0.06
records.append(save("card-turn", paper, "纸牌翻动", "Band-limited paper friction noise with one soft, shaped flutter"))

(OUT / "manifest.json").write_text(json.dumps({
    "generator": "scripts/generate-ritual-audio.py", "assets": records,
    "playback": "Explicit user activation only; default off; no looping background audio",
}, ensure_ascii=False, indent=2) + "\n")
print("Created", len(records), "original sound effects in", OUT)
