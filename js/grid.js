'use strict';
// =====================================================================
// GRID — board geometry shared by the simulation and the renderer.
// Grid cell (c,r): x = c−3, z = r−3.5. Rows 0–3 rival, 4–7 yours (HALF = 4 rows a side, as in TFT).
// The dais runs z = ±FLOORZ (half a tile of border past the last rows); the bench sits 1.65 past the
// last row's centre (z = 5.15), its ledge from the dais edge to FLOORZ + 1.3. Everything below derives
// from COLS and ROWS. Kept free of DOM and canvas so the headless simulator can load it.
// =====================================================================
const COLS = 7, ROWS = 8, HALF = ROWS / 2, BENCHN = 8, BENCHY = -0.35;
const FLOORZ = HALF + .5, BENCHZ = (ROWS - 1) / 2 + 1.65;
const TEAMC = ['#4fc3ff', '#ff4d5e'], SIDEC = {A: '#f3c661', N: '#dfe8f6'};
const cellX = c => c - (COLS - 1) / 2, cellZ = r => r - (ROWS - 1) / 2, benchX = i => i - (BENCHN - 1) / 2;
// the rows of each half, front row first (yours HALF..ROWS−1, the rivals' HALF−1..0), and the centre-out column order the auto-placers fill
const OWN_ROWS = Array.from({length: HALF}, (_, i) => HALF + i), RIVAL_ROWS = OWN_ROWS.map(r => ROWS - 1 - r);
const COL_ORDER = Array.from({length: COLS}, (_, i) => (COLS - 1) / 2 + (i % 2 ? -1 : 1) * Math.ceil(i / 2));
function wpos(u, dy = .62) { return [u.x, (u.fy || 0) + dy, u.z]; }
