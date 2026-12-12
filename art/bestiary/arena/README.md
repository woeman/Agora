# Bestiary arena paintings

Optional. The settings round the floor are built in code (bestiary/js/arena.js); a painting here, if present, is used on top:

- `<region>-backdrop.jpg`: 1536×1024 panorama, left and right edges seamless, horizon about 55% down. Wrapped round the back of the scene.
- `<region>-ground.jpg`: 1024×1024 tileable ground, tiled over the hills.
- `<region>-stone.jpg`: 1024×1024 tileable stone for the raised floor.

Regions: europe, africa, mideast, asia. A missing file is simply skipped.
A Meshy scene can also go in `bestiary/models/arena/<region>.glb`; it is placed round the floor as it is.
