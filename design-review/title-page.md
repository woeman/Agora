# Agora · Title page review

**Lead with the creatures.** For a player arriving to play autochess, the first screen should answer two questions at a glance. What am I playing? Where do I start?

I checked the [live opening screen](https://woeman.github.io/Agora/) at 1440 × 900 and 390 × 844, then shortened the phone viewport to 390 × 680. I followed **The Bestiary** through to [region selection](https://woeman.github.io/Agora/bestiary/) at both widths. These are browser viewport checks on build `3d60f4`, with **Install the app** visible.

## Five findings

1. **Clarity.** The rotating questions give The Philosophers a voice. A newcomer looking for mythical creatures sees two debating thinkers and “The War of Ideas” before finding a dragon on the second card. Show Griffin and Fenrir facing off on the board and name the genre under the title. Save the debate for The Philosophers.
2. **Hierarchy and Play.** Both game cards are generous 320 × 104 targets. They carry equal weight on desktop, and neither says Play. “The Bestiary” could just as easily open a catalogue. Give the featured game one gold **Play** button, keep **Codex** separate and retain a direct route to **The Philosophers**.
3. **Typography.** The gold Cinzel wordmark reads well at both sizes. The line above it says “Sixty-seven minds” while the subtitle says “Sixty Minds”. At 390 px the 10 px capitals leave “CONSENSUS” alone on a second line. Replace both lines with the mode name and one short Cormorant Garamond line, “Autochess with creatures of myth”.
4. **Colour and contrast.** The Bestiary’s mint border distinguishes it from the amber Philosophers card. The small italic descriptions are harder to read where the paintings show through. Move the mint to the mode name, put ivory copy over dark sky and reserve the solid gold fill for Play.
5. **Phone composition.** At 390 × 844 the first card starts at y = 544 and covers the figures from the torso down. At 390 × 680 it starts at y = 380, immediately below the names, hiding almost the entire duel. Give portrait its own painting. On short screens, reduce the space above the title and the height of the scene before reducing the controls.

## Proposed first screen

The Bestiary takes the lead because this review focuses on creature autochess. The central sightline still runs through the two opponents to the Acropolis at dusk. Griffin and Fenrir both belong to **Europe and the North**, so the match shown is possible within one region.

[Phone · 390 × 844](title-phone.png) · [Desktop · 1440 × 900](title-desktop.png)

![Phone design showing Griffin and Fenrir above a single gold Play button](title-phone.png)

![Desktop design showing the two pieces across the marble board, framing the Acropolis](title-desktop.png)

## Interaction notes

| Control | Proposed behaviour |
| --- | --- |
| **Play** | Open the existing Bestiary region picker. Keep region choice explicit. The button is 302 × 66 on phone and 368 × 78 on desktop. |
| **How to play** | Show a short guide to recruiting, placing and combining creatures. Keep the player on the title page when they close it. |
| **Codex** | Let players browse creatures before starting a match. This needs a new entry point that works before a region is selected. |
| **The Philosophers** | Open the existing philosopher menu with its debate scene and saved-session options. |
| **Music and install** | Use labelled 44 × 44 corner controls. Reflect the music preference and hide install when unavailable or already installed. |

Keep Play available from first paint, even if the scene animates. Allow for phone safe areas, give text links at least 44 px of tappable height and keep keyboard focus visible. These PNGs are design proposals. The live game is unchanged.
