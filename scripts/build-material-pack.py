"""Validate the 上玄月 material library and regenerate its manifests.

Runtime art stays in public. Preview-only plates and metadata live in docs. Run after editing cards or ritual plates:

    python3 scripts/build-material-pack.py
"""

import hashlib
import json
import os
from pathlib import Path
import re
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public/art"
ART = ROOT / "docs/art-reference/art"
def manifest_file(path):
    # Resolve relative to the manifest, including shared public masters.
    return Path(os.path.relpath(path, ART / path.parent.name)).as_posix()


SLUGS = ["fool", "magician", "high-priestess", "empress", "emperor", "hierophant", "lovers", "chariot", "strength", "hermit", "wheel-of-fortune", "justice", "hanged-man", "death", "temperance", "devil", "tower", "star", "moon", "sun", "judgement", "world"]
NUMERALS = ["0", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX", "XXI"]
CONTENT = re.findall(r'^  \["([^"]+)", "([^"]+)", "([^"]+)", "([^"]+)", "([^"]+)"\]', (ROOT / "src/lib/ritual/tarot.ts").read_text(), re.M)
assert len(CONTENT) == len(SLUGS) == 22


def frame_centers(image):
    """Read the actual inner horizontal cartouche rules, rather than guess an offset."""
    rgb = image.convert("RGB")
    def boundary(start, end, near):
        groups = []
        for y in range(start, end):
            count = sum(1 for x in range(455, 570) if (lambda p: p[0] < 185 and p[1] < 150 and p[2] < 105)(rgb.getpixel((x, y))))
            if count > 80:
                if groups and y == groups[-1][-1] + 1:
                    groups[-1].append(y)
                else:
                    groups.append([y])
        if not groups:
            raise ValueError(f"Cannot locate cartouche rule in rows {start}..{end}")
        return min(groups, key=lambda group: abs((group[0] + group[-1]) / 2 - near))
    top_upper = boundary(12, 32, 18)
    top_lower = boundary(48, 76, 68)
    bottom_upper = boundary(1412, 1435, 1419)
    bottom_lower = boundary(1480, 1501, 1495)
    return {
        "numberCenter": [512, (top_upper[0] + top_upper[-1] + top_lower[0] + top_lower[-1]) / 4],
        "titleCenter": [512, (bottom_upper[0] + bottom_upper[-1] + bottom_lower[0] + bottom_lower[-1]) / 4],
    }


cards = []
for index, (slug, content) in enumerate(zip(SLUGS, CONTENT)):
    path = PUBLIC / "tarot" / f"tarot-{index:02d}-{slug}.webp"
    with Image.open(path) as image:
        image.load()
        assert image.size == (1024, 1536), (path, image.size)
        frame = frame_centers(image)
    assert (ART / "tarot" / path.name).with_suffix(".webp.json").is_file(), path
    assert (ART / "tarot" / path.name).with_suffix(".analysis.md").is_file(), path
    name, english, cat_name, upright, reversed_meaning = content
    cards.append({
        "index": index, "numeral": NUMERALS[index], "name": name,
        "english": english, "legacyCatName": cat_name, "uprightMeaning": upright,
        "reversedMeaning": reversed_meaning,
        "file": manifest_file(path),
        "promptSidecar": path.name + ".json",
        "analysis": path.with_suffix(".analysis.md").name,
        "size": [1024, 1536], **frame,
        "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
    })

ritual = []
plates = [p for base in (ART, PUBLIC) for p in (base / "ritual-v1").glob("*.webp")]
assert len(plates) == len({p.name for p in plates}) == 7, plates
for path in sorted(plates, key=lambda p: p.name):
    assert (ART / "ritual-v1" / (path.name + ".json")).is_file(), path
    with Image.open(path) as image:
        image.load()
        bounds = image.getchannel("A").point(lambda value: 255 if value > 128 else 0).getbbox() if image.mode == "RGBA" else None
        ritual.append({"id": path.stem, "file": manifest_file(path),
                       "size": list(image.size), "hasAlpha": image.mode == "RGBA", "visibleBounds": bounds,
                       "promptSidecar": path.name + ".json"})

typography = {"font": "Noto Serif SC Medium", "fontFile": "../../../../public/fonts/noto-serif-sc-cards.ttf",
              "stylesheet": "../card-labels.css", "alignmentScript": "../card-labels.js",
              "alignment": "Each measured cartouche center plus visible-glyph optical correction"}
tarot_manifest = {"version": 1, "date": "2026-11-14", "count": 22, "generator": "built-in image_gen",
                  "referenceSource": "https://tarot.closeai.moe/", "labelTypography": typography, "cards": cards}
(ART / "tarot/manifest.json").write_text(json.dumps(tarot_manifest, ensure_ascii=False, indent=2) + "\n")
artwork_rows = [{"src": "/art/tarot/" + Path(card["file"]).name, "numberY": card["numberCenter"][1], "titleY": card["titleCenter"][1]} for card in cards]
(ROOT / "src/lib/ritual/artwork.ts").write_text("// Generated from docs/art-reference/art/tarot/manifest.json by scripts/build-material-pack.py.\nexport const TAROT_ARTWORK = " + json.dumps(artwork_rows, ensure_ascii=False, indent=2) + " as const;\n")
ritual_manifest = {"version": 1, "date": "2026-11-14", "assets": ritual,
                   "shadows": ["coin-shadow.svg", "tube-shadow.svg"],
                   "cardBack": "Paired 180-degree cats, clouds and vines; no directional title or number strip"}
(ART / "ritual-v1/manifest.json").write_text(json.dumps(ritual_manifest, ensure_ascii=False, indent=2) + "\n")
audio = json.loads((ROOT / "docs/art-reference/audio/ritual/manifest.json").read_text())
for sound in audio["assets"]:
    assert (ART.parent / "audio/ritual" / sound["file"]).is_file(), sound
catalog = {"date": "2026-11-14", "cards": cards, "ritual": ritual, "audio": audio["assets"],
           "appIntegrated": True, "soundDefault": False}
(ART / "materials-v1-data.js").write_text("window.SHANGXUANYUE_MATERIALS = " + json.dumps(catalog, ensure_ascii=False) + ";\n")
web_bytes = sum(path.stat().st_size for path in [*plates, *(PUBLIC / "tarot").glob("*.webp")])
(ART / "materials-v1-manifest.json").write_text(json.dumps({
    "version": 1, "date": catalog["date"], "tarot": "tarot/manifest.json",
    "ritual": "ritual-v1/manifest.json", "audio": "../audio/ritual/manifest.json",
    "preview": "materials-v1.html", "appIntegrated": True,
    "counts": {"tarotCards": 22, "ritualRasterAssets": len(ritual), "shadowVectors": 2, "soundEffects": 3},
    "webImageBytes": web_bytes,
}, ensure_ascii=False, indent=2) + "\n")
print(f"Validated 22 cards + {len(ritual)} object plates; {web_bytes:,} bytes of WebP.")
for card in cards:
    print(f"{card['index']:02d} {card['name']} cartouche centers {card['numberCenter'][1]} / {card['titleCenter'][1]}")
