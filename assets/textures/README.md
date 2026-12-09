# FWF textures

| File | Wired to | Size |
| --- | --- | --- |
| `fwf-spark.png` | Pyro + sparkler particle sprite (swapped in over the canvas version when it loads) | 128×128 RGBA |
| `fwf-floor-paws.png` | Arena floor texture (swapped in over the canvas floor texture) | 1024×1024 |
| `fwf-banner.png` | Gold FWF banner on the commentator-table cloth, ring-facing side | 1024×320 |
| `fwf-logo.png` | Gold FWF + paw wordmark — character select header + winner panel (`<img>`, hidden if the file is missing) | 1024×1024 |
| `fwf-poster.png` | Empty arena poster art — character select screen background, dimmed under a dark gradient | 1280×853 |
| `fwf-belt.png` | Championship belt (gold plates, red strap, paw buckle) — King of the Ring champion marker on the select screen | 1200×400 |
| `fwf-crowd-banner.png` | Red/gold FWF banner hung on the front barricade (swapped in over the canvas version when it loads) | 1600×534 |

The logo, poster, belt, and crowd-banner art was generated Dec 9, 2026 (no cats
in any of it — the cats are Kyle's real cats, only their GLBs ever depict them).
The spark/floor/banner rows above are generated artwork (PIL, Dec 9, 2026 — same designs as the
canvas textures built into `fwf-arena.html`). Kyle replaces any of them with
his real textures at the **same path and name** — no code change needed; if
a file is missing the game keeps the canvas version (or, for the logo, hides
the image and keeps the text header).

Regenerate the placeholders with `/tmp/gen_fwf_assets.py` (kept on the
build machine, not in the repo).
