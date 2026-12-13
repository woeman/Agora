// Build a tile of sunlit vapour once. Both the title and the 3D horizon
// scroll it with their own clocks, without touching the match seed.
export function eveningClouds() {
  const tile = document.createElement('canvas');
  tile.width = 1024; tile.height = 256;
  const c = tile.getContext('2d');
  let seed = 704;
  const rand = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  for (let i=0; i<11; i++) {
    const centre = rand()*1024, level = 76+rand()*110, size = 42+rand()*128;
    for (let j=0; j<64; j++) {
      const s = rand()*2-1, x = centre+size*s;
      const y = level-38*(1-s*s)*rand()+rand()*8;
      const w = 12+rand()*54, h = w*(.15+.34*rand());
      for (const dx of [-1024,0,1024]) {
        if (x+dx+w<0 || x+dx-w>1024) continue;
        c.save();
        c.translate(x+dx,y); c.scale(w,h);
        const vapour = c.createRadialGradient(0,0,.05,0,0,1);
        vapour.addColorStop(0, j<42 ? '#413b7548' : '#cb71904c');
        vapour.addColorStop(.7, j<42 ? '#90578226' : '#ffa17132');
        vapour.addColorStop(1,'#e9848200');
        c.fillStyle=vapour; c.fillRect(-1,-1,2,2);
        c.restore();
      }
    }
  }
  return tile;
}
