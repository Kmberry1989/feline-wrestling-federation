# FWF sound effects — PLACEHOLDERS

Every `.mp3` here is a **procedurally generated placeholder** (tones + filtered
noise, rendered Dec 9, 2026). They are clearly audible but obviously not real
recordings. Kyle replaces them with his real files at the **same path and
name** — no code change needed; the game tries the file first and falls back
to a WebAudio synth version of the same sound if a file is missing.

## Sound banks

`playBank(bank, cat)` picks a **random** file from that bank (never the same
file twice in a row), with a ~1 s per-cat vocal cooldown so cat sounds never
spam. The bank lists live in `SFX_BANKS` in `fwf-arena.html` — **to add a 4th
variant, drop the file in and add one line to that list**; nothing else
changes. To replace a placeholder, drop Kyle's real recording (his real
hissing / meowing / yowling / growling / bell) at the same path and name.

| Bank | Files | Synth fallback |
| --- | --- | --- |
| `bell` | `bell/bell-start.mp3`, `bell/bell-end.mp3` | struck sine + harmonics with decay |
| `meow` | `cats/meow-1.mp3`, `cats/meow-2.mp3`, `cats/meow-3.mp3` | pitch-glide oscillator |
| `hiss` | `cats/hiss-1.mp3`, `cats/hiss-2.mp3`, `cats/hiss-3.mp3` | filtered white noise |
| `yowl` | `cats/yowl-1.mp3`, `cats/yowl-2.mp3` | longer pitch glide with vibrato |
| `growl` | `cats/growl-1.mp3`, `cats/growl-2.mp3` | low sawtooth + noise rumble |

## Action -> bank map

| Action | Sound |
| --- | --- |
| Match start | bell x1 (`bell-start`) |
| Match end / KO / win | bell x3 (`bell-end`, 550 ms apart) + crowd cheer |
| Entrance taunt | random meow (the entering cat) |
| Pounce launch | whoosh + random meow (the pouncer) |
| Grab | random hiss (the grabbed cat) |
| Throw / grab-and-toss | random yowl (the thrown cat) |
| Hard landing / slam | impact or slam + random yowl (the landing cat, hard impacts only) |
| Block (bracing up) | random hiss |
| Pin count tick | referee beep (`count-beep.mp3`, synth fallback) |
| Victory | random meow (the winner) + crowd cheer + victory fanfare (`fanfare.mp3`) |
| Being pinned / low HP | random growl (pinned cat; crossing the 30% HP line) |

## One-shot files

| File | Used for | Length |
| --- | --- | --- |
| `themes/moxie.mp3` | Moxie's entrance theme (loops) | 8.0 s, driving minor, 120 BPM |
| `themes/mabel.mp3` | Mabel's entrance theme (loops) | 8.0 s, 3/4 time, 90 BPM |
| `themes/margo.mp3` | Margo's entrance theme (loops) | 6.9 s, slow smooth, 70 BPM |
| `crowd-cheer.mp3` | Crowd cheer swell (taunts, pins, wins) | 3.0 s |
| `impact.mp3` | Pounce / throw impact thud | 0.4 s |
| `slam.mp3` | Hard slam (big throw impacts) | 0.8 s |
| `bell.mp3` | Ring bell (legacy single file, kept for compatibility) | 2.0 s |
| `pyro.mp3` | Pyro boom | 1.5 s |
| `whoosh.mp3` | Pounce / throw whoosh (band-passed noise sweep) | 0.35 s |
| `count-beep.mp3` | Referee beep on each pin-count tick (`playBell('tick')`) | 0.15 s |
| `fanfare.mp3` | Victory fanfare on the win (`celebrateWin`) | 2.1 s |

Notes:

- Entrance themes loop while the cat walks in. Keep replacements loop-clean
  (exact bars) or the loop seam will click.
- Break sounds (`break-cardboard`, `break-wood`, `break-ceramic`,
  `break-glass`, `break-metal`, `break-cups`) have slots in `SFX_DEFS` but
  **no `.mp3` files yet** — they are synth-only until a recording is dropped
  at `assets/sfx/break-<material>.mp3`.
- Regenerate the placeholders with `/tmp/gen_fwf_assets.py` and
  `/tmp/gen_fwf_sfx2.py` (kept on the build machine, not in the repo).
- Full map of everything replaceable: [`assets/ASSET_SLOTS.md`](../ASSET_SLOTS.md).
