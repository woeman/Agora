// Solve the perspective inequalities at each corner. Fit the near edge,
// the far row at head height, and the terrace only when it is occupied.
export function framing(aspect, fov, whole, guest) {
  const angle=aspect<1?1.04:whole?.84:.82;
  const sin=Math.sin(angle), cos=Math.cos(angle), half=Math.tan(fov*Math.PI/360);
  // A narrow view is constrained by width. Spend the extra height on
  // the opposing formation and gate instead of the empty approach road.
  const room=Math.max(0,Math.min(1,(2.07-aspect)/1.08));
  const x=guest&&aspect<1.95?-.57:0, y=.36, z=whole?.54:2.36-1.77*room;
  let distance=0;
  function fit(px,py,pz){
    const dy=py-y,dz=pz-z;
    distance=Math.max(distance,dy*sin+dz*cos+Math.max(
      Math.abs(px-x)/(aspect*.937), Math.abs(dy*cos-dz*sin)/(whole?.875:.935)
    )/half);
  }
  for(const s of [-1,1]){
    for(const pz of [whole?-4:0,4])fit(3.57*s,0,pz);
    for(const pz of [whole?-3.5:.5,3.5])fit(3.49*s,1.66,pz);
  }
  if(guest){fit(-4.92,2,1.55);fit(-4.9,.2,1.97)}
  return {look:[x,y,z],home:[x,y+distance*sin,z+distance*cos]};
}

// Phone placement uses a separate orthographic camera. Every friendly row
// keeps the same horizontal size; a tall model or the adviser terrace must
// not push the tiles farther away. Leave room above the first row for heads
// and below the final row for the floor edge. Short canvases fit that same
// envelope instead of cropping a legal destination.
export function planningFraming(aspect) {
  const angle = 1.2, distance = 12, look = [0, .55, 2.25];
  const height = Math.max(4.8, 7.42 / aspect), width = height * aspect;
  return {
    left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2,
    look,
    home: [0, look[1] + distance * Math.sin(angle), look[2] + distance * Math.cos(angle)]
  };
}

// The silver arch frames all eight ranks. Solve for pitch at a fixed
// width so the tile edges meet the columns without stretching the models.
export function nocturneFraming(aspect) {
  const width = 7.24, height = width / aspect;
  const pitch = Math.asin(Math.min(.82, height / 8.2));
  const look = [0, .04, 0];
  return {
    left:-width/2, right:width/2, top:height/2, bottom:-height/2, look,
    home:[0, .04 + 12*Math.sin(pitch), 12*Math.cos(pitch)]
  };
}
