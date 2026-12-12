# Bestiary models

Drop Meshy exports here as GLB files named after the creature's id, for example `cyclops.glb` or `ninki.glb`.
The full list of ids and a prompt for each is in `../docs/MESHY_PROMPTS.md`.

The game tries `models/<id>.glb` for every creature it shows. If the file is there it is scaled to fit a square,
centred, and its first animation (if any) plays. If not, a placeholder figure is drawn instead. Nothing else to change.

Keep each file under about 5 MB so the page stays quick on a phone.
