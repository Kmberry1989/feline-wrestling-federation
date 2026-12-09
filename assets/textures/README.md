# FWF textures

| File | Wired to | Size |
| --- | --- | --- |
| `fwf-spark.png` | Pyro + sparkler particle sprite (swapped in over the canvas version when it loads) | 128×128 RGBA |
| `fwf-floor-paws.png` | Arena floor texture (swapped in over the canvas floor texture) | 1024×1024 |
| `fwf-banner.png` | Gold FWF banner on the commentator-table cloth, ring-facing side | 1024×320 |

All three are generated artwork (PIL, Dec 9, 2026 — same designs as the
canvas textures built into `fwf-arena.html`). Kyle replaces any of them with
his real textures at the **same path and name** — no code change needed; if
a file is missing the game keeps the canvas version.

Regenerate the placeholders with `/tmp/gen_fwf_assets.py` (kept on the
build machine, not in the repo).
