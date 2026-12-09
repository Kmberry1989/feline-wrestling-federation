# FWF cat models — PERMANENT ROSTER + 4TH SLOT

## The permanent three — they stay, for sure

- `Moxie.glb` — the player (first cat loaded)
- `Mabel.glb`
- `Margo.glb`

These three are the FWF roster, not stand-ins. They auto-load at startup and
are never replaced. Future cats are **additions**, not replacements.

## The 4th slot — how to add a cat

The ring holds max 4 cats. One slot is open:

1. In the game, use the file picker or drag-and-drop a cat `.glb` onto the
   page. The first cat loaded is the player; a mid-match load waits at
   ringside and joins the next match.
2. To make a new cat auto-load like the permanent three, drop its `.glb`
   in this folder and add one line to the `PERMANENT_CATS` list in
   `fwf-arena.html` (it will get a neutral entrance until an entry is added
   to `ENTRANCE_CONFIGS`).

Do **not** add a fake/placeholder cat GLB here — placeholders are docs and
slots only. A real cat GLB is either Kyle's file or nothing.

Cat requirements: a rigged `.glb` (Mixamo-style rig preferred; the game
retargets the pooled animation clips onto it). DRACO-compressed files work —
the loader already wires the DRACO decoder.
