FWF plant placeholders v1 (Kyle, Dec 14 2026)
POTTED PLANT: KEEP AS-IS. Kyle said it looks good. No placeholder, do not replace.
These are the OTHER plants. Replace any file, keep name + whole/piece_01.. structure,
origins at each piece's own centre, +Y up, metres. Drop finished GLBs in assets/props/
(same filenames) and tell Muse to wire them - loader not wired yet for these, game
currently builds them procedurally, so nothing breaks if files are absent.

prop-flower-bed.glb  2.0 x 1.05 x 1.15 m, 7 pieces. One segment of garden flower beds
  (north+south fence, match garden + hub garden + viewer). Soil strip, leaf blobs, blooms.
  Materials: soil, leaf, leafDark, rosePink/Yellow/White/Purple/Orange. Texture slot: leaf blob / soil.
prop-rose-bush.glb   ~1.1 x 1.25 x 1.1 m, 4 pieces. Fence roses / bed accent (garden+hub).
  Materials: leaf, leafDark, rose*. Texture slot: foliage.
prop-grass-tuft.glb  0.32 x 0.48 x 0.32 m, 1 piece. Instanced x160 swaying in garden+hub.
  Keep low-poly (instanced). Materials: grass, leafLight.
prop-tree.glb        ~5.7 x 8.1 x 4.6 m, 5 pieces. NW garden tree (match+hub+viewer),
  trunk r0.34-0.5 h4.6, 4 canopy balls. Collision is trunk only. Materials: trunk, leaf, leafDark.
prop-mini-tree.glb   0.84 x 1.51 x 0.84 m, 3 pieces. Seasonal (December) kitchen island tree.
  Materials: trunk, pine, goldStar, rose* ornaments.
prop-wreath.glb      1.38 x 1.38 x 0.34 m, 1 piece. Seasonal fridge wreath, faces +Z.
  Materials: pine, berry.

Texture slots already in repo: assets/textures/props/plant.webp (potted foliage, KEEP),
assets/textures/garden-grass.webp, assets/textures/garden-fence.webp (roses painted in).
