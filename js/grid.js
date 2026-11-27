'use strict';
// =====================================================================
// GRID — board geometry shared by the simulation and the renderer.
// Grid cell (c,r): x = c−3, z = r−2.5. Rows 0–2 rival, 3–5 yours. Bench z = 4.15.
// Kept free of DOM and canvas so the headless simulator can load it.
// =====================================================================
const COLS = 7, ROWS = 6, BENCHN = 8, BENCHZ = 4.15, BENCHY = -0.35;
const TEAMC = ['#4fc3ff', '#ff4d5e'], SIDEC = {A: '#f3c661', N: '#dfe8f6'};
const cellX = c => c - 3, cellZ = r => r - 2.5, benchX = i => i - 3.5;
function wpos(u, dy = .62) { return [u.x, (u.fy || 0) + dy, u.z]; }
