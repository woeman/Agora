# Bestiary card paintings

The shop, inspection panels and Bestiary use the same entries in
[cardCatalogue](../../modes/js/portraits.js). Each entry specifies one painting
for the champion or one per star, plus its focal point. The Unity importer
reads the same catalogue. Ranks, prices and decorations remain separate.

The 28 playable champions and six additional illustrated studies use
`../paintings/<id>-<rank>.jpg`. These square textures are taken directly from
Agora's original concept paintings and rank sheets. The other 71 illustrations
use their existing 3:2 paintings in `../portraits/`. For new artwork, use a
fresh asset path and check the eyes at both shop and gallery sizes.

The files here predate the catalogue. The Nocturne sheet supplies player
emblems. Neither these files, the model plates nor older cutouts are loading
or error substitutes. The inline compass stays in place until the correct
image has decoded. A failed download leaves the compass in place.

Run `node tools/test-sapphire-arena.mjs` from the repository root to check
card assignments, artwork availability, rank changes and the loading guard.
