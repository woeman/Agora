# Agora shop paintings

These three one-star images come from the user-provided `Agora-Nine-Shop-Cards(1).zip`, using its clean `Paintings/` files. Each is the complete original composition, resized from 1536 × 1024 to 768 × 512 and encoded as WebP at quality 84. No names, prices, rank badges or borders are baked into the images.

`bestiary/modes/js/shop-art.js` selects these images explicitly for ordinary one-star shop offers and their inspection view. Other modes and owned-unit portraits continue to use their existing artwork.

| File | Source | Size |
|---|---|---:|
| `girtablilu-1.webp` | `Paintings/girtablilu-1.png` | 56,476 bytes |
| `pazuzu-1.webp` | `Paintings/pazuzu-1.png` | 46,212 bytes |
| `humbaba-1.webp` | `Paintings/humbaba-1.png` | 88,516 bytes |

The shop uses CSS focal positions and scale to fit the narrow card; the inspection view can show the full painting. A failed image load falls back to the existing portrait painting. Two- and three-star artwork must be selected only for a corresponding owned rank, a deliberate gallery selection or a labelled upgrade preview.
