# Sapphire Night: the celestial court art pass

Requested by Will on 15 December 2026 as a refinement of the open PR #162.
The brief is a highly detailed, mature dark fantasy court and an exceptionally
ornate interface, while retaining the usable phone board and native controls.

## Visual direction

Cloudy lapis, blackened silver, faded ivory, opal, dark basalt and small pools of
warm firelight. The court and interface share stepped crowns, winged palmettes,
eight-pointed rosettes, engraved inset bands and worn metal settings. Ruby and
rose bronze identify the main action. The quieter utilities use sapphire,
violet and jade; colour is supplemented by unchanged text and selected states.

The interface uses original painted frame assets around real text and native
buttons. Nine-slicing preserves the carved mounts at phone widths. The shop
frame has a transparent interior; it does not replace or obscure the portrait.
The architecture has actual relief geometry, with repeated components shared
through instancing. Fine material detail lives in dedicated painted maps.

## Production artwork

All six source images were made for this project with the built-in image
generation tool. The ruby button is a coordinated edit of the sapphire frame;
the remaining images are original generations. Technical conversion with
ImageMagick resized and encoded the selected assets to WebP, preserving alpha.
There are no baked words, price numbers, labels or external logos in the art.

| File | Size | Role |
| --- | --- | --- |
| `bestiary/art/ui/sapphire-regalia.webp` | 1100 × 367 | Silver, opal and sapphire button frame, alpha cutout |
| `bestiary/art/ui/ruby-regalia.webp` | 1100 × 367 | Ruby and rose-bronze primary frame, alpha cutout |
| `bestiary/art/ui/reliquary-card.webp` | 512 × 768 | Thin silver/lapis portrait frame, transparent opening |
| `bestiary/art/arena/court-lapis.webp` | 1024 × 1024 | Dedicated cloudy lapis stone |
| `bestiary/art/arena/court-ivory.webp` | 1024 × 1024 | Weathered ivory limestone |
| `bestiary/art/arena/court-silver.webp` | 512 × 512 | Fine worn silver and bronze trim surface |

The compressed set is approximately 841 KiB. The previous quiet floor material
is retained. In lite mode the downloaded scene paintings are reduced to 256px
before GPU upload. The normal court shares each painting across its material
family; it does not allocate a texture for every column or ornament.

## Final generation prompts

### Sapphire frame

Use case: stylized-concept. Asset type: production game UI button texture,
transparent cutout, original art for Agora's ancient celestial court. Make ONE
horizontal rectangular blank jewelled button, roughly 3:1 width to height,
exactly front-on orthographic view with no perspective or surrounding scenery.
Mature retro dark fantasy oil-painted richness, exquisitely crafted royal
reliquary. An obsidian-black outer casting, deep engraved blackened silver
framework, stepped corner mounts and tiny symmetrical winged-palmette carvings,
hair-fine silver filigree, restrained opal studs and eight-point rosette details
confined to the edges. Face is deep ink-blue sapphire, softly cloudy with pale
wispy mineral inclusions and few mineral flecks. Beautiful aged silver
highlights, smoked recesses, slightly warm faded ivory glints. Calm dark
sapphire centre occupying at least 72% of width and 55% of height so a live text
label can be placed there; rich texture but no central icon. Symmetric detailed
side mounts, rectangular overall with small sculptural clipped corners. Fine
art texture that looks costly and antique, coherent metalwork, crisp outer
silhouette, modest smooth bevels. Fill almost the entire canvas with the single
button, small transparent margin all round. No letters, words, numbers, logos,
watermark, UI screenshot, extra objects, background or cast shadow outside the
object. Actual transparent background. Avoid shiny chrome, clean plastic,
sci-fi machinery and neon.

### Ruby frame

Edit target: the attached blank sapphire game button. Make the coordinated
PRIMARY ACTION ruby version. Preserve exactly its single front-on rectangular
button composition, proportions, stepped corners, generous dark text-safe blank
centre, fine engraved palmettes and wings, transparent background and antique
painterly finish. Change the face to deep dark wine RUBY with crimson cloudy
inclusions and restrained warm inner light. Change metal to beautifully
weathered ROSE BRONZE, dark in the recesses with muted pale copper/ivory
highlights. The four small round inset jewels are opal with subtle warm flashes.
At top centre slightly enrich the existing ornament into a little stepped crown
crest while staying within overall outer bounds. Exquisite mature dark fantasy,
rich and finely crafted. Keep all centre space free of lettering or icon. No
text, logo, watermark, background, exterior shadow or extra elements. Preserve
transparency.

### Portrait frame

Use case: stylized-concept. Asset type: a single transparent ornamental FRAME
for a portrait fantasy game shop card. Make a vertical rectangular frame,
portrait ratio 2:3, strictly front-on with no perspective. Exquisite mature
retro dark fantasy, hand-painted precious antique craftsmanship. Thin blackened
silver rails with worn warm silver high points, eight-pointed rosette engravings
at four corners, tiny opal studs, stepped Mesopotamian crown-shaped top middle
and restrained little winged palmettes. Subtle narrow royal lapis enamel inlay.
Dark aged metal with very fine curls and carvings. Keep frame delicately thin:
side rails only 5% of total width; all ornament within 8% at edges and 6% at
top/bottom. The entire large rectangular interior is EMPTY TRANSPARENT so an
existing portrait painting and game labels can show through. Transparent
outside too. Whole frame visible with small margins, original art, no
background, no lettering, no icon or object in the centre, no shadows outside
the frame, no shiny chrome. High craftsmanship and crisp outline. The central
opening must remain genuinely transparent.

### Lapis material

Use case: stylized-concept. Asset type: seamless tiling physical material
texture for an original dark fantasy 3D palace. One square flat overhead
colour/albedo texture, fills frame edge to edge, absolutely no perspective,
border or objects. Weathered deep royal LAPIS LAZULI stone, ink-blue and sapphire
cloudy mineral wisps, very fine restrained old gold pyrite flecks, thin occasional
pale blue/ivory mineral seams, painterly tactile stone surface like the armour
panels in a mature 1980s dark fantasy oil painting. Visually rich at close
inspection, broad soft cloud variation, dense fine natural detail without
obvious repeating lines. Medium-dark luminous blue, mineral depth, most area
rich blue rather than black. Even diffuse lighting, no baked broad highlights
or shadows, suitable for wrapping over architecture and buttons. Seamless edge
matching. No text or glyphs, no engraving, no frame, no panels, no diagonal
artificial lighting.

### Ivory material

Use case: stylized-concept. Asset type: seamless tiling original physical
material texture for an ancient dark fantasy celestial court. A square flat
overhead texture filling whole canvas edge to edge: aged ivory limestone,
softly warm bone-grey, intensely detailed tiny pits, fine branching hairline
cracks, occasional worn fossil traces and mineral sediment, delicate cool
shadows in pores, hand-worn soft surface. Rich painterly texture like an
old-master fantasy oil painting translated into a game material. Subtle uneven
patches and mineral grain, low contrast on the broad scale so applied carvings
remain legible. No large cracks, no blocks or grout pattern, no objects, no
carved text, no symbols, no borders. Uniform diffuse albedo lighting, no
directional light or scene. Seamless matched edges.

### Silver material

Use case: stylized-concept. Asset type: seamless square tiling material
colour/albedo texture for weathered SILVER metal in an original dark fantasy
game. Full frame flat overhead view of one continuous darkened antique silver
surface, beautifully dense fine engraved-tool scratches, minute pitting, rubbed
pale high areas, charcoal oxidation caught in tiny irregular recesses. Subtle
smoky cool grey with hints of faded warm ivory on rubbed grains. Very fine
physical detail, tactile painterly texture, mature royal antiquity. Uniform
diffuse lighting, no broad baked light source or specular glare. No panels,
borders, symbols, decorative object, text or lettering. Low contrast large
scale, no deep large cracks, no rust orange, no gold. Seamless matching edges.
This will be tinted and lit in real time on silver and bronze architectural
trim.

## Playability and resource ownership

Decoration remains inside controls and has no pointer events. The game keeps
its current board footprint and placement camera. Decorative frame movement is
disabled with reduced motion. Native labels, keyboard focus, selected states,
cost information and rank information remain separate from the paintings.

Each scene material has an immediate procedural fallback. A late painting
updates an existing texture, invalidates the frozen preview for one repaint,
and never resumes the atmospheric clock. Disposed scenes ignore late loads.
The actual material lifecycle and paused repaint are covered by the arena
regression suite. GPU appearance and real touch interaction are reviewed
separately in a browser; software rendering is not a physical-phone benchmark.
