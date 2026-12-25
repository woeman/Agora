// Every three-star creature's finishing move: a short film of its own, art/finishers/<id>.mp4, cut so that the blow falls
// at HIT and it is over at END (stage.js), with its sound. `focus` is the part that must stay in view when the screen is
// another shape: across from the left, then up from the bottom. `col` is the fire it burns open with, where the
// creature's own colour (signatures.js) would clash with the film. Made by tools/cut-finishers.py.
const move=(title,x=.5,y=.5,col)=>({title,focus:[x,y],col});
export const finishers={
  // Mesopotamia
  anzu:move('Set in Stone'),
  girtablilu:move('Gate Closed'),
  humbaba:move('Seven Deadly Stares'),
  kusarikku:move('Not on the List'),
  lamassu:move('The Museum Is Closed'),
  mushussu:move('Another Brick'),
  pazuzu:move('Ill Wind'),
  tiamat:move('Before There Was Anything'),
  // Persia
  huma:move('Crowning Achievement'),
  karkadann:move('The Point, at Last',.47),
  manticore:move('Pointed Remarks'),
  peri:move('Killed with Kindness'),
  simurgh:move('Light as a Feather'),
  whitediv:move('Blind Review'),
  zahhak:move('Shoulder to Shoulder'),
  // Arabia
  bahamut:move('The Weight of the World'),
  djinn:move('Bottled Up'),
  falak:move('The Void Stares Back'),
  garuda:move('Out of the Blue'),
  ghoul:move('Wink of an Eye',.45),
  ifrit:move('Not Entirely Smokeless'),
  marid:move('Wish Granted'),
  nasnas:move('Two Halves, One Hole'),
  roc:move('Air Freight'),
  // The Nile, and south of it
  ammit:move('Heart Failure',.5,.5,0xa8d860),
  anansi:move('And That Is the End',.5,.5,0xffc060),
  apep:move('Lights Out',.5,.5,0xff8a3c),
  bennu:move('Rise and Shine',.5,.5,0xffa040),
  buffalo:move('Herd Mentality',.5,.5,0xe8a860),
  grootslang:move('The Bottomless Argument',.5,.5,0xa8d8ff),
  'hai-uri':move('One Small Step',.5,.5,0xffd090),
  ijapa:move('Slow and Not Steady',.5,.5,0xe8c860),
  jackal:move('Case Dismissed',.5,.5,0xffd060),
  kholumolumo:move('Swallowed Whole',.5,.5,0xff6a70),
  mummy:move('That’s a Wrap',.5,.5,0x6fb4ff),
  ninki:move('Something in the Water',.55,.5,0xb8f040),
  sasabonsam:move('Dropping In',.5,.5,0xff5a40),
  scarab:move('The Daily Grind',.5,.5,0xffb040),
  sobek:move('See You Later',.5,.5,0x6ae0a0),
  sphinx:move('Wrong Answer',.5,.5,0xffd070),
  // The North
  banshee:move('Notice of Decease',.5,.5,0xb8d4ff),
  draugr:move('Grave Consequences',.5,.5,0x7affd0),
  fafnir:move('Hostile Takeover'),
  fenrir:move('Off the Leash',.5,.5,0xa8c0ff),
  jormungandr:move('What Goes Around'),
  kraken:move('Getting a Grip'),
  sleipnir:move('Eight Valid Points',.5,.5,0x9fcfff),
};
